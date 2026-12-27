/** Six-step Desktop setup, following the approved warm-white and forest-green visual system. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, Bot, Check, ChevronLeft, CircleStop, Clock, Clock3, CodeXml, Download,
  FileText, Folder, Info, Layers, LayoutGrid, LifeBuoy, Lightbulb, Link2, ListChecks,
  LoaderCircle, MessageCircle, Monitor, MonitorSmartphone, MousePointer2, Package, Plug, Puzzle,
  Scan, Search, Send, ShieldCheck, SlidersHorizontal, Smartphone, Sparkles, Store, Tablet,
  TriangleAlert, Wifi, Zap,
} from 'lucide-react'
import type { DesktopBridge, DesktopState } from '../desktop-contract.ts'
import type { SetupNavigation } from '../../../dsh-plugin-desktop-beta/src/client/onboarding.tsx'
import type { RemoteControl } from '../remote-control.ts'
import './onboarding.css'
import brandLogo from '../../build/app-icon.png'
import { desktopTemplate, desktopText, type DesktopLocale } from '../desktop-i18n.ts'
import { bundledPluginDescription } from './bundled-plugin-descriptions.ts'

type BundledPluginSummary = NonNullable<DesktopState['bundledPlugins']>[number]
type OnboardingState = Pick<DesktopState, 'selected'>
  & Partial<Pick<DesktopState, 'bundledPlugins' | 'bundledPluginIssue' | 'bundledPluginProgress'>>
interface BundledInstallReport {
  readonly installed: readonly string[]
  readonly failed: readonly { readonly name: string; readonly error: string }[]
}
type Copy = (zh: string, en: string, values?: Readonly<Record<string, string>>) => string
interface PrimaryProps { t: Copy; disabled: boolean; busy: boolean; onPrimary(): void }
const DESIGN_WIDTH = 1440
const DESIGN_HEIGHT = 900

export function Onboarding({ state, locale, bridge, renderNavigation: _renderNavigation, embedded = false, remoteControl }: {
  state: OnboardingState; locale: DesktopLocale; bridge: Pick<DesktopBridge, 'command'>; renderNavigation: SetupNavigation; embedded?: boolean; remoteControl?: RemoteControl
}) {
  const t: Copy = (zh, en, values) => values ? desktopTemplate(locale, zh, en, values) : desktopText(locale, zh, en)
  const [page, setPage] = useState(0)
  const [transitioning, setTransitioning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [bundled, setBundled] = useState<readonly BundledPluginSummary[]>(state.bundledPlugins ?? [])
  const [bundledLoading, setBundledLoading] = useState((state.bundledPlugins?.length ?? 0) === 0 && state.bundledPluginIssue === undefined)
  const [issue, setIssue] = useState<string | undefined>(state.bundledPluginIssue)
  const [installing, setInstalling] = useState(false)
  const [skipping, setSkipping] = useState(false)
  // A settled attempt, including a partial failure, offers Continue rather than a retry.
  const [installFinished, setInstallFinished] = useState(false)
  const [progress, setProgress] = useState<DesktopState['bundledPluginProgress']>(state.bundledPluginProgress)
  const [remoteEnabled, setRemoteEnabled] = useState(false)
  const [remoteAvailable, setRemoteAvailable] = useState(true)
  const [remoteReady, setRemoteReady] = useState(false)
  const [remoteBusy, setRemoteBusy] = useState(false)
  const [remoteIssue, setRemoteIssue] = useState('')
  const [scale, setScale] = useState(1)
  const slide = useRef<HTMLDivElement>(null)
  const navigationLock = useRef(false)
  const saving = useRef(false)
  const installRun = useRef(0)
  const installInFlight = useRef(false)
  const remoteInFlight = useRef(false)
  const mounted = useRef(true)

  const steps = [t('欢迎', 'Welcome'), t('插件市场', 'Plugin market'), t('自动电脑操作', 'Computer use'), t('预装插件', 'Bundled plugins'), t('远程控制', 'Remote control'), t('恢复模式', 'Recovery')]
  const bundledPage = 3
  const remotePage = 4
  const lastPage = steps.length - 1
  const currentPlugin = progress?.current === undefined ? undefined : bundled.find(plugin => plugin.name === progress.current)
  const percent = progress === undefined ? 0 : Math.min(100, Math.round((progress.done / Math.max(progress.total, 1)) * 100))
  const currentDescription = currentPlugin === undefined
    ? undefined
    : bundledPluginDescription(currentPlugin.name, locale, currentPlugin.description, currentPlugin.descriptionEn)
  const categoryLabel = currentPlugin?.category === undefined ? undefined : ({
    core: t('记忆与上下文', 'Memory & context'), workspace: t('界面与工作区', 'Workspace & UI'), agent: t('智能体与技能', 'Agents & skills'),
    docs: t('文档与媒体', 'Documents & media'), engineering: t('代码与工程', 'Code & engineering'), robot: t('机器人与仿真', 'Robotics & simulation'), integration: t('连接与自动化', 'Connections & automation'),
  } as Record<string, string>)[currentPlugin.category]
  const pluginCount = bundledLoading ? '…' : String(bundled.length)
  const navBusy = busy || transitioning || remoteBusy
  const disabled = navBusy || (page === bundledPage && bundledLoading)

  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    const fit = (): void => { setScale(Math.max(0.6, Math.min(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT))) }
    fit()
    window.addEventListener('resize', fit)
    return () => { window.removeEventListener('resize', fit) }
  }, [])
  useEffect(() => {
    if (bundled.length > 0) return
    const desktop = (globalThis as { desktopNext?: Pick<DesktopBridge, 'state'> }).desktopNext
    if (desktop?.state === undefined) {
      setIssue(t('此窗口无法连接桌面桥接', 'Desktop bridge is unavailable in this window')); setBundledLoading(false); return
    }
    let cancelled = false
    void desktop.state().then(snapshot => {
      if (cancelled) return
      if (Array.isArray(snapshot.bundledPlugins) && snapshot.bundledPlugins.length > 0) { setBundled(snapshot.bundledPlugins); setIssue(undefined) }
      else setIssue(snapshot.bundledPluginIssue ?? t('桌面进程未报告任何预装插件', 'The desktop process reported no bundled plugins'))
      setBundledLoading(false)
    }).catch((error: unknown) => {
      if (!cancelled) { setIssue(`${t('桌面桥接失败', 'Desktop bridge failed')}: ${error instanceof Error ? error.message : String(error)}`); setBundledLoading(false) }
    })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    if (!remoteControl) { setRemoteReady(true); setRemoteAvailable(false); return }
    let cancelled = false
    setRemoteReady(false); setRemoteIssue('')
    void remoteControl.read().then(result => {
      if (cancelled) return
      setRemoteEnabled(result.enabled); setRemoteAvailable(result.available); setRemoteReady(true)
    }).catch((error: unknown) => {
      if (cancelled) return
      setRemoteAvailable(false); setRemoteReady(true); setRemoteIssue(error instanceof Error ? error.message : String(error))
    })
    return () => { cancelled = true }
  }, [remoteControl])
  useEffect(() => {
    if (!installing) return undefined
    const desktop = (globalThis as { desktopNext?: Pick<DesktopBridge, 'state'> }).desktopNext
    if (desktop?.state === undefined) return undefined
    let cancelled = false
    const poll = (): void => {
      void desktop.state().then(snapshot => { if (!cancelled && snapshot.bundledPluginProgress !== undefined) setProgress(snapshot.bundledPluginProgress) }).catch(() => { /* The window reloads when setup finishes. */ })
    }
    poll()
    const timer = setInterval(poll, 400)
    return () => { cancelled = true; clearInterval(timer) }
  }, [installing])
  useEffect(() => { if (page > 0) slide.current?.querySelector('h1')?.focus({ preventScroll: true }) }, [page])

  async function navigate(next: number): Promise<void> {
    if (navigationLock.current || saving.current || remoteInFlight.current || next < 0 || next > lastPage) return
    navigationLock.current = true
    setTransitioning(true)
    try {
      if (!mounted.current) return
      setPage(next); setFailure('')
    } finally {
      if (mounted.current) setTransitioning(false)
      navigationLock.current = false
    }
  }

  async function finish(skip: boolean): Promise<void> {
    if (saving.current || navigationLock.current || installInFlight.current || remoteInFlight.current) return
    saving.current = true
    setBusy(true); setFailure('')
    try {
      await bridge.command(skip ? { type: 'onboarding-skip', profile: state.selected } : { type: 'onboarding-complete', profile: state.selected })
    } catch (error) {
      if (!mounted.current) return
      setFailure(error instanceof Error ? error.message : String(error)); setBusy(false); saving.current = false
    }
  }

  async function installBundled(): Promise<void> {
    if (installInFlight.current || saving.current || navigationLock.current) return
    installInFlight.current = true
    const run = ++installRun.current
    setFailure(''); setInstalling(true); setProgress({ done: 0, total: bundled.length })
    try {
      const report = await bridge.command({ type: 'onboarding-install-bundled', profile: state.selected }) as BundledInstallReport | undefined
      if (!mounted.current || run !== installRun.current) return
      installInFlight.current = false; setInstallFinished(true); setInstalling(false)
      if (report === undefined || report.failed.length > 0) {
        setProgress(undefined)
        const failed = report?.failed.map(item => item.name).join(', ')
        setFailure(`${t('部分预装插件未安装', 'Some bundled plugins were not installed')}${failed ? `: ${failed}` : ''}`)
        return
      }
      await navigate(remotePage)
    } catch (error) {
      if (!mounted.current || run !== installRun.current) return
      installInFlight.current = false; setInstallFinished(true); setInstalling(false); setProgress(undefined)
      setFailure(error instanceof Error ? error.message : String(error))
    }
  }

  function primaryAction(): void {
    if (page === lastPage) { void finish(false); return }
    if (page === bundledPage) {
      if (installFinished || bundled.length === 0) { void navigate(remotePage); return }
      void installBundled(); return
    }
    void navigate(page + 1)
  }

  async function skipCurrentPage(): Promise<void> {
    if (navBusy || installing || skipping || saving.current || installInFlight.current || remoteInFlight.current) return
    setTransitioning(true); setSkipping(true); setFailure('')
    try {
      await bridge.command({ type: 'onboarding-skip-bundled', profile: state.selected })
      if (!mounted.current) return
      installRun.current += 1
      installInFlight.current = false
      setInstalling(false); setProgress(undefined); setInstallFinished(false)
      await navigate(remotePage)
    } catch (error) {
      if (mounted.current) setFailure(error instanceof Error ? error.message : String(error))
    } finally {
      if (mounted.current) { setSkipping(false); setTransitioning(false) }
    }
  }

  async function toggleRemote(): Promise<void> {
    if (!remoteControl || !remoteReady || !remoteAvailable || remoteInFlight.current || navBusy) return
    const next = !remoteEnabled
    remoteInFlight.current = true; setRemoteBusy(true); setRemoteIssue('')
    try {
      const applied = await remoteControl.set(next)
      if (mounted.current) setRemoteEnabled(applied)
    } catch (error) {
      if (mounted.current) setRemoteIssue(error instanceof Error ? error.message : String(error))
    } finally {
      remoteInFlight.current = false
      if (mounted.current) setRemoteBusy(false)
    }
  }

  const back = page > 0 ? <button type="button" className="back-link" disabled={navBusy || installing} onClick={() => { void navigate(page - 1) }}><ArrowLeft className="icon" aria-hidden="true" />{t('上一步', 'Back')}</button> : null
  let footer: ReactNode = null
  if (page > 0) {
    footer = <footer className="footer">
      {back}
      {page === bundledPage && <div className="right-tools">
        <div className="skip-hint"><Lightbulb className="icon" aria-hidden="true" /><span>{t('如果你自己能在插件市场安装需要的插件，或此次是升级安装、不需要改动已安装的插件，请点击', 'If you can install the plugins you need from the Plugin Market yourself, or this upgrade does not require changing installed plugins, click')}</span><ArrowRight className="icon" aria-hidden="true" /></div>
        <button type="button" className="skip-btn" disabled={navBusy || installing || skipping} onClick={() => { void skipCurrentPage() }}>{t('跳过', 'Skip')}<ArrowRight className="icon" aria-hidden="true" /></button>
      </div>}
      {page === lastPage && <div className="right-tools"><span className="footer-note"><SlidersHorizontal className="icon" aria-hidden="true" />{t('进入应用后，所有设置都可以在「设置」中随时调整。', 'You can adjust every setting later in Settings.')}</span></div>}
    </footer>
  }

  return <div className={`next-onboarding${embedded ? '' : ' is-native'}`} lang={locale} data-page={page} aria-busy={busy || installing || remoteBusy}>
    <div className={`app page-${['welcome', 'market', 'computer', 'bundled', 'remote', 'recovery'][page]}${installing ? ' is-installing' : ''}`} style={{ transform: `scale(${String(scale)})` } as CSSProperties}>
      <div ref={slide} className="slide-area" key={page}>
        {page === 0 && <WelcomePage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void navigate(1) }} />}
        {page === 1 && <MarketPage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void navigate(2) }} />}
        {page === 2 && <ComputerPage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void navigate(3) }} />}
        {page === bundledPage && <BundledPage t={t} disabled={disabled} busy={busy} onPrimary={primaryAction} bundledCount={pluginCount} bundledLoading={bundledLoading} hasPlugins={bundled.length > 0} installing={installing} installFinished={installFinished} currentPlugin={currentPlugin} currentDescription={currentDescription} categoryLabel={categoryLabel} percent={percent} progress={progress} issue={issue} bundled={bundled} />}
        {page === remotePage && <RemotePage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void navigate(lastPage) }} enabled={remoteEnabled} available={remoteAvailable} ready={remoteReady} saving={remoteBusy} issue={remoteIssue} canControl={remoteControl !== undefined} onToggle={() => { void toggleRemote() }} />}
        {page === lastPage && <RecoveryPage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void finish(false) }} />}
      </div>
      {failure && <div className="onboarding-alert" role="alert"><strong>{t('未能完成', 'Needs attention')}：</strong>{failure}</div>}
      {footer}
    </div>
  </div>
}

function Cta({ t, disabled, busy, onPrimary, icon, iconFirst = false, label, meta, busyLabel }: PrimaryProps & { icon?: ReactNode; iconFirst?: boolean; label: ReactNode; meta?: ReactNode; busyLabel?: string }) {
  return <div className="cta-row">
    <button type="button" className="cta" disabled={disabled || busy} onClick={onPrimary}>{busy ? <><LoaderCircle className="icon spin" aria-hidden="true" />{busyLabel ?? t('正在处理…', 'Working…')}</> : <>{iconFirst && icon}{label}{!iconFirst && icon}</>}</button>
    {meta}
  </div>
}

function TopBar({ t, page }: { t: Copy; page: number }) {
  return <>
    <header className="topbar">
      <div className="brand"><img src={brandLogo} alt="NONEAD" /><span className="brand-word">NONEAD</span><span className="brand-divider"></span><span className="brand-product">DSH Desktop</span></div>
      <div className="top-meta"><span className="top-meta-dot"></span><span>{t('初始设置', 'Initial setup')}</span><span className="top-meta-sep"></span><span className="top-count">{String(page + 1).padStart(2, '0')} / 06</span></div>
    </header>
    <ol className="stepper" aria-label={t('设置进度', 'Setup progress')}>{[
      t('欢迎', 'Welcome'), t('插件市场', 'Plugin market'), t('自动电脑操作', 'Computer use'), t('预装插件', 'Bundled plugins'), t('远程控制', 'Remote control'), t('恢复模式', 'Recovery'),
    ].map((label, index) => <li key={label} className={`step${index === page ? ' active' : ''}${index < page ? ' done' : ''}`} aria-current={index === page ? 'step' : undefined}><span className="step-dot">{index < page ? <Check className="icon" aria-hidden="true" /> : index + 1}</span><span className="step-label">{label}</span></li>)}</ol>
  </>
}

function WelcomePage({ t, busy, disabled, onPrimary }: PrimaryProps) {
  return <>
    <TopBar t={t} page={0} />
    <div className="slide">
      <div className="copy">
        <div className="eyebrow"><span className="eyebrow-dot"></span><span>{t('初次见面', 'Welcome')}</span></div>
        <h1 tabIndex={-1}><span className="title-line">{t('欢迎使用', 'Welcome to')}</span><span className="title-line brand-line">Nonead DSH Desktop</span></h1>
        <p className="lede">{t('欢迎来到你的 AI 工作台。只需几步，完成基础设置。', 'Welcome to your AI workspace. A few quick steps to get set up.')}<br />{t('我们会带你认识插件市场、自动电脑操作与预装插件，', 'Explore the plugin market, computer use and bundled plugins,')}<br />{t('并准备好随时可用的恢复助手。', 'and get your recovery assistant ready when you need it.')}</p>
        <Cta t={t} busy={busy} disabled={disabled} onPrimary={onPrimary} icon={<ArrowRight className="icon" aria-hidden="true" />} label={t('开始设置', 'Start setup')} meta={<span className="cta-meta"><Clock3 className="icon" aria-hidden="true" />{t('约5分钟，如果跳过预装插件 约 1分钟', 'About 5 minutes; about 1 minute if you skip bundled plugins')}</span>} busyLabel={t('请稍候…', 'One moment…')} />
      </div>
      <section className="hero" aria-label="NONEAD DSH Desktop">
        <div className="hero-orbit"></div><span className="hero-spark s1"><Sparkles className="icon" aria-hidden="true" /></span><span className="hero-spark s2"><Sparkles className="icon" aria-hidden="true" /></span><span className="hero-spark s3"></span><span className="hero-spark s4"></span>
        <div className="hero-halo"><img className="hero-icon" src={brandLogo} alt={t('NONEAD 应用图标', 'NONEAD app icon')} draggable={false} /></div>
        <div className="hero-caption"><strong>{t('你的 AI 工作台，从这里开始。', 'Your AI workspace starts here.')}</strong><span className="hero-company">{t('苏州拓德机器人科技有限公司', 'Suzhou Tuode Robotics Technology Co., Ltd.')}</span><span>NONEAD.COM</span></div>
      </section>
    </div>
  </>
}

function MarketPage({ t, busy, disabled, onPrimary }: PrimaryProps) {
  return <>
    <TopBar t={t} page={1} />
    <div className="slide">
      <div className="copy">
        <div className="eyebrow"><Store className="icon" aria-hidden="true" /><span>{t('插件市场', 'Plugin market')}</span></div>
        <h1 tabIndex={-1}><span className="title-line">{t('需要的能力，', 'The capabilities you need,')}</span><span className="title-line">{t('一键装进工作台。', 'one click away.')}</span></h1>
        <p className="lede">{t('在插件市场发现社区精选插件，按需安装、随时管理。', 'Discover community plugins. Install on demand, manage anytime.')}<br />{t('不必一次配齐，只装当下真正用得上的。', 'No need to install everything. Start with what serves you now.')}</p>
        <Cta t={t} busy={busy} disabled={disabled} onPrimary={onPrimary} icon={<ArrowRight className="icon" aria-hidden="true" />} label={t('下一步', 'Continue')} />
      </div>
      <section className="market-card" aria-label={t('插件市场亮点', 'Plugin market highlights')}>
        <div className="market-head"><div className="tile-icon"><Puzzle className="icon" aria-hidden="true" /></div><h2>{t('给工作台，添几样趁手工具', 'Add the right tools to your workspace')}</h2><span className="soft-tag"><Sparkles className="icon" aria-hidden="true" />{t('按需选择', 'Pick what you need')}</span></div>
        <div className="feature-list">
          <div className="feature"><div className="feature-icon"><Search className="icon" aria-hidden="true" /></div><div><div className="feature-title">{t('发现好插件', 'Discover great plugins')}</div><p>{t('浏览社区精选的插件与扩展，按需挑选，让工作台更趁手。', 'Browse curated community plugins and extensions, and pick the ones that fit how you work.')}</p></div></div>
          <div className="feature"><div className="feature-icon"><Sparkles className="icon" aria-hidden="true" /></div><div><div className="feature-title">{t('让 AI 帮你找', 'Let AI find them for you')}</div><p>{t('告诉 AI 你想要什么，它能搜索市场、比较插件并协助安装。', 'Tell AI what you need. It can search the market, compare plugins and help you install them.')}</p></div></div>
          <div className="feature"><div className="feature-icon"><LayoutGrid className="icon" aria-hidden="true" /></div><div><div className="feature-title">{t('装好，也好管理', 'Easy to install, easier to manage')}</div><p>{t('在插件中心统一管理已安装的插件，随时启用、停用或卸载。', 'Manage installed plugins in one place. Enable, disable or remove them whenever you like.')}</p></div></div>
        </div>
        <div className="market-note"><Info className="icon" aria-hidden="true" /><span>{t('找不到心仪的功能？在搜索框输入关键词，或直接问问 AI。插件来自社区与第三方开发者，请按需选择。', 'Cannot find the right feature? Search by keyword or ask AI. Plugins come from the community and third-party developers, so install only what you need.')}</span></div>
      </section>
    </div>
  </>
}

function ComputerPage({ t, busy, disabled, onPrimary }: PrimaryProps) {
  return <>
    <TopBar t={t} page={2} />
    <div className="slide">
      <div className="copy">
        <div className="eyebrow"><MousePointer2 className="icon" aria-hidden="true" /><span>{t('自动电脑操作', 'Computer use')}</span></div>
        <h1 tabIndex={-1}><span className="title-line">{t('把重复操作，', 'Hand repetitive tasks')}</span><span className="title-line">{t('交给 AI 完成。', 'over to AI.')}</span></h1>
        <p className="lede">{t('「自动电脑操作」是内置的核心能力。经你授权后，AI 可以查看屏幕、', 'Computer use is built in. With your permission, AI can see the screen,')}<br />{t('移动鼠标、点击和输入文字，在多个应用之间连续完成任务。', 'move the mouse, click and type to complete tasks across apps.')}</p>
        <ul className="abilities">
          <li className="ability"><span className="ability-icon"><Scan className="icon" aria-hidden="true" /></span><div><strong>{t('看懂屏幕', 'See the screen')}</strong><p>{t('在授权范围内查看当前界面，理解窗口、按钮与页面内容。', 'Understand the current interface, including windows, buttons and page content.')}</p></div></li>
          <li className="ability"><span className="ability-icon"><MousePointer2 className="icon" aria-hidden="true" /></span><div><strong>{t('操作应用', 'Use your apps')}</strong><p>{t('像人一样移动鼠标、点击、输入文字，完成跨应用任务。', 'Move the mouse, click and type across apps to complete a task.')}</p></div></li>
          <li className="ability"><span className="ability-icon"><ShieldCheck className="icon" aria-hidden="true" /></span><div><strong>{t('由你掌控', 'You stay in control')}</strong><p>{t('任务开始前先征得同意；执行过程随时可以停止。', 'You approve the task before it starts, and can stop it at any time.')}</p></div></li>
        </ul>
        <Cta t={t} busy={busy} disabled={disabled} onPrimary={onPrimary} icon={<ArrowRight className="icon" aria-hidden="true" />} label={t('下一步', 'Continue')} />
      </div>
      <section className="ai-stage" aria-label={t('AI 操作应用示意', 'Illustration of AI operating an app')}>
        <div className="agent-chip"><span className="agent-dot"></span><Sparkles className="icon" aria-hidden="true" />{t('AI 正在操作', 'AI is working')}</div>
        <div className="window">
          <div className="window-bar"><span className="mini-logo"><Sparkles className="icon" aria-hidden="true" /></span><span className="window-app">NONEAD</span><span className="window-slash">/</span><span className="window-doc">{t('工作空间', 'Workspace')}</span><span className="window-saved"><Check className="icon" aria-hidden="true" />{t('已同步', 'Synced')}</span></div>
          <div className="window-body">
            <aside className="window-side"><div className="side-label">{t('工作空间', 'Workspace')}</div><div className="side-item"><FileText className="icon" aria-hidden="true" />{t('项目文档', 'Project docs')}</div><div className="side-item active"><Folder className="icon" aria-hidden="true" />{t('周报', 'Weekly report')}</div><div className="side-item"><Clock className="icon" aria-hidden="true" />{t('最近', 'Recent')}</div></aside>
            <div className="window-main"><div className="doc-kicker">{t('今日待办', 'Today')}</div><h3>{t('本周工作周报', 'Weekly team report')}</h3><p className="doc-sub">{t('AI 正在按照你的指令，有条不紊地完成。', 'AI is carrying out your instructions, step by step.')}</p>
              <div className="task-list"><div className="task"><span className="task-check"><Check className="icon" aria-hidden="true" /></span><span>{t('整理本周项目进展', 'Summarize this week’s progress')}</span></div><div className="task"><span className="task-check"><Check className="icon" aria-hidden="true" /></span><span>{t('生成周报文档', 'Draft the report')}</span></div><div className="task active"><span className="task-check"><Check className="icon" aria-hidden="true" /></span><span>{t('发送给团队', 'Send to the team')}</span><span className="task-action"><Send className="icon" aria-hidden="true" />{t('发送', 'Send')}</span></div></div>
            </div>
          </div>
        </div>
        <div className="pointer-wrap"><span className="pointer-ring"></span><svg className="pointer-svg" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 3.2 L22 12.2 L13.7 14.2 L10.1 22 Z" fill="#14271d" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" /></svg></div>
        <div className="stage-caption"><span><Scan className="icon" aria-hidden="true" />{t('查看屏幕', 'See the screen')}</span><span><MousePointer2 className="icon" aria-hidden="true" />{t('点击与输入', 'Click and type')}</span><span><CircleStop className="icon" aria-hidden="true" />{t('随时可停止', 'Stop anytime')}</span></div>
      </section>
    </div>
  </>
}

function BundledPage({ t, disabled, busy, onPrimary, bundledCount, bundledLoading, hasPlugins, installing, installFinished, currentPlugin, currentDescription, categoryLabel, percent, progress, issue, bundled }: PrimaryProps & {
  bundledCount: string; bundledLoading: boolean; hasPlugins: boolean; installing: boolean; installFinished: boolean; currentPlugin?: BundledPluginSummary; currentDescription?: string; categoryLabel?: string; percent: number; progress: DesktopState['bundledPluginProgress']; issue?: string; bundled: readonly BundledPluginSummary[]
}) {
  const countOf = (category: string): number => bundled.filter(plugin => plugin.category === category).length
  const categories = [
    { icon: <Layers className="icon" aria-hidden="true" />, title: t('核心能力', 'Core tools'), count: countOf('core'), desc: t('联网搜索、用量统计、费用看板，', 'Search, usage stats and costs,') + '\n' + t('基础能力一步到位。', 'ready from day one.') },
    { icon: <LayoutGrid className="icon" aria-hidden="true" />, title: t('记忆与工作台', 'Memory & workspace'), count: countOf('workspace'), desc: t('长期记忆、看板、文件与上下文管理，', 'Long-term memory, boards and files,') + '\n' + t('让工作更连贯。', 'so your work flows.') },
    { icon: <Bot className="icon" aria-hidden="true" />, title: t('智能体', 'Agents'), count: countOf('agent'), desc: t('多专家协作与提示词优化，', 'Expert collaboration and prompt tuning,') + '\n' + t('让灵感更快落地。', 'to turn ideas into results.') },
    { icon: <FileText className="icon" aria-hidden="true" />, title: t('办公与效率', 'Office & productivity'), count: countOf('docs'), desc: t('文档、表格、演示与定时任务，', 'Docs, sheets, slides and schedules,') + '\n' + t('覆盖日常高频场景。', 'for everyday work.') },
    { icon: <CodeXml className="icon" aria-hidden="true" />, title: t('编程与扩展', 'Coding & extensibility'), count: countOf('engineering'), desc: t('代理编排、插件开发，', 'Orchestrate agents, build plugins,') + '\n' + t('开箱即用，为创作提速。', 'ready to speed up your builds.') },
    { icon: <Monitor className="icon" aria-hidden="true" />, title: t('远程与桌面操作', 'Remote & desktop'), count: countOf('robot'), desc: t('手机或网页远程操控桌面，', 'Control your desktop remotely,') + '\n' + t('离开时，任务也能继续。', 'so work continues when you step away.') },
    { icon: <Plug className="icon" aria-hidden="true" />, title: t('集成与连接', 'Integrations'), count: countOf('integration'), desc: t('接入 MCP、飞书与企业微信，', 'Connect MCP, Feishu and WeCom,') + '\n' + t('让工作流跨应用衔接。', 'and link workflows across apps.') },
  ]
  const installLabel = installFinished ? t('继续下一步', 'Continue') : t('安装预装插件', 'Install bundled plugins')
  return <>
    <TopBar t={t} page={3} />
    <div className="slide">
      <div className="copy">
        <div className="eyebrow"><Package className="icon" aria-hidden="true" /><span>{t('预装插件', 'Bundled plugins')} · {t('共', '')} {bundledCount} {t('个', '')}</span></div>
        <h1 tabIndex={-1}><span className="title-line">{t('开箱即用，', 'Ready out of the box.')}</span><span className="title-line">{t('常用能力已备好。', 'The essentials are built in.')}</span></h1>
        <p className="lede">{t('我们内置了 {count} 个插件，涵盖记忆、办公、创作与自动化。', '{count} built-in plugins for memory, office work and automation.', { count: bundledCount })}<br />{t('点击「安装预装插件」，一次装好，省去逐个寻找。', 'Click “Install bundled plugins” to set everything up at once.')}</p>
        {installing
          ? <div className="install-panel" aria-live="polite" aria-busy="true">
            <div className="install-head"><LoaderCircle className="icon spin" aria-hidden="true" />{t('正在安装预装插件', 'Installing bundled plugins')}</div>
            {currentPlugin === undefined
              ? <div className="install-name">{t('准备中……', 'Preparing…')}</div>
              : <><div className="install-name">{currentPlugin.name}</div><div className="install-meta-row">{categoryLabel === undefined ? null : <span className="install-chip">{categoryLabel}</span>}<span>v{currentPlugin.version}</span>{currentPlugin.author === undefined ? null : <span>{t('作者', 'by')} {currentPlugin.author}</span>}</div>{currentDescription === undefined ? null : <p className="install-desc">{currentDescription}</p>}</>}
            <p className="install-hint">{t('装好后可在左侧「插件」页或设置的插件市场里找到它。', 'Once installed, find it under Plugins in the sidebar or the plugin market in Settings.')}</p>
            <div className="install-meter" role="progressbar" aria-label={t('预装插件安装进度', 'Bundled plugin install progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${String(percent)}%` }} /></div>
            <p className="install-count">{progress === undefined ? t('准备中……', 'Preparing…') : `${String(progress.done)}/${String(progress.total)}`}</p>
          </div>
          : <Cta t={t} busy={busy} disabled={disabled} onPrimary={onPrimary} icon={<Download className="icon" aria-hidden="true" />} iconFirst label={installLabel} meta={<span className="cta-meta"><Sparkles className="icon" aria-hidden="true" />{t('自动完成，无需逐个安装', 'Automatic — no one-by-one setup')}</span>} />}
      </div>
      <section className="bundle-card" aria-label={t('预装插件分类', 'Bundled plugin categories')}>
        <div className="bundle-head"><div className="bundle-head-icon"><Package className="icon" aria-hidden="true" /></div><div><h2>{t('预装插件一览', 'Bundled plugins at a glance')}</h2><p className="head-sub">{t('共 {count} 个插件 · 7 大分类', '{count} plugins · 7 categories', { count: bundledCount })}</p></div><span className="bundle-badge"><Sparkles className="icon" aria-hidden="true" />{t('随安装包内置', 'Included in the installer')}</span></div>
        {bundledLoading
          ? <div className="bundled-loading"><LoaderCircle className="icon spin" aria-hidden="true" />{t('正在读取预装插件…', 'Loading bundled plugins…')}</div>
          : !hasPlugins
            ? <div className="bundled-empty"><p>{t('这个安装包没有附带插件。', 'This installer carries no plugins.')}</p>{issue === undefined ? null : <small>{issue}</small>}</div>
            : <div className="categories">
              {categories.map(category => <div className="cat" key={category.title}><div className="cat-icon">{category.icon}</div><div className="cat-main"><div className="cat-top"><span className="cat-title">{category.title}</span><span className="cat-count">{String(category.count)}</span></div><p className="cat-desc">{category.desc.split('\n').map((line, index) => <span key={index}>{index > 0 && <br />}{line}</span>)}</p></div></div>)}
              <div className="cat callout"><div className="callout-icon"><Zap className="icon" aria-hidden="true" /></div><div><strong>{t('点一下，全部装好', 'One click. All set.')}</strong><span>{t('无需逐个寻找安装，', 'No hunting or installing one by one.')}<br />{t('常用能力即刻就绪。', 'Your essential tools are ready.')}</span></div></div>
            </div>}
      </section>
    </div>
  </>
}

function RemotePage({ t, busy, disabled, onPrimary, enabled, available, ready, saving, issue, canControl, onToggle }: PrimaryProps & {
  enabled: boolean; available: boolean; ready: boolean; saving: boolean; issue: string; canControl: boolean; onToggle(): void
}) {
  const off = !enabled
  const stateClass = !ready || saving ? 'saving' : enabled ? 'on' : 'off'
  const stateLabel = !ready ? t('读取中…', 'Loading…') : saving ? t('正在同步…', 'Syncing…') : !available ? t('当前不可用', 'Unavailable') : enabled ? t('已启用', 'Enabled') : t('默认关闭', 'Off by default')
  return <>
    <TopBar t={t} page={4} />
    <div className="slide">
      <div className="copy">
        <div className="eyebrow"><MonitorSmartphone className="icon" aria-hidden="true" /><span>{t('远程控制', 'Remote control')}</span></div>
        <h1 tabIndex={-1}><span className="title-line">{t('离开电脑，', 'Step away from your desk,')}</span><span className="title-line">{t('也能继续。', 'and keep going.')}</span></h1>
        <p className="lede">{t('通过 Agents Anywhere，在手机、平板或其他电脑上，', 'Use Agents Anywhere to continue your Agent conversations')}<br />{t('继续与你的 Agent 对话。', 'from your phone, tablet or another computer.')}</p>
        <section className={`remote-control-card${enabled ? ' on' : ''}`} aria-label={t('远程控制开关', 'Remote control switch')}>
          <div className="remote-control-icon"><Smartphone className="icon" aria-hidden="true" /></div>
          <div className="remote-control-copy"><div className="remote-title-row"><span className="remote-title">{t('启用远程控制', 'Enable remote control')}</span><span className={`remote-state ${stateClass}`} role="status">{saving && <LoaderCircle className="icon spin" aria-hidden="true" />}{stateLabel}</span></div>
            {enabled
              ? <p className="remote-desc">{t('已同步开启「插件 → 实验性插件 → ', 'Remote control is on. The ')}<strong>{t('Agent 接入', 'Agent Bridge')}</strong>{t('」。', ' plugin is now enabled under Plugins → Experimental plugins.')}<br />{t('关闭远程控制时，它也会一并关闭。', 'Turning remote control off also turns it off.')}</p>
              : <p className="remote-desc">{t('开启后，将同步启用「插件 → 实验性插件 → ', 'Turning this on also enables ')}<strong>{t('Agent 接入', 'Agent Bridge')}</strong>{t('」。', ' under Plugins → Experimental plugins.')}<br />{t('关闭远程控制时，它也会同步关闭。', 'Turning it off disables it too.')}</p>}
          </div>
          <button type="button" className={`switch-demo${enabled ? ' on' : ''}`} role="switch" aria-checked={enabled} aria-label={t('启用远程控制', 'Enable remote control')} disabled={!ready || !canControl || !available || saving || busy || disabled} onClick={onToggle}><span className="switch-knob"></span></button>
        </section>
        {issue !== '' && <p className="remote-error" role="alert">{issue}</p>}
        {!canControl && <p className="remote-unavailable" role="status">{t('当前窗口无法修改远程控制，请从桌面应用打开初始化设置。', 'Remote control cannot be changed in this window. Open setup from the desktop app.')}</p>}
        {canControl && ready && !available && issue === '' && <p className="remote-unavailable" role="status">{t('安装包中未找到 Agent 接入组件，请重新安装或检查随包插件。', 'Agent Bridge is missing from this installation. Reinstall or check the bundled plugins.')}</p>}
        <div className="version-notice" role="note"><span className="version-notice-icon"><TriangleAlert className="icon" aria-hidden="true" /></span><div><span className="version-notice-title">{t('版本要求', 'Version requirement')}</span><p className="version-notice-text">{t('该版本只支持 ', 'This version supports ')}<strong>Agents Anywhere 3.0.1 {t('以上版本', 'or later')}</strong>。</p></div></div>
        <Cta t={t} busy={busy} disabled={disabled || saving || !ready} onPrimary={onPrimary} icon={<ArrowRight className="icon" aria-hidden="true" />} label={t('下一步', 'Continue')} meta={<span className="cta-meta"><Link2 className="icon" aria-hidden="true" /><span>{t('完成后，在侧边栏的「远程控制」中登录并配对。', 'After setup, sign in and pair from Remote control in the sidebar.')}</span></span>} />
      </div>
      <section className="remote-stage" aria-label={t('在手机与电脑间继续对话示意', 'Illustration of continuing a conversation across devices')}>
        <div className="agent-chip"><span className="agent-dot"></span><MonitorSmartphone className="icon" aria-hidden="true" />{t('跨设备接着聊', 'Keep chatting across devices')}</div>
        <div className="remote-desktop" aria-hidden="true">
          <div className="rd-top"><span className="rd-dots"><i></i><i></i><i></i></span><span className="rd-app-icon"><Sparkles className="icon" aria-hidden="true" /></span><span className="rd-app-name">DSH Desktop</span><span className="rd-conn"><i></i>{t('远程会话', 'Remote session')}</span></div>
          <div className="rd-body"><aside className="rd-side"><span className="rd-side-logo"><Sparkles className="icon" aria-hidden="true" /></span><span className="rd-side-item active"><MessageCircle className="icon" aria-hidden="true" /></span><span className="rd-side-item"><Folder className="icon" aria-hidden="true" /></span><span className="rd-side-item"><LayoutGrid className="icon" aria-hidden="true" /></span></aside>
            <div className="rd-main"><div className="rd-prompt">{t('帮我检查发布前的待办，', 'Check the pre-release to-dos,')}<br />{t('把还没确认的列出来。', 'and list what is still unconfirmed.')}</div><div className="rd-agent-head"><span className="rd-agent-avatar"><Sparkles className="icon" aria-hidden="true" /></span><span className="rd-agent-name">Agent</span><span className="rd-working"><i></i>{t('已核对', 'Checked')}</span></div><div className="rd-result"><span className="rd-result-icon"><ListChecks className="icon" aria-hidden="true" /></span><span>{t('发布前检查', 'Pre-release checklist')}</span><span className="rd-result-meta">{t('2 项已确认 · 1 项待确认', '2 confirmed · 1 pending')}</span></div>
              <div className="rd-tasks"><div className="rd-task"><span className="rd-tick"><Check className="icon" aria-hidden="true" /></span><span>{t('构建与测试结果', 'Build and test results')}</span><em>{t('通过', 'Passed')}</em></div><div className="rd-task pending"><span className="rd-tick"><Clock className="icon" aria-hidden="true" /></span><span>{t('版本号与更新说明', 'Version and release notes')}</span><em>{t('待确认', 'Pending')}</em></div><div className="rd-task"><span className="rd-tick"><Check className="icon" aria-hidden="true" /></span><span>{t('发布分支与变更记录', 'Release branch and changelog')}</span><em>{t('通过', 'Passed')}</em></div></div>
            </div>
          </div>
        </div>
        <div className="remote-phone" aria-hidden="true"><div className="rp-island"></div><div className="rp-status"><span>09:41</span><span className="rp-status-right"><Wifi className="icon" aria-hidden="true" /><i className="rp-battery"><b></b></i></span></div><div className="rp-head"><span className="rp-back"><ChevronLeft className="icon" aria-hidden="true" /></span><div className="rp-title"><strong>{t('远程控制', 'Remote control')}</strong><span><i></i>{t('已连接', 'Connected')}</span></div><span className="rp-more"><i></i><i></i><i></i></span></div><div className="rp-chat"><div className="rp-msg agent">{t('预发布检查已完成，有一项需要你确认。', 'The pre-release check is done. One item needs your confirmation.')}</div><div className="rp-msg user">{t('是哪一项？', 'Which one?')}</div><div className="rp-msg agent">{t('只有发布说明仍待确认，另外两项已通过。', 'Only the release notes are pending. The other two passed.')}</div></div><div className="rp-input"><span>{t('继续对话…', 'Keep chatting…')}</span><span className="rp-send"><ArrowRight className="icon" aria-hidden="true" /></span></div><div className="rp-home"></div></div>
        <div className="stage-caption"><span><Smartphone className="icon" aria-hidden="true" />{t('手机', 'Phone')}</span><span><Tablet className="icon" aria-hidden="true" />{t('平板', 'Tablet')}</span><span><Monitor className="icon" aria-hidden="true" />{t('其他电脑', 'Another computer')}</span></div>
      </section>
    </div>
  </>
}

function RecoveryPage({ t, busy, disabled, onPrimary }: PrimaryProps) {
  return <>
    <TopBar t={t} page={5} />
    <div className="slide">
      <div className="copy">
        <div className="eyebrow"><LifeBuoy className="icon" aria-hidden="true" /><span>{t('恢复模式', 'Recovery')}</span></div>
        <h1 tabIndex={-1}><span className="title-line">{t('遇到问题，', 'When things go wrong,')}</span><span className="title-line">{t('也有从容的退路。', 'there is a calm way back.')}</span></h1>
        <p className="lede">{t('「恢复助手」是你的安全后盾。即使某个 Profile 无法正常启动，', 'The Recovery Assistant is here if a Profile cannot start,')}<br />{t('也能在这里检查问题、选择修复方式，继续使用 DSH Desktop。', 'you can inspect it, choose a repair and keep using DSH Desktop.')}</p>
        <Cta t={t} busy={busy} disabled={disabled} onPrimary={onPrimary} icon={<ArrowRight className="icon" aria-hidden="true" />} label={t('完成并开始', 'Finish and start')} busyLabel={t('正在进入…', 'Opening…')} />
      </div>
      <section className="recovery-card" aria-label={t('恢复助手', 'Recovery Assistant')}>
        <div className="recovery-head"><div className="recovery-head-icon"><LifeBuoy className="icon" aria-hidden="true" /></div><h2>{t('恢复助手，帮你三步回到正轨', 'Recovery Assistant: three steps back on track')}</h2></div>
        <ol className="recovery-steps">
          <li className="recovery-step"><span className="recovery-num">1</span><div><strong>{t('打开恢复助手', 'Open the Recovery Assistant')}</strong><p>{t('当 Profile 无法正常启动时，仍可进入恢复助手。', 'Even if a Profile cannot start normally, you can still open the Recovery Assistant.')}</p></div></li>
          <li className="recovery-step"><span className="recovery-num">2</span><div><strong>{t('选择合适的修复方式', 'Choose the right repair')}</strong><p>{t('根据当前问题，按引导检查并选择可用的修复方案。', 'Follow the guided checks and choose the repair that fits the problem.')}</p></div></li>
          <li className="recovery-step"><span className="recovery-num">3</span><div><strong>{t('回到工作中', 'Get back to work')}</strong><p>{t('修复完成后重新进入桌面，继续原来的任务。', 'After the repair, return to the desktop and pick up where you left off.')}</p></div></li>
        </ol>
        <div className="recovery-assure"><ShieldCheck className="icon" aria-hidden="true" />{t('先检查，再修复。每一步都由你选择。', 'Check first, then repair. You choose every step.')}</div>
      </section>
    </div>
  </>
}
