# vendor/patches 保留策略与生命周期修复（批次 4 审计）

## 目的

记录 2026-12-26 vendor/patches 生命周期审计（发现 H1/H2/M3/M4/M5/M6）的决策：
保留集、剪除清单、N=3 历史窗口理由与守卫机制。仓库当前状态以根 README 与
CHANGELOG 为准；本文只界定 vendor 数据文件的保留边界。

## 结论 — 保留集

**vendor/dsh-runtime/ 保留 4 个目录：**

- `0.4.0-alpha.1/` — 当前双通道快照（upstream.json 的 stable 与 beta pin 同一
  commit `e018ed8b99eca2bef24dcd5299146e4e9ab002c4`）；
- `0.3.0-rc.3/`、`0.3.0-rc.4/`、`0.3.0-rc.5/` — N=3 历史窗口。

**N=3 理由：** 0.2.x 已隔两代产品，且全部可从 git 历史回取；剪除其目录与补丁组
回收约 560MB / 837MB 的 vendor/dsh-runtime 树。rc.5 是已发货的 3.0.9 基线
（CHANGELOG），保留最近三代使最新补丁谱系无需重新 sync 即可查读。0.1.x 时代的
守护规则随其目录一并退役（git log 证实它们曾有真实守护对象：0.1.5-rc.2=1、
0.1.7-rc.2=4、0.2.0-rc.1=1、0.2.1-rc.2=8 个 commit）。

**patches/ 保留 111 个文件：** 0.3.0-rc.3(26) / 0.3.0-rc.4(27) / 0.3.0-rc.5(27) /
0.4.0-alpha.1(24) 四个补丁组共 104 个，加 7 个版本无关单例
（agents-anywhere-connector-httpx、node-pty、app-builder-lib、fs-ext、open、pnpm、
vscode-ripgrep）。

**vendor/agents-anywhere/ 保留 3 个 tgz（= .gitignore negation 集）：**

- `…caa12e7a2c181.r3b1ce87d.tgz` — 钉住产物：package.json resolutions +
  yarn.lock + provenance.json（sha256 `9b8d4892…`）；
- `…caa12e7a2c181.r7d47d227.tgz` — 同一 AA commit 的前一 release 构建，
  保持跟踪（补 negation）；
- `agents-anywhere-dsh-agent-bridge-1.2.1.tgz` — 钉住产物：package.json +
  yarn.lock + agent-bridge-provenance.json（sha256 `3be6e281…`）。

## 结论 — 剪除清单（全部可从 git 历史回取）

- **12 个运行时目录（4,667 文件）**：0.2.0-rc.2、0.2.2-alpha.2、0.2.2-alpha.3、
  0.2.2-rc.1、0.2.2-rc.2、0.2.2-rc.3、0.2.2-rc.5、0.2.3-alpha.1、0.2.3-alpha.2、
  0.2.3-alpha.3、0.2.3-alpha.4、0.3.0-rc.1。另 0.2.1-rc.3 目录在本批次前已不在
  磁盘与索引（仅余忽略规则与 24 个补丁），其规则保留以防重 sync 后再显形。
- **238 个补丁（10 组）**：@0.2.0-rc.2(21)、@0.2.1-rc.3(24)、@0.2.2-alpha.2(24)、
  @0.2.2-rc.3(24)、@0.2.2-rc.5(24)、@0.2.3-alpha.1(21)、@0.2.3-alpha.2(24)、
  @0.2.3-alpha.3(25)、@0.2.3-alpha.4(25)、@0.3.0-rc.1(26)。
- **patches/pi-ai@1.3.0.patch + package.json resolutions 条目**：补丁两部分均已
  上游化/被重构吸收——Part 1（`parseStreamingJson` 全量重解析）在 1.11.0 被
  `toolCallStates` 增量解析取代；Part 2（`extra_content.google.thought_signature`
  重放）被 thinking-block 签名机制（`encodeThinkingSignature`）取代；且该
  resolutions 键 `@earendil-works/pi-ai@npm:^1.3.0` 与根依赖 `^1.11.0` 范围不
  匹配，全 lock 中补丁引用为 0——条目本已失效，删除零行为差。
- **6 个 AA tgz**：r97f2390e、r19879698（死 negation：跟踪但零引用）；
  r46c6025b、r943e2da9、ra5308528、rc8cd0f3c（过期中间档：未跟踪未 negation，
  被 verify-layout 守卫抓到）。

## 守卫

- `.gitignore` AA 段：磁盘上每个 tgz 必须「跟踪 ∨ negation」，注释段即保留策略
  正文；运行时段的 13 条目录规则 + 10 条补丁组规则让被剪版本保持忽略，直到被
  刻意重新 add。
- `scripts/verify-layout.mjs:173-195`：对每个磁盘 `*.tgz` 执行
  `git ls-files --error-unmatch` ∨ `git check-ignore` 判定，violation 即
  `check:layout` exit 1（同批 scripts 代理落地）。
- 窗口移动 SOP（发版时执行）：`git rm` 出窗目录 + 补丁组 → 删 .gitignore 对应
  规则 → 为新版本补规则/negation。

## 关联

- 改动文件：`.gitignore`（两段重写）、`package.json`（resolutions 删一行）、
  `patches/`、`vendor/dsh-runtime/`、`vendor/agents-anywhere/`。
- `README.md:87`「另有若干历史版本目录保留」未改动：边界由 .gitignore 注释段与
  本文界定，避免为表格单元触发九语 blob 哈希同步；该行在剪枝后仍准确
  （保留 3 个历史目录）。
- 信息性发现 M7（60/442 tgz 未被 lock 引用，系上游完整快照设计）无动作。