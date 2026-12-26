/**
 * Window lifecycle, shell surfaces and the main-document watchdogs.
 *
 * Everything that creates, shows, replaces, confirms against or watches a `BrowserWindow` lives
 * here; `main.ts` owns the process bootstrap and the IPC registration, and reaches these surfaces
 * through the returned {@link WindowManager}. The window geometry, deep-link and watchdog state
 * travels on the shared {@link DesktopContext}.
 */

import { join } from 'node:path'
import { app, BrowserWindow, dialog, Menu, nativeTheme, powerMonitor, screen, session, shell, type WebContents } from 'electron'
import { PRE_PAINT_FILL, SURFACE_PROBE, interpretSurfaceProbe, isUniformFrame, type SurfaceProbe } from './blank-surface.ts'
import { trackWindowState, visibleWindowBounds, type DesktopWindowStateStore, type DesktopWorkArea } from './window-state.ts'
import { deepLinkFromArgv, isSupportedDeepLinkAction, type DesktopDeepLink } from './deep-link.ts'
import { APP_URL, IPC, SHELL_URL } from './ipc.ts'
import { WINDOWS_TITLEBAR_HEIGHT } from './windows-layout.ts'
import { resolveDesktopLocale } from './menu-locale.ts'
import type { DesktopSettingsPage } from './desktop-contract.ts'
import type { NativeLocaleStore } from './native-locale.ts'
import type { DesktopBrowserGuests } from './browser-guests.ts'
import { auxiliaryWindowChromeOptions, auxiliaryWindowHasCustomFrame } from '../../dsh-plugin-desktop-beta/src/auxiliary-window-options.ts'
import { installEditingContextMenu } from '../../dsh-plugin-desktop-beta/src/context-menu.ts'
import { applyWindowMaterial } from './native-desktop.ts'
import { unpackedPath } from './asar-archive-policy.ts'
import type { DesktopContext } from './desktop-context.ts'

/** The shell pages `openControls` can display. */
export type ControlsPage = 'general' | 'profiles' | 'create-profile' | 'tools' | 'recovery'

/** Collaborators `main.ts` builds before the window manager; injected so this module stays testable. */
export interface WindowManagerDeps {
  readonly windowState: DesktopWindowStateStore
  readonly browserGuests: DesktopBrowserGuests
  readonly nativeLocale: NativeLocaleStore
}

export interface WindowManager {
  /** Focus the main window, creating it (and its watchdogs) on first use. */
  openMain(): void
  /** Open the settings surface, or the recovery surface while the Host is down. */
  openSettings(page?: DesktopSettingsPage): void
  /** Open the auxiliary shell window on one controls page. */
  openControls(page?: ControlsPage, strict?: boolean): Promise<void>
  /** Recreate or reload the main document. */
  reloadMain(): Promise<void>
  /** Load the application document, tolerating cancelled navigations. */
  loadMainDocument(owner: BrowserWindow): Promise<void>
  /** A later launch focuses the owner window and forwards any `dsh-desktop://` argument. */
  focusFromArguments(argv?: string[]): void
  /** Route one parsed `dsh-desktop://` link. */
  handleDeepLink(link: DesktopDeepLink): void
  /** Un-minimize, show and focus a window unless the app is quitting. */
  show(window: BrowserWindow): void
  /** Ask the user to confirm, owned by the shell window when one exists. */
  confirmed(message: string, detail?: string): Promise<boolean>
  /** Raise the window a modal dialog must belong to, and return it as its owner. */
  raiseDialogOwner(): BrowserWindow | undefined
  /** Reveal a path in the file manager, throwing on failure. */
  openPath(path: string): Promise<void>
  /** Show a plain informational dialog, owned by the shell window when one exists. */
  showShellMessage(message: string): Promise<void>
  /**
   * A startup failure must never leave the first launch with no visible surface. Recovery
   * Assistant is the normal carrier; if even that cannot be opened (for example the home
   * directory is unreadable), fall back to a native message instead of a silent process.
   */
  reportStartupFailure(error: unknown): Promise<void>
}

/**
 * Timing for the main-document watchdog. Tests shorten these to exercise the stall path without
 * waiting twenty seconds; production always uses the defaults.
 */
export const mainDocumentTiming = {
  /** A load that has not finished after this long is stalled, not slow. */
  stallMs: 20_000,
  /** A client mounts asynchronously; poll this long before calling the document blank. */
  probeWaitMs: 12_000,
  /** Poll interval while waiting for the client to mount. */
  probeIntervalMs: 500,
  /** Bound a renderer read so a stalled window cannot stall the report about it. */
  captureMs: 1_500,
  /** A boot that never mounts by this deadline is reported even when every load finished. */
  bootDeadlineMs: 120_000,
  /** Sample the boot state at this interval until the client mounts or the window closes. */
  bootTraceIntervalMs: 1_000,
  /** Stop sampling after this long; the deadline above still applies. */
  bootTraceMs: 90_000,
  /** Record every renderer console line for this long after window creation, not only errors. */
  bootLogMs: 60_000,
  /** Wait after a load or wake-up before reading the surface, so its paint can settle. */
  surfaceDelayMs: 2_000,
  /** Give `invalidate()` this long to produce a frame before reloading. */
  surfaceRepaintMs: 400,
}

interface MainDocumentProbe {
  readonly readyState?: string
  readonly bodyElements?: number
  readonly rootFound?: boolean
  readonly rootElements?: number
  readonly rootTextLength?: number
  readonly bootPlaceholder?: boolean
  readonly mounted?: boolean
  readonly rootHtml?: string
  readonly resources?: string
}

/**
 * Report what the document actually contains. `mounted` is the only success signal: a client that
 * renders into an app-owned container other than `#root` still produces text, a canvas, or an
 * image, while a failed boot leaves the boot placeholder or an empty container behind.
 */
const MAIN_DOCUMENT_PROBE = `(() => {
  const root = document.getElementById('root')
  const body = document.body
  const text = root === null ? '' : (root.innerText || root.textContent || '').replace(/\\s+/gu, ' ').trim()
  let resources = ''
  try {
    resources = performance.getEntriesByType('resource')
      .filter(entry => (entry.responseStatus || 0) >= 400)
      .slice(-6).map(entry => (entry.responseStatus || 0) + ' ' + entry.name).join(' | ')
  } catch (error) { resources = 'unreadable: ' + String(error).slice(0, 120) }
  return {
    readyState: document.readyState,
    bodyElements: body === null ? -1 : body.querySelectorAll('*').length,
    rootFound: root !== null,
    rootElements: root === null ? -1 : root.childElementCount,
    rootTextLength: text.length,
    bootPlaceholder: document.querySelector('[data-dsh-boot]') !== null,
    mounted: root !== null && root.childElementCount > 0
      && (text.length > 0 || root.querySelector('canvas,svg,img,video,iframe') !== null),
    rootHtml: root === null ? '' : root.innerHTML.slice(0, 400),
    resources: resources,
  }
})()`

/** Read the surface probe, bounded: a navigating or wedged renderer must not stall the caller. */
async function readSurface(contents: WebContents): Promise<SurfaceProbe | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const value = await Promise.race([
      contents.executeJavaScript(SURFACE_PROBE, true) as Promise<unknown>,
      new Promise<undefined>(resolve => { timer = setTimeout(() => { resolve(undefined) }, mainDocumentTiming.captureMs); timer.unref() }),
    ])
    return interpretSurfaceProbe(value)
  } catch { return undefined } finally { if (timer !== undefined) clearTimeout(timer) }
}

/**
 * Diagnose and repair a main window that shows the user nothing.
 *
 * Two different states reach the user as "blank window". The document may never finish loading —
 * the `dsh-app:` handler resolves the index locally and forwards every other route to the Host, so
 * a stalled Host connection or a renderer that cannot commit leaves the window on Chromium's
 * default background, which is white. Or the document finishes while the client never mounts, so
 * `#root` stays empty; the loading stylesheet paints that state black instead. The previous probe
 * only recognised the second one, and only when the whole body was empty, so a document whose
 * scripts failed to boot left no diagnostic line at all. A stalled first load left no line either,
 * because nothing was listening before `did-finish-load`.
 *
 * Every outcome now leaves one `renderer` record with the state a support report needs: load
 * attempt, elapsed time, committed URL, `#root` size and text length, whether the boot placeholder
 * is still there, and the failed subresources. The first failure clears the HTTP cache and reloads
 * once (a damaged cache entry is the one thing a reload can repair without touching the Profile);
 * a second failure hands the window to the recovery surface, which shows the log location and can
 * repair the Profile. The probe polls for a bounded time so an asynchronously mounted client can
 * paint first; a slow but healthy boot is never punished.
 */
function watchMainDocument(ctx: DesktopContext, owner: BrowserWindow): void {
  const webContents = owner.webContents
  const diagnostics = ctx.runtime.diagnostics
  let attempts = 0
  let startedAt = Date.now()
  let finished = false
  let loadId = 0
  let deadline: ReturnType<typeof setTimeout> | undefined
  const alive = (): boolean => !ctx.quitting && !owner.isDestroyed() && ctx.mainWindow === owner
  const clearDeadline = (): void => {
    if (deadline !== undefined) { clearTimeout(deadline); deadline = undefined }
  }
  /** Arm the stall deadline for a load that has not finished yet. */
  const arm = (): void => {
    clearDeadline()
    loadId += 1
    startedAt = Date.now()
    finished = false
    deadline = setTimeout(() => { void fail('load-stalled') }, mainDocumentTiming.stallMs)
    deadline.unref()
  }
  /**
   * Read the renderer for the log. `executeJavaScript` never settles while a document is still
   * navigating, so the read is bounded: a stalled window must not stall the report about it.
   */
  const capture = async (): Promise<Record<string, string | number | boolean>> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const probe = await Promise.race([
        webContents.executeJavaScript(MAIN_DOCUMENT_PROBE, true) as Promise<MainDocumentProbe | undefined>,
        new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), mainDocumentTiming.captureMs); timer.unref() }),
      ])
      if (probe === undefined || probe === null) return { readable: false }
      return {
        readable: true,
        readyState: probe.readyState ?? 'unknown',
        bodyElements: probe.bodyElements ?? -1,
        rootFound: probe.rootFound === true,
        rootElements: probe.rootElements ?? -1,
        rootTextLength: probe.rootTextLength ?? -1,
        bootPlaceholder: probe.bootPlaceholder === true,
        rootHtml: (probe.rootHtml ?? '').slice(0, 400),
        resources: (probe.resources ?? '').slice(0, 600),
      }
    } catch (error) {
      return { readable: false, failure: String(error).slice(0, 200) }
    } finally {
      if (timer !== undefined) clearTimeout(timer)
    }
  }
  const fail = async (event: 'load-stalled' | 'blank-document'): Promise<void> => {
    if (!alive()) return
    clearDeadline()
    const details = await capture()
    if (!alive()) return
    // A forwarded route can keep a response open long after React mounted (the Host owns those
    // responses), so `did-finish-load` may never fire for a window the user is already using.
    // Treat a stalled load that painted its client as settled instead of clearing the cache and,
    // on the next attempt, replacing a working window with the recovery assistant.
    if (event === 'load-stalled' && details.readable === true && details.readyState === 'complete'
      && details.rootFound === true && Number(details.rootElements) > 0 && Number(details.rootTextLength) > 0) {
      finished = true
      diagnostics.record({ source: 'renderer', event: 'load-settled-late', level: 'info',
        fields: { elapsedMs: Date.now() - startedAt, url: webContents.getURL(), ...details } })
      return
    }
    const attempt = ++attempts
    diagnostics.record({ source: 'renderer', event, level: 'error',
      fields: { attempt, elapsedMs: Date.now() - startedAt, finished, url: webContents.getURL(), ...details } })
    if (attempt === 1) {
      try { await session.defaultSession.clearCache() } catch { /* Clearing the cache is best effort. */ }
      if (!alive()) return
      diagnostics.append('The main window did not render; cleared the HTTP cache and reloading once', 'warn')
      webContents.reloadIgnoringCache()
      arm()
      return
    }
    ctx.runtime.report(new Error(ctx.t('应用窗口已加载，但没有渲染出任何内容', 'The application window loaded without rendering any content')), 'renderer-startup')
  }
  /**
   * A client mounts asynchronously, so one glance right after `did-finish-load` cannot tell a slow
   * paint from a broken one. Poll until it paints, a new load starts, or the wait runs out.
   */
  const probe = async (id: number): Promise<void> => {
    const until = Date.now() + mainDocumentTiming.probeWaitMs
    while (alive() && loadId === id && Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, mainDocumentTiming.probeIntervalMs))
      if (!alive() || loadId !== id) return
      let state: MainDocumentProbe | undefined
      try {
        // A destroyed, navigating or cross-origin document cannot answer; keep polling this load.
        state = await webContents.executeJavaScript(MAIN_DOCUMENT_PROBE, true) as MainDocumentProbe | undefined
      } catch { continue }
      if (!alive() || loadId !== id) return
      if (state !== null && typeof state === 'object' && state.mounted === true) return
    }
    if (!alive() || loadId !== id) return
    await fail('blank-document')
  }
  webContents.on('did-start-loading', () => { arm() })
  webContents.on('did-finish-load', () => {
    finished = true
    clearDeadline()
    const id = loadId
    diagnostics.record({ source: 'renderer', event: 'load-finish', fields: { attempt: attempts, elapsedMs: Date.now() - startedAt } })
    void probe(id).catch(() => {})
  })
  owner.once('closed', clearDeadline)
  arm()
}

/**
 * Trace a boot that may never mount.
 *
 * The document watchdog starts at the first load, so a boot that finishes loading while the client
 * never mounts is eventually reported. Two states still escape it: a boot that stalls before any
 * load event, and a boot that mounts nothing but never finishes loading. This window keeps one
 * changing `boot-trace` line per state and reports at the deadline, so a support report says how
 * far the client got instead of showing an empty log.
 */
function watchBootDiagnostics(ctx: DesktopContext, owner: BrowserWindow): void {
  const contents = owner.webContents
  const diagnostics = ctx.runtime.diagnostics
  const startedAt = Date.now()
  let last = ''
  let stopped = false
  let trace: ReturnType<typeof setInterval> | undefined
  let traceEnd: ReturnType<typeof setTimeout> | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  const alive = (): boolean => !ctx.quitting && !owner.isDestroyed() && ctx.mainWindow === owner
  const stop = (): void => {
    if (stopped) return
    stopped = true
    if (trace !== undefined) clearInterval(trace)
    if (traceEnd !== undefined) clearTimeout(traceEnd)
    if (deadline !== undefined) clearTimeout(deadline)
  }
  const sample = async (): Promise<void> => {
    if (stopped || !alive()) { stop(); return }
    const probe = await readSurface(contents)
    if (stopped || !alive()) { stop(); return }
    // A renderer that cannot answer is not evidence of a blank window; the document watchdog owns
    // that state. Only a complete answer is recorded, so one healthy boot leaves one trace line.
    if (probe === undefined) return
    if (probe.rootChildren > 0) { stop(); return }
    const line = `${probe.readyState}|${String(probe.rootChildren)}|${String(probe.splashVisible)}`
    if (line === last) return
    last = line
    diagnostics.record({ source: 'renderer', event: 'boot-trace',
      fields: { elapsedMs: Date.now() - startedAt, readyState: probe.readyState, rootChildren: probe.rootChildren, splashVisible: probe.splashVisible } })
  }
  // A new load restarts the window: a slow reload is not the previous attempt's timeout.
  const arm = (): void => {
    if (stopped || !alive()) return
    if (trace !== undefined) clearInterval(trace)
    if (traceEnd !== undefined) clearTimeout(traceEnd)
    if (deadline !== undefined) clearTimeout(deadline)
    trace = setInterval(() => { void sample() }, mainDocumentTiming.bootTraceIntervalMs)
    trace.unref()
    traceEnd = setTimeout(() => { if (trace !== undefined) clearInterval(trace) }, mainDocumentTiming.bootTraceMs)
    traceEnd.unref()
    deadline = setTimeout(() => {
      void (async () => {
        if (!alive()) { stop(); return }
        const probe = await readSurface(contents)
        if (!alive()) { stop(); return }
        if (probe === undefined || probe.rootChildren > 0) { stop(); return }
        diagnostics.record({ source: 'desktop', event: 'boot-deadline', level: 'error',
          fields: { elapsedMs: Date.now() - startedAt, readyState: probe.readyState, rootChildren: probe.rootChildren, splashVisible: probe.splashVisible } })
        ctx.runtime.report(new Error(ctx.t('应用窗口在启动期限内没有显示任何内容', 'The application window did not display anything before the boot deadline')), 'renderer-startup')
        stop()
      })()
    }, mainDocumentTiming.bootDeadlineMs)
    deadline.unref()
  }
  contents.on('did-start-loading', arm)
  owner.once('closed', stop)
  arm()
}

/**
 * Detect and repair a surface that stays uniformly blank while the document reports content.
 *
 * This is a different failure from the document watchdog's: the DOM is mounted, so every DOM read
 * looks healthy, but the compositor produces no frame after a wake-up, a GPU reset or a long tray
 * residence. Only the pixels can tell. One repaint is forced first, and only a second uniform frame
 * reloads the document, so a single stale frame does not cost the user a reload.
 */
function watchBlankSurface(ctx: DesktopContext, owner: BrowserWindow): void {
  const contents = owner.webContents
  let running = false
  let reloaded = false
  const alive = (): boolean => !ctx.quitting && !owner.isDestroyed() && ctx.mainWindow === owner
  const reloadOnce = (reason: string): void => {
    if (reloaded) {
      ctx.runtime.diagnostics.record({ source: 'desktop', event: 'surface-still-blank', level: 'error', fields: { reason } })
      return
    }
    reloaded = true
    ctx.runtime.diagnostics.append('The window had no visible surface after a repair attempt; reloading once', 'warn')
    contents.reload()
  }
  const inspect = async (reason: string): Promise<void> => {
    if (running || !alive()) return
    // The test fixture and a platform without screen capture lack these; absence is not a blank
    // frame, so the probe reports nothing instead of guessing.
    if (typeof owner.isVisible !== 'function' || typeof contents.capturePage !== 'function') return
    if (!owner.isVisible() || owner.isMinimized()) return
    running = true
    try {
      const documents = await readSurface(contents)
      // An empty document belongs to the document watchdog, and the splash is meant to be a solid
      // brand fill until the client mounts.
      if (documents === undefined || documents.rootChildren <= 0 || documents.splashVisible) return
      // Official onboarding hides #root and paints its wizard through a body portal. Without that
      // portal the DOM still looks mounted while the user sees only the background, and pixel
      // sampling cannot see it because the caption band already makes the frame non-uniform.
      if (documents.rootOpacity === 0 && !documents.onboardingSurfaceVisible) {
        ctx.runtime.diagnostics.record({ source: 'desktop', event: 'onboarding-surface-hidden', level: 'error',
          fields: { reason, readyState: documents.readyState, rootChildren: documents.rootChildren, hasOnboardingSurface: documents.hasOnboardingSurface } })
        reloadOnce(reason)
        return
      }
      const first = await contents.capturePage()
      const size = first.getSize()
      if (size.width < 1 || size.height < 1 || !isUniformFrame(first.toBitmap())) return
      ctx.runtime.diagnostics.record({ source: 'desktop', event: 'surface-blank', level: 'warn',
        fields: { reason, width: size.width, height: size.height, readyState: documents.readyState, rootChildren: documents.rootChildren } })
      contents.invalidate()
      await new Promise<void>(resolve => { const timer = setTimeout(resolve, mainDocumentTiming.surfaceRepaintMs); timer.unref() })
      if (!alive()) return
      const second = await contents.capturePage()
      if (!isUniformFrame(second.toBitmap())) return
      reloadOnce(reason)
    } catch (error) {
      ctx.runtime.diagnostics.append(`Surface probe failed: ${String(error)}`, 'warn')
    } finally { running = false }
  }
  const schedule = (reason: string): void => {
    if (ctx.quitting || owner.isDestroyed()) return
    const timer = setTimeout(() => { void inspect(reason) }, mainDocumentTiming.surfaceDelayMs)
    timer.unref()
  }
  contents.on('did-finish-load', () => { schedule('load') })
  owner.on('show', () => { schedule('show') })
  owner.on('restore', () => { schedule('restore') })
  // Sleep and long tray residence can stop the compositor without any DOM change; the wake-up
  // path is the only place that can observe it.
  const resume = (): void => { schedule('resume') }
  powerMonitor.on('resume', resume)
  owner.once('closed', () => { powerMonitor.removeListener('resume', resume) })
}

/**
 * Windows caption buttons never paint a fill of their own. Upstream fills them with the sidebar
 * color, which matches only the official caption band: full-window surfaces such as the official
 * onboarding and Platform sign-in pages paint that strip in the base background, leaving the
 * buttons a different shade. Transparent buttons show whatever the page paints beneath them, and
 * Electron derives their hover and press tint from the native theme rather than from this fill.
 */
export const WINDOWS_CAPTION_FILL = '#00000000'

export function createWindowManager(ctx: DesktopContext, deps: WindowManagerDeps): WindowManager {
  /** Work areas of the mounted displays, in the order Electron reports them. */
  function displayWorkAreas(): DesktopWorkArea[] {
    // `screen` rejects calls before `ready`; the caller then keeps the creation defaults.
    try { return screen.getAllDisplays().map(display => display.workArea) } catch { return [] }
  }

  function createWindow(preload: string, primary = false): BrowserWindow {
    // A saved geometry is reused only while it still overlaps a mounted display, so an
    // unplugged monitor never restores the primary window outside every work area.
    const restored = primary ? visibleWindowBounds(deps.windowState.read(), displayWorkAreas()) : undefined
    const window = new BrowserWindow({ width: restored?.bounds.width ?? 1280, height: restored?.bounds.height ?? 840,
      ...(restored ? { x: restored.bounds.x, y: restored.bounds.y } : {}),
      minWidth: 800, minHeight: 580,
      show: false, title: 'Nonead DSH Desktop',
      // Windows and Linux paint the native window white until the document's first frame. A fill on
      // the window itself removes that frame window entirely; macOS composites its vibrancy material.
      ...(process.platform !== 'darwin' && primary ? { backgroundColor: PRE_PAINT_FILL } : {}),
      ...(process.platform !== 'darwin' ? { icon: unpackedPath(join(ctx.root, 'build', process.platform === 'win32' ? 'app-icon.ico' : 'app-icon.png')) } : {}),
      ...(!primary ? auxiliaryWindowChromeOptions() : {}),
      ...(process.platform === 'win32' && primary ? {
        titleBarStyle: 'hidden' as const,
        titleBarOverlay: { height: WINDOWS_TITLEBAR_HEIGHT, color: WINDOWS_CAPTION_FILL,
          symbolColor: nativeTheme.shouldUseDarkColors ? '#f9fafb' : '#0f1115' },
      } : {}),
      ...(process.platform === 'darwin' && primary ? {
        titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 16, y: 18 },
        vibrancy: ctx.runtime.preferences.macosMaterial === 'transparent' ? 'sidebar' as const : undefined,
        visualEffectState: 'active' as const, backgroundColor: '#00000000',
      } : {}),
      // `webviewTag` only on the application document: every attachment is still refused unless
      // `DesktopBrowserGuests` issued the lease, and the guest itself never gets the tag.
      // `backgroundThrottling: false` keeps the window painting while it is occluded, so a
      // reload-triggered blank surface is caught by the same watchdog that sees a visible one.
      webPreferences: { preload: join(ctx.root, 'lib', preload), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: primary, backgroundThrottling: false },
    })
    let intervalStart = Date.now()
    let count = 0
    let failureCount = 0
    // The Host log otherwise misses client slot failures: the renderer can retire
    // an entry (and its portalled dialog) without crashing the Electron process.
    // Boot failures reach the main process only if the renderer survives long enough to log them.
    // Before the client mounts, keep every level: an uncaught module error or a failed resource read
    // otherwise leaves a blank window with no line at all.
    const bootLogStartedAt = Date.now()
    const contents = window.webContents
    const contentsId = contents.id
    contents.on('console-message', (event, _level, legacyMessage) => {
      // Recovery can destroy this window while Electron still drains its console queue.
      if (window.isDestroyed() || contents.isDestroyed()) return
      // Electron versions differ: older runtimes pass the message as the third
      // argument, newer ones put it on the event. Never assume either exists.
      const message = typeof legacyMessage === 'string' ? legacyMessage : event?.message
      if (typeof message !== 'string') return
      const level = typeof event?.level === 'string' ? event.level : _level
      const failure = level === 'error' || level === 3 || message.includes('[next-ui-error]') || message.includes('slot entry crashed') || message.includes('slot factory occurrence crashed')
      const booting = Date.now() - bootLogStartedAt <= mainDocumentTiming.bootLogMs
      if (!failure && !booting && !ctx.runtime.preferences.developerLogging) return
      if (Date.now() - intervalStart >= 1000) { intervalStart = Date.now(); count = 0; failureCount = 0 }
      const currentCount = failure ? ++failureCount : ++count
      if (currentCount > 100) {
        if (currentCount === 101) ctx.runtime.diagnostics.record({ source: 'renderer', event: 'console.rate-limited', level: 'warn' })
        return
      }
      // Boot-period lines are ordinary diagnostics, not developer-only noise: a support report needs
      // them without the user enabling developer logging first.
      ctx.runtime.diagnostics.record({ source: 'renderer', event: 'console', level: failure ? 'error' : level === 'warning' || level === 2 ? 'warn' : 'info',
        message: message.slice(0, 8192), developer: !failure && !booting, fields: { webContentsId: contentsId, boot: booting } })
    })
    // Maximize once the content is ready: doing it earlier flashes the restored normal size.
    window.once('ready-to-show', () => { if (restored?.maximized) window.maximize(); show(window) })
    if (primary) {
      applyWindowMaterial(window, ctx.runtime.preferences)
      window.webContents.on('before-input-event', (event, input) => {
        if (input.type === 'keyDown' && input.key === ',' && (input.control || input.meta) && !input.alt) { event.preventDefault(); openControls() }
      })
      window.on('close', event => {
        if (!ctx.quitting && ctx.runtime.preferences.closeToTray && ctx.native.available) { event.preventDefault(); window.hide() }
        else if (!ctx.quitting) { event.preventDefault(); app.quit() }
      })
      // Bounds and the maximized flag are coalesced while dragging and written once more on close.
      const stopTracking = trackWindowState(window, value => deps.windowState.write(value))
      window.on('closed', stopTracking)
      // A link that arrived before the page could receive IPC is delivered once it has loaded.
      window.webContents.on('did-finish-load', () => {
        const link = ctx.pendingDeepLink
        ctx.pendingDeepLink = undefined
        if (link && ctx.mainWindow === window && !window.isDestroyed()) window.webContents.send(IPC.deepLink, link)
      })
    }
    const openExternal = (url: string): void => {
      try {
        if (['https:', 'http:', 'mailto:'].includes(new URL(url).protocol)) {
          // Failing to hand a link to the OS is a recoverable diagnostic. It must never enter
          // the fatal Host-failure route, which destroys the main window and stops the Host.
          void shell.openExternal(url).catch(error => ctx.runtime.diagnostics.append(`Could not open external link: ${String(error)}`, 'warn'))
        }
      } catch { /* Ignore malformed external links. */ }
    }
    window.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' } })
    window.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith(primary ? APP_URL : SHELL_URL)) { event.preventDefault(); openExternal(url) }
    })
    window.webContents.on('will-redirect', (event, url) => { if (!url.startsWith(primary ? APP_URL : SHELL_URL)) event.preventDefault() })
    // The official Desktop pops the same editing menu: native roles without shortcut
    // labels, availability from Chromium, and Windows labels in the application language.
    installEditingContextMenu(window.webContents, window, {
      platform: process.platform,
      labels: () => resolveDesktopLocale(ctx.windowsLanguage).messages,
      menu: () => Menu,
    })
    return window
  }

  function show(window: BrowserWindow): void {
    if (ctx.quitting || window.isDestroyed()) return
    if (window.isMinimized()) window.restore()
    window.show(); window.focus()
  }

  function openSettings(page: DesktopSettingsPage = 'general'): void {
    if (ctx.quitting) return
    if (ctx.runtime.recoveryMode || ctx.runtime.state().phase === 'error') { openControls('recovery'); return }
    ctx.pendingSettings = page
    openMain()
    ctx.mainWindow?.webContents.send(IPC.settingsOpen)
  }

  function openControls(page: ControlsPage = 'general', strict = false): Promise<void> {
    if (ctx.quitting) return Promise.resolve()
    if (page === 'general' || page === 'tools') { openSettings('general'); return Promise.resolve() }
    if (page === 'recovery' && !ctx.runtime.safeMode && !ctx.runtime.recoveryMode) {
      ctx.runtime.recoveryMode = true
      ctx.onboarding = false
      // Destroy bypasses the normal close-to-tray/app-quit handler.
      const previousMain = ctx.mainWindow
      ctx.mainWindow = undefined
      ctx.replacingWindow = true
      try { previousMain?.destroy() } finally { ctx.replacingWindow = false }
      const stopping = ctx.runtime.backend.stop().finally(() => {
        if (ctx.recoveryStopping === stopping) ctx.recoveryStopping = undefined
      })
      ctx.recoveryStopping = stopping
      void stopping.catch(error => ctx.runtime.diagnostics.append(String(error), 'error'))
      ctx.native.refresh()
    }
    const locale = deps.nativeLocale.resolve(ctx.runtime.selected, ctx.windowsLanguage)
    ctx.windowsLanguage = locale
    const url = `${SHELL_URL}?locale=${locale}&platform=${process.platform}&frame=${auxiliaryWindowHasCustomFrame()}#${page}`
    const resize = (window: BrowserWindow): void => {
      const creating = page === 'create-profile'
      window.setResizable(!creating)
      window.setMinimumSize(creating ? 420 : 680, creating ? 330 : 560)
      window.setSize(creating ? 480 : 850, creating ? 360 : 800)
    }
    // A failed shell load would otherwise leave a hidden window; `strict` lets the startup
    // fallback turn that into a visible native message.
    const load = (window: BrowserWindow): Promise<void> => window.loadURL(url).then(() => {}, (error: unknown) => {
      ctx.runtime.diagnostics.append(String(error), 'error')
      if (strict) throw error
    })
    if (ctx.shellWindow && !ctx.shellWindow.isDestroyed()) {
      resize(ctx.shellWindow)
      const loading = load(ctx.shellWindow)
      show(ctx.shellWindow)
      return loading
    }
    ctx.shellWindow = createWindow('preload-shell.cjs')
    resize(ctx.shellWindow)
    ctx.shellWindow.on('closed', () => { ctx.shellWindow = undefined })
    return load(ctx.shellWindow)
  }

  function focusFromArguments(argv: string[] = []): void {
    openMain()
    const link = deepLinkFromArgv(argv)
    if (link) handleDeepLink(link)
  }

  /**
   * Route one parsed `dsh-desktop://` link: focus the owner window, broadcast it to the renderer
   * and open the shell page it names. An action outside `DEEP_LINK_ACTIONS` is dropped here, so
   * neither the renderer nor the pending queue ever sees it. A link that arrives before `ready`
   * or before the page has loaded is queued and delivered once it can be received.
   */
  function handleDeepLink(link: DesktopDeepLink): void {
    // Any local process can open this scheme, so the action is allowlisted before the link is
    // forwarded or queued for `did-finish-load`. One line names each dropped action, and the
    // shell does not focus itself for a request it did not accept.
    if (!isSupportedDeepLinkAction(link.action)) {
      ctx.runtime.diagnostics.append(`Ignored unsupported deep link action: ${link.action}`, 'warn')
      return
    }
    if (!app.isReady() || ctx.quitting) { ctx.pendingDeepLink = link; return }
    ctx.runtime.diagnostics.record({ source: 'electron', event: 'deep-link', fields: { action: link.action, path: link.segments.join('/') } })
    // `settings` is the only action this shell owns; `open` is the only other allowlisted action
    // and is forwarded to the renderer below.
    if (link.action === 'settings') {
      const page = link.segments[0] ?? link.params.page
      if (page === 'general' || page === undefined) openSettings('general')
      else if (page === 'profiles' || page === 'create-profile' || page === 'tools') openControls(page as ControlsPage)
      else if (page === 'recovery') {
        // The URL scheme is callable by any local process. Recovery stops the Host and destroys the
        // main window, so it stays reachable only from the in-app controls, never an external link.
        ctx.runtime.diagnostics.append('Ignored external deep link to recovery mode', 'warn')
      }
    }
    openMain()
    const owner = ctx.mainWindow
    if (!owner || owner.isDestroyed() || owner.webContents.isLoading()) { ctx.pendingDeepLink = link; return }
    ctx.pendingDeepLink = undefined
    show(owner)
    owner.webContents.send(IPC.deepLink, link)
  }

  function openMain(): void {
    if (ctx.quitting) return
    if (ctx.runtime.recoveryMode || ctx.runtime.state().phase === 'error') { openControls('recovery'); return }
    if (ctx.mainWindow && !ctx.mainWindow.isDestroyed()) { show(ctx.mainWindow); return }
    ctx.mainWindow = createWindow('preload-app.cjs', true)
    const owner = ctx.mainWindow
    // The guest owner installs its own navigation, crash and destruction release paths.
    deps.browserGuests.bind(owner, (guest, name) => ctx.desktopShortcuts!.attachGuest(owner, guest, name))
    ctx.desktopShortcuts!.attach(owner)
    ctx.mainWindow.on('closed', () => { ctx.mainWindow = undefined; ctx.onboardingSurfaceActive = false })
    ctx.mainWindow.webContents.on('render-process-gone', (_event, details) => { if (!ctx.quitting) ctx.runtime.report(new Error(`Renderer: ${details.reason}`), 'renderer-startup') })
    ctx.mainWindow.webContents.on('preload-error', (_event, _path, error) => ctx.runtime.report(error, 'renderer-startup'))
    ctx.mainWindow.webContents.on('did-fail-load', (_event, code, message, _url, isMain) => {
      if (isMain && code !== -3 && !ctx.quitting && ctx.mainWindow === owner && !owner.isDestroyed()) ctx.runtime.report(new Error(message), 'renderer-startup')
    })
    void loadMainDocument(owner).catch(error => ctx.runtime.report(error))
    watchMainDocument(ctx, owner)
    watchBootDiagnostics(ctx, owner)
    watchBlankSurface(ctx, owner)
  }

  /** Cancelled or retired window navigations are not Host failures. */
  async function loadMainDocument(owner: BrowserWindow): Promise<void> {
    try { await owner.loadURL(APP_URL) } catch (error) {
      if (ctx.quitting || owner.isDestroyed() || ctx.mainWindow !== owner) return
      const failure = error as { code?: string; errno?: number }
      if (failure?.code === 'ERR_ABORTED' || failure?.errno === -3) return
      throw error
    }
  }

  async function reloadMain(): Promise<void> {
    ctx.onboardingSurfaceActive = false
    const existing = ctx.mainWindow
    openMain()
    // A newly created window already started its first navigation in openMain().
    if (existing && existing === ctx.mainWindow && !existing.isDestroyed()) await loadMainDocument(existing)
  }

  /**
   * Raise the window a modal dialog must belong to, and return it as its owner.
   *
   * Electron's `dialog.*` overloads that take no `BrowserWindow` open an unowned
   * top-level window. On Windows that window disables nothing and is ordered
   * against every other top-level window, so one click on the app sends the
   * prompt behind it leaving no taskbar hint and no visual trace. Every recovery
   * action waits on `confirmed()` before it touches a single file, so an occluded
   * prompt is indistinguishable from an action that hung forever: no file change,
   * no diagnostic line, no error, and no timeout to end it. Owning the dialog
   * makes it window-modal, which is what the recovery UI's own busy state already
   * promises the user.
   *
   * Recovery, safe mode and onboarding all run in `shellWindow` while
   * `mainWindow` is destroyed, and `shellWindow` is only open while the user is
   * looking at it, so preferring it puts the prompt on the surface that raised it.
   *
   * @returns the owning window, or `undefined` when no window is alive and an
   *   unowned dialog is the only thing left.
   */
  function raiseDialogOwner(): BrowserWindow | undefined {
    for (const window of [ctx.shellWindow, ctx.mainWindow]) {
      if (window === undefined || window.isDestroyed()) continue
      show(window)
      return window
    }
    return undefined
  }

  async function confirmed(message: string, detail = ctx.t('将停止当前 Host，正在运行的任务会被中断。', 'This stops the current Host and interrupts running tasks.')): Promise<boolean> {
    const owner = raiseDialogOwner()
    const options = { type: 'question' as const, title: 'Nonead DSH Desktop', message, detail,
      buttons: [ctx.t('继续', 'Continue'), ctx.t('取消', 'Cancel')], defaultId: 1, cancelId: 1 }
    const result = await (owner === undefined ? dialog.showMessageBox(options) : dialog.showMessageBox(owner, options))
    return result.response === 0 && !ctx.quitting
  }

  async function openPath(path: string): Promise<void> { const error = await shell.openPath(path); if (error) throw new Error(error) }

  async function reportStartupFailure(error: unknown): Promise<void> {
    if (error !== undefined) ctx.runtime.report(error)
    try {
      await openControls('recovery', true)
    } catch (failure) {
      ctx.runtime.diagnostics.append(`Recovery Assistant could not open: ${String(failure)}`, 'error')
      const detail = error === undefined ? '' : `\n\n${String(error).slice(0, 2000)}`
      dialog.showErrorBox(ctx.t('无法启动 Nonead DSH Desktop', 'Nonead DSH Desktop could not start'),
        ctx.t('应用无法准备数据目录或 Profile，请检查目录权限后重试。', 'The app could not prepare its data directory or Profile. Check the folder permissions and try again.') + detail)
    }
  }

  return { openMain, openSettings, openControls, reloadMain, loadMainDocument, focusFromArguments, handleDeepLink, show, confirmed, raiseDialogOwner, openPath, showShellMessage: async (message: string) => {
    const owner = raiseDialogOwner()
    const options = { type: 'info' as const, title: 'Nonead DSH Desktop', message }
    await (owner === undefined ? dialog.showMessageBox(options) : dialog.showMessageBox(owner, options))
  }, reportStartupFailure }
}