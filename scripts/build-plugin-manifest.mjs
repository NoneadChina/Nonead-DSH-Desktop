/**
 * Build `plugin/manifest.json` from the plugin archives shipped with the installer.
 *
 * Every entry in `plugin/` is a standard npm tarball whose payload lives under `package/`,
 * so the package identity is read straight out of `package/package.json` instead of trusting
 * the file name (scoped names contain dashes, which makes name/version splitting unreliable).
 *
 * The member is decoded in-process rather than through `tar`: Windows ships bsdtar, which
 * parses `-O` after the member name as another member name instead of stdout.
 */
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { parsePluginIntegrityLock, pluginIntegrity, verifyPluginIntegrity } from './plugin-integrity.mjs'

const root = join(import.meta.dirname, '..')
const pluginDir = join(root, 'plugin')
const ARCHIVE = /\.(?:tgz|tar\.gz)$/u
const SCHEMA = 'nonead-dsh-desktop/plugin-bundle/v5'

/** Minimal ustar reader: returns the UTF-8 contents of one member, or undefined. */
function readTarMember(archive, target) {
  const buffer = gunzipSync(readFileSync(archive))
  let offset = 0
  while (offset + 512 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 512)
    // Two zero blocks end the archive; a zero name alone marks an unused block.
    if (header.every(byte => byte === 0)) break
    const name = header.subarray(0, 100).toString('utf8').replace(/\0[\s\S]*$/u, '')
    const sizeField = header.subarray(124, 136).toString('utf8').replace(/\0[\s\S]*$/u, '').trim()
    const size = Number.parseInt(sizeField, 8) || 0
    const type = header[156]
    const regular = type === 0 || type === 0x30
    if (regular && name === target) return buffer.subarray(offset + 512, offset + 512 + size).toString('utf8')
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return undefined
}

/**
 * Coarse groups the setup wizard uses to summarise the bundle instead of listing every
 * plugin one by one. Every archived package must appear here: a new archive without a
 * category aborts the build instead of silently producing an uncategorised entry.
 */
const CATEGORY_BY_NAME = {
  // 记忆与上下文
  'dsh-prime-memory': 'core',
  'billion-context': 'core',
  'dsh-context': 'core',
  // 界面与工作区
  'dshmarket': 'workspace',
  '@memef1f1y/dsh-plugin-tts': 'workspace',
  'dsh-better-sidebar': 'workspace',
  '@linxin666/dsh-client-ui-skill-explorer': 'workspace',
  '@linxin666/dsh-client-ui-task-board': 'workspace',
  'dsh-client-auto-continue': 'workspace',
  'dsh-cost-meter': 'workspace',
  'dsh-find-plugins': 'workspace',
  'dsh-genui': 'workspace',
  '@michengai/dsh-archive-manager': 'workspace',
  'dsh-session-manager': 'workspace',
  // 智能体与技能
  '@michengai/dsh-agency-agents': 'agent',
  'dsh-superagent': 'agent',
  'dsh-skill-harbor': 'agent',
  '@weibaohui/skills-management': 'agent',
  '@wenaixi/dsh-superpower': 'agent',
  'dsh-github-skills': 'agent',
  'dsh-ppt-master': 'agent',
  '@tt-a1i/archify-dsh': 'agent',
  // 文档与媒体
  'dsh-office-tools': 'docs',
  'dsh-excel-chat': 'docs',
  'dsh-univer-office': 'docs',
  'dsh-image-gen': 'docs',
  'dsh-remotion': 'docs',
  'dsh-hyperframes': 'docs',
  'dsh-ffmpeg': 'docs',
  // 代码与工程
  '@michengai/dsh-code-review': 'engineering',
  '@linxin666/dsh-client-ui-git-graph': 'engineering',
  // 机器人与仿真
  'dsh-nonead-universal-robots': 'robot',
  'dsh-nonead-ursim': 'robot',
  // 连接与自动化
  'dsh-mcp-connector': 'integration',
  'dsh-config-manager': 'integration',
  'dsh-nonead-prompt-rewind': 'integration',
}

/** Curated display names; packages owned by 拓德科技 are matched by prefix below. */
const AUTHOR_BY_NAME = {
  'dsh-superagent': 'DeepSeek Harness Team',
  'dsh-univer-office': 'DreamNum',
  'dsh-genui': 'omdsh-dev',
  // The package ships no author field; lesterq is the npm maintainer and the repo owner.
  'dsh-session-manager': 'lesterq',
}
const NONEAD_AUTHOR = '拓德科技'
const FALLBACK_AUTHOR = '社区贡献者'

/** Package-json author → display string: `<email>` removed, trailing whitespace trimmed. */
function authorFromPackage(pkg) {
  const raw = typeof pkg.author === 'string'
    ? pkg.author
    : typeof pkg.author === 'object' && pkg.author !== null && typeof pkg.author.name === 'string'
      ? pkg.author.name
      : undefined
  if (raw === undefined) return undefined
  const display = raw.replace(/<[^>]*>/gu, '').replace(/\s+$/u, '')
  return display.length > 0 ? display : undefined
}

/** Author shown by the wizard: curated map, package.json, scope, then a generic fallback. */
function resolveAuthor(name, pkg) {
  if (name.startsWith('dsh-nonead-')) return NONEAD_AUTHOR
  const curated = AUTHOR_BY_NAME[name]
  if (curated !== undefined) return curated
  const declared = authorFromPackage(pkg)
  if (declared !== undefined) return declared
  const scope = name.startsWith('@') ? name.slice(1).split('/')[0] : undefined
  if (scope !== undefined && scope.length > 0) return scope
  return FALLBACK_AUTHOR
}

/**
 * Simplified-Chinese intros for the setup wizard. The published `description` fields are
 * mostly English, and the wizard is a Chinese-first surface, so these take precedence; a
 * package without an entry falls back to its own description. Each line stays factual:
 * what the plugin does, plus the one or two things it is actually used for.
 */
const DESCRIPTION_ZH = {
  'dsh-prime-memory': '分层蒸馏记忆：把会话逐层沉淀成原子记忆、场景整合与画像三档，在每一步模型调用前自动注入相关记忆。本地用 SQLite 存放并带向量检索，适合让长期项目跨会话接着做。',
  'billion-context': '上下文压缩插件：把长会话折叠成摘要，用更小的上下文窗口和更少的 token 跑完。官方称可支撑数月长的单次会话、累计数十亿 token，适合长时间连续作业。',
  'dsh-better-sidebar': '增强侧边栏：把文件树、编辑器、改动、任务与侧边聊天收进同一列，并且每个会话独立。还向其他插件开放侧栏标签与文件查看器注册服务，适合边聊边改文件。',
  'dsh-client-auto-continue': '自动续跑：请求被网络错误等非人为原因中断时，自动补发一条本地化的继续提示；也可开启成功后循环继续。适合长时间无人值守的任务。',
  'dsh-config-manager': '配置管理：一键备份、恢复、导出、导入、迁移与同步 DSH 配置，覆盖设置、插件、MCP、技能与工作区。适合换机器时把整套环境搬过去，也支持定时备份。',
  'dsh-context': '上下文洞察与管理：用仪表板查看上下文由什么组成、怎么增长，并在需要时压缩。提供 /context 命令与侧边栏面板，适合排查上下文被谁占满。',
  'dsh-cost-meter': '费用与额度看板：统计本会话、当日与历史的 token 和成本，内置 170+ 模型价格目录并自动匹配。还能查 16 家 Coding Plan 订阅额度与自定义 Provider 余额，并在峰谷计价切换前提醒。',
  'dsh-excel-chat': 'Excel 对话：用自然语言读取、编辑、清洗表格并生成报表，每次编辑后自动复查公式、修复静默错误。核心操作不依赖本机安装 Excel，适合批量改表。',
  'dsh-find-plugins': '插件发现：聚合五个社区目录并实时搜 GitHub 与 npm，按相关度、可信度、新鲜度与热度排序，而不是只看 star。适合快速判断某个能力有没有现成插件。',
  'dsh-genui': '生成式界面（GenUI）：把助手的回复直接变成可交互的图表、表单、计算器、看板与迷你应用；你在界面上的点击和填写会回到对话里，模型可以接着处理。适合直观展示数据、一次收集多项信息，或随手生成一个当场可用的小工具。',
  'dsh-github-skills': 'GitHub 工作流技能：以 OpenAI Codex 的 GitHub 工作流语义为上游基线，针对 DSH 的多 provider、审批机制与技能按需加载做适配。适合让 Agent 更规范地处理 issue、PR 与 Actions 流程。',
  'dsh-image-gen': '图片生成：在 DSH 里用说话的方式画图，支持 Gemini、OpenAI、Seedream、DashScope 与本地 ComfyUI 等渠道，也支持订阅账号免 Key 使用。适合出配图、改图或批量生成素材。',
  'dsh-mcp-connector': 'MCP 连接器：内置上百个连接器的数据市场，统一管理授权、跨连接搜索工具并排查连接问题。支持 OAuth、API Key 与 HTTP/stdio，适合接入企业数据。',
  'dsh-nonead-prompt-rewind': '对话回退：一键就地回退到任意更早的用户消息，目标消息自动回填输入框。还能一并还原写类工具改过的文件，不依赖 git，适合走错路时重来。',
  'dsh-nonead-universal-robots': 'UR 机械臂控制：用自然语言直接驱动 Universal Robots 协作臂，支持读取位姿、关节运动、画图与 I/O 等操作。适合不写脚本就完成示教与调试。',
  'dsh-nonead-ursim': 'UR 离线仿真：在仿真里编排与验证 Universal Robots 机械臂动作，不用连真机。适合先把轨迹与逻辑跑通，再上真机执行。',
  'dsh-office-tools': 'Office 文件工具：用 8 个工具创建、读取和追加 Word、Excel、PowerPoint 文件，全部经官方文件服务读写。适合在会话里直接产出 docx、xlsx、pptx 交付物。',
  'dsh-ppt-master': 'PPT 生成工作流：按内容生成可编辑的 PPTX，也能输出 SVG 快照、填充原生模板并做 PPTX 增强。适合把大纲或文章快速变成演示文稿。',
  'dsh-remotion': '视频工作台：把 React 工程做成视频，内置官方 Remotion 技能、工程检索、模板、素材排序、Studio 预览与 MP4 导出。适合用代码生成带动画的视频。',
  'dsh-hyperframes': 'HTML 视频创作工作台：内置 OP-DSH 实体多轨导演台（实时监看屏、24-LED 矩阵、可擦洗多轨时间线）、官方 HyperFrames 技能、工程检索、模板库、素材排序、浏览器预览与本地 MP4 导出，支持 13 套明亮风格与 8 套中英双层字体搭配。',
  'dsh-skill-harbor': '技能港湾：一站式技能管理面板，统一发现本机各 Agent 的技能并识别遮蔽关系，记录审计轨迹，支持拖入链接安装，也可在面板内置的市场预览、安装、更新或卸载技能。',
  'dsh-session-manager': '会话与工作区管理：按工作区分组会话，检查缺失标题的异常会话，支持跨工作区移动、归档、删除、收藏、待回看、优先级、标签与备注，还能批量更换模型、设置思考等级并迁移 Agent 预设。适合会话积累多了以后统一整理与批量调参。',
  'dsh-ffmpeg': '音视频处理：先探测本机 FFmpeg，再做剪辑、转码、字幕烧录、抽帧与 GIF 导出。适合批量处理素材，或把成片压到平台要求的规格。',
  'dsh-superagent': '主动式智能体原型：监听一个 GitHub 仓库（可选飞书），按 Policy 评估请求，把被授权的请求转成工单并在独立会话中执行。Web 面板汇总待人工处理项；属 DeepSeek 研究原型，非官方产品。',
  'dsh-univer-office': 'Office 集成：把电子表格、文档、演示、画布与多维表接进 DSH，改动可在对话里预览、批准或丢弃。适合围绕 Excel、Word、PPT 做协作编辑与审阅。',
  'dshmarket': '可视化插件市场：在 DSH 里浏览、搜索社区插件并一键安装，不用命令行。适合快速试装主题与扩展，装错了也能在插件页里停用。',
  '@linxin666/dsh-client-ui-git-graph': 'Git 图谱：在空白会话里切换分支，并查看可视化提交图与 worktree 隔离。Git 操作在宿主进程中执行并带安全守卫，适合多 Agent 并行开发。',
  '@linxin666/dsh-client-ui-skill-explorer': '技能中心：按来源（内置、项目、用户、自定义、运行时）浏览已加载技能，可开关模型调用、新建或删除技能。适合在一个面板里看清本机装了哪些技能。',
  '@linxin666/dsh-client-ui-task-board': '任务看板：卡片由 Host 托管并真实开 DSH 会话执行，支持 cron 定时与跨平台休眠抑制。适合让审查、巡检与定时流水线无人值守地跑。',
  '@michengai/dsh-agency-agents': '专家库：内置 331 位可召唤的专业智能体与 5 个专家团，按能力分工处理各类任务。也支持自定义协作方式，适合需要专业视角时直接点名。',
  '@michengai/dsh-archive-manager': '会话归档管理：归档、恢复、收藏与永久删除会话，还能诊断损坏的会话日志。适合清理历史记录，或找回误归档的对话。',
  '@michengai/dsh-code-review': '代码审查：在当前会话发起审查，由独立子 Agent 检查 Git、源码、调用方与测试，再把报告带回主会话。可按范围或要求审查，报告支持中英文。',
  '@tt-a1i/archify-dsh': '架构图技能：以纯技能包的形式把 Archify 架构图能力接入 DSH，让模型能按描述生成架构图。适合梳理系统结构或表达技术方案。',
  '@weibaohui/skills-management': '技能市场：一个页面管理本机各类 coding agent 的技能，可一键收编进 DSH 用户库供 skill 工具调用。内置 6600+ 技能市场，并统计每个技能的注入开销。',
  '@wenaixi/dsh-superpower': '工程技能包：移植 obra/superpowers 的 15 个工程纪律技能，技能描述中英双语可切换、每个都能单独开关。适合给日常开发加上成体系的方法约束。',
}

/**
 * Curated English intros, used only where the package's own `description` is not English.
 * The English onboarding reads `descriptionEn`; a package that ships a Chinese-only
 * description would otherwise put Chinese text in the English installer.
 */
const DESCRIPTION_EN = {
  'dsh-prime-memory': 'Layered distillation memory: captures each session (L0), extracts atomic memories (L1), consolidates scenario blocks (L2) and distils a persona (L3), then recalls the relevant ones before every model step. Stored locally in SQLite with vector search, so a long project survives across sessions.',
  'dsh-skill-harbor': 'Skill Harbor: a one-stop skill management panel that discovers skills across local agents, flags shadowed ones, keeps an audit trail, installs from dragged links, and previews, installs, updates or removes skills from the built-in marketplace.',
  'dsh-hyperframes': 'HTML video creation workbench: built-in OP-DSH physical multi-track director console with live monitor, 24-LED matrix and scrubbable multitrack timeline, official HyperFrames skills, project search, template library, asset ordering, browser preview and local MP4 export, with 13 bright styles and 8 Chinese–English dual-layer font pairings.',
  '@memef1f1y/dsh-plugin-tts': 'Read replies aloud: seven TTS backends (Edge, Google Cloud, RVC, Index-TTS2, Breeze TTS 2, CosyVoice, GPT-SoVITS), automatic read-aloud, selection-only read, gapless chunking for long text, plus local service launch and installed-model discovery.',
  'dsh-ffmpeg': 'Audio and video processing: probes the local FFmpeg install, then cuts, transcodes, burns subtitles, extracts frames and exports GIFs. Useful for batch material handling or hitting a platform delivery spec.',
  'dsh-nonead-ursim': 'UR offline simulation: choreograph and validate Universal Robots motions in simulation without a physical robot. The real-robot channel is off by default and must be enabled explicitly. Ideal for proving trajectories and logic before moving to real hardware.',
}

const plugins = []
const archiveRecords = []
const skipped = []
const uncategorised = []
const archiveFiles = readdirSync(pluginDir).filter(name => ARCHIVE.test(name)).sort()
let pinnedArchives
try {
  pinnedArchives = parsePluginIntegrityLock(readFileSync(join(pluginDir, 'integrity.json'), 'utf8')).archives
} catch (error) {
  console.error(`错误：无法读取 plugin/integrity.json：${error instanceof Error ? error.message : String(error)}`)
  pinnedArchives = {}
}
const integrityErrors = Object.keys(pinnedArchives).filter(file => !archiveFiles.includes(file))
  .map(file => `${file}: integrity.json 登记了不存在的归档`)
for (const entry of archiveFiles) {
  let decoded
  try {
    const archiveBytes = readFileSync(join(pluginDir, entry))
    const raw = readTarMember(join(pluginDir, entry), 'package/package.json')
    if (raw === undefined) throw new Error('archive has no package/package.json')
    decoded = JSON.parse(raw)
    if (typeof decoded.name !== 'string' || decoded.name.length === 0) throw new Error('package.json has no name')
    if (typeof decoded.version !== 'string' || decoded.version.length === 0) throw new Error('package.json has no version')
    const integrity = pluginIntegrity(archiveBytes)
    const pinned = pinnedArchives[entry]
    if (pinned === undefined) throw new Error('integrity.json 中没有该归档的审核摘要')
    verifyPluginIntegrity(archiveBytes, pinned)
    if (pinned !== integrity) throw new Error('integrity.json 摘要格式不一致')
    archiveRecords.push({ entry, decoded, integrity })
  } catch (error) {
    skipped.push(`${entry}: ${error instanceof Error ? error.message : String(error)}`)
    continue
  }
}

for (const { entry, decoded, integrity } of archiveRecords) {
  // A missing category is a hard build error: the wizard groups the bundle by category, and a
  // silent fallback would ship an entry it cannot place after a future archive update.
  const category = CATEGORY_BY_NAME[decoded.name]
  if (category === undefined) {
    uncategorised.push(`${entry}: ${decoded.name}`)
    continue
  }

  // English description is the package's own text, verbatim (trimmed, never truncated), unless a
  // curated English intro exists for the few packages whose own description is not English.
  const descriptionEn = DESCRIPTION_EN[decoded.name]
    ?? (typeof decoded.description === 'string' ? decoded.description.trim() : '')
  if (descriptionEn.length === 0) {
    skipped.push(`${entry}: package.json has no description`)
    continue
  }
  // The setup wizard shows this while installing: a curated Chinese intro first, then the
  // package's own description when none is curated.
  const description = DESCRIPTION_ZH[decoded.name] ?? descriptionEn
  plugins.push({
    name: decoded.name,
    version: decoded.version,
    file: entry,
    category,
    author: resolveAuthor(decoded.name, decoded),
    description,
    descriptionEn,
    integrity,
  })
}

// Fail before publishing: a manifest that drops entries while the command exits non-zero leaves
// the working tree in a state no gate describes (the archives and the manifest disagree, and the
// next reader cannot tell which side is stale).
if (uncategorised.length > 0) {
  console.error('错误：以下归档在 CATEGORY_BY_NAME 中没有分类，已停止写入 plugin/manifest.json：')
  for (const line of uncategorised) console.error(`  ${line}`)
  console.error('请在 scripts/build-plugin-manifest.mjs 的 CATEGORY_BY_NAME 中补齐分类后重新运行。')
  process.exitCode = 1
}
if (skipped.length > 0) {
  console.error(`\n跳过 ${skipped.length} 个归档，已停止写入 plugin/manifest.json：`)
  for (const line of skipped) console.error(`  ${line}`)
  process.exitCode = 1
}
if (integrityErrors.length > 0) {
  console.error(`\nplugin/integrity.json 与归档不一致，已停止写入 plugin/manifest.json：`)
  for (const line of integrityErrors) console.error(`  ${line}`)
  process.exitCode = 1
}
if (process.exitCode === undefined) {
  plugins.sort((a, b) => a.name.localeCompare(b.name))
  const manifestPath = join(pluginDir, 'manifest.json')
  const rendered = `${JSON.stringify({
    schema: SCHEMA,
    count: plugins.length,
    plugins,
  }, null, 2)}\n`
  // `--check` is the gate. The manifest ships inside the installer and is read at runtime
  // (`nonead-dsh-desktop/src/main.ts` locates archives through it), so a stale copy has to fail the
  // build instead of being repaired silently by whoever happens to run this script next.
  if (process.argv.includes('--check')) {
    const current = existsSync(manifestPath) ? readFileSync(manifestPath, 'utf8') : ''
    if (current !== rendered) {
      console.error('plugin/manifest.json 与 plugin/*.tgz 不一致：请运行 `corepack yarn plugins:update` 重新生成（本检查不会写入文件）。')
      process.exitCode = 1
    } else {
      console.log(`plugin/manifest.json: 与 ${plugins.length} 个归档一致（${SCHEMA}）`)
    }
  } else {
    const temporary = `${manifestPath}.tmp`
    writeFileSync(temporary, rendered)
    renameSync(temporary, manifestPath)
    console.log(`plugin/manifest.json: ${plugins.length} 个插件（${SCHEMA}）`)
    for (const plugin of plugins) console.log(`  ${plugin.category.padEnd(11)} ${plugin.name.padEnd(44)} ${plugin.version.padEnd(20)} ${plugin.file}`)
  }
}
