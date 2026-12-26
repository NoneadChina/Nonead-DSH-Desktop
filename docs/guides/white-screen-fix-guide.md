# Electron 桌面应用「安装后启动白屏」通用解决方案

> 适用场景：Electron 桌面应用，安装/启动后主窗口客户区纯白（只有菜单条 / 标题栏，正文空白），
> 或「安全模式 / 干净环境正常，正常模式白屏」。
> 本文以 Nonead DSH Desktop 3.0.5（内核 dsh-0.3.0-rc.4，Electron 44）为例，但每一层的思路是通用的，
> 可按需移植到其他 Electron 项目。（2026-12-26 注：当前版本为 4.0.1，内核 dsh-0.4.0-alpha.1，Electron 仍为 44。）

---

## 一、白屏的本质：不是「一个 bug」，是「一类故障」

「白屏」这个现象背后至少有 6 种不同的根因。它们的共同点是：**渲染器没能把内容画到屏幕上**，但
「没画出来」的原因各不相同。单一修复只能覆盖其中一种，所以彻底解决必须**分层设防**，把每一类都堵住。

下面按「首帧 → 加载 → 崩溃 → 长启动 → 唤醒 → 服务端守卫」的时序，逐一说明。

---

## 二、诊断方法：先定位是哪一类，再对症下药

遇到白屏，按这个顺序快速二分，能省掉大量瞎猜：

1. **最小环境是否正常？** 给应用一个干净 / 空的数据目录（`--user-data-dir` 或等价机制），
   或一个「安全模式 / 兼容模式」开关。若干净环境正常、正常环境白屏 ⇒ 白屏由**正常环境多出来的东西**
   （第三方插件、旧配置、旧缓存）触发，核心渲染没问题。
   - 本项目结论：安全模式（干净 profile）正常 ⇒ 核心 React UI 没问题，问题在正常 profile 里的插件/配置。

2. **是「没画出来」还是「画了但白」？** 用 CDP 连渲染进程（`--remote-debugging-port`），
   读 `document.querySelector('#root').childElementCount` 和 `getComputedStyle(document.body).backgroundColor`：
   - `#root` 有子节点、body 背景深色 ⇒ 应用其实挂载了，白屏是**合成器没出帧**（唤醒/久置），走第 5 层。
   - `#root` 空、body 白 ⇒ 脚本没跑到挂载，走第 2/3/4 层。
   - 连 `#root` 都没有 ⇒ 主文档不是自己的 index（协议 handler 404/503），走第 2 层。

3. **看诊断日志有没有 renderer 记录。** 若 Host/主进程日志里只有 `ready` 之后就没动静，
   没有任何 renderer console / 崩溃记录，说明渲染器的错误被吞了 —— 这正是第 3 层要补的盲区。

---

## 三、六层修复方案

### 第 1 层：首帧底色 —— 让「还没画出来」时也不是刺眼的白

**根因**：Electron `BrowserWindow` 默认背景是白色（浅色主题下 `#fff` / `#f9fafb`）。
从窗口创建到 `did-finish-load`、再到渲染器画出第一帧，中间有几十毫秒到几秒，用户看到的就是纯白窗口。

**通用修复**：创建主窗口时显式设一个与应用主题一致的深色 `backgroundColor`。

**本项目实现**（`nonead-dsh-desktop/src/main.ts` 的 `createWindow`）：

```ts
const PRE_PAINT_FILL = '#0f1115'; // 深色，避免未绘制时闪白
// createWindow 里：
...(process.platform !== 'darwin' && primary ? { backgroundColor: PRE_PAINT_FILL } : {})
```

（macOS 用原生 `backgroundColor: '#00000000'` 透明即可；Windows/Linux 必须给实色。）

---

### 第 2 层：预绘制 splash —— 让「加载中」有内容、有进度

**根因**：从窗口创建到应用真正挂载，页面 `#root` 是空的，若没做任何处理就是白底空窗。
慢启动（例如 Host/后端 16 秒才 ready）会把这段空白拉长到用户明显可感。

**通用修复**：在协议 handler 返回 `index.html` 时，注入一个**预绘制的品牌 splash**
（深色背景 + Logo + 进度条 + 「正在启动…」文案），并用 CSS 保证「应用一挂载 splash 就消失」。

**本项目实现**（`nonead-dsh-desktop/src/web-document.ts`）：

- 新增 `bootSplash(locale)`，返回一段带 `id="dsh-boot-splash"` 的 HTML；
- `LOADING_STYLE` 用 `:has()` 选择器在「`#root` 还是空 / 只有 `data-dsh-boot` 引导页」时强制深色底；
- `serveWebDocument(...)` 把 splash 注入到 `</body>` 之前：

```ts
// 关键 CSS 语义
// 应用还没挂载（#root 空 / 只有引导页）时：深色底 + 显示 splash
// html:has(#root:empty), html:has([data-dsh-boot]) { background:#000; }
// #dsh-boot-splash { position:fixed; inset:0; z-index:2147483647; background:#0f1115; }
// 应用一挂载（#root 出现非引导页子节点）就隐藏 splash：
// html:has(#root > :not([data-dsh-boot])) #dsh-boot-splash { opacity:0; visibility:hidden; }
```

效果：**从第一帧起，用户看到的是深色品牌页 + 进度条 + 「正在启动本地服务…」，永远不是白屏**。

---

### 第 3 层：引导期错误上报 —— 让「静默崩溃」可诊断、可恢复

**根因**：渲染器在**应用挂载之前**发生的未捕获异常 / 未处理 Promise rejection，Electron 默认
**不会**写进主进程日志（它们不是 `console.*` 调用，主进程的 `console-message` 监听收不到）。
结果就是：应用崩了，但日志里干干净净，留下一个无任何线索的静默白屏。

**通用修复**：在注入 index.html 的引导脚本里，**最早**注册 `window.addEventListener('error')` 和
`window.addEventListener('unhandledrejection')`，在应用挂载前把这些错误经 preload 暴露的 bridge
上报到主进程诊断系统，并触发恢复流程。

**本项目实现**（`nonead-dsh-desktop/src/web-document.ts` 的 `APP_BOOT_SCRIPT`）：

```js
// 判断应用是否已挂载（#root 里出现非引导页子节点）
function __dshHasMounted() { ... }
// 仅在挂载前上报；挂载后交给客户端自己的错误 watcher
function __dshReportBootError(message) {
  if (__dshHasMounted()) return;
  globalThis.dshDesktopBoot?.failed?.(String(message).slice(0, 4096));
}
addEventListener('error', (event) => {
  if (!event.error) return; // 资源加载失败不算引导崩溃
  __dshReportBootError(event.error.stack || event.error.message || event.message);
});
addEventListener('unhandledrejection', (event) => {
  if (event.reason == null) return;
  __dshReportBootError(event.reason.stack || event.reason.message || String(event.reason));
});
```

上报链（本项目）：`dshDesktopBoot.failed`（preload 暴露的 `contextBridge`）→ `ipcRenderer.invoke(IPC.failed)`
→ `runtime.report(new Error(message))` → `desktop-runtime.report()` 记入诊断 + 调 `onFailure()`
→ 打开恢复助手窗口。

---

### 第 4 层：慢启动兜底 + 引导跟踪 —— 让「启动太慢 / 中途卡住」也能被抓住

**根因**：如果只在 `did-finish-load` 后探测一次，慢启动（后端 16 秒）会导致误判或漏判；
而且「渲染器卡在哪一步」没有任何可观测数据，事后无法定位。

**通用修复**：
- 一个**超时探针**：给引导一个明确的 deadline（如 120s），到期时探测 `#root` 是否真的挂了内容，没挂就报错。
- 一个**周期性 trace**：每秒采样引导状态（URL / readyState / `#root` 子节点数 / splash 是否还在），只在变化时记录。
- 一个**引导期日志窗**：在启动窗口期内，把渲染器的**所有** console 消息都记进诊断，而不只记 error。

**本项目实现**（`nonead-dsh-desktop/src/main.ts`）：

```ts
const BOOT_DEADLINE_MS = 120_000;   // 120 秒超时
const BOOT_LOG_WINDOW_MS = 60_000;  // 60 秒内记录全部 console
const BOOT_TRACE_MS = 90_000;       // 90 秒引导 trace

// 超时探针：deadline 到期且窗口可见时，探针 #root 子节点数，
// 不是数字或 ≤0 就 runtime.report('The application window is still empty after 120s ...')
async function verifyBootDeadline(owner) { ... }

// 周期 trace：每秒采样，状态变化才记 console.boot / boot.trace 事件
async function traceBoot(owner) { ... }

// console-message 监听：引导窗口期内（booting）记录所有消息为 event:'console.boot'
```

---

### 第 5 层：唤醒/久置自愈 —— 让「DOM 有内容但屏幕白」也能自愈

**根因**：这是和第 2/3/4 层**完全不同**的一类。应用挂载后，DOM 里有内容、`#root` 有子节点，
但合成器因为**睡眠唤醒 / 托盘久置 / GPU 合成失效**不出帧，屏幕上就是纯白。
DOM 探针（查 `#root`）会判定「正常」，所以需要**表面探针**（查实际像素是否纯色）。

**通用修复**：`webContents.capturePage()` 截图 → 采样判断是否「整帧同色」→ 同色则
`webContents.invalidate()` 强制重绘 → 重试几次仍死才 `reload()`。

**本项目实现**（`nonead-dsh-desktop/src/boot-watchdog.ts`）：

```ts
// DOM 探针：查 #root 子节点数（-1 = 没有 #root，也按「空白」处理，不要当「无法判定」忽略）
const ROOT_CHILDREN_PROBE = '(() => { const r = document.getElementById("root"); return r === null ? -1 : r.childElementCount })()';

// 表面探针：capturePage() + isUniformFrame() 采样 BGRA 判纯色
function isUniformFrame(bitmap, samples = 2048) { ... }

// 触发点：did-finish-load → check()；窗口 show/restore + powerMonitor resume → ensurePainted()
// 自愈顺序：invalidate() 重绘 → 重试 2 次仍死 → reload()
```

要点：**DOM 探针和表面探针必须分开**——前者查「脚本是否挂了」，后者查「合成器是否出帧」，两者覆盖的故障不重叠。

---

### 第 6 层：服务端守卫 —— 顺手修掉已知的空值崩溃

**根因**：Host 端某些 watcher 读 `view.attempt.phase` 时，`attempt` 可能是 `undefined` 而不只是 `null`，
`=== null` 的守卫会漏掉，抛 `Cannot read properties of undefined (reading 'phase')`。

**通用修复**：对「可能为 null 或 undefined」的值统一用宽松比较 `== null`。

**本项目实现**（`nonead-dsh-desktop/src/host/platform-login.ts`、`dsh-plugin-desktop-beta/src/platform-login.ts`）：

```ts
for await (const view of account.watch(signal)) {
  const attempt = view.attempt;
  if (attempt == null) continue; // 原为 === null，漏掉 undefined
  ...
}
```

---

## 四、本项目完整改动清单

| 层 | 文件 | 改动 |
|---|---|---|
| 1 | `nonead-dsh-desktop/src/main.ts` | `createWindow` 给非 macOS 主窗设 `backgroundColor: PRE_PAINT_FILL`（`#0f1115`） |
| 2 | `nonead-dsh-desktop/src/web-document.ts` | 新增 `bootSplash(locale)` + `LOADING_STYLE` 深色底 + `serveWebDocument` 注入 splash 到 `</body>` 前 |
| 3 | `nonead-dsh-desktop/src/web-document.ts` | `APP_BOOT_SCRIPT` 增加 `__dshHasMounted` / `__dshReportBootError` / `error` / `unhandledrejection` 监听 |
| 4 | `nonead-dsh-desktop/src/main.ts` | `BOOT_DEADLINE_MS` + `verifyBootDeadline` + `traceBoot` + `console.boot` 引导期日志窗 |
| 5 | `nonead-dsh-desktop/src/boot-watchdog.ts` | `ROOT_CHILDREN_PROBE` 把 `-1` 当空白；`isUniformFrame` + `invalidate()` 自愈 |
| 6 | `nonead-dsh-desktop/src/host/platform-login.ts`、`dsh-plugin-desktop-beta/src/platform-login.ts` | `=== null` → `== null` |

对应测试：`tests/web-document.spec.ts`、`tests/boot-watchdog.spec.ts`、`tests/main-lifecycle.spec.ts`、`dsh-plugin-desktop-beta/tests/platform-login.spec.ts`。

---

## 五、我还做了什么（调查过程 + 证伪的假说 + 打包注意）

### 5.1 调查过程（供迁移时复用）

1. **读诊断日志**，发现关键事实：Host `ready` 之后诊断里**零 renderer 记录、零崩溃记录** ⇒ 渲染器错误被吞。
2. **CDP 连活实例**（`--remote-debugging-port`），读 `#root` / `__DSH_BOOT__` / body 背景，确认最小环境能正常渲染。
3. **审计 React 19 兼容性**：核对客户端 bundle 只用 `createPortal`（React 19 兼容），无 React 18 遗留 API。
4. **审计内核升级**：dsh-0.2.3-alpha.3 相对 alpha.2 有两处破坏性变更——客户端模块图严格化 + 客户端升 React 19。
5. **证伪「重复 Loader source」假说**：alpha.3 的 `exactPackageSpecifier` 对含 `/` 的子路径入口返回
   `undefined`，所以 `nonead-dsh-desktop/webserver` 这类 subpath 根本不会被当成客户端 source，不会触发
   `ClientPackageCompositionError`。用完整 profile 实测，也确实没有该抛错、渲染正常。

### 5.2 打包注意事项（本项目特定，其他项目可能也用得上）

- **镜像**：Windows 打包 electron-builder 需要 `winCodeSign`，GitHub 下载被墙，必须设
  `ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/`，
  arm64 还要 `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`。
- **清理占用**：打包前若 `dist\win-unpacked` 有残留测试实例，electron-builder 会报
  `EPERM: operation not permitted, unlink ...dxil.dll`。**只按 `ExecutablePath` 过滤杀掉 dist 实例**，
  千万别按进程名 `taskkill "Nonead DSH Desktop"`——那会误杀正在运行本会话的已安装宿主。

### 5.3 最终交付物

- x64：`Nonead-DSH-Desktop-3.0.5-x64-Setup.exe`
- arm64：`Nonead-DSH-Desktop-3.0.5-arm64-Setup.exe`

> 实际文件大小与 sha256 以当次构建产物为准；本文只约定命名与验证方法。

---

## 六、迁移到另一个项目的检查清单

把本方案套到另一个 Electron 项目时，按这份清单逐项落地：

- [ ] **第 1 层**：主窗口 `BrowserWindow` 设非白 `backgroundColor`（Windows/Linux 必须实色）。
- [ ] **第 2 层**：协议 handler（或 `loadFile` 的 html）注入深色 splash，`#root` 空时显示、挂载后隐藏。
- [ ] **第 3 层**：引导脚本最早注册 `error` / `unhandledrejection`，挂载前经 preload bridge 上报主进程诊断。
- [ ] **第 4 层**：给引导一个 deadline 超时探针 + 周期 trace + 引导期全量 console 日志窗。
- [ ] **第 5 层**：`capturePage` + 纯色采样判「表面白」，`invalidate()` 重绘、仍死才 reload；挂到 `powerMonitor.resume`。
- [ ] **第 6 层**：审计所有 watcher 的 `view.x.y` 读取，空值用 `== null` 守卫。
- [ ] **诊断钩子**：确保主进程 `console-message` 监听能记录 renderer 的引导期日志（别只记 error）。
- [ ] **最小环境开关**：留一个「安全模式 / 空数据目录」入口，用于二分定位是核心还是插件问题。
- [ ] **验证**：干净环境 + 完整环境各跑一遍，用 CDP 读 `#root` 子节点数 + body 背景 + splash 可见性。

---

## 七、一句话总结

白屏不是一个 bug，而是「渲染器没能把内容画到屏幕」这一类故障的总称。彻底解决的关键不是找到一个
神奇的单点修复，而是**分层设防**：让首帧有底色（第 1 层）、加载中有内容（第 2 层）、崩溃可诊断可恢复
（第 3 层）、慢启动可观测（第 4 层）、唤醒可自愈（第 5 层）、服务端空值不漏（第 6 层）。
再配合一个「安全模式 / 最小环境」诊断入口，任何白屏都能被定位到具体一层，从而对症下药。
