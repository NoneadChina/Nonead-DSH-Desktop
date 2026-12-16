/** First-run introduction pages, using the existing Desktop theme and controls. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, Check, Keyboard, LifeBuoy, LoaderCircle, MousePointer2, Scan } from 'lucide-react'
import { Button } from '../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/button.tsx'
import { Switch } from '../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/switch.tsx'
import { Alert, AlertDescription } from '../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/alert.tsx'
import { DesktopFrame } from '../../../dsh-plugin-desktop-beta/src/native-ui/shared/DesktopFrame.tsx'
import type { DesktopBridge, DesktopState } from '../desktop-contract.ts'
import type { SetupNavigation } from '../../../dsh-plugin-desktop-beta/src/client/onboarding.tsx'
import './onboarding.css'
import brandLogo from '../../build/app-icon.png'
import { desktopTemplate, desktopText, type DesktopLocale } from '../desktop-i18n.ts'
import phoneArtwork from './assets/agents-anywhere-phone.webp'
import tabletArtwork from './assets/agents-anywhere-tablet.webp'

export function Onboarding({ state, locale, bridge, renderNavigation, embedded = false }: { state: Pick<DesktopState, 'selected' | 'features'>; locale: DesktopLocale; bridge: Pick<DesktopBridge, 'command'>; renderNavigation: SetupNavigation; embedded?: boolean }) {
  const t = (zh: string, en: string, values?: Readonly<Record<string, string>>) => values ? desktopTemplate(locale, zh, en, values) : desktopText(locale, zh, en)
  const [page, setPage] = useState(0)
  const [direction, setDirection] = useState(1)
  const [transitioning, setTransitioning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [remote, setRemote] = useState(state.features.remoteControl)
  const slide = useRef<HTMLDivElement>(null)
  const navigationLock = useRef(false)
  const saving = useRef(false)
  const mounted = useRef(true)
  const animation = useRef<Animation | undefined>(undefined)
  const disabled = busy || transitioning
  const steps = [t('欢迎', 'Welcome'), t('插件市场', 'Plugin market'), t('远程控制', 'Remote control'), t('自动电脑操作', 'Computer use'), t('恢复模式', 'Recovery')]
  const lastPage = steps.length - 1
  const titles = [t('欢迎使用\nNonead DSH Desktop', 'Welcome to\nNonead DSH Desktop'), t('用插件，\n拓展更多可能。', 'Make room\nfor more possibilities.'), t('离开电脑，\n也能继续。', 'Keep going.\nAway from your desk.'), t('让 AI 帮你\n操作电脑。', 'Let AI work\non your desktop.'), t('遇到问题，\n从这里恢复。', 'A way back,\nwhen you need it.')]
  const descriptions = [
    t('为 Profile「{profile}」选好常用功能。\n几步设置，就可以开始。', 'Set up the essentials for Profile “{profile}”.\nA few choices, then you’re ready to go.', { profile: state.selected }),
    t('在插件页面浏览和安装社区插件，\n按需拓展你的工作环境。', 'Browse and install community plugins on the Plugins page\nto extend your workspace.'),
    t('通过 Agents Anywhere，在手机、平板或其他电脑上，\n继续与你的 Agent 对话。', 'Use Agents Anywhere on your phone, tablet or another computer\nto keep the conversation going.'),
    t('自动电脑操作是核心 dsh 自带的能力。在获得授权后，Agent 可以查看屏幕、移动鼠标、点击和输入，帮你完成跨应用的任务。', 'Computer use is built into core dsh. With your permission, the agent can see the screen, move the mouse, click and type to complete tasks across apps.'),
    t('恢复助手可以在 Profile 无法启动时打开。\n先检查问题，再选择合适的恢复方式。', 'The recovery assistant works even when a Profile cannot start.\nCheck what happened, then choose how to recover.'),
  ]

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; animation.current?.cancel() } }, [])
  useEffect(() => {
    if (page > 0 || direction < 0) slide.current?.querySelector('h1')?.focus({ preventScroll: true })
    slide.current?.closest('main')?.scrollTo({ top: 0 })
  }, [page, direction])

  async function navigate(next: number) {
    if (navigationLock.current || saving.current || next < 0 || next > lastPage) return
    navigationLock.current = true
    setTransitioning(true)
    try {
      const nextDirection = next > page ? 1 : -1
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && slide.current) {
        const current = getComputedStyle(slide.current)
        animation.current = slide.current.animate([
          { opacity: current.opacity, transform: current.transform },
          { opacity: 0, transform: `translateX(${-nextDirection * 18}px)` },
        ], { duration: 180, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' })
        await animation.current.finished.catch(() => {})
      }
      if (!mounted.current) return
      setDirection(nextDirection); setPage(next)
    } finally {
      // Release the lock on every path: an early return (or a cancelled animation) used to leave
      // the wizard permanently unable to navigate.
      if (mounted.current) setTransitioning(false)
      navigationLock.current = false
    }
  }

  async function finish(skip: boolean) {
    if (saving.current || navigationLock.current) return
    saving.current = true
    setBusy(true); setFailure('')
    try {
      await bridge.command(skip ? { type: 'onboarding-skip', profile: state.selected }
        : { type: 'onboarding-complete', profile: state.selected, features: { remoteControl: remote } })
    } catch (error) {
      if (!mounted.current) return
      setFailure(error instanceof Error ? error.message : String(error))
      setBusy(false); saving.current = false
    }
  }

  return <>{embedded ? null : <DesktopFrame />}<div className="next-onboarding dshNativeContent" lang={locale}>
    <header className="next-onboarding-progress">
      <ol aria-label={t('引导进度', 'Setup progress')}>{steps.map((step, index) => <li key={step} aria-current={index === page ? 'step' : undefined}><span className="sr-only">{step}</span></li>)}</ol>
      <span>{page + 1} / {steps.length}</span>
    </header>
    <main className="next-onboarding-main" aria-busy={busy}>
      <div key={page} ref={slide} className="next-onboarding-slide" data-page={page} style={{ '--entry-x': `${direction * 22}px` } as CSSProperties}>
        <section className="next-onboarding-copy" aria-labelledby="onboarding-title">
          {page > 0 && <p className="next-onboarding-eyebrow">{steps[page]}</p>}
          <h1 id="onboarding-title" tabIndex={-1}>{titles[page]!.split('\n').map((line, i) => <span className="next-onboarding-reveal" key={i} style={{ animationDelay: `${80 + i * 130}ms` }}>{line}</span>)}</h1>
          <p className="next-onboarding-description next-onboarding-reveal">{descriptions[page]}</p>
          {page === 3 && <ul className="next-onboarding-computer-list next-onboarding-reveal">
            <li><strong>{t('看懂屏幕', 'See the screen')}</strong><p>{t('截取当前屏幕并识别窗口、文字和控件，需要支持图片输入的模型。', 'Captures the current screen and recognizes windows, text and controls. Requires a model with image input.')}</p></li>
            <li><strong>{t('操作应用', 'Control apps')}</strong><p>{t('移动鼠标、点击、拖拽、滚动和键盘输入，按任务步骤操作不同应用。', 'Moves the mouse, clicks, drags, scrolls and types to work across different apps step by step.')}</p></li>
            <li><strong>{t('由你掌控', 'Stay in control')}</strong><p>{t('由你授予系统权限；敏感操作仍受审批、安全策略与会话控制，可随时停止。', 'You grant the system permissions; sensitive actions remain subject to approvals, safety policies and session controls, and you can stop at any time.')}</p></li>
          </ul>}
          {page === 2 && <div className="next-onboarding-option next-onboarding-reveal">
            <div className="next-onboarding-toggle"><label htmlFor="onboarding-remote">{t('启用远程控制', 'Enable remote control')}</label><Switch id="onboarding-remote" checked={remote} disabled={disabled} onCheckedChange={setRemote} /></div>
            <p>{t('完成后，在侧边栏的“远程控制”中登录并配对。', 'After setup, sign in and pair your device in “Remote Control” in the sidebar.')}</p>
          </div>}
        </section>
        <aside className="next-onboarding-panel next-onboarding-reveal" aria-label={steps[page]}>
          {page === 0 && <div className="next-onboarding-wordmark" aria-hidden="true">
            <img className="next-onboarding-whale" src={brandLogo} width="1024" height="1024" alt="" draggable={false} /><span>NONEAD.COM</span>
          </div>}
          {page === 1 && <div className="next-onboarding-market">
            <h2 className="next-onboarding-market-title">{t('dshmarket · 逛一逛，点一下，装好。', 'dshmarket · Browse, click, done.')}</h2>
            <p className="next-onboarding-market-intro">{t('可选的可视化插件市场。在「插件」页启用后，从「插件市场」标签打开。', 'An optional visual plugin market. Enable it on the Plugins page, then open the Plugin Market tab.')}</p>
            <ol className="next-onboarding-market-list">
              <li>
                <span className="next-onboarding-market-number" aria-hidden="true">1</span>
                <div>
                  <strong>{t('逛社区插件', 'Browse community plugins')}</strong>
                  <p>{t('浏览 12,000+ 社区插件，支持搜索、分类、截图与评论，确认来源后一键安装。', 'Explore 12,000+ community plugins with search, categories, screenshots and comments, then install in one click after confirming the source.')}</p>
                </div>
              </li>
              <li>
                <span className="next-onboarding-market-number" aria-hidden="true">2</span>
                <div>
                  <strong>{t('让 AI 帮你找', 'Ask AI to find plugins')}</strong>
                  <p>{t('在对话中输入 /find-plugin，描述你需要的功能，AI 会推荐合适的插件并给出安装入口。', 'Type /find-plugin in chat and describe what you need; AI recommends matching plugins with an install entry.')}</p>
                </div>
              </li>
              <li>
                <span className="next-onboarding-market-number" aria-hidden="true">3</span>
                <div>
                  <strong>{t('装好之后也好管', 'Stay in control after installing')}</strong>
                  <p>{t('插件可单独或批量更新；收藏、分组、备注常用项；配置支持导出、WebDAV 与私有 Gist 备份恢复。', 'Update plugins individually or all at once; favorite, group and annotate them; export your setup or back it up to WebDAV or a private Gist.')}</p>
                </div>
              </li>
            </ol>
            <p className="next-onboarding-market-note">{t('插件由第三方开发者提供，市场收录不代表安全审核。安装前可查看文件、网络与命令行为扫描结果，请确认来源可信。', 'Plugins are provided by third-party developers. A listing is not a security review. Check the static scan of file, network and command behavior before installing, and only install from sources you trust.')}</p>
          </div>}
          {page === 2 && <figure className="next-onboarding-devices" aria-hidden="true">
            <img className="next-onboarding-tablet" src={tabletArtwork} width="1500" height="1067" alt="" draggable={false} />
            <img className="next-onboarding-phone" src={phoneArtwork} width="720" height="1487" alt="" draggable={false} />
          </figure>}
          {page === 3 && <figure className="next-onboarding-computer" aria-hidden="true">
            <div className="next-onboarding-screen">
              <div className="next-onboarding-screen-toolbar"><i /><i /><i /></div>
              <div className="next-onboarding-screen-content">
                <div className="next-onboarding-screen-sidebar"><i /><i /><i /></div>
                <div className="next-onboarding-screen-document"><i /><i /><i /><div className="next-onboarding-screen-selection" /></div>
              </div>
              <MousePointer2 className="next-onboarding-pointer" />
            </div>
            <figcaption><span><Scan />{t('查看', 'See')}</span><span><MousePointer2 />{t('点击', 'Click')}</span><span><Keyboard />{t('输入', 'Type')}</span></figcaption>
          </figure>}
          {page === 4 && <div className="next-onboarding-recovery">
            <h2 className="next-onboarding-recovery-title"><LifeBuoy aria-hidden="true" />{t('恢复助手', 'Recovery Assistant')}</h2>
            <ol>
              <li><strong>{t('打开恢复助手', 'Open the recovery assistant')}</strong><p>{t('托盘菜单 → 恢复助手。也可以在设置的“重启”菜单中选择进入恢复模式。', 'Choose Recovery Assistant in the tray menu, or restart into recovery from the Restart menu in Settings.')}</p></li>
              <li><strong>{t('选择恢复方式', 'Choose a recovery option')}</strong><p>{t('尝试临时安全模式、修复 Profile，或回滚到最近成功启动的配置。', 'Try temporary safe mode, repair the Profile, or restore its last successful-start configuration.')}</p></li>
              <li><strong>{t('回到工作中', 'Get back to work')}</strong><p>{t('完成后点击“启动或重试”。仍有问题时，可以导出诊断信息。', 'Choose “Start or retry” when ready. If the issue remains, export diagnostics for help.')}</p></li>
            </ol>
          </div>}
        </aside>
        <div className="next-onboarding-actions">
          <Button className="next-onboarding-next" size="lg" disabled={disabled} onClick={() => void (page === lastPage ? finish(false) : navigate(page + 1))}>
            {busy ? <><LoaderCircle className="animate-spin" />{t('正在进入…', 'Opening…')}</> : page === lastPage ? <>{t('完成并开始', 'Finish and start')}<Check /></> : <>{t('下一步', 'Continue')}<ArrowRight /></>}
          </Button>
        </div>
      </div>
      {failure && <Alert variant="destructive" className="next-onboarding-error"><AlertDescription>{failure}</AlertDescription></Alert>}
    </main>
    <nav className="next-onboarding-nav" aria-label={t('引导导航', 'Setup navigation')}>
      {renderNavigation({ busy: disabled, onBack: page > 0 ? () => void navigate(page - 1) : undefined, onSkip: () => void finish(true) })}
    </nav>
  </div></>
}
