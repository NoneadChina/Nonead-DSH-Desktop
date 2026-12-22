/** Sequence existing Desktop setup content inside the official onboarding surface. */
import { useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-settings-account/client'
import { Button, Toast } from '@deepseek-ai/dsh-client-ui-primitives'
import {
  Archive, ArrowRight, ArrowUpRight, BadgeCheck, Bookmark, Check, CirclePlay, FileText, Footprints,
  Heart, KeyRound, LibraryBig, Lightbulb, ListTree, MessageCircle, PackageOpen, Pause, Play, RefreshCw,
  Sparkles, Target, Waypoints, Wrench,
} from 'lucide-react'
import type { DesktopOnboardingBridge, DesktopOnboardingSnapshot } from '../setup-onboarding-bridge.ts'
import { onboardingText, type OnboardingCopyKey } from './onboarding-i18n.ts'

export type SetupNavigation = PropsRuntime<'onboarding.desktop.before'>['renderNavigation']
/** Languages the shared Desktop shell serves (the same set as the official frontend). */
export type SetupLocale = 'zh' | 'en' | 'ja' | 'es' | 'fr' | 'de' | 'ru' | 'pt'
export type SetupContent = (snapshot: DesktopOnboardingSnapshot, locale: SetupLocale, finish: DesktopOnboardingBridge['finish'], renderNavigation: SetupNavigation) => ReactNode

/** Vendor page opened by the final setup page; the shell hands http(s) URLs to the OS browser. */
const NONEAD_OPEN_SOURCE = 'https://www.nonead.com/dsh/open-source.html'
const NONEAD_OPEN_SOURCE_LOCALES = ['en', 'ja', 'es', 'fr', 'de', 'ru', 'pt', 'ko']

export function noneadOpenSourceUrl(locale: string): string {
  const language = locale.toLowerCase().split('-')[0] ?? 'en'
  if (language === 'zh') return NONEAD_OPEN_SOURCE
  return `https://www.nonead.com/dsh/open-source_${NONEAD_OPEN_SOURCE_LOCALES.includes(language) ? language : 'en'}.html`
}

/** The first step is always human; the remaining five are handled by Agent. */
const DONE_FLOW = [
  { icon: Target, human: true },
  { icon: ListTree },
  { icon: Wrench },
  { icon: CirclePlay },
  { icon: RefreshCw },
  { icon: Archive },
] as const

/** Five habits worth carrying into the next conversation. */
const DONE_TIPS = [
  { icon: Target },
  { icon: FileText },
  { icon: Footprints },
  { icon: BadgeCheck },
  { icon: LibraryBig },
] as const

type DoneSlide = 'flow' | 'tips'

/** Each section stays long enough to read; the progress rail mirrors this duration. */
const DONE_SLIDE_DURATION: Record<DoneSlide, number> = { flow: 8000, tips: 10000 }
const DONE_SLIDE_EXIT_MS = 620

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => { setReduced(query.matches) }
    update()
    query.addEventListener('change', update)
    return () => { query.removeEventListener('change', update) }
  }, [])
  return reduced
}

function usePageVisible(): boolean {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden')
  useEffect(() => {
    if (typeof document === 'undefined') return
    const update = () => { setVisible(document.visibilityState !== 'hidden') }
    document.addEventListener('visibilitychange', update)
    return () => { document.removeEventListener('visibilitychange', update) }
  }, [])
  return visible
}

function pendingSnapshot(value: DesktopOnboardingSnapshot | null): DesktopOnboardingSnapshot | null {
  return value?.required || value?.accountPending || value?.restartPending ? value : null
}

export function registerDesktopOnboarding(ctx: Context, content: SetupContent): void {
  const bridge = (window as unknown as { dshDesktopSetup?: DesktopOnboardingBridge }).dshDesktopSetup
  if (!bridge) return
  ctx.slots.inject('onboarding.desktop.before', () => ctx.slots.register({
    name: 'onboarding.desktop.before', inject: () => {
      const locale = ctx.locale.getLocale().active
      return { bridge, content, locale: locale as SetupLocale, zh: locale.startsWith('zh') }
    },
  }, DesktopOnboarding))
}

function DesktopOnboarding({ bridge, content, locale, zh, renderSurface, renderLoading, renderNext, renderNavigation, accountStatus }: PropsRuntime<'onboarding.desktop.before'> & {
  bridge: DesktopOnboardingBridge; content: SetupContent; locale?: SetupLocale; zh: boolean
}) {
  const [snapshot, setSnapshot] = useState<DesktopOnboardingSnapshot | null>()
  const [error, setError] = useState('')
  const [revision, refresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [doneSlide, setDoneSlide] = useState<DoneSlide>('flow')
  const [doneLeaving, setDoneLeaving] = useState<DoneSlide | null>(null)
  const [donePaused, setDonePaused] = useState(false)
  const [doneHovered, setDoneHovered] = useState(false)
  const [doneElapsed, setDoneElapsed] = useState(0)
  const [doneCycle, setDoneCycle] = useState(0)
  useEffect(() => {
    let disposed = false
    void bridge.read().then(value => {
      if (disposed) return
      setError('')
      setSnapshot(pendingSnapshot(value))
    }).catch(cause => { if (!disposed) setError(String(cause)) })
    return () => { disposed = true }
  }, [bridge, revision])
  useEffect(() => {
    if (!snapshot?.accountPending || snapshot.required || accountStatus !== 'credential-stored') return
    let disposed = false
    void bridge.dismissAccount(snapshot.profile).then(async () => {
      const next = snapshot.restartPending ? pendingSnapshot(await bridge.read()) : null
      if (!disposed) setSnapshot(next)
    }).catch(cause => { if (!disposed) setError(String(cause)) })
    return () => { disposed = true }
  }, [bridge, snapshot, accountStatus])
  const reducedMotion = usePrefersReducedMotion()
  const pageVisible = usePageVisible()
  const doneDuration = DONE_SLIDE_DURATION[doneSlide]
  const autoRunning = !donePaused && !doneHovered && !reducedMotion && pageVisible
  useEffect(() => {
    if (!doneLeaving) return
    const timer = window.setTimeout(() => { setDoneLeaving(null) }, DONE_SLIDE_EXIT_MS + 80)
    return () => { window.clearTimeout(timer) }
  }, [doneLeaving])
  useEffect(() => {
    if (!autoRunning) return
    const timer = window.setInterval(() => {
      setDoneElapsed(elapsed => Math.min(doneDuration, elapsed + 100))
    }, 100)
    return () => { window.clearInterval(timer) }
  }, [autoRunning, doneDuration])
  useEffect(() => {
    if (doneElapsed < doneDuration) return
    setDoneLeaving(doneSlide)
    setDoneSlide(doneSlide === 'flow' ? 'tips' : 'flow')
    setDoneCycle(cycle => cycle + 1)
    setDoneElapsed(0)
  }, [doneElapsed, doneDuration, doneSlide])
  if (error) return renderSurface(<div role="alert" style={{ padding: 48 }}>
    <p>{error}</p><Button onClick={() => { setError(''); setSnapshot(undefined); refresh(value => value + 1) }}>{onboardingText(locale, 'retry')}</Button>
  </div>)
  if (snapshot === undefined) return renderLoading()
  if (snapshot === null) return renderNext()
  if (!snapshot.required && !snapshot.accountPending) {
    // Use the official transient portal; onboarding-only styles are inactive
    // once this continuation returns to the ordinary shell.
    const apply = async () => {
      if (busy || !bridge.applyPending) return
      setBusy(true)
      try { await bridge.applyPending(snapshot.profile); setSnapshot(null) }
      catch (cause) { setError(String(cause)) }
      finally { setBusy(false) }
    }
    return <>{renderNext()}<Toast tone="success" holdMs={8000}
      text={onboardingText(locale, 'saved')}
      actions={[{ label: onboardingText(locale, 'restartNow'), onClick: () => { void apply() } }]}
      onDone={() => { setSnapshot(null) }} /></>
  }
  if (!snapshot.required) {
    if (accountStatus === 'credential-stored') return renderLoading()
    const dismiss = async () => {
      if (busy) return
      setBusy(true)
      try {
        await bridge.dismissAccount(snapshot.profile)
        const next = snapshot.restartPending ? pendingSnapshot(await bridge.read()) : null
        setSnapshot(next)
      } catch (cause) { setError(String(cause)) }
      finally { setBusy(false) }
    }
    const text = (key: OnboardingCopyKey, values?: Readonly<Record<string, string>>) => onboardingText(locale, key, values)
    const selectDoneSlide = (next: DoneSlide) => {
      if (next === doneSlide) return
      setDoneLeaving(doneSlide)
      setDoneSlide(next)
      setDoneCycle(cycle => cycle + 1)
      setDoneElapsed(0)
    }
    const onDoneTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const next: DoneSlide = doneSlide === 'flow' ? 'tips' : 'flow'
      selectDoneSlide(next)
      document.getElementById(next === 'flow' ? 'dsh-done-tab-flow' : 'dsh-done-tab-tips')?.focus()
    }
    const slideState = (slide: DoneSlide) => doneSlide === slide ? ' isActive' : doneLeaving === slide ? ' isLeaving' : ' isIdle'
    return renderSurface(<section className="dshDesktopAccountSetup" aria-labelledby="desktop-account-title" aria-busy={busy}>
      <div className="dshDone">
        <header className="dshDoneTop">
          <div className="dshDoneBrand">
            <span className="dshDoneBrandMark" aria-hidden="true"><Sparkles /></span>
            <span className="dshDoneBrandName">NONEAD</span>
            <span className="dshDoneBrandDivider" aria-hidden="true" />
            <span className="dshDoneBrandProduct">DSH Desktop</span>
          </div>
          <span className="dshDoneStatus"><i aria-hidden="true" />{text('doneHeader')}</span>
        </header>

        <div className="dshDoneHero">
          <div className="dshDoneCopy">
            <span className="dshDoneEyebrow"><span className="dshDoneEyebrowIcon" aria-hidden="true"><Check /></span>{text('doneKicker')}</span>
            <h1 id="desktop-account-title">{text('completeTitle')}</h1>
            <p className="dshDoneLead">{text('apiKeyBefore')}<code className="dshDoneProfile">{snapshot.profile}</code>{text('apiKeyAfter')}</p>
            {accountStatus === 'error' && <p className="dshDoneAlert" role="alert">{text('accountUnavailable')}</p>}
            <div className="dshDesktopAccountActions">
              <Button variant="primary" onClick={() => { window.open(noneadOpenSourceUrl(locale ?? (zh ? 'zh' : 'en')), '_blank', 'noopener,noreferrer') }}>{text('visitNonead')}<ArrowUpRight aria-hidden="true" /></Button>
              <Button variant="outline" disabled={busy} onClick={() => { void dismiss() }}>{text('notNow')}<Sparkles aria-hidden="true" /></Button>
            </div>
            <div className="dshDoneGratitude"><Heart aria-hidden="true" /><span>{text('thanks')}</span></div>
            <div className="dshDonePlugins">
              <span className="dshDonePluginsLabel">{text('donePluginLabel')}</span>
              <span className="dshDonePlugin"><i aria-hidden="true">UR</i>universal robots</span>
              <span className="dshDonePlugin"><i aria-hidden="true">SIM</i>ursim</span>
            </div>
          </div>

          <div className="dshDoneArt" aria-hidden="true">
            <span className="dshDoneHalo" />
            <Sparkles className="dshDoneSpark dshDoneSparkA" />
            <Sparkles className="dshDoneSpark dshDoneSparkB" />
            <div className="dshDoneWindow">
              <div className="dshDoneWinBar">
                <span className="dshDoneWinBrand"><span className="dshDoneWinMark"><Sparkles /></span>NONEAD DSH Desktop</span>
                <span className="dshDoneWinReady"><Check />{text('doneReady')}</span>
              </div>
              <div className="dshDoneWinBody">
                <span className="dshDoneKeyTile"><KeyRound /><span className="dshDoneKeyCheck"><Check /></span></span>
                <div className="dshDoneWinCopy">
                  <span className="dshDoneLastStep">{text('doneLastStep')}</span>
                  <strong>{text('doneGetKey')}</strong>
                  <p>{text('doneArtTagline')}</p>
                </div>
              </div>
              <div className="dshDoneCode"><i /><code>sk-••••••••••••••••••</code><span className="dshDoneCodeGo"><ArrowRight /></span></div>
              <div className="dshDoneWinFoot">
                <span><PackageOpen />{text('doneMiniInstall')}</span>
                <span><MessageCircle />{text('doneMiniChat')}</span>
              </div>
            </div>
          </div>
        </div>

        <section className={`dshDoneShowcase${doneSlide === 'tips' ? ' isTips' : ''}${reducedMotion ? ' isReduced' : ''}`}
          aria-roledescription={text('doneCarouselRole')} aria-label={text('doneCarouselLabel')}>
          <div className="dshDoneShowcaseTop">
            <div className="dshDoneTabs" role="tablist" aria-label={text('doneCarouselLabel')}>
              <button type="button" role="tab" id="dsh-done-tab-flow" className="dshDoneTab"
                aria-selected={doneSlide === 'flow'} aria-controls="dsh-done-panel-flow" tabIndex={doneSlide === 'flow' ? 0 : -1}
                onClick={() => { selectDoneSlide('flow') }} onKeyDown={onDoneTabKeyDown}>
                <Waypoints aria-hidden="true" />{text('doneFlowKicker')}
              </button>
              <button type="button" role="tab" id="dsh-done-tab-tips" className="dshDoneTab"
                aria-selected={doneSlide === 'tips'} aria-controls="dsh-done-panel-tips" tabIndex={doneSlide === 'tips' ? 0 : -1}
                onClick={() => { selectDoneSlide('tips') }} onKeyDown={onDoneTabKeyDown}>
                <Lightbulb aria-hidden="true" />{text('doneTipsKicker')}
              </button>
            </div>
            {!reducedMotion && <button type="button" className="dshDonePause" aria-label={text(donePaused ? 'donePlay' : 'donePause')}
              aria-pressed={donePaused} title={text(donePaused ? 'donePlay' : 'donePause')} onClick={() => { setDonePaused(paused => !paused) }}>
              {donePaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </button>}
          </div>
          <div className="dshDoneViewport" onMouseEnter={() => { setDoneHovered(true) }} onMouseLeave={() => { setDoneHovered(false) }}>
            <section id="dsh-done-panel-flow" role="tabpanel" aria-labelledby="dsh-done-tab-flow" aria-hidden={doneSlide !== 'flow'}
              className={`dshDoneSlide dshDoneFlow${slideState('flow')}`}>
              <div className="dshDoneBar">
                <div className="dshDoneBarMain">
                  <span className="dshDoneKicker"><Waypoints aria-hidden="true" />{text('doneFlowKicker')}</span>
                  <h2 id="dsh-done-flow-title" className="dshDoneHeading">{text('doneFlowLead')}<span className="dshDoneHeadingDot">·</span><span className="dshDoneHeadingAccent">{text('doneFlowAccent')}</span></h2>
                </div>
                <span className="dshDoneNote"><Sparkles aria-hidden="true" />{text('doneFlowNote')}</span>
              </div>
              <ol className="dshDoneFlowGrid">
                {DONE_FLOW.map((step, index) => {
                  const number = index + 1
                  const Icon = step.icon
                  const actor = number === 1 ? text('doneYou') : text('doneAgent')
                  return <li className={`dshDoneStep${'human' in step && step.human ? ' isHuman' : ''}`} key={number}
                    style={{ '--done-order': index } as CSSProperties}>
                    <div className="dshDoneStepTop">
                      <span className="dshDoneStepIcon"><Icon aria-hidden="true" /></span>
                      <span className="dshDoneActor">{actor} · {String(number).padStart(2, '0')}</span>
                    </div>
                    <div className="dshDoneCardBody">
                      <h3 className="dshDoneStepTitle">{text(`doneFlow${number}Title` as OnboardingCopyKey)}</h3>
                      <p className="dshDoneStepText">{text(`doneFlow${number}Desc` as OnboardingCopyKey)}</p>
                    </div>
                  </li>
                })}
              </ol>
            </section>

            <section id="dsh-done-panel-tips" role="tabpanel" aria-labelledby="dsh-done-tab-tips" aria-hidden={doneSlide !== 'tips'}
              className={`dshDoneSlide dshDoneTips${slideState('tips')}`}>
              <div className="dshDoneBar">
                <div className="dshDoneBarMain">
                  <span className="dshDoneKicker isWarm"><Lightbulb aria-hidden="true" />{text('doneTipsKicker')}</span>
                  <h2 id="dsh-done-tips-title" className="dshDoneHeading">{text('doneTipsTitle')}</h2>
                </div>
                <span className="dshDoneNote"><Bookmark aria-hidden="true" />{text('doneTipsNote')}</span>
              </div>
              <ol className="dshDoneTipsGrid">
                {DONE_TIPS.map((tip, index) => {
                  const number = index + 1
                  const Icon = tip.icon
                  return <li className="dshDoneTip" key={number} style={{ '--done-order': index } as CSSProperties}>
                    <div className="dshDoneTipTop">
                      <span className="dshDoneTipIcon"><Icon aria-hidden="true" /></span>
                      <span className="dshDoneTipNum">{String(number).padStart(2, '0')}</span>
                    </div>
                    <div className="dshDoneCardBody">
                      <h3 className="dshDoneTipTitle">{text(`doneTip${number}Title` as OnboardingCopyKey)}</h3>
                      <p className="dshDoneTipText">{text(`doneTip${number}Desc` as OnboardingCopyKey)}</p>
                    </div>
                  </li>
                })}
              </ol>
            </section>
          </div>
          <div className="dshDoneProgress" aria-hidden="true">
            <span key={`${doneSlide}-${doneCycle}`} style={{ animationDuration: `${doneDuration}ms`, animationPlayState: autoRunning ? 'running' : 'paused' }} />
          </div>
        </section>
      </div>
    </section>)
  }
  return renderSurface(<div className="dshDesktopSetupContent" data-platform={snapshot.input.platform}>{content(snapshot, locale ?? (zh ? 'zh' : 'en'), async (profile, selection) => {
    await bridge.finish(profile, selection)
    // Stable/Beta keep this renderer alive; Next still applies through its Host restart.
    if (snapshot.edition === 'desktop') {
      try { setSnapshot(pendingSnapshot(await bridge.read())) }
      catch (cause) { setError(String(cause)) }
    }
    else setSnapshot(selection === undefined ? null : undefined)
  }, renderNavigation)}</div>)
}
