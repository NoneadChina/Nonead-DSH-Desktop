/** Five-step Desktop setup, following the approved warm-white and forest-green visual system. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, Check, ChevronLeft, CircleStop, Clock, Clock3,
  FileText, Folder, Info, LayoutGrid, LifeBuoy, Link2, ListChecks,
  LoaderCircle, MessageCircle, Monitor, MonitorSmartphone, MousePointer2, Puzzle,
  Scan, Search, Send, ShieldCheck, SlidersHorizontal, Smartphone, Sparkles, Store, Tablet,
  TriangleAlert, Wifi, Zap,
} from 'lucide-react'
import type { DesktopBridge, DesktopState } from '../desktop-contract.ts'
import type { SetupNavigation } from '../../../dsh-plugin-desktop-beta/src/client/onboarding.tsx'
import type { RemoteControl } from '../remote-control.ts'
import './onboarding.css'
import brandLogo from '../../build/app-icon.png'
import { desktopTemplate, desktopText, type DesktopLocale } from '../desktop-i18n.ts'
type OnboardingState = Pick<DesktopState, 'selected'>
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
  const [remoteEnabled, setRemoteEnabled] = useState(false)
  const [remoteAvailable, setRemoteAvailable] = useState(true)
  const [remoteReady, setRemoteReady] = useState(false)
  const [remoteBusy, setRemoteBusy] = useState(false)
  const [remoteIssue, setRemoteIssue] = useState('')
  const [scale, setScale] = useState(1)
  const slide = useRef<HTMLDivElement>(null)
  const navigationLock = useRef(false)
  const saving = useRef(false)
  const remoteInFlight = useRef(false)
  const mounted = useRef(true)

  const steps = [t('欢迎', 'Welcome'), t('插件市场', 'Plugin market'), t('自动电脑操作', 'Computer use'), t('远程控制', 'Remote control'), t('恢复模式', 'Recovery')]
  const remotePage = 3
  const lastPage = steps.length - 1
  const navBusy = busy || transitioning || remoteBusy

  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    const fit = (): void => { setScale(Math.min(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT)) }
    fit()
    window.addEventListener('resize', fit)
    return () => { window.removeEventListener('resize', fit) }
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
    if (saving.current || navigationLock.current || remoteInFlight.current) return
    saving.current = true
    setBusy(true); setFailure('')
    try {
      await bridge.command(skip ? { type: 'onboarding-skip', profile: state.selected } : { type: 'onboarding-complete', profile: state.selected })
    } catch (error) {
      if (!mounted.current) return
      setFailure(error instanceof Error ? error.message : String(error)); setBusy(false); saving.current = false
    }
  }

  function primaryAction(): void {
    if (page === lastPage) { void finish(false); return }
    void navigate(page + 1)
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

  const back = page > 0 ? <button type="button" className="back-link" disabled={navBusy} onClick={() => { void navigate(page - 1) }}><ArrowLeft className="icon" aria-hidden="true" />{t('上一步', 'Back')}</button> : null
  let footer: ReactNode = null
  if (page > 0) {
    footer = <footer className="footer">
      {back}
      {page === lastPage && <div className="right-tools"><span className="footer-note"><SlidersHorizontal className="icon" aria-hidden="true" />{t('进入应用后，所有设置都可以在「设置」中随时调整。', 'You can adjust every setting later in Settings.')}</span></div>}
    </footer>
  }

  return <div className={`next-onboarding${embedded ? '' : ' is-native'}`} lang={locale} data-page={page} aria-busy={busy || remoteBusy}>
    <div className={`app page-${['welcome', 'market', 'computer', 'remote', 'recovery'][page]}`} style={{ transform: `scale(${String(scale)})` } as CSSProperties}>
      <div ref={slide} className="slide-area" key={page}>
        {page === 0 && <WelcomePage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void navigate(1) }} />}
        {page === 1 && <MarketPage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void navigate(2) }} />}
        {page === 2 && <ComputerPage t={t} busy={busy} disabled={navBusy} onPrimary={() => { void navigate(3) }} />}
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
      <div className="top-meta"><span className="top-meta-dot"></span><span>{t('初始设置', 'Initial setup')}</span><span className="top-meta-sep"></span><span className="top-count">{String(page + 1).padStart(2, '0')} / 05</span></div>
    </header>
    <ol className="stepper" aria-label={t('设置进度', 'Setup progress')}>{[
      t('欢迎', 'Welcome'), t('插件市场', 'Plugin market'), t('自动电脑操作', 'Computer use'), t('远程控制', 'Remote control'), t('恢复模式', 'Recovery'),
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
        <p className="lede">{t('欢迎来到你的 AI 工作台。只需几步，完成基础设置。', 'Welcome to your AI workspace. A few quick steps to get set up.')}<br />{t('我们会带你认识插件市场、自动电脑操作与远程控制，', 'Explore the plugin market, computer use and remote control,')}<br />{t('并准备好随时可用的恢复助手。', 'and get your recovery assistant ready when you need it.')}</p>
        <Cta t={t} busy={busy} disabled={disabled} onPrimary={onPrimary} icon={<ArrowRight className="icon" aria-hidden="true" />} label={t('开始设置', 'Start setup')} meta={<span className="cta-meta"><Clock3 className="icon" aria-hidden="true" />{t('约1分钟即可完成', 'About 1 minute to get set up')}</span>} busyLabel={t('请稍候…', 'One moment…')} />
      </div>
      <section className="hero" aria-label="NONEAD DSH Desktop">
        <div className="hero-orbit"></div><span className="hero-spark s1"><Sparkles className="icon" aria-hidden="true" /></span><span className="hero-spark s2"><Sparkles className="icon" aria-hidden="true" /></span><span className="hero-spark s3"></span><span className="hero-spark s4"></span>
        <div className="hero-halo"><img className="hero-icon" src={brandLogo} alt={t('NONEAD 应用图标', 'NONEAD app icon')} draggable={false} /></div>
        <div className="hero-caption"><strong>{t('你的 AI 工作台，从这里开始。', 'Your AI workspace starts here.')}</strong><span className="hero-company">苏州拓德机器人科技有限公司</span><span>NONEAD.COM</span></div>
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
            <aside className="window-side"><div className="side-label">{'Workspace'}</div><div className="side-item"><FileText className="icon" aria-hidden="true" />{'Project docs'}</div><div className="side-item active"><Folder className="icon" aria-hidden="true" />{'Weekly report'}</div><div className="side-item"><Clock className="icon" aria-hidden="true" />{'Recent'}</div></aside>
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

function RemotePage({ t, busy, disabled, onPrimary, enabled, available, ready, saving, issue, canControl, onToggle }: PrimaryProps & {
  enabled: boolean; available: boolean; ready: boolean; saving: boolean; issue: string; canControl: boolean; onToggle(): void
}) {
  const off = !enabled
  const stateClass = !ready || saving ? 'saving' : enabled ? 'on' : 'off'
  const stateLabel = !ready ? t('读取中…', 'Loading…') : saving ? t('正在同步…', 'Syncing…') : !available ? t('当前不可用', 'Unavailable') : enabled ? t('已启用', 'Enabled') : t('默认关闭', 'Off by default')
  return <>
    <TopBar t={t} page={3} />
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
        {canControl && ready && !available && issue === '' && <p className="remote-unavailable" role="status">{t('安装包中未找到 Agent 接入组件，请重新安装或检查随安装包提供的组件。', 'Agent Bridge is missing from this installation. Reinstall or check the components included with the installer.')}</p>}
        <div className="version-notice" role="note"><span className="version-notice-icon"><TriangleAlert className="icon" aria-hidden="true" /></span><div><span className="version-notice-title">{t('版本要求', 'Version requirement')}</span><p className="version-notice-text">{t('该版本只支持 ', 'This version supports ')}<strong>Agents Anywhere 3.0.0 {t('以上版本', 'or later')}</strong>。</p></div></div>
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
        <div className="remote-phone" aria-hidden="true"><div className="rp-island"></div><div className="rp-status"><span>09:41</span><span className="rp-status-right"><Wifi className="icon" aria-hidden="true" /><i className="rp-battery"><b></b></i></span></div><div className="rp-head"><span className="rp-back"><ChevronLeft className="icon" aria-hidden="true" /></span><div className="rp-title"><strong>{'Remote control'}</strong><span><i></i>{'Connected'}</span></div><span className="rp-more"><i></i><i></i><i></i></span></div><div className="rp-chat"><div className="rp-msg agent">{'The pre-release check is done. One item needs your confirmation.'}</div><div className="rp-msg user">{'Which one?'}</div><div className="rp-msg agent">{'Only the release notes are pending. The other two passed.'}</div></div><div className="rp-input"><span>{'Keep chatting…'}</span><span className="rp-send"><ArrowRight className="icon" aria-hidden="true" /></span></div><div className="rp-home"></div></div>
        <div className="stage-caption"><span><Smartphone className="icon" aria-hidden="true" />{t('手机', 'Phone')}</span><span><Tablet className="icon" aria-hidden="true" />{t('平板', 'Tablet')}</span><span><Monitor className="icon" aria-hidden="true" />{t('其他电脑', 'Another computer')}</span></div>
      </section>
    </div>
  </>
}

function RecoveryPage({ t, busy, disabled, onPrimary }: PrimaryProps) {
  return <>
    <TopBar t={t} page={4} />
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
