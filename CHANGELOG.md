<p align="center">
  <strong>Nonead DSH Desktop · 更新日志</strong><br>
  <sub>中文 · <a href="CHANGELOG.en.md">English</a> · <a href="CHANGELOG.ja.md">日本語</a> · <a href="CHANGELOG.es.md">Español</a> · <a href="CHANGELOG.fr.md">Français</a> · <a href="CHANGELOG.de.md">Deutsch</a> · <a href="CHANGELOG.ru.md">Русский</a> · <a href="CHANGELOG.pt.md">Português</a></sub>
</p>

# 更新日志

本文件记录 Nonead DSH Desktop 面向用户的版本变更。每个版本都对应两个桌面工作区（`nonead-dsh-desktop` 与 `dsh-plugin-desktop-beta`）同步提升的版本号；版本号同时出现在安装包文件名、更新端点的响应与裸下载地址的映射中，三者必须一致。

维护约定：

- 每次发布为每种语言各加一条（`CHANGELOG.md`、`CHANGELOG.en.md` 及 ja/es/fr/de/ru/pt 版本），并刷新 `CHANGELOG.i18n.yaml` 记录的 Git blob 哈希，否则 `corepack yarn check:bilingual-docs` 会失败。
- 条目只写"用户能感知的变化"与"维护者必须知道的边界变化"；纯重构不单独成条。
- 更早的历史见 Git 标签（`v1.7.3`、`v2.0.7`、`v2.0.8`、`v2.1.3`、`v2.1.4`、`v2.1.5`、`v2.3.8`）与提交记录。

## 4.1.2 — 2027-01-02

4.1.1 之后的内核升级发布：内核升级到 DSH 0.4.1-alpha.2、24 个桌面补丁全部重定基、cordis 家族升级到 alpha.3 并适配桌面壳 API、AA 桥按新内核 peers 重新 staging、预装插件 dsh-cost-meter 更新；vendor 保留窗口移动。无其他新界面功能。

- 内核升级：运行时升到 DSH `0.4.1-alpha.2`（上游 `361c7c02`，official profile 共 453 个 tarball，较 alpha.1 新增 `dsh-file-lock` 文件锁包——会话持久化改用它做文件锁），`upstream.json` 两通道同步 pin；`vendor/dsh-runtime/0.4.1-alpha.2` 入库，根 `resolutions` 与两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖族随之重写。
- 补丁重定基：24 个桌面补丁全部移植到 `0.4.1-alpha.2` 并逐一通过应用校验——16 个干净移植；5 个压缩单行 bundle（plugin-manager、primitives、settings-account、settings-general、sidebar）以字符级三方合并移植，settings-account 同时保留桌面 `DSH_CLIENT_VERSION` 覆盖层与 onboarding 槽位注册；`dsh-app-boot` 与 `dsh-hmr` 以三方合并移植（Nonead 的 unmount 根包含与 public-loader embedding 监视语义与上游 shutting-down 标记并存）；`dsh-web-frontend` 随上游资产改名重映射（boot wordmark「NONEAD DEEPSEEK HARNESS」改写进新 chunk）。
- 保留窗口移动：退役 `0.4.0-alpha.1` 运行时目录与其补丁组；`0.4.0-rc.2`、`0.4.0-rc.1`、`0.4.1-alpha.1` 作为 N=3 历史窗口保留。
- Cordis 家族升级：`cordis` `4.3.1-alpha.3`、cordis-plugin-group/include/loader `1.3.1-alpha.3`、cordis-plugin-timer `1.4.1-alpha.3`、`schemastery` `3.21.1-alpha.3`、`cosmokit` `1.11.1-alpha.3`——根 `resolutions` 新增 14 键，两壳与 market 的 peer/dev 链同步；桌面壳适配上游 API 变化（`ctx.on()` 改返 `Disposable<void>`、`reflect.get()` 改单参），`desktop-office` 插件补声明 `inject: ['tools']` 修复 loader 调度（避免嵌套 `ctx.use` 等待 pending fiber），相关测试同步更新；beta 全部检查（typecheck + vitest 1876 用例）通过。
- AA 桥接：`dsh-bridge-next` 仍钉住 Agents Anywhere v3.0.1（commit `ad2a9272`），按 `0.4.1-alpha.2` 内核 peers 重新 staging 为 `2.2.0-desktop.cad2a92726e35.rc4268111`；`dsh-agent-bridge` `1.2.1` 保持不变；`aa:check` 通过。
- 预装插件：`dsh-cost-meter` `1.9.152` → `1.9.156`，manifest 与 integrity 随之重建；其余 20 个经 `plugins:check-updates` 确认已是 npm 最新（钉住的 `dsh-ppt-master` `6.1.0` 不变）；`THIRD_PARTY_NOTICES.md` 按新依赖图再生。
- 来源溯源：`nonead-dsh-desktop/upstream-reference.json` 更新至 `361c7c02` / `0.4.1-alpha.2` 基线。
- 版本同步：`nonead-dsh-desktop` 与 `dsh-plugin-desktop-beta` 同步升级到 `4.1.2`；README、更新日志与九语用户手册同步更新。

## 4.1.1 — 2027-01-01

4.0.3 之后的内核升级发布：内核升级到 DSH 0.4.1-alpha.1、24 个桌面补丁全部重定基、预装插件重定基至 21 个、安装向导与 Profile 默认开启项落地（会话搜索、聊天模式、传统模式）、AA 桥按新内核 peers 重新 staging、vendor 保留窗口移动；新增「应用更新静默预下载」能力。无其他新界面功能。

- 内核升级：运行时升到 DSH `0.4.1-alpha.1`（上游 `c66d0951`，official profile 共 452 个 tarball，较 rc.2 新增 `dsh-shell-local` 等 3 个包——shell 执行器层级拆分出独立包），`upstream.json` 两通道同步 pin；`vendor/dsh-runtime/0.4.1-alpha.1` 入库，根 `resolutions` 与两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖族随之重写。harness 源码树经 Git blob SHA 全量核对（27228 个文件，0 缺失 0 差异），清除 11 个旧批次遗留孤儿文件，并以 clean 重建修复了陈旧 rc.2 构建产物导致的增量编译假错。
- 补丁重定基：24 个桌面补丁全部移植到 `0.4.1-alpha.1` 并逐一通过应用校验——16 个干净移植；`dsh-web-frontend` 与 `dsh` 随上游 chunk 改名移植（index-B4LutSwI → index-v44a7eEM、bin/profile-boot 新 chunk 名）；5 个压缩单行 bundle（plugin-manager、primitives、settings-account、settings-general、sidebar）以行内收窄与分块三方合并移植，settings-account 同时保留上游版本串改动与桌面 `DSH_CLIENT_VERSION` 覆盖层及 onboarding 槽位注册；util-file-operations 两处 hunk 干净移植，publish 调用点 hunk 被上游重构吸收，余下 BigInt mode 位点以 `modeBits` 等价替换收口。
- 保留窗口移动：退役 `0.3.0-rc.5` 运行时目录与 27 个补丁；`0.4.0-rc.2`、`0.4.0-rc.1`、`0.4.0-alpha.1` 作为 N=3 历史窗口保留。
- 桌面工作区适配：两个工作区补充 `@deepseek-ai/dsh-shell-local` peer 依赖（执行器层级拆分后 `SandboxPwshExecutor` 基类链所需）；`nonead-dsh-desktop/upstream-reference.json` 的 36 个来源摘要按新树重算；PLAN.md 参考版本同步。
- 预装插件重定基（21 个）：12-31 刷新轮先把 4 个插件提升到 npm 最新——`task-board` `0.4.45`、`agency-agents` `1.6.7`、`archive-manager` `1.12.4`、`client-auto-continue` `0.24.3`；随后 `0d19c8bd` 移除 8 个预装插件——`dsh-client-auto-continue`、`dsh-excel-chat`、`dsh-find-plugins`、`dsh-github-skills`、`dsh-prime-memory`、`dsh-skill-harbor`、`@linxin666/dsh-client-ui-git-graph`、`@linxin666/dsh-client-ui-task-board`，`plugin/` 归档减到 20 个；收尾整备再更新 5 个——`dsh-genui` `0.3.7` 由 `@changfenhuang/dsh-genui` `0.23.2` 取代，`dsh-config-manager` `0.21.0`、`dsh-context` `0.103.0`、`dsh-cost-meter` `1.9.152`、`@michengai/dsh-archive-manager` `1.12.5`，并新增 `@furongjun1999/dsh-memory` `0.12.1`（灵枢认知图），共 21 个；`dsh-ppt-master` 仍钉住本地维护的 `6.1.0`；兼容运行时段表新增 `0.4.1-alpha.1`，manifest 与 integrity 随之重建。
- 随包市场：`dshmarket` `1.88.11` → `1.89.4`（两个桌面工作区同步）；`.yarn/patches/dshmarket-desktop.patch` 重定基，`THIRD_PARTY_NOTICES.md` 随之同步；`dsh-community-market` 的 `ajv` 依赖 `^8.20.0` → `^8.21.0`。
- 向导与 Profile 默认开启项：完成首次设置向导会把 `@deepseek-ai/dsh-experimental-session-search` 追加进实验插件包清单（`ONBOARDING_EXPERIMENTAL_BUNDLES` 第 14 项）并写入 profile bundles——插件页「实验性」分组的「会话搜索」默认开启，其依赖已随 `0.4.1-alpha.1` 内核内置；新建 Profile 另经用户补丁行覆盖默认开启「聊天模式」（`ui-agent-preset` 行、`@deepseek-ai/dsh-client-ui-agent-preset` 模块）与「传统模式」（`agent-preset-registry` 行、`@deepseek-ai/dsh-agent-preset-registry` 模块），与既有「自动电脑操作」默认同一机制。
- AA 桥接：`dsh-bridge-next` 仍钉住 Agents Anywhere v3.0.1（commit `ad2a9272`），按 `0.4.1-alpha.1` 内核 peers 重新 staging 为 `2.2.0-desktop.cad2a92726e35.reee905de`；`dsh-agent-bridge` `1.2.1` 保持不变。
- 应用更新静默预下载：设置 → 桌面设置 → 应用更新中，只要检查（启动、每 6 小时后台、托盘或手动）发现新版本就自动开始下载安装包，无需先点「下载更新」；下载走服务器断点续传——中断或退出应用后，保留的 partial 文件让下一次下载从断点继续；下载并校验完成后卡片停在「安装并重启」，等用户点击才进入升级流程。跳过版本、发行说明与安装失败重试行为不变。
- Node 运行时：主运行时 `24.22.3` → `24.24.0`——六平台运行时 SHA（harness 锁、打包门禁、CI 矩阵、`setup-dsh` action）、两壳 engines 与全部捆绑运行时同步重打包并复验。
- 侧边栏底部换行：footer 动作区（费用 / 会话与工作区 / 已归档 / MCP 连接器 / 市场 / 设置）由横向滚动改为 `flex-wrap` 自动换行，窄侧边栏下条目折成多行仍可直接点击；同时修复 office skill provider 双重注册导致的 dev 启动致命错误；底部另加空行守卫——launcher 外边距归零、空成本行折叠，侧边栏底部不再出现空白行。
- 更新误报修复：4.0.2→4.0.3 升级时四段 ProductVersion（如 `4.0.3.0`）与三段版本号比较而误报「更新未完成，请重试」；比较前裁剪并复验签名与 SHA，静默下载与安装走通。
- 桌面设置核查：设置 → 桌面设置 的每项功能（浏览器打开、局域网 HTTPS、窗口模式与材质、标题栏动作、版本/重启、开发者工具、槽位注册）对照实现与 27+10 条 spec 及实机 CDP 走查核实；零代码修复。
- Cordis 迁移：两壳 49 处弃用 `ctx.plugin(` 调用点迁至 `ctx.use`（cordis `4.3.1-alpha.1`）；Fiber 生命周期与 `ctx.serial()/bail()` 契约核实，原生模块（node-pty、better-sqlite3、cua helper）在 Node 24.24.0 上复确认。
- 版本同步：`nonead-dsh-desktop` 与 `dsh-plugin-desktop-beta` 同步升级到 `4.1.1`；README、更新日志与九语用户手册同步更新。

## 4.0.3 — 2026-12-30

4.0.2 之后的内核升级发布：内核升级到 DSH 0.4.0-rc.2、AA 桥按新内核 peers 重新 staging、预装插件 12-30 刷新轮落地、vendor 保留窗口移动。无新界面功能。

- 内核升级：运行时升到 DSH `0.4.0-rc.2`（上游 `29eacede`，`dist/npm` 449 个 tarball），24 个桌面补丁全部重定基到 rc.2 并通过校验——其中 3 个单行压缩 bundle（settings-account、settings-general、sidebar）以字符级三方合并移植，`dsh-web-frontend` 补丁随上游 chunk 改名（index-BhM5BQUM → index-B4LutSwI）移植；`vendor/dsh-runtime/0.4.0-rc.2` 入库，保留窗口退役 `0.3.0-rc.4` 运行时目录与补丁组。
- AA 桥接：`dsh-bridge-next` 仍钉住 Agents Anywhere v3.0.1（commit `ad2a9272`），按 `0.4.0-rc.2` 内核 peers 重新 staging 为 `2.2.0-desktop.cad2a92726e35.r376cbd87`；`dsh-agent-bridge` `1.2.1`（npm 最新，内置 AA v3 连接器）保持不变。
- 预装插件（12-30 刷新轮）：16 个插件提升到 npm 最新——`task-board` `0.4.43`, `agency-agents` `1.6.6`, `archive-manager` `1.12.3`, `code-review` `1.0.27`, `config-manager` `0.20.0`, `dsh-context` `0.101.3`, `cost-meter` `1.9.143`, `excel-chat` `0.48.1`, `ffmpeg` `0.7.26`, `find-plugins` `0.3.2`, `hyperframes` `0.15.5`, `mcp-connector` `0.2.137`, `prime-memory` `0.38.0`, `remotion` `0.15.0`, `session-manager` `0.8.7`, `skill-harbor` `0.9.102`；`plugin/` 共 28 个归档，全部通过 rc.2 兼容扫描（engines/peers 均容纳 `0.4.0-rc.2`，兼容表新增该运行时）。
- 安装包：Windows x64 与 ARM64 的 single-file NSIS 安装包按 `4.0.3` 重建；安装/卸载前关闭运行中的程序、八语言「关不掉程序」提示、跟随 Windows 显示语言、默认安装目录沿用及 app-icon.png logo 行为保持不变。
- 版本同步：`nonead-dsh-desktop` 与 `dsh-plugin-desktop-beta` 同步升级到 `4.0.3`；README、更新日志与九语用户手册同步更新。

## 4.0.2 — 2026-12-28

4.0.1 之后的维护与质量发布：内核升级到 DSH 0.4.0-rc.1、AA 桥适配 Agents Anywhere 3.0.1、三轮预装插件刷新落地、全项目审查整改、CI 与门禁加固、锁文件跨平台修复。无新界面功能。

- 预装插件：12-26 刷新轮的 7 个插件归档进入随包集合——`task-board` `0.4.36`、`archive-manager` `1.12.0`、`config-manager` `0.18.0`、`dsh-context` `0.100.1`、`dsh-genui` `0.3.7`、`hyperframes` `0.15.1`、`mcp-connector` `0.2.135`；`dsh-session-manager` `0.8.4`（会话与工作区管理）加入随包插件，`plugin/` 下共 28 个归档。
- 审查整改：四批审计发现闭环——vendor 保留窗口清理（退役 `0.3.0-rc.1` 运行时归档）、脚本临时目录与存在性守卫收敛、非空断言改显式守卫、skin 工具链 `file:` 依赖锁跨平台哈希修复、win-arm64 打包门禁与 stable CI 接线。
- 结构与门禁：`nonead-dsh-desktop` 主入口拆分为独立模块并加漂移审查基线；pre-commit 钩子钉住跟踪脚本、`core.hooksPath` 接线 `.githooks`、远端白名单与卫生检查；`check:ci` 门禁链覆盖双语文档、架构门禁、插件归档、vendor 运行时、inspector 兼容、图标与布局。
- 锁文件：`yarn.lock` 全库 LF 规范化，消除 Windows/Linux 安装哈希漂移。
- 版本同步：`nonead-dsh-desktop` 与 `dsh-plugin-desktop-beta` 同步升级到 `4.0.2`；README、更新日志与九语用户手册同步更新。
- 内核升级：运行时升到 DSH `0.4.0-rc.1`（上游 `a27af8b2`，`dist/npm` 449 个 tarball），24 个桌面补丁全部重定基并通过校验；`vendor/dsh-runtime/0.4.0-rc.1` 入库，保留窗口退役 `0.3.0-rc.3` 运行时目录与补丁组。
- AA 桥接：`dsh-bridge-next` 按 Agents Anywhere 3.0.1 源码树的 `_deprecated/v2` 快照重建，适配 `0.4.0-rc.1` 内核，支持 Agents Anywhere 3.0.1 及以上版本；`dsh-agent-bridge` `1.2.1`（npm 最新，内置 AA v3 连接器）原样入库，peers 已接受 rc.1。
- 预装插件（12-27 刷新轮）：12 个插件提升版本——`task-board` `0.4.41`、`code-review` `1.0.26`、`config-manager` `0.19.1`、`cost-meter` `1.9.131`、`prompt-rewind` `0.7.0`、`ursim` `0.4.3`、`session-manager` `0.8.5`、`mcp-connector` `0.2.136`、`hyperframes` `0.15.3`、`agency-agents` `1.6.5`、`archive-manager` `1.12.2`、`superpower` `8.2.0`；`excel-chat` `0.47.2`、`find-plugins` `0.3.1`、`prime-memory` `0.37.0`、`skill-harbor` `0.9.101` 完成兼容重写；`plugin/` 共 28 个归档，全部通过 rc.1 兼容扫描。
- 预装插件（12-28 刷新轮）：6 个插件提升到 npm 最新——`dsh-better-sidebar` `0.37.0`（新增内置图片像素查看器）、`dsh-config-manager` `0.19.3`、`dsh-context` `0.101.1`、`dsh-cost-meter` `1.9.136`（自定义额度服务商与快捷接入模型）、`dsh-excel-chat` `0.48.0`（新增 ReSheet 截图复活）、`dsh-prime-memory` `0.37.1`；`plugin/` 共 28 个归档，全部通过 rc.1 兼容扫描。

- 侧边栏底部：底部动作按钮（费用、MCP 连接器、会话与工作区配对、市场、设置）不再因横向溢出被挤出窗口——紧凑入口共用首行，会话/工作区配对独占一行并排。
- Inspector：修复内置检查器插件卡片启动时报 “globalThis.fetch is an accessor” 且捕获不生效的问题——fetch 属性改经访问器观察，停止时恢复原描述符。

## 4.0.1 — 2026-12-24

本次是一次内核升级与新核心适配发布：

- 运行时：DSH 升级到 `0.4.0-alpha.1`（上游 `e018ed8b99eca2bef24dcd5299146e4e9ab002c4`），预置运行时收录 442 个包；两个桌面工作区的依赖、`upstream.json` 与补丁锁定同步到新版本。
- 补丁与界面：桌面补丁重定基到 `0.4.0-alpha.1`；账号引导、插件管理隐藏项、目录浏览与共享基础组件适配新版官方槽位，保留首次引导、预装插件页和远程控制能力。
- 插件与组件：`plugin/` 下的预装插件、随包市场、桌面 Beta 插件与 Agents Anywhere 桥保持最新兼容版本；首次引导的「预装插件」页继续安装全部 28 个随包插件。
- 校验与版本：根工作区类型检查与全部测试通过；两个桌面工作区同步升级到 `4.0.1`，README、更新日志与八语言用户手册同步更新。
- 桌面引导：打包版本的原生首次引导改由文档 Portal 渲染，账号引导扩展不再出现空白界面；完成设置后可正常进入应用。
- 预装插件刷新：`plugin/` 下 28 个预装插件全部更新到 npm 最新兼容版本，本周期分两轮：首轮（12-25）刷新 `task-board` `0.4.35`、`mcp-connector` `0.2.134`、`prompt-rewind` `0.6.11`、`archive-manager` `1.11.1`、`dsh-client-auto-continue` `0.24.2`、`dsh-context` `0.100.0`、`cost-meter` `1.9.126`、`dsh-prime-memory` `0.37.0`、`ursim` `0.4.1`；12-26 再刷新 `task-board` `0.4.36`、`archive-manager` `1.12.0`、`config-manager` `0.18.0`、`dsh-context` `0.100.1`、`dsh-genui` `0.3.7`、`hyperframes` `0.15.1`、`mcp-connector` `0.2.135`；`plugin.manifest.json` 与 `plugin.integrity.json` 随之重建。compat 补丁表随新版本迁移：`dsh-prime-memory` 键在 `0.37.0` 上重新应用 `0.4.0-alpha.1` 范围补丁，`dsh-client-auto-continue`、`dsh-nonead-ursim`、`dsh-config-manager` 与 `dsh-genui` 键因新版本原生覆盖而退役，`dsh-hyperframes` 的 registerUpdates 补丁重打到 `0.15.1`；`scripts/patch-plugin-compat.mjs` 收尾改为对账全部归档的 sha512 摘要，补丁重写归档后 `integrity.json` 不再滞后；新增 `scripts/plugin-archive-path.mjs` 校验插件归档文件名与插件目录一致。12-26 另新增预装插件 `dsh-session-manager` `0.8.4`（会话与工作区管理：按工作区分组会话、检查缺失标题的异常会话、跨工作区移动、归档、删除、收藏、待回看、优先级、标签与备注，还能批量更换模型、设置思考等级并迁移 Agent 预设）。
- 插件市场：随包市场 `dshmarket` 升级到 `1.88.11`；新增 `dsh-market-upgrade` 机制，Profile 内已安装的官方市场升级到与随包 Desktop 兼容的版本；asar 安装场景的迁移复制修复，打包 `app.asar` 下首次启动的市场迁移探针通过。
- 审查加固：预装插件安装流程、Profile 默认值与补丁、update-installer 与 update-transport 的可靠性修复；`verify:fuses` 纳入 x64/arm64 双架构打包门禁。

## 3.0.9 — 2026-12-24

本次是一次内核升级、预装插件更新与安装向导适配的发布：

- 运行时：DSH 升级到 `0.3.0-rc.5`（上游 `42235f1263a2e7bd2e07617d27f498dcbb77a261`），预置运行时收录 444 个包；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖、`upstream.json`、`nonead-dsh-desktop/upstream-reference.json` 与根 `resolutions` 同步到该版本，随包市场 `dshmarket` 升级到 `1.88.8`。
- 补丁：27 个桌面定制补丁全部重定基到 `@0.3.0-rc.5` 并通过正向应用校验。
- 预装插件：仓库继续随附 `plugin/` 下的 27 个桌面预装插件及其清单、完整性锁定、更新和兼容适配脚本；全部插件更新到各自最新版本，并在 rc.5 上逐个完成真实安装验证。应用与安装包继续随附这些第三方插件，首次引导保留「预装插件」页；可选的 Agents Anywhere 连接桥保持不变。
- 内置组件：随包市场 `dsh-community-market` 与桌面 Beta 插件 `dsh-plugin-desktop-beta` 继续面向 rc.5 构建并提供；应用、安装包与首次引导同时提供最新预装插件和运行时自带的官方组件。
- Agents Anywhere：桥按 rc.5 的 peers 重建为 `2.2.0-desktop.caa12e7a2c181.r3b1ce87d`；稳定端与 Beta 端携带同一桥。内置的可选连接器 `@agents-anywhere/dsh-agent-bridge` 保持 `1.2.1`。
- 桌面界面：不再显示右下角“NodeJS诊断与Host CPU 采样”悬浮入口，避免遮挡内容；底层诊断能力保留。
- 首次引导：Desktop 六步设置向导包含欢迎、插件市场、自动电脑操作、预装插件、远程控制与恢复模式。界面文案覆盖简体中文、英语、日语、西班牙语、法语、德语、俄语和巴西葡萄牙语，并跟随安装器语言。「预装插件」页就地安装随包的 27 个插件，显示真实安装进度、逐插件本地化介绍与跳过提示；点「跳过」不安装并直接进入恢复模式，「自动电脑操作」页介绍内核自带的 Computer Use 能力。完成或跳过引导后启动 Host，并由官方账号引导接管。保留的远程控制、恢复模式以及八语言行为不变。
- Windows 安装与卸载：继续提供 x64 与 ARM64 两个平台的 single-file NSIS 安装包（stable 版本），安装包与卸载程序使用 app-icon.png 作为 logo。全新安装默认进入 `C:\Program Files\Nonead DSH Desktop`，已有安装则沿用原目录；安装前、反安装前都会主动关闭运行中的 Nonead DSH Desktop。若程序未能关闭，安装与卸载分别显示八种语言的本地化提示，不再只弹硬编码中文。安装器语言默认跟随 Windows 显示语言，无法判定时才弹出选择框。
- 文档与版本：两个桌面工作区版本同步升级到 3.0.9，README、更新日志、文档与用户手册同步更新。

## 3.0.7 — 2026-12-22

一次围绕首次引导、远程控制与完成页的体验更新：

- 首次引导：改为六步向导——欢迎、插件市场、自动电脑操作、预装插件、远程控制、恢复模式。各步骤配有插图与更清晰的说明；完整界面文案覆盖中、英、日、西、法、德、俄、葡八种语言并跟随安装器语言，长文案下「下一步」也不会与「上一步」重叠。
- 远程控制：新增独立的向导页。全新 Profile 默认不启用可选插件 `@agents-anywhere/dsh-agent-bridge`（内置 AA 3.0 连接器）；在向导页打开开关（或之后在官方「插件」页启用）即按普通插件管理启用，要求 Agents Anywhere 3.0.1 或更高版本，关闭开关会一并停用。曾启用旧 `@agents-anywhere/dsh-bridge-next` 的 Profile 会迁移到新桥并保留启用状态，其他旧 Profile 不强制启用；桌面设置仍不另设远程控制栏目。
- 预装插件：随包插件更新为 27 个，新增 `dsh-genui` 0.3.6、`dsh-hyperframes` 0.15.0、`dsh-skill-harbor` 0.9.101，移除 `@michengai/dsh-skills-manager`，并更新任务看板、专家库、工程技能包、配置管理、上下文洞察、MCP 连接器与分层记忆等插件。预装插件页在向导内就地安装并显示真实进度与逐插件本地化介绍；点「跳过」不会安装并直接进入恢复模式，底部提示会指引想自行安装的用户点击「跳过」后到插件市场挑选。
- 完成页与桌面设置：完成或跳过向导后展示新版「桌面设置已完成」页，保留访问 NONEAD、开始求索与获取 DeepSeek API Key 的指引，下方新增「协作流程／使用诀窍」双板块轮播：协作流程 8 秒、使用诀窍 10 秒自动切换，悬停暂停，可手动切换或暂停；系统启用减少动态效果时不自动轮播并停用动画。桌面设置采用更统一的圆角卡片与控件样式，并修复语言切换时的重复过渡。
- 安装包与文档：Windows x64 与 ARM64 安装包重建为 3.0.7，运行时保持 DSH `0.3.0-rc.4`。安装器语言继续同步到桌面界面；启动时清理旧版前端缓存并禁止缓存响应，避免升级后沿用旧版界面。九种语言的 README、用户手册、用户指南与发布说明已同步本版本。

## 3.0.5 — 2026-12-18

一次内核跟进发布，桌面外壳与随包组件同步到 rc.4：

- 运行时：DSH 升级到 `0.3.0-rc.4`（上游 `22a53e17f6b4c38096bfa655da76c46f2f9887b3`），预置运行时收录 444 个包；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖、`upstream-reference.json` 与根 resolutions 同步到该版本。
- 补丁：26 个桌面定制补丁全部重定基到 `@0.3.0-rc.4` 并通过正向应用校验。
- 预装插件：更新 5 个预装插件到最新版本（`dsh-client-auto-continue` 0.24.1、`linxin666-dsh-client-ui-task-board` 0.4.31、`michengai-dsh-agency-agents` 1.6.0、`michengai-dsh-archive-manager` 1.10.3、`michengai-dsh-code-review` 1.0.23），`plugin/` 共 25 个插件均通过 rc.4 兼容性校验。
- Agents Anywhere：桥按 rc.4 的 peers 重建为 `2.2.0-desktop.caa12e7a2c181.rc8cd0f3c`；稳定端携带同一桥。
- 安装包：NSIS x64/arm64 stable 重新打包，继续在安装/卸载前关闭运行的桌面程序，八语言界面与提示文案、安装目录沿用及 logo 行为保持不变。

## 3.0.3 — 2026-12-17

一次内核跟进发布，桌面外壳与随包组件同步到 rc.3：

- 运行时：DSH 升级到 `0.3.0-rc.3`（上游 `181d6850adc0aee018af2e4d66def7f42f23e3be`），预置运行时收录 444 个包；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖、`upstream-reference.json` 与根 resolutions 同步到该版本。
- 工具链：`@deepseek-ai/cordis` 升到 4.2.1、`@deepseek-ai/schemastery` 升到 3.20.1，cordis 插件家族（`-loader`、`-include`、`-group`、`-timer`）升到 1.2.1 / 1.3.1，tarball 仍由 `vendor/cordis/` 提供并逐个校验 integrity。
- 补丁：26 个桌面定制补丁全部重定基到 `@0.3.0-rc.3` 并通过正向应用校验；其中 25 个脚本化重放，1 个按新产物手工端口（插件管理器的 `renderComponents` 参数与 rc.3 新增的插槽声明）。
- 随包市场：`dshmarket` 升到 1.88.3，桌面补丁沿用并通过。
- 预装插件：`plugin/` 中的 25 个预装插件（含 URSim 仿真插件）全部刷新到最新版本，并在 `0.3.0-rc.3` 上完成适配验证。
- 向导默认设置：完成首次设置向导后，自动将「设置 → 费用 → 显示」的侧栏布局设为「图标」，并默认开启 13 个实验性插件：语音输入、自定义插件索引、自动授权审查、变更请求与工作树、连接器、开发者工具、时间线、持久终端、思考过程机器翻译、随对话更新的标题、DSH 徽章技能、Office 只读预览、会话续跑。
- 首次设置向导：在 Computer Use 与恢复模式之间恢复「预装插件」页（共 6 步）。该页就地安装全部随包插件，显示安装进度与本地化的逐插件介绍；点击跳过则不安装并直接进入恢复模式。插件市场页标题文案同步更新。账号完成页的次要按钮文案改为「开始求索」。
- Agents Anywhere：桥按 rc.3 的 peers 重建为 `2.2.0-desktop.caa12e7a2c181.r943e2da9`；稳定端携带同一桥；远程控制弹窗删除“加入内测交流群”和“去 GitHub 点 Star”按钮并重新美化样式。
- Agents Anywhere（后续）：桌面同时集成可选的 `@agents-anywhere/dsh-agent-bridge` 1.2.1；旧桥 Profile 加载时会自动补挂新桥；首次引导完成时静默写入 `dshmarket` 与 `ui-cua` 的默认启用配置。
- 修复：修复插件页空白并补充客户端别名回归检查；修复安装包中自动电脑操作辅助程序配置未解包的问题；打包排除 Claude Agent SDK 平台二进制并补齐 MCP SDK peer 依赖。
- Computer Use：rc.3 内核自带 CUA（由 web-app 的 `cua.patch.yml` 引入），桌面不再注入 `@deepseek-ai/dsh-cua-bundle` 或保存 `computerUseEnabled`，旧 Profile 中的相关条目在加载时自动清理；设置向导的自动电脑操作页改为纯介绍，不含启用开关。
- 插件市场与首次引导：删除桌面端的市场切换控件；向导插件市场页只介绍 `dshmarket`，不再提供“启用/暂不开启”按钮；“访问 NONEAD”按 8 种界面语言打开对应的 `open-source[_xx].html` 页面；全部向导文案支持 8 种语言。
- 桌面设置：页面标题改为“Nonead DSH Desktop 设置”，远程控制开关移至“桌面设置”页。
- 安装包：安装/卸载前按进程名关闭运行中的程序（32 位检测可识别 64 位 Electron 进程），修正卸载器因 `Un.exe` 名称跳过关闭的分支，`taskkill` 兜底去掉不会展开的 `%USERNAME%` 过滤；“关不掉程序”的 4 个提示键补齐 8 种语言（无前缀键回退英语）；语言选择按 Windows 主语言 ID 匹配 8 种语言，并在 UAC 内层与卸载器继承，判定不出时才弹选择框（静默安装/卸载回退英语）。

## 3.0.2 — 2026-12-14

一次内核大版本跟进发布，桌面外壳与随包组件同步到 rc.1：

- 运行时：DSH 升级到 `0.3.0-rc.1`（上游 `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`），预置运行时收录 445 个包；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖、`upstream-reference.json` 与根 resolutions 同步到该版本。
- 工具链：`@deepseek-ai/cordis` 升到 4.2.0、`@deepseek-ai/schemastery` 升到 3.20.0，cordis 插件家族（`-loader`、`-include`、`-group`、`-timer`）升到 1.2.0 / 1.3.0 稳定版，tarball 由 `vendor/cordis/` 提供并逐个校验 integrity，不再需要 alpha 选择器。
- 补丁：25 个桌面定制补丁全部重定基到 `@0.3.0-rc.1` 并通过正向应用校验；其中 23 个脚本化重放，2 个按新产物手工端口（宽表滚动条常显规则、inspector 的 chunk 重挂）。
- 随包市场：`dshmarket` 升到 1.88.1，补丁补回「把宿主内置的市场版本交给更新检查」的调用点，空 Profile 与未装市场的 Profile 都能看到市场更新。
- Agents Anywhere：桥按 rc.1 的 peers 重建为 `2.2.0-desktop.caa12e7a2c181.r0c34cb43`。
- Computer Use：桌面不再自带 CUA driver，改为内核的 Profile 开关（`@deepseek-ai/dsh-cua-bundle`，Windows 走 `dsh-cua-windows`、macOS 走 `dsh-cua-macos`）；桌面只负责在 `dsh.profile.bundles` 里增删这一项，用户自己的 `cordis.patch.yml` 不参与。

## 2.3.8 — 2026-12-06

一次内核跟进发布，桌面外壳与随包组件同步到新内核：

- 运行时：DSH 升级到 `0.2.3-alpha.4`，上游 pin 改为 `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`，预置运行时收录 436 个包（新增 16 个、退役 0 个）；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖、`upstream-reference.json` 与根 resolutions 同步到该版本。
- 构建：25 个桌面定制补丁重定基到 `@0.2.3-alpha.4`，逐条对官方产物通过正向应用校验；`sync-vendored-runtime --write` 对 stable 与 beta 两个通道各校验 436 个包通过。插件列表的隐藏与概览插槽、目录选择的「使用 Windows 选择文件夹」按钮都按新内核的插槽与 `labels` 接口重放。
- 工具链：`@deepseek-ai/cordis` 升到 4.2.0-alpha.3、`@deepseek-ai/schemastery` 升到 3.20.0-alpha.3、`@deepseek-ai/cordis-plugin-loader`/`-include`/`-group` 升到 1.2.0-alpha.3，与 `cosmokit` 1.10.0-alpha.3 一起对齐内核声明的区间；并消除 `node_modules` 里同一包 alpha.2 与 alpha.3 并存造成的两份 `Context` 类型（此前会让打包前的类型检查失败）。cordis 家族的 tarball 由 `vendor/cordis/` 提供，逐个校验 integrity。
- 随包组件：`dshmarket` 升到 1.86.1，桌面补丁迁到新的清单上下文（15 个 hunk / 4 个文件），`market:check` 通过；AA 手机远控桥按 alpha.4 的 peer 重建为 `2.2.0-desktop.caa12e7a2c181.r19879698`。
- 内核接口：随包集合新增 `dsh-remote-config`、`dsh-session-store`、`dsh-session-data`、`dsh-session-data-persisted`、`dsh-session-auto-resume`、`dsh-tool-environment`、`dsh-fs-env`、`dsh-util-bwrap`、`dsh-util-file-operations`、`dsh-client-ui-react`、`dsh-client-ui-environment`、`dsh-client-ui-im-connector`、`dsh-im-connector`、`dsh-im-connector-lark`、`dsh-im-connector-qq`、`dsh-im-telegram-store` 共 16 个包。
- 安装包：Windows x64 与 arm64 的 NSIS 单文件安装包按新运行时重打，八语种界面、跟随 Windows 显示语言、安装与卸载前关闭运行中的程序、升级沿用原安装目录等行为保持不变。
- 修复：安装后新建会话时 Agent 预设报 `agent-preset/invalid`、无法使用的问题。根因是运行时闭包里同一个包存在两份逐字节相同的副本（`@deepseek-ai/dsh-agent-preset` 同时被提升到 `node_modules/@deepseek-ai/` 与嵌在 `@deepseek-ai/dsh/node_modules/@deepseek-ai/` 下），预设的技能文件系统解析到归档内的副本，而归档视图的 `stat` 只能返回普通数字，校验随即失败。打包闭包改为按内容摘要去重（嵌入副本与提升副本逐字节相同时复用后者），归档视图下把归档内路径镜像到 `app.asar.unpacked` 的物理文件；随包文件清单由 47,487 条降到 36,905 条，安装包体积相应减小。

## 2.3.6 — 2026-11-30

一次内核跟进发布，桌面外壳与随包组件同步到新内核：

- 运行时：DSH 升级到 `0.2.3-alpha.3`，上游 pin 改为 `841f76d3c51966375ebed9b25512ebce4ac02079`，预置运行时重新打包为 420 个包（新增 25 个、退役 3 个）；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖同步 pin 到该版本。
- 构建：24 个桌面定制补丁逐行重定基到 `@0.2.3-alpha.3`，并逐条通过正向应用与反向校验；客户端产物继续保留多行。
- 工具链：`@deepseek-ai/cordis` 4.2.0-alpha.2、`@deepseek-ai/schemastery` 3.20.0-alpha.2 与 `cosmokit` 1.10.0-alpha.2 对齐内核声明的 peer 范围；`dsh-community-fabric` 的 Node.js 下限统一为 `>=24.22.3`。
- 随包组件：`dshmarket` 升到 1.85.1，桌面补丁迁到新的清单上下文——宿主在检查期间填入代理或区域偏好不再改变更新身份；AA 手机远控桥按 alpha.3 的 peer 重建为 `2.2.0-desktop.caa12e7a2c181.ra5308528`。
- 内核接口：两个桌面工作区接入新内核的 IM、文档处理、朗读与语音合成、SSH 环境、共享纹理与原生/PTC 工具注册表等包，退役 `dsh-tool-executor-*` 与 `dsh-tool-office`；桌面 Host 进程对新出现的共享纹理 IPC 请求回复明确的「不可用」，不再按未知 IPC 失败。
- 安装包：Windows x64 与 arm64 的 NSIS 单文件安装包按新运行时重打，八语种界面、跟随 Windows 显示语言、安装与卸载前关闭运行中的程序、升级沿用原安装目录等行为保持不变。
- 修复：桌面 Host 启动超过 60 秒不再直接判定失败并进入恢复模式。看门狗改为按「有没有在说话」判断：启动期间仍在上报的进程允许继续（硬上限 300 秒），60 秒只记录为慢启动（`host.start.slow`）；达到 60 秒后出现连续 90 秒完全无输出才判定卡住，子进程退出或报错仍然立即失败。
- 修复：窗口在睡眠唤醒或长时间闲置后只画出界面框架、内容区全白时，现在会检测绘制面并原地重绘恢复；重绘无效才重载一次，仍空白则上报并可由恢复模式接手。
- 修复：桌面 Host 的平台登录监视器把缺失的 `attempt` 视为空值，不再因读取 `phase` 抛出 `TypeError` 而停止监视。
- **向导** 删除「内置插件」安装页，设置向导恢复为 5 步（欢迎、插件市场、远程控制、Computer Use、恢复模式）；完成向导后不再自动安装随包插件，也不再出现「部分内置插件未安装」的提示。
- **安装包** 移除随包插件目录 `plugin/` 与它的预装机制（向导读取的插件清单、安装进度回传、三平台 `extraResources` 映射），安装包不再携带任何插件副本；插件统一从插件市场安装。
- **维护** 移除 `plugins:update`、`build-plugin-manifest`、`check-plugin-updates`、`plugin-pins` 四个仓库脚本，`check:layout` 不再校验插件清单，`plugin/*.tgz` 的历史文件随之从仓库删除。

- **向导** 设置向导重新 portal 到 body 并带上 `data-desktop-onboarding-surface` 标记，`#root` 隐藏期间向导仍然可见，首次安装不再只剩深色空屏。
- **首帧** 主窗口创建即绘制 `#0f1115` 深色底，加载期显示品牌启动页（NONEAD DEEPSEEK HARNESS + 进度条），任何时候都不再是白屏。
- **上报** 引导脚本最早注册 `error` / `unhandledrejection`，应用挂载前经桌面桥接上报主进程并打开恢复助手，引导崩溃不再静默。
- **诊断** 启动期限 120 秒、每秒 `boot-trace` 采样、引导期 console 全部入日志；窗口隐藏 `#root` 且没有可见向导时记录 `onboarding-surface-hidden` 并自愈一次。
- 修复：界面资源缺失或损坏时显示深色失败页并提示重装，而不是系统白页；Windows 10 关闭 GPU 合成、窗口被遮挡时仍持续绘制，配合首帧深色底彻底消除启动白屏；启动页文案跟随界面语言。

## 2.3.4 — 2026-11-26

一次内核跟进发布，桌面外壳与随包组件同步到新内核：

- 运行时：DSH 升级到 `0.2.3-alpha.2`，上游 pin 改为 `4b399c39a6d1479cd84ca591b4d7c88e24d38a96`，预置运行时重新打包为 398 个包；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖同步 pin 到该版本。
- 构建：客户端产物改为保留多行（关闭上游的空白压缩），24 个桌面定制补丁因此可以继续逐行重定基到 `@0.2.3-alpha.2`，并逐条通过正向应用与反向校验。
- 环境：Node.js 要求提高到 `>=24.22.3`（内核声明的下限），`@deepseek-ai/cordis` 4.2.0-alpha.1 与 `@deepseek-ai/schemastery` 3.20.0-alpha.1 对齐内核声明的 peer 范围。
- 随包组件：`dshmarket` 升到 1.84.1（桌面补丁在 1.84.1 上重放通过），AA 手机远控桥按 alpha.2 的 peer 重建为 `r7d47d227`。
- 安装包：Windows x64 与 arm64 的 NSIS 单文件安装包按新运行时重打，安装界面语言、关闭正在运行的程序、升级沿用原安装目录等行为与 2.3.2 一致。

## 2.3.2 — 2026-11-24

一次跨度较大的内核升级发布：

- 运行时：DSH 升级到 `0.2.3-alpha.1`，上游 pin 改为 `d98f5d68519215da48f3002da2cb9c9d2068d81d`，预置运行时重新打包为 398 个包；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖同步 pin 到该版本，cordis 家族跟进上游的 `next` 线（`@deepseek-ai/cordis` 4.2.0-alpha.1，loader/group/include 1.2.0-alpha.1，timer 1.3.0-alpha.1）。
- 桌面定制：24 个构建产物补丁全部重定基到 `@0.2.3-alpha.1` 并逐条复核；新增 `dsh-host-authentication-token` 补丁，把进程级启动令牌导出给桌面外壳，`dsh-host-open-in-app` 的补丁点已被上游采纳因而不再需要补丁。
- 桌面外壳：改用新内核的 IPC 凭据交接——Host 先上报 `starting` 与运行标识，父进程经 IPC 交付会话密钥，浏览器地址仍由 `webserver/entry-url` 派生的带令牌链接提供；HTTP 授权改成内核声明的路由策略，桌面浏览器门保留原有 403 文案。
- 随包市场：`dshmarket` 由 1.73.21 升到 1.80.1，桌面补丁按新产物重定基；随包市场改用 `settings.section` 注册设置页。
- 兼容性：随包的 AA 桥按同一上游提交以 `0.2.3-alpha.1` peers 重建（`2.2.0-desktop.caa12e7a2c181.r46c6025b`）；补齐 `dsh-deepseek-auth`、`dsh-client-config`、`dsh-client-script-realm`、`dsh-cua-mcp`、`dsh-timeline`、`dsh-computer-use`、`dsh-tool-executor-ptc`、`dsh-host-authentication-desktop` 等新内核拆分包。
- 门禁：typecheck、两支测试（桌面 94 个文件 / 758 个用例、beta 173 个文件 / 1881 个用例）、构建、`verify:host`、`verify:desktop-runtime`、`verify:frontend`、`verify:safe-cleanup` 与 `check:vendored-runtime` 全绿。
- Windows 安装包：NSIS 安装器改为跟随 Windows 显示语言的 8 语种界面（简中、英、日、西、法、德、俄、巴西葡语），仅在判定不出语言时才弹出选择框；安装与卸载前主动结束正在运行的程序，关不掉时改用各语言的提示，替代原先写死的中文对话框；升级安装沿用已有安装目录，首次安装仍落在 `C:\Program Files\Nonead DSH Desktop`；安装包图标由 `app-icon.png` 派生。
- 版本号：产品 2.2.15 → **2.3.2**（两个桌面工作区同步）。

## 2.2.15 — 2026-11-19

一次以内核与随包依赖跟进为主的发布：

- 运行时：DSH 升级到 `0.2.2-rc.5`，上游 pin 改为 `9c2670d3bce5275e0d1610272958121af87787bb`，预置运行时重新打包为 375 个包；两个桌面工作区的全部 `@deepseek-ai/dsh*` 依赖同步 pin 到该版本。
- 桌面定制：24 个构建产物补丁全部重定基到 `@0.2.2-rc.5`。rc.5 未改动补丁触点，补丁按新产物逐条复核后直接再生；`dsh-client-ui-workspace` 的类型声明仍只保留新增 toast 契约的那一行。
- 随包市场：`dshmarket` 由 1.73.19 升到 1.73.21。1.73.21 把更新检查收敛进 `createUpdateNotificationMonitor`，桌面补丁的 `hostProvidedNpmVersions` 注入点随之移到 monitor 唯一调用 `checkUpdates` 的位置，缓存键一并纳入注入版本。
- 兼容性：随包的 AA 桥按上游 v2.2.0 提交 `aa12e7a` 以 `0.2.2-rc.5` peers 重建（`2.2.0-desktop.caa12e7a2c181.r97f2390e`）；connector 补丁对新产物无需改动。
- 门禁：typecheck、两支测试（94 个文件 / 747 个用例）、构建、`check:layout` 与 `check:ci` 全绿。
- 版本号：产品 2.2.13 → **2.2.15**（两个桌面工作区同步）。

## 2.2.13 — 2026-11-14

一次以内核与打包跟进为主的发布：

- 运行时：DSH 升级到 `0.2.2-rc.3`，上游 pin 改为 `38a6a5c965aa99ab525161efb7cc5cf1fe62fced`，预置运行时重新打包为 375 个包；上游新增的可选包 `@deepseek-ai/dsh-deepseek-chat-import` 已在安装清单中按版本声明。
- 桌面定制：24 个构建产物补丁全部重定基到 `@0.2.2-rc.3`。上游只改动了补丁触点附近的打包元数据：`dsh-web-frontend` 的入口资产随构建改名（`index-ghOpC9uV.js` → `index-Ciz7DZxv.js`），`dsh-client-ui-workspace` 的类型声明因新增 toast 契约多一行插入。
- Linux 打包：恢复 AppImage / deb / rpm 的双架构构建，`meshcall` router 的原生二进制移出 `app.asar`，afterPack 审计不再以 native code is packed 失败。
- 随包市场：`dshmarket` 由 1.73.17 升到 1.73.19，自更新补丁无需改动即可套用。
- Windows 打包：fuses 校验不再从 `win-arm64-unpacked` 推断运行时 CPU。Windows 发布只带 x64 运行时载荷，此前按目录名推断会让 arm64 安装包声明一个它从未构建过的 arm64 运行时并失败；arm64 安装包由此重新通过完整校验。
- 兼容性：随包的 AA 桥按上游 v2.2.0 提交 `aa12e7a`（许可证随上游改为 Apache-2.0）以 `0.2.2-rc.3` peers 重建；`upstream-reference.json` 复核后保留 35 条。
- 版本号：产品 2.2.11 → **2.2.13**（两个桌面工作区同步）。
## 2.2.11 — 2026-11-12

一次以内核跟进为主的发布：

- 运行时：DSH 升级到 `0.2.2-rc.2`，上游 pin 改为 `ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c`，预置运行时按新版源码重新打包（374 个包）；新增 `scripts/disable-client-minify.mjs`，构建前关掉上游新加的空白压缩，让产物保持多行、桌面补丁仍可按行寻址。
- 桌面定制：24 个构建产物补丁重定基到 `@0.2.2-rc.2`。上游把 CLI 拆成启动器与哈希实现文件、把 Agent Team 收进核心组合（`dsh-agent-team` 与 `dsh-client-ui-agent-team`，原 `dsh-experimental-agent-team-profile` 退役）、把 `plugins.bundle.hidden` 从 slot 契约移除，补丁、d.ts 与 `verify:host` 断言随新结构重写。
- 随包市场：`dshmarket` 由 1.73.10 升到 1.73.17，自更新补丁按新增的 `releaseSources` 通道重定基；市场把 `zod` 钉到 4.6.6，与内核类型对齐。
- 兼容性：随包的 AA 桥（`@agents-anywhere/dsh-bridge-next`）按上游 v2.1.0 提交 `e8f0cb9` 重建，peer 直接声明 `0.2.2-rc.2`，不再需要版本豁免；`compatibility.json` 的精确版本豁免仅作为旧桥的兜底保留。`dsh-skill-office` 的配置收敛为 `assetRoot` 与 `pythonEnvironment`。
- 门禁：`verify:closure` 补上 3 个未声明的一等 peer（终端控制器、Office Kit、会话投影缓存）；`upstream-reference.json` 复核后保留 35 条、丢弃 4 条已随上游删除的文件。
- 版本号：产品 2.2.8 → **2.2.11**（两个桌面工作区同步）。

## 2.2.8 — 2026-11-04

一次以运行时跟进为主的发布，面向用户的功能没有变化：

- 运行时：DSH 升级到 `0.2.2-rc.1`，上游 pin 改为 `66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db`，预置运行时按新版源码重新打包（373 个包）；`upstream-reference.json` 记录的 39 条上游复制文件哈希复核后全部未变。
- 随包市场：`dshmarket` 由 1.73.9 升到 1.73.10，桌面自更新补丁按新版代码结构重定基。
- 桌面定制：24 个构建产物补丁随运行时版本改名为 `@0.2.2-rc.1` 并重新应用，补丁代码与 2.2.7 相同；本次上游变更只是版本号提升，构建产物无实质差异。
- 版本号：产品 2.2.7 → **2.2.8**（两个桌面工作区同步）。

## 2.2.7 — 2026-11-03

一次以运行时跟进为主的发布：

- 运行时：DSH 升级到 `0.2.2-alpha.3`，上游 pin 改为 `05b1cae8db6e674c5685101494d4eec24652424a`，预置运行时按新版源码重新打包（373 个包）；`upstream-reference.json` 记录的 39 条上游复制文件哈希复核后全部未变。
- 随包市场：`dshmarket` 由 1.73.1 升到 1.73.9。
- 桌面定制：24 个构建产物补丁按 `0.2.2-alpha.3` 重新生成，其中会话标题行、设置页桌面图标与引导页 wordmark（`NONEAD DEEPSEEK`）三处按新代码结构重写。
- 版本号：产品 2.2.6 → **2.2.7**（两个桌面工作区同步）。

## 2.2.6 — 2026-11-02

一次以稳定性与门禁强度为主的维护发布，功能范围不变：

- 长期运行：生命周期证据把 `monotonicMs` 按 24 小时上限校验，桌面连续运行超过一天后所有证据停写（包括宿主退出）；改用宿主在线时长上限，单次启动时长仍保留 24 小时限制。
- 启动器：入口判定改为 `realpath` 归一并对 Windows 大小写兜底，修复 npm/pnpm 全局 bin 符号链接下 `dsh-plugin-desktop-beta` 静默退出。
- 资源释放：宿主未确认退出时不再跳过 native 绑定与 RPC 监听器的释放；启动失败保留原始原因而不是被清理错误覆盖。
- 安全：日志与诊断包的遮蔽补上 base64 与 JWT 凭证明文；私有文件读取改为校验后读取同一 inode（TOCTOU）；数据目录嵌套守卫修复 `..cache` 子目录绕过。
- 数据安全：数据操作锁按 inode 校验记录，记录消失映射为既有的 `busy` 错误；恢复出厂设置在清理外部偏好之前先重建空数据目录，失败不再留下没有数据目录的安装。
- 更新检查：非 200 响应显式释放 body，避免连接滞留到垃圾回收。
- 设置页：LAN 确认对话框补齐初始焦点、Escape、Tab 循环与关闭后的焦点归还。
- 插件市场：provider 页有效上限与已发布 schema 对齐为 200，修复合法的 `defaultLimit: 150` 来源永久不可用。
- 门禁：新增发布 pin 校验（溯源记录的提交、仓库与 39 条上游文件哈希用上游实际字节复核）、八语言 README/CHANGELOG 版本一致性、第三方声明一致性（`verify:notices:check` 接入 check/CI 与五个打包入口）；第三方声明重新生成（DSH `0.2.1-rc.2` → `0.2.2-alpha.2`，市场 1.73.1），并允许 Blue Oak 许可证。
- 版本号：产品 2.2.3 → **2.2.6**（两个桌面工作区同步）。

## 2.2.3 — 2026-10-29

桌面外壳完成八种语言本地化（简体中文、英文、日语、西班牙语、法语、德语、俄语、巴西葡萄牙语）：

- 外壳文案：新增西班牙语、法语、德语、俄语与巴西葡萄牙语字典，六种非中英文语言各 209 条；原生对话框、权限面板、Computer Use、设置页、插件控制与终端模式标注统一走 `desktopText`，原生菜单与界面语言存储同步八语言。
- 设置页：新增六种语言的设置字典（各 125 条），插件市场、远程控制、窗口、浏览器与局域网、通知等共享设置区块不再回退英文。
- 插值文案：Profile 删除/切换、插件启用/禁用/卸载、数据目录与更新状态等 11 处插值对话框改为 `{name}` 模板查表，六种语言下不再回退英文。
- 渲染进程：恢复反馈文案移出带 Node 依赖的模块，native-ui 构建不再出现 `node:fs`/`node:path`/`node:crypto` 外部化警告。
- 边界：恢复助手与 Profile 选择页来自共享工作区 `dsh-plugin-desktop-beta`，仍只有中英双语。
- 版本号：产品 2.2.2 → **2.2.3**（两个桌面工作区同步）。
- 文档：README 与 CHANGELOG 新增日语、西班牙语、法语、德语、俄语与巴西葡萄牙语版本；双语门禁扩展为多语言记录（每条记录至少两份文档）。


## 2.2.2 — 2026-10-28

上游运行时跨到 DSH `0.2.2-alpha.2`，市场升到 1.73.1：

- 上游运行时升级：beta 通道从 dsh `0.2.1-rc.3` 升到 **`0.2.2-alpha.2`**（子模块 pin `1f81c047` → `f3803c96`，上游提交 "release(dsh): 0.2.2-alpha.2"）——运行时重新打包并 vendored（370 个包，上一版 344 个），24 个版本补丁全部重定基。其中 7 个包的上游产物结构变了、必须按语义重新落点：`dsh`、`dsh-sandbox-windows-acl`、`dsh-web-frontend` 的 bundle 文件名哈希改变；`dsh-client-ui-plugin-manager` 的上游重构把 `listed` 拆出 `available` 却没有定义它（本补丁在恢复桌面插槽的同时补齐该定义）；`dsh-client-ui-settings-account` 的 onboarding 返回图标改为模块变量；`dsh-client-ui-directory-picker-browse` 的语言字典扩到 9 种语言；`dsh-client-ui-primitives` 的宽表格滚动条改为悬停显示，桌面补丁改回常显细条。rc.3 运行时快照与补丁保留为历史。
- 依赖面同步：`@deepseek-ai/cordis` 抬到 4.0.6-alpha.1、`schemastery` 抬到 3.18.6-alpha.1、三个 cordis 插件包各抬一个小版本，否则上游 0.2.2-alpha.2 的 peer 检查不通过；`nonead-dsh-desktop` 的 DSH 依赖与 beta 通道对齐（它属于 stable 通道，不在自动同步的工作区列表里，需手工跟随）。
- 市场：`dshmarket` 1.70.1 → **1.73.1**，桌面补丁（自更新入口、宿主版本注入、试运行基线对比）按 1.73.1 重定基；上游把更新缓存改为 `recheckAt` 语义，`checkUpdates` 对应 hunk 按新结构重写。
- Agents Anywhere bridge：按新 peer 范围重建（产物 `rd9c47cbc`，pin 仍为 `39b82d4`），connector 补丁不变。
- 版本号：产品 2.1.18 → **2.2.2**（两个桌面工作区同步）。

## 2.1.18 — 2026-10-24

上游运行时升级、Agents Anywhere 源码构建与 Windows ARM64 实验性构建（包含 2.1.17 的审查修复批次）：

- 上游运行时升级：beta 通道从 dsh `0.2.1-rc.2` 升到 **`0.2.1-rc.3`**（子模块 pin `687f282e` → `1f81c047`）——24 个版本补丁重定基到 rc.3，`vendor/dsh-runtime/0.2.1-rc.3/` 重新 vendored（344 个包），根清单、两个桌面工作区与 Agents Anywhere bridge 的 peer 范围同步；被取代的 rc.2 运行时快照与补丁退出跟踪。
- Agents Anywhere bridge：改为**从源码构建**（`39b82d4`，此前为复用既有产物），connector 补丁重定基到新产物——保留健康上报不阻塞通知发布、`NO_PROXY` 裸 IPv6 转换与运行时就绪上报，删除已被上游 `interactionPeer(connection)` 重构取代的 answer-provider 改动；构建产物内 Python 文件统一为 LF，补丁可复现套用。
- Windows ARM64（实验性）：新增 `DSH_PACKAGE_ARCH=arm64` 构建路径——主程序为原生 arm64，内置 Python / Node / Office 运行时复用 x64 载荷（Windows 仿真执行），跨架构打包会跳过只能在本机执行的冒烟测试；x64 构建与校验不受影响，该产物暂不进入下载链接与更新通道。
- 设置页更新卡片：服务不可用时提示改为「暂时无法获取 Nonead-DSH-Desktop 更新，请稍后重试。」，不再出现产品名 `Next`；下载进度条移到「正在下载更新 x%」与更新说明之间。

## 2.1.17 — 2026-10-24

审查修复批次（26 处修复，逐项见下）：

- 恢复助手：后台诊断导出与用户操作并发刷新同一文档时，前一次导航会以 `ERR_ABORTED` 失败；该失败在非用户动作路径上可能被 fail-loud 升级为整个应用退出。刷新现在串行化，窗口销毁导致的导航失败按正常结束处理，动作路径的异常只记为诊断。
- 检查点读取与降级：manifest 与备份文件改为打开后复核 inode（`O_NOFOLLOW` + `fstat`），在 `lstat` 与读取之间被替换的路径不再被信任；任一槽位损坏不再让快照列表整体失败，而是标记为“无法读取”，在恢复页可见但不可操作，轮转会把坏槽当作下一个覆盖目标。
- 设置写入：`settings.yaml` 与 Profile 的 `pnpm-workspace.yaml` 改为临时文件 + rename 发布，写入中断只会留下旧内容或新内容，不再产生半个 YAML 导致下次启动丢失设置。
- 更新：响应体在超限与解码失败路径统一释放；macOS 在安装阶段开始前就标记握手，退出时不会删除正在被本地 feed 读取的安装包；恢复助手里用户主动选择“退出”不再被当成启动失败（成功码），启动失败仍保持非零。
- 插件与状态存储：插件状态读取复核 inode；陈旧数据锁回收容忍并发 `ENOENT`；损坏状态的守卫改为检查它实际保护的文件；崩溃遗留的运行时 staging 目录在下次发布前清理。
- 稳定壳：托盘发起的更新检查结果对话框归属主窗口，不再可能被窗口遮住而丢失选择；Computer Use 开关把 `cancelled` 与 `failed` 同等视为失败；浏览器 guest 关闭有界化（1.5 s 后强制退场，再 0.5 s 兜底），lease 先释放，`browserRelease` 不再永久悬挂。
- 社区市场与皮肤：被打断的分页请求不再让“加载更多”永久停在 loading；市场浮层关闭后归还焦点；皮肤样式声明 `data-plugin`，避免被随后加载的插件认领并在其卸载时删除；插件包名文法与 Host 对齐。
- 门禁与 CI：`upstream-command-windows` 补 `yarn install`（`check:layout` 需要已安装依赖）；变更分类关闭改名检测，源码改名为文档不再绕过产品门禁；`inspector` 兼容测试改为以仓库根锚定。
- 打包链：稳定壳的 `verify:safe-cleanup` 改为把 Electron 子进程的 `TEMP` 指向工作区内可写目录（本机 Electron 44 在 `%TEMP%` 下建目录会被拒绝），预检不再在生成安装包之前中断。

## 2.1.16 — 2026-10-22

安全加固与门禁修复（一次完整审核的结果）：

- CI 的变更分类与文档/市场门禁改为**用 PR 基线侧的脚本**执行，被审代码无法再通过修改自己的分类器让产品门禁整批跳过。
- Electron fuses 收紧：两侧都关闭 `NODE_OPTIONS` 与 `--inspect` 注入面；稳定壳（`asar: true`）改为只从 `app.asar` 加载，Beta 通道按物理目录分发（`asar: false`）故该位保持关闭。`runAsNode` 必须保持开启——Windows 上的 Host、CLI 与 pnpm shim 都以 Electron 二进制加 `ELECTRON_RUN_AS_NODE` 启动。两侧 `verify-fuses` 现在按实际布局推导并逐项断言这套取值，被放宽即失败；稳定壳原先调用 `verifyElectronExecutableFuses(path, undefined, false)`，等于从不校验归档位。
- 渲染器凭据不再通过 Host 子进程的环境变量传递，改为启动时经私有管道一次性注入，避免同用户进程从进程环境或崩溃转储里读取后冒充渲染器。
- Web 访问门禁在缺少凭据时**失败即拒绝**（此前 fail-open），浏览器侧请求不再静默放行。
- `dsh-desktop://` 深链接按动作白名单分发，未知动作丢弃并记一条日志。
- 诊断导出与日志的密钥遮盖补齐 base64url 形态，渲染器凭据不会再被带出。
- 目录选择路由与设置路由统一走同一套 loopback 同源判定，不再信任客户端自填的 `Origin`。

打包与发布：

- 稳定壳 `asarUnpack` 的口径用 app-builder-lib 26.15.7 实测确认：因为匹配的是**打包工程相对路径**，三条 pattern 必须带着 `files[].from` 的 `.desktop-build/payload/` 前缀才命中（`scripts/node-bin`、`assets`、`build` 确实落在 `app.asar` 之外）。pattern 维持原样，改为新增测试按 `files[].from` 推导前缀并断言，任一侧错位即失败——此前这个耦合没有任何断言覆盖。
- CI 增加稳定壳打包覆盖；版本一致性纳入 `verify-layout`——两个工作区的 `version` 与 `CHANGELOG` 最新标题必须一致。
- CI 不再就地改写 `dsh-plugin-desktop-beta/package.json` 来跳过 AA smoke，改用显式的 `check:ci` 脚本，CI 与本地执行口径一致。

仓库卫生与供应链：

- CI 引用的第三方 Actions 全部固定到 commit SHA（`actions/checkout`、`actions/setup-node`、`actions/cache`），tag 只作为尾注保留可读性，防止上游 tag 被移动后门禁行为悄悄改变。
- 变更分类器不再把 `docs/` 下的任意文件当作文档：`docs/` 里非文档扩展名（`.js`/`.mjs`/`.json`/`.ts` 等）现在触发产品门禁，只有真正的文档格式与 `docs/schemas/*.schema.json` 例外。
- 删除 `vendor/agents-anywhere/` 中 6 个零引用的历史 tgz（约 1.7 MB），只保留当前 pinned 的那一份；同目录 README 不再教已被移除的 `DSH_AA_SOURCE_REF=pinned`，改为按 `provenance.pinnedCommit` 固定。
- 子包 `nonead-dsh-desktop/README.md` 与 `README.zh.md` 不再写死产品版本号（此前写 `2.1.3`），改为指向 `package.json` 的 `version` 与根 `CHANGELOG` 的最新条目。
- 文档明确：Linux x64 的 AppImage 与 deb 只由 Beta 通道构建，稳定通道在 Linux 只产出可运行的目录产物；fuses 与 `onlyLoadAppFromAsar` 的首次真实校验点是 CI 的 `desktop-windows-stable` 作业（`package:dir:stable`），本地只有单元测试覆盖。

### 2026-10-23 补充（版本号不变，此后的构建包含）

打包链：

- 修复 Windows 打包链上三处与实际产品行为脱节的门禁：Profile 里 pnpm 生成的 junction 无法被递归删除；`verify:host` 没有传入渲染器凭据（必须是 32 字节 base64url，且要与 Host 收到的那一份一致）；同一脚本曾用固定字符串冒充渲染器，被失败即拒绝的 Web 门禁挡下。
- `dsh-plugin-desktop-beta` 补声明 `@deepseek-ai/dsh-plugin-manager`（`dsh-plugin-market` 的必需 peer），运行时闭包恢复 318 节点闭环。

## 2.1.15 — 2026-10-22

版本号从 `2.1.13` 直接提升到 `2.1.15`，提交历史中没有单独的 `2.1.14` 发布提交。

运行时与依赖：

- DSH 运行时保持 **`0.2.1-rc.2`**，`upstream.json` 的 `channels.beta.commit` 仍是 `687f282e`；Agents Anywhere bridge 仍是 `39b82d4`。
- 插件市场 `dshmarket` 升到 `1.66.45`，桌面侧补丁重新基于该版本重建。
- 品牌补丁从 `.yarn/patches/dsh-web-frontend-nonead-wordmark.patch` 迁移为 `patches/dsh-web-frontend@0.2.1-rc.2.patch`，与其它运行时补丁统一目录。
- AA connector 的 httpx 补丁扩大，覆盖新的连接路径。

更新与恢复：

- 更新卡片可以展示服务端下发的**发行说明**；Beta 通道的托盘菜单与原生对话框还会附「查看完整说明」入口（托盘标签与通知正文按平台规则截断），稳定通道的原生更新对话框仍只带固定说明。
- 新增**跳过此版本**：决策写入磁盘，无人值守的定时检查不会再把被跳过的版本推到眼前。
- 安装失败可重试；恢复到**任一已保存快照**而不只是最近一次。
- 启动原生安装器改为**先于退出流程**开始，避免退出把安装进程一起带走。
- 曾引入 Windows 安装包签名与发布者校验，随后在 `c5896ac` **整条撤销**；当前 Windows 安装包仍只比对 PE 版本资源里的 `ProductName` / `ProductVersion`。

桌面壳：

- 记住窗口位置与尺寸；恢复前校验窗口仍与已挂载显示器相交，拔掉外接屏不会把窗口还原到屏外。
- 支持严格的 `.env` 分层文件：只补齐 Host 子进程缺失的变量，不覆盖已有环境。
- 支持 `dsh-desktop://` 深链接（如 `dsh-desktop://settings/general`）。
- 新增开机自启开关，读取系统实际状态。
- Profile 配置的读改写改为单写者锁，避免与 Host 的 profile manager 互相覆盖、静默丢更新。
- 单实例与 disposable 清理的重试预算固定为三次；渲染器未处理的错误显示在通知区。
- 内置浏览器 guest 的 `.env` 与运行时环境随包正确传递。

插件市场与皮肤：

- 市场支持**非图片媒体预览**，并支持**按名字安装插件**。
- onboarding 跳过插件市场后仍记住该选择；向导重新打开时保留已存的市场设置。
- 品牌皮肤的 hero 标题替换限定在 hero 子树内，不再影响其它文案。

修复：

- AA 交互流保持存活的 peer；历史同步期间 DSH 运行时保持可用。
- 修复跨平台断言，并把市场 bundle 随包发布。
- CI 在运行时 JSON Schema 变化时也运行产品门禁。
- 发布流程改为从 manifests 推导随包版本号。

## 2.1.13 — 2026-10-21

运行时与依赖：

- DSH 运行时从 `0.2.1-alpha.5` 切到 **`0.2.1-rc.2`**：`@deepseek-ai/dsh*` 全部精确 pin 到该版本，`vendor/dsh-runtime/0.2.1-rc.2/` 随包 vendored，旧的 `alpha.5` 运行时目录移除。`upstream.json` 的 `channels.beta.commit` 为 `687f282e`。
- 插件市场 `dshmarket` 升到 `1.66.44`。
- Agents Anywhere bridge 升到 `2.1.0-desktop`（上游 `39b82d4`），并带 `agents-anywhere-connector-httpx` 补丁。

界面与体验：

- 启动界面（boot）启用新的 NONEAD / DEEPSEEK HARNESS 字标。
- onboarding 完成页改为引导填写 API Key，并给出 NONEAD 入口。
- onboarding 默认启用插件市场与 Computer Use（随 2.1.12 一并生效）。

稳定性：

- AA bridge 队列满时**丢弃事件**而不是抛出崩溃。
- 修正 rc.2 上游重构导致的 PTC 断言失败。
- CI 触发分支从 `master` 改为 `main`。
- 移除根目录的 `AGENTS.md`、`CLAUDE.md`、`PRIVACY*`、`CONTRIBUTING*`、`CODE_OF_CONDUCT*`；仓库规则入口收敛到 `README.md` 与 `docs/`。

## 2.1.12 — 2026-10-19

- onboarding 默认启用插件市场（`dsh-market`）与 Computer Use，新用户开箱就带这两项能力。

## 2.1.11 — 2026-10-18

- 两个桌面工作区版本统一到 `2.1.11`，用例与文档随版本同步。
- 根清单与文档同步到 DSH `0.2.1-rc.2`（先经过 `0.2.1-rc.1`）。
- `aa:prepare-release` 支持用本地源码树替代 GitHub 打包产物，便于离线或受限网络发版。

## 2.1.6 — 2026-10-17

- 为 Profile 插件打兼容补丁，修复后续运行时下 Profile 相关插件加载异常。
- 更新下载端点迁移到 `nonead.com`，README 补充 Linux AppImage 的安装与运行说明。

## 2.0.8 — 2026-10-11

- 三个通道版本统一到 `2.0.8`，刷新图标资源与 `dshmarket`，更新发布文档。
- 上游运行时此前已升到 `0.2.0-rc.2`。

## 已知问题

- Linux 应用内更新只检查版本、不下载安装包；升级需重新下载 AppImage。
- Windows 安装包尚未做密码学摘要校验：下载路径支持服务端 `installerSha256`，但版本端点尚未发布该字段，当前只比对 PE 版本资源中的 `ProductName` 与 `ProductVersion`。
- 未初始化的 `deepseek-harness` 子模块会让 `corepack yarn check:layout` 失败；常规构建、类型检查与测试不受影响。


