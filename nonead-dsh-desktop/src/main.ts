/** Official Desktop transport with a Host-independent native shell. */
import { installDesktopShortcuts } from './keyboard.ts'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeTheme, net, Notification, powerMonitor, protocol, safeStorage, screen, session, shell, type IpcMainInvokeEvent, type MenuItemConstructorOptions, type WebContents } from 'electron'
import { appRequestHeaders, forwardWebRequest, serveWebDocument } from './web-document.ts'
import { PRE_PAINT_FILL, SURFACE_PROBE, interpretSurfaceProbe, isUniformFrame, type SurfaceProbe } from './blank-surface.ts'
import { installAppDownloads } from './app-downloads.ts'
import { claimDesktopSingleInstance } from './single-instance.ts'
import { DesktopWindowStateStore, trackWindowState, visibleWindowBounds, type DesktopWorkArea } from './window-state.ts'
import { readOpenAtLogin, writeOpenAtLogin } from './login-item.ts'
import { deepLinkFromArgv, isSupportedDeepLinkAction, parseDeepLink, registerDeepLinkProtocol, type DesktopDeepLink } from './deep-link.ts'
import { NEXT_PACKAGE, parseFeatures, profileName } from './profiles.ts'
import { APP_URL, IPC, SHELL_URL } from './ipc.ts'
import { WINDOWS_TITLEBAR_HEIGHT } from './windows-layout.ts'
import { preferredDesktopLocale, resolveDesktopLocale } from './menu-locale.ts'
import { desktopTemplate, desktopText } from './desktop-i18n.ts'
import { NativeLocaleStore } from './native-locale.ts'
import { NextDesktopRuntime } from './desktop-runtime.ts'
import type { EnvLayer } from './env-file.ts'
import { probeSystemProxy, type DesktopSystemProxyProbe } from './system-proxy.ts'
import { resolveDesktopShellEnvironment } from './shell-environment.ts'
import { ensureUtf8Locale } from './shell-locale.ts'
import { DEFAULT_PROFILE, NATIVE_ACCESS_HEADER, type DesktopCommand, type DesktopState, type DesktopSettingsPage } from './desktop-contract.ts'
import { portsChanged, parsePreferences } from './desktop-preferences.ts'
import { NativeDesktop, applyWindowMaterial } from './native-desktop.ts'
import { desktopLanAddresses } from './lan-addresses.ts'
import { createLanHttpsCertificate, lanHttpsCertificateDiagnostic } from './lan-https-certificate.ts'
import { desktopTerminalStateDirectory, openDesktopTerminal } from './desktop-terminal.ts'
import { bundledPnpmEntry, createPackageRunner } from './extensions.ts'
import { applyDesktopPackageAgePolicy } from './pnpm-policy.ts'
import { auxiliaryWindowChromeOptions, auxiliaryWindowHasCustomFrame } from '../../dsh-plugin-desktop-beta/src/auxiliary-window-options.ts'
import { cleanupDisposableTree } from '../../dsh-plugin-desktop-beta/src/disposable-tree.ts'
import { installEditingContextMenu } from '../../dsh-plugin-desktop-beta/src/context-menu.ts'
import { installBundledPlugins, readBundledPlugins, type InstalledBundledPlugins } from './preinstall-plugins.ts'
import { atomicJson, privateDirectory } from './private-files.ts'
import { windowMaterial } from './window-material.ts'
import { ONBOARDING_ARGUMENT, RECOVERY_ARGUMENT, SAFE_ARGUMENT, relaunchApp, relaunchArguments } from './relaunch.ts'
import { DESKTOP_RUNTIME_FILE, readInstalledPackageVersion, verifyPackagedRuntimeIdentity } from './runtime-tree.ts'
import { unpackedPath } from './asar-archive-policy.ts'
import { createNativePermissions, installMediaPermissions } from './electron-permissions.ts'
import { defaultDataDirectory, readDataDirectory, validateDataDirectory } from './data-directory.ts'
import { maskSecrets } from './mask-secrets.ts'
import { DesktopBrowserGuests } from './browser-guests.ts'
import { PlatformLoginWindow } from './platform-login-window.ts'
import { NextUpdates } from './updates.ts'
import { createArtifactRequest } from './update-transport.ts'
import { NextUpdateInstaller } from './update-installer.ts'
import { updateLabel } from './update-state.ts'
import { DESKTOP_SHUTDOWN_TIMEOUT_MS } from '../../dsh-plugin-desktop-beta/src/shutdown.ts'

// Inherit the package policy across the Host and every runtime child process.
applyDesktopPackageAgePolicy(process.env)

const root = dirname(NEXT_PACKAGE)
// `DSH_DESKTOP_NEXT_HOME` is the pre-rename spelling of the same override.
const homeOverride = process.env.DSH_DESKTOP_NONEAD_HOME ?? process.env.DSH_DESKTOP_NEXT_HOME
const defaultHome = resolve(homeOverride ?? defaultDataDirectory())
// The location preference lives outside the selected home so a custom directory
// survives a change to the default. Releases before the rename anchored it under
// the old product name, so that anchor is still read and an existing installation
// keeps the directory it chose.
const locationRoot = homeOverride ? defaultHome
  : app.isPackaged ? join(app.getPath('appData'), 'Nonead DSH Desktop', 'home') : join(root, '.nonead-dsh-desktop', 'home')
const legacyLocationRoot = homeOverride ? defaultHome
  : app.isPackaged ? join(app.getPath('appData'), 'DSH NEXT', 'home') : join(root, '.desktop-next', 'home')
const locationFile = join(locationRoot, 'nonead-dsh-desktop-location.json')
const dataLocation = readDataDirectory(defaultHome, locationRoot, legacyLocationRoot)
const home = dataLocation.home
const normalElectronData = join(home, 'electron-user-data')
// Chromium storage must exist before `ready`, so a hard failure here would otherwise
// surface as Electron's default "A JavaScript error occurred in the main process"
// dialog. Keep the failure and move Chromium to a writable directory so the app can
// still explain the problem in the user's language.
let earlyStartupFailure: unknown
let electronDataRoot = normalElectronData
try { privateDirectory(normalElectronData) }
catch (error) {
  earlyStartupFailure = error
  const fallback = join(app.getPath('temp'), `nonead-dsh-desktop-user-data-${process.pid}`)
  try {
    privateDirectory(fallback)
    electronDataRoot = fallback
  } catch (fallbackError) { console.error('Next user data directory unavailable', fallbackError) }
}
app.setName('Nonead DSH Desktop')
// Keep one application owner across normal and safe launches, before switching
// Chromium storage to the disposable environment.
app.setPath('userData', electronDataRoot)
const ownsInstance = claimDesktopSingleInstance(app, focusFromArguments)
const safeModeRequested = process.argv.includes(SAFE_ARGUMENT)
let safeElectronData = join(electronDataRoot, 'safe-mode')
let safeModeFailed = false
if (ownsInstance) {
  if (safeModeRequested) {
    try {
      cleanupDisposableTree(safeElectronData)
      privateDirectory(safeElectronData)
    } catch (error) {
      // Without a disposable environment, run in the selected one and report why.
      earlyStartupFailure ??= error
      safeModeFailed = true
    }
  } else {
    try { cleanupDisposableTree(safeElectronData) }
    catch (error) { console.error('Next Safe Mode state cleanup failed', error) }
  }
}
const electronData = ownsInstance && safeModeRequested && !safeModeFailed ? safeElectronData : electronDataRoot
const nativeLocale = new NativeLocaleStore(safeModeRequested ? electronData : home)
app.setPath('userData', electronData)
app.setPath('sessionData', electronData)
// macOS delivers protocol launches through `open-url`, which must be registered before `ready`.
app.on('open-url', (event, url) => {
  event.preventDefault()
  const link = parseDeepLink(url)
  if (link) handleDeepLink(link)
})
protocol.registerSchemesAsPrivileged([{ scheme: 'dsh-app', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true,
} }])

let mainWindow: BrowserWindow | undefined
// Storage partitions outlive individual windows, so the guest owner is process-scoped.
let desktopShortcuts: ReturnType<typeof installDesktopShortcuts> | undefined
const browserGuests = new DesktopBrowserGuests(() => runtime.auth ? [new URL(runtime.auth.url).origin] : [])
let shellWindow: BrowserWindow | undefined
let recoveryRunner: ReturnType<typeof createPackageRunner> | undefined
let replacingWindow = false
let diagnosticsFile: string | undefined
let recoveryNotice: NonNullable<DesktopState['recovery']>['notice']
/** The startup failure that forced recovery mode, if any. */
let startupFailure: unknown = earlyStartupFailure
let recoveryStopping: Promise<void> | undefined
let recoveryRequest: Promise<unknown> | undefined
let pendingSettings: DesktopSettingsPage | undefined
let quitting = false
let onboarding = false
let onboardingSurfaceActive = false
interface BundledPluginInstall {
  readonly profile: string
  readonly controller: AbortController
  done: Promise<InstalledBundledPlugins | undefined>
}
let bundledPluginInstall: BundledPluginInstall | undefined
let relaunch: string[] | undefined
/** Link waiting for the application or the page to become ready; one request at a time. */
let pendingDeepLink: DesktopDeepLink | undefined
// Geometry lives beside the normal userData, so a Safe Mode session never overwrites it.
const windowState = new DesktopWindowStateStore(electronDataRoot)
let installingUpdate = false
let systemProxy: DesktopSystemProxyProbe = {}
let windowsLanguage = 'en'
const require = createRequire(NEXT_PACKAGE)
const webRoot = dirname(require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html'))
const version = (JSON.parse(readFileSync(NEXT_PACKAGE, 'utf8')) as { version: string }).version
/** The dsh runtime beside this shell; a development tree may hoist it elsewhere, and the packaged check then reports it. */
let dshVersion: string | undefined
try { dshVersion = readInstalledPackageVersion(root, '@deepseek-ai/dsh') } catch { /* Not installed beside the shell; only diagnostics lose the field. */ }
const t = (zh: string, en: string, values?: Readonly<Record<string, string>>): string =>
  values === undefined ? desktopText(windowsLanguage, zh, en) : desktopTemplate(windowsLanguage, zh, en, values)
/**
 * The bundled interpreter payload of this CPU: beside the archive when packaged, prepared by
 * `prepare:runtime` in development. The payload is pinned for win-x64 only, so an arm64 shell
 * resolves that slice and lets Windows run the x64 interpreter under its emulation layer instead
 * of looking for a missing arm64 payload.
 */
const runtimeArch = process.platform === 'win32' && process.arch === 'arm64' ? 'x64' : process.arch
const primaryRuntime = join(app.isPackaged ? join(process.resourcesPath, 'runtime') : join(root, '.desktop-build', 'runtime'), runtimeArch, 'primary-runtime')
// Plugins shipped beside the application. The setup wizard lists them and the completion
// step installs them into the new Profile through the official `dsh plugin add` operation.
const bundledPluginsDir = app.isPackaged ? join(process.resourcesPath, 'plugins') : join(dirname(root), 'plugin')
// Reading never throws, so a damaged or absent manifest cannot stop the application starting;
// whatever went wrong travels to the setup wizard as `bundledPluginIssue`.
const bundledBundle = readBundledPlugins(join(bundledPluginsDir, 'manifest.json'))
const bundledPlugins = bundledBundle.plugins
// Variables a user can edit without changing the system environment. They only fill
// in what the real environment leaves unset; a packaged app has no repository to read.
const hostEnvFiles: EnvLayer[] = [
  { path: join(electronData, '.env'), label: 'user .env' },
  ...(app.isPackaged ? [] : [{ path: join(dirname(root), '.env'), label: 'repository .env' }]),
]
const runtime = new NextDesktopRuntime({
  home, root, primaryRuntime, executable: process.execPath, addresses: () => [...desktopLanAddresses()], systemProxy: () => systemProxy,
  envFiles: hostEnvFiles,
  bundledPlugins,
  ...(bundledBundle.issue === undefined ? {} : { bundledPluginIssue: bundledBundle.issue }),
  ...(safeModeRequested ? { stateHome: electronData } : {}),
  certificate: async addresses => {
    try {
      return await createLanHttpsCertificate(electronData, addresses, {
        available: () => safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'),
        seal: bytes => safeStorage.encryptString(Buffer.from(bytes).toString('utf8')),
        open: bytes => Buffer.from(safeStorage.decryptString(Buffer.from(bytes)), 'utf8'),
      })
    } catch (error) {
      runtime.diagnostics.append(lanHttpsCertificateDiagnostic(error), 'warn')
      throw error
    }
  },
  onFailure: () => { if (app.isReady()) openControls('recovery') },
  onChange: () => { if (app.isReady()) native.refresh() },
  onRestart: () => run({ type: 'restart' }),
  onTerminal: () => run({ type: 'terminal' }),
  onNotification: notification => native.notify(notification),
  onPlatformLogin: (request) => {
    if (quitting || !app.isReady()) return
    if (request.action === 'close') {
      platformLogin.close()
      if (request.focus) openMain()
      return
    }
    const url = platformLoginUrl(request.url)
    // A system browser reaches the Host's loopback callback only while browser access is on;
    // otherwise the built-in window replays the callback with the native credentials.
    if (runtime.state().browserUrl !== null) {
      void shell.openExternal(url).catch(error => runtime.diagnostics.append(String(error), 'warn'))
    } else platformLogin.open(url)
  },
  onPermission: async (action, permission) => {
    if (quitting) throw new Error('Desktop is shutting down')
    const snapshot = permissions.query(permission)
    // Host calls reveal the permission dialog on every platform; only a user click there may prompt
    // the OS. Platforms without an OS request or settings shortcut still receive the dialog, which
    // reports the current status, because silence would leave the request without any visible answer.
    if (action === 'open-settings' || action === 'request' && snapshot.status !== 'granted') {
      openSettings('permissions')
    }
    return snapshot
  },
})
/**
 * Install the plugins shipped with this application into the selected Profile. The setup
 * wizard is finished at this point and a plugin problem must not block the first launch.
 */
async function installBundledProfilePlugins(signal?: AbortSignal): Promise<InstalledBundledPlugins | undefined> {
  const manifest = readBundledPlugins(join(bundledPluginsDir, 'manifest.json'))
  if (manifest.count === 0) {
    runtime.diagnostics.append(`bundled plugins: ${manifest.issue ?? 'none shipped'}`, 'warn')
    return undefined
  }
  runtime.bundledPluginProgress = undefined
  try {
    const report = await installBundledPlugins({
      pluginDir: bundledPluginsDir,
      manifest,
      profileName: runtime.selected,
      profileDir: runtime.profiles.directory(runtime.selected),
      homeDir: home,
      cwd: root,
      ...(signal === undefined ? {} : { signal }),
      onProgress: (message, progress) => {
        runtime.diagnostics.append(`bundled plugin: ${message}`, 'debug')
        if (progress !== undefined) runtime.bundledPluginProgress = progress
      },
    })
    runtime.diagnostics.append(`bundled plugins installed: ${String(report.installed.length)}/${String(manifest.count)}`)
    for (const failure of report.failed) {
      runtime.diagnostics.append(`bundled plugin not installed: ${failure.name}: ${failure.error}`, 'warn')
    }
    return report
  } catch (error) {
    runtime.diagnostics.append(`bundled plugin installation ${signal?.aborted === true ? 'cancelled' : 'failed'}: ${error instanceof Error ? error.message : String(error)}`, 'warn')
    return undefined
  } finally {
    runtime.bundledPluginProgress = undefined
  }
}
const platformLogin = new PlatformLoginWindow({
  BrowserWindow, session: partition => session.fromPartition(partition), host: () => runtime.auth,
  parent: () => mainWindow, title: () => t('登录 DeepSeek', 'Sign in to DeepSeek'), dark: () => nativeTheme.shouldUseDarkColors,
  warn: error => runtime.diagnostics.append(String(error), 'warn'),
})
const native = new NativeDesktop({ root, language: () => windowsLanguage, state, window: () => mainWindow,
  show: openMain, run, warn: error => runtime.diagnostics.append(String(error), 'warn') })
const permissions = createNativePermissions()
const updateInstaller = new NextUpdateInstaller({ platform: process.platform, executable: process.execPath,
  log: error => runtime.diagnostics.append(String(error), 'warn') })
const updates = new NextUpdates({ version, platform: process.platform, packaged: app.isPackaged, userData: electronData,
  request: (url, init) => net.fetch(url, { ...init, credentials: 'omit' }),
  artifactRequest: createArtifactRequest(),
  changed: () => { if (app.isReady() && !quitting) native.refresh() },
  log: error => runtime.diagnostics.append(String(error), 'warn'),
  prepare: (path, nextVersion, directory, signal) => updateInstaller.prepare(path, nextVersion, directory, signal),
  install: async () => {
    runtime.busy = true; native.refresh()
    // Arm the handoff before the native stage, not only before the launch: on macOS `stage()` serves
    // the prepared archive to Squirrel, and a quit that overtakes it must make `updates.dispose` keep
    // that directory instead of deleting the package while the feed is still reading it. A failure
    // before the quit starts still resets the flag, exactly like a failed launch.
    installingUpdate = true
    try {
      try {
        await updateInstaller.stage()
        // Start the native installer before asking the app to quit. Shutdown can overrun its grace
        // while the Host is still tearing down, and a timed-out quit exits before the post-shutdown
        // handoff, which left the window closed with no installer ever running.
        await updateInstaller.launch()
      } catch (error) {
        // Before the quit starts, hand the failure back to the update state, which keeps the
        // package and exposes the retry action. During a quit, stay armed: the handoff owns the
        // documented relaunch-after-failure path.
        if (!quitting) installingUpdate = false
        throw error
      }
      if (!quitting) app.quit()
    } finally { runtime.busy = false; if (!quitting) native.refresh() }
  },
})

function state(): DesktopState {
  let recovery: DesktopState['recovery']
  try {
    recovery = { bundles: [], checkpoints: runtime.recovery.list(runtime.selected),
      profileDirectory: runtime.profiles.directory(runtime.selected), usingDefaultDirectory: home === defaultHome, diagnosticsFile, notice: recoveryNotice }
    try { recovery.bundles = runtime.recovery.bundles(runtime.selected) } catch (error) { recovery.error = String(error) }
  } catch (error) {
    recovery = { bundles: [], checkpoints: [], profileDirectory: join(home, 'profiles', runtime.selected),
      usingDefaultDirectory: home === defaultHome, error: String(error), diagnosticsFile, notice: recoveryNotice }
  }
  return { ...runtime.state(), recovery, onboarding, platform: process.platform, version, updates: updates.snapshot(),
    openAtLogin: readOpenAtLogin(app), trayAvailable: native.available, notificationsAvailable: Notification.isSupported() }
}
function run(value: DesktopCommand): void { void command(value, 'native').catch(error => runtime.report(error)) }
/**
 * A startup failure must never leave the first launch with no visible surface. Recovery
 * Assistant is the normal carrier; if even that cannot be opened (for example the home
 * directory is unreadable), fall back to a native message instead of a silent process.
 */
async function reportStartupFailure(error: unknown): Promise<void> {
  if (error !== undefined) runtime.report(error)
  try {
    await openControls('recovery', true)
  } catch (failure) {
    runtime.diagnostics.append(`Recovery Assistant could not open: ${String(failure)}`, 'error')
    const detail = error === undefined ? '' : `\n\n${String(error).slice(0, 2000)}`
    dialog.showErrorBox(t('无法启动 Nonead DSH Desktop', 'Nonead DSH Desktop could not start'),
      t('应用无法准备数据目录或 Profile，请检查目录权限后重试。', 'The app could not prepare its data directory or Profile. Check the folder permissions and try again.') + detail)
  }
}

function assertSender(event: Pick<IpcMainInvokeEvent, 'sender' | 'senderFrame'>, owner: BrowserWindow | undefined, origin: string): void {
  if (!owner || owner.isDestroyed() || event.sender !== owner.webContents
    || event.senderFrame !== owner.webContents.mainFrame || !event.senderFrame.url.startsWith(origin)) throw new Error('Rejected Next IPC sender')
}
function assertDesktopSender(event: Pick<IpcMainInvokeEvent, 'sender' | 'senderFrame'>): void {
  if (event.sender === mainWindow?.webContents) assertSender(event, mainWindow, APP_URL)
  else assertSender(event, shellWindow, 'dsh-app://shell/')
}
/**
 * Carry the effective palette into the Platform login page, as upstream Desktop does.
 * `system` resolves through `nativeTheme.shouldUseDarkColors`, which follows the theme
 * source preload-theme.ts publishes.
 * @param authorizeUrl - authorization URL already validated by host-process.ts.
 * @returns the URL carrying `theme=light` or `theme=dark`.
 */
function platformLoginUrl(authorizeUrl: string): string {
  const url = new URL(authorizeUrl)
  url.searchParams.set('theme', nativeTheme.shouldUseDarkColors ? 'dark' : 'light')
  return url.href
}
function show(window: BrowserWindow): void {
  if (quitting || window.isDestroyed()) return
  if (window.isMinimized()) window.restore()
  window.show(); window.focus()
}
/**
 * Windows caption buttons never paint a fill of their own. Upstream fills them with the sidebar
 * color, which matches only the official caption band: full-window surfaces such as the official
 * onboarding and Platform sign-in pages paint that strip in the base background, leaving the
 * buttons a different shade. Transparent buttons show whatever the page paints beneath them, and
 * Electron derives their hover and press tint from the native theme rather than from this fill.
 */
const WINDOWS_CAPTION_FILL = '#00000000'

/** Work areas of the mounted displays, in the order Electron reports them. */
function displayWorkAreas(): DesktopWorkArea[] {
  // `screen` rejects calls before `ready`; the caller then keeps the creation defaults.
  try { return screen.getAllDisplays().map(display => display.workArea) } catch { return [] }
}

function createWindow(preload: string, primary = false): BrowserWindow {
  // A saved geometry is reused only while it still overlaps a mounted display, so an
  // unplugged monitor never restores the primary window outside every work area.
  const restored = primary ? visibleWindowBounds(windowState.read(), displayWorkAreas()) : undefined
  const window = new BrowserWindow({ width: restored?.bounds.width ?? 1280, height: restored?.bounds.height ?? 840,
    ...(restored ? { x: restored.bounds.x, y: restored.bounds.y } : {}),
    minWidth: 800, minHeight: 580,
    show: false, title: 'Nonead DSH Desktop',
    // Windows and Linux paint the native window white until the document's first frame. A fill on
    // the window itself removes that frame window entirely; macOS composites its vibrancy material.
    ...(process.platform !== 'darwin' && primary ? { backgroundColor: PRE_PAINT_FILL } : {}),
    ...(process.platform !== 'darwin' ? { icon: unpackedPath(join(root, 'build', process.platform === 'win32' ? 'app-icon.ico' : 'app-icon.png')) } : {}),
    ...(!primary ? auxiliaryWindowChromeOptions() : {}),
    ...(process.platform === 'win32' && primary ? {
      titleBarStyle: 'hidden' as const,
      titleBarOverlay: { height: WINDOWS_TITLEBAR_HEIGHT, color: WINDOWS_CAPTION_FILL,
        symbolColor: nativeTheme.shouldUseDarkColors ? '#f9fafb' : '#0f1115' },
    } : {}),
    ...(process.platform === 'darwin' && primary ? {
      titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 16, y: 18 },
      vibrancy: runtime.preferences.macosMaterial === 'transparent' ? 'sidebar' as const : undefined,
      visualEffectState: 'active' as const, backgroundColor: '#00000000',
    } : {}),
    // `webviewTag` only on the application document: every attachment is still refused unless
    // `DesktopBrowserGuests` issued the lease, and the guest itself never gets the tag.
    // `backgroundThrottling: false` keeps the window painting while it is occluded, so a
    // reload-triggered blank surface is caught by the same watchdog that sees a visible one.
    webPreferences: { preload: join(root, 'lib', preload), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: primary, backgroundThrottling: false },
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
    if (!failure && !booting && !runtime.preferences.developerLogging) return
    if (Date.now() - intervalStart >= 1000) { intervalStart = Date.now(); count = 0; failureCount = 0 }
    const currentCount = failure ? ++failureCount : ++count
    if (currentCount > 100) {
      if (currentCount === 101) runtime.diagnostics.record({ source: 'renderer', event: 'console.rate-limited', level: 'warn' })
      return
    }
    // Boot-period lines are ordinary diagnostics, not developer-only noise: a support report needs
    // them without the user enabling developer logging first.
    runtime.diagnostics.record({ source: 'renderer', event: 'console', level: failure ? 'error' : level === 'warning' || level === 2 ? 'warn' : 'info',
      message: message.slice(0, 8192), developer: !failure && !booting, fields: { webContentsId: contentsId, boot: booting } })
  })
  // Maximize once the content is ready: doing it earlier flashes the restored normal size.
  window.once('ready-to-show', () => { if (restored?.maximized) window.maximize(); show(window) })
  if (primary) {
    applyWindowMaterial(window, runtime.preferences)
    window.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === ',' && (input.control || input.meta) && !input.alt) { event.preventDefault(); openControls() }
    })
    window.on('close', event => {
      if (!quitting && runtime.preferences.closeToTray && native.available) { event.preventDefault(); window.hide() }
      else if (!quitting) { event.preventDefault(); app.quit() }
    })
    // Bounds and the maximized flag are coalesced while dragging and written once more on close.
    const stopTracking = trackWindowState(window, value => windowState.write(value))
    window.on('closed', stopTracking)
    // A link that arrived before the page could receive IPC is delivered once it has loaded.
    window.webContents.on('did-finish-load', () => {
      const link = pendingDeepLink
      pendingDeepLink = undefined
      if (link && mainWindow === window && !window.isDestroyed()) window.webContents.send(IPC.deepLink, link)
    })
  }
  const openExternal = (url: string): void => {
    try { if (['https:', 'http:', 'mailto:'].includes(new URL(url).protocol)) void shell.openExternal(url).catch(error => runtime.report(error)) } catch { /* Ignore malformed external links. */ }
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
    labels: () => resolveDesktopLocale(windowsLanguage).messages,
    menu: () => Menu,
  })
  return window
}

function openSettings(page: DesktopSettingsPage = 'general'): void {
  if (quitting) return
  if (runtime.recoveryMode || runtime.state().phase === 'error') { openControls('recovery'); return }
  pendingSettings = page
  openMain()
  mainWindow?.webContents.send(IPC.settingsOpen)
}

function openControls(page: 'general' | 'profiles' | 'create-profile' | 'tools' | 'recovery' | 'permissions' = 'general', strict = false): Promise<void> {
  if (quitting) return Promise.resolve()
  if (page === 'general' || page === 'tools' || page === 'permissions') { openSettings(page === 'permissions' ? 'permissions' : 'general'); return Promise.resolve() }
  if (page === 'recovery' && !runtime.safeMode && !runtime.recoveryMode) {
    runtime.recoveryMode = true
    onboarding = false
    // Destroy bypasses the normal close-to-tray/app-quit handler.
    const previousMain = mainWindow
    mainWindow = undefined
    replacingWindow = true
    try { previousMain?.destroy() } finally { replacingWindow = false }
    const stopping = runtime.backend.stop().finally(() => {
      if (recoveryStopping === stopping) recoveryStopping = undefined
    })
    recoveryStopping = stopping
    void stopping.catch(error => runtime.diagnostics.append(String(error), 'error'))
    native.refresh()
  }
  const locale = nativeLocale.resolve(runtime.selected, windowsLanguage)
  windowsLanguage = locale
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
    runtime.diagnostics.append(String(error), 'error')
    if (strict) throw error
  })
  if (shellWindow && !shellWindow.isDestroyed()) {
    resize(shellWindow)
    const loading = load(shellWindow)
    show(shellWindow)
    return loading
  }
  shellWindow = createWindow('preload-shell.cjs')
  resize(shellWindow)
  shellWindow.on('closed', () => { shellWindow = undefined })
  return load(shellWindow)
}
/** A later launch focuses the owner window and forwards any `dsh-desktop://` argument. */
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
    runtime.diagnostics.append(`Ignored unsupported deep link action: ${link.action}`, 'warn')
    return
  }
  if (!app.isReady() || quitting) { pendingDeepLink = link; return }
  runtime.diagnostics.record({ source: 'electron', event: 'deep-link', fields: { action: link.action, path: link.segments.join('/') } })
  // `settings` is the only action this shell owns; `open` is the only other allowlisted action
  // and is forwarded to the renderer below.
  if (link.action === 'settings') {
    const page = link.segments[0] ?? link.params.page
    if (page === 'permissions') openSettings('permissions')
    else if (page === 'general' || page === undefined) openSettings('general')
    else if (page === 'profiles' || page === 'create-profile' || page === 'tools' || page === 'recovery') openControls(page)
  }
  openMain()
  const owner = mainWindow
  if (!owner || owner.isDestroyed() || owner.webContents.isLoading()) { pendingDeepLink = link; return }
  pendingDeepLink = undefined
  show(owner)
  owner.webContents.send(IPC.deepLink, link)
}

function openMain(): void {
  if (quitting) return
  if (runtime.recoveryMode || runtime.state().phase === 'error') { openControls('recovery'); return }
  if (mainWindow && !mainWindow.isDestroyed()) { show(mainWindow); return }
  mainWindow = createWindow('preload-app.cjs', true)
  const owner = mainWindow
  // The guest owner installs its own navigation, crash and destruction release paths.
  browserGuests.bind(owner, (guest, name) => desktopShortcuts!.attachGuest(owner, guest, name))
  desktopShortcuts!.attach(owner)
  mainWindow.on('closed', () => { mainWindow = undefined; onboardingSurfaceActive = false })
  mainWindow.webContents.on('render-process-gone', (_event, details) => { if (!quitting) runtime.report(new Error(`Renderer: ${details.reason}`), 'renderer-startup') })
  mainWindow.webContents.on('preload-error', (_event, _path, error) => runtime.report(error, 'renderer-startup'))
  mainWindow.webContents.on('did-fail-load', (_event, code, message, _url, isMain) => {
    if (isMain && code !== -3 && !quitting && mainWindow === owner && !owner.isDestroyed()) runtime.report(new Error(message), 'renderer-startup')
  })
  void loadMainDocument(owner).catch(error => runtime.report(error))
  watchMainDocument(owner)
  watchBootDiagnostics(owner)
  watchBlankSurface(owner)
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
function watchMainDocument(owner: BrowserWindow): void {
  const webContents = owner.webContents
  const diagnostics = runtime.diagnostics
  let attempts = 0
  let startedAt = Date.now()
  let finished = false
  let loadId = 0
  let deadline: ReturnType<typeof setTimeout> | undefined
  const alive = (): boolean => !quitting && !owner.isDestroyed() && mainWindow === owner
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
    runtime.report(new Error(t('应用窗口已加载，但没有渲染出任何内容', 'The application window loaded without rendering any content')), 'renderer-startup')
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
 * Trace a boot that may never mount.
 *
 * The document watchdog starts at the first load, so a boot that finishes loading while the client
 * never mounts is eventually reported. Two states still escape it: a boot that stalls before any
 * load event, and a boot that mounts nothing but never finishes loading. This window keeps one
 * changing `boot-trace` line per state and reports at the deadline, so a support report says how
 * far the client got instead of showing an empty log.
 */
function watchBootDiagnostics(owner: BrowserWindow): void {
  const contents = owner.webContents
  const diagnostics = runtime.diagnostics
  const startedAt = Date.now()
  let last = ''
  let stopped = false
  let trace: ReturnType<typeof setInterval> | undefined
  let traceEnd: ReturnType<typeof setTimeout> | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  const alive = (): boolean => !quitting && !owner.isDestroyed() && mainWindow === owner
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
        runtime.report(new Error(t('应用窗口在启动期限内没有显示任何内容', 'The application window did not display anything before the boot deadline')), 'renderer-startup')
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
function watchBlankSurface(owner: BrowserWindow): void {
  const contents = owner.webContents
  let running = false
  let reloaded = false
  const alive = (): boolean => !quitting && !owner.isDestroyed() && mainWindow === owner
  const reloadOnce = (reason: string): void => {
    if (reloaded) {
      runtime.diagnostics.record({ source: 'desktop', event: 'surface-still-blank', level: 'error', fields: { reason } })
      return
    }
    reloaded = true
    runtime.diagnostics.append('The window had no visible surface after a repair attempt; reloading once', 'warn')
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
        runtime.diagnostics.record({ source: 'desktop', event: 'onboarding-surface-hidden', level: 'error',
          fields: { reason, readyState: documents.readyState, rootChildren: documents.rootChildren, hasOnboardingSurface: documents.hasOnboardingSurface } })
        reloadOnce(reason)
        return
      }
      const first = await contents.capturePage()
      const size = first.getSize()
      if (size.width < 1 || size.height < 1 || !isUniformFrame(first.toBitmap())) return
      runtime.diagnostics.record({ source: 'desktop', event: 'surface-blank', level: 'warn',
        fields: { reason, width: size.width, height: size.height, readyState: documents.readyState, rootChildren: documents.rootChildren } })
      contents.invalidate()
      await new Promise<void>(resolve => { const timer = setTimeout(resolve, mainDocumentTiming.surfaceRepaintMs); timer.unref() })
      if (!alive()) return
      const second = await contents.capturePage()
      if (!isUniformFrame(second.toBitmap())) return
      reloadOnce(reason)
    } catch (error) {
      runtime.diagnostics.append(`Surface probe failed: ${String(error)}`, 'warn')
    } finally { running = false }
  }
  const schedule = (reason: string): void => {
    if (quitting || owner.isDestroyed()) return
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

/** Cancelled or retired window navigations are not Host failures. */
async function loadMainDocument(owner: BrowserWindow): Promise<void> {
  try { await owner.loadURL(APP_URL) } catch (error) {
    if (quitting || owner.isDestroyed() || mainWindow !== owner) return
    const failure = error as { code?: string; errno?: number }
    if (failure?.code === 'ERR_ABORTED' || failure?.errno === -3) return
    throw error
  }
}

async function reloadMain(): Promise<void> {
  onboardingSurfaceActive = false
  const existing = mainWindow
  openMain()
  // A newly created window already started its first navigation in openMain().
  if (existing && existing === mainWindow && !existing.isDestroyed()) await loadMainDocument(existing)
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
  for (const window of [shellWindow, mainWindow]) {
    if (window === undefined || window.isDestroyed()) continue
    show(window)
    return window
  }
  return undefined
}

async function confirmed(message: string, detail = t('将停止当前 Host，正在运行的任务会被中断。', 'This stops the current Host and interrupts running tasks.')): Promise<boolean> {
  const owner = raiseDialogOwner()
  const options = { type: 'question' as const, title: 'Nonead DSH Desktop', message, detail,
    buttons: [t('继续', 'Continue'), t('取消', 'Cancel')], defaultId: 1, cancelId: 1 }
  const result = await (owner === undefined ? dialog.showMessageBox(options) : dialog.showMessageBox(owner, options))
  return result.response === 0 && !quitting
}
async function openPath(path: string): Promise<void> { const error = await shell.openPath(path); if (error) throw new Error(error) }

/** Show a plain informational dialog, owned by the shell window when one exists. */
async function showShellMessage(message: string): Promise<void> {
  const owner = raiseDialogOwner()
  const options = { type: 'info' as const, title: 'Nonead DSH Desktop', message }
  await (owner === undefined ? dialog.showMessageBox(options) : dialog.showMessageBox(owner, options))
}

async function command(value: unknown, source: 'app' | 'shell' | 'native' = 'app'): Promise<unknown> {
  if (!value || typeof value !== 'object' || !('type' in value)) throw new Error('Invalid Next command')
  const input = value as Record<string, unknown>
  const type = input.type
  if (typeof type !== 'string') throw new Error('Invalid Next command')
  // Match Stable's restartRequest lifetime: share an in-flight request and
  // release it after success, cancellation or failure so recovery can retry.
  if (['safe-mode', 'normal-mode', 'recover', 'restart', 'rollback', 'repair-global', 'restart-app', 'restart-recovery'].includes(type)) {
    if (recoveryRequest !== undefined) return recoveryRequest
    const request = loggedCommand(input, type, source).finally(() => {
      if (recoveryRequest === request) recoveryRequest = undefined
    })
    recoveryRequest = request
    return request
  }
  return loggedCommand(input, type, source)
}

async function loggedCommand(input: Record<string, unknown>, type: string, source: 'app' | 'shell' | 'native'): Promise<unknown> {
  const end = runtime.diagnostics.operation('electron.commands', type, { caller: source }, true)
  try {
    const result = await performCommand(input, type, source)
    end()
    return result
  } catch (error) { end(error); throw error }
}

async function performCommand(input: Record<string, unknown>, type: string, source: 'app' | 'shell' | 'native'): Promise<unknown> {
  if (type === 'controls') {
    if (input.page !== undefined && (typeof input.page !== 'string' || !['general', 'profiles', 'create-profile', 'tools', 'recovery', 'permissions'].includes(input.page))) throw new Error('Invalid controls page')
    openControls(input.page as Parameters<typeof openControls>[0]); return
  }
  if (type === 'close-controls') { shellWindow?.close(); return }
  if (type === 'set-open-at-login') {
    if (typeof input.enabled !== 'boolean') throw new Error('Invalid open-at-login request')
    if (runtime.safeMode) throw new Error(t('安全模式使用固定的桌面设置。', 'Safe Mode uses fixed desktop settings.'))
    // The OS entry is the source of truth: the renderer re-reads state after this command.
    writeOpenAtLogin(app, input.enabled)
    return
  }
  if (type === 'quit') { app.quit(); return }

  if (['check-updates', 'download-update', 'install-update', 'retry-install-update', 'skip-update', 'clear-skipped-update'].includes(type)) {
    if (quitting || runtime.busy) return
    if (type === 'skip-update') { updates.skip(); native.refresh(); return }
    if (type === 'clear-skipped-update') { void updates.clearSkip().catch(error => runtime.diagnostics.append(String(error), 'warn')); return }
    if (type === 'check-updates') {
      void updates.check().then(async () => {
        if (source !== 'native' || quitting) return
        const snapshot = updates.snapshot()
        if (snapshot.phase === 'available' && snapshot.installable) {
          // The prompt must belong to a window (see raiseDialogOwner): an unowned message box can be
          // buried behind the application on Windows, which would swallow the answer to a tray-initiated
          // check as well as the download request that follows it.
          const owner = raiseDialogOwner()
          const options = { type: 'info' as const, title: 'Nonead DSH Desktop',
            message: updateLabel(snapshot, windowsLanguage), buttons: [t('下载更新', 'Download update'), t('稍后', 'Later')], defaultId: 0, cancelId: 1,
            detail: t('下载完成后可一键安装并重启。', 'When the download finishes, choose Install and restart.') }
          const choice = await (owner === undefined ? dialog.showMessageBox(options) : dialog.showMessageBox(owner, options))
          if (choice.response === 0 && !quitting) void updates.download()
        } else await showShellMessage(updateLabel(snapshot, windowsLanguage))
      }).catch(error => runtime.diagnostics.append(String(error), 'warn'))
    } else if (type === 'download-update') void updates.download()
    else if (type === 'retry-install-update') void updates.retryInstall()
    else {
      if (updates.snapshot().phase !== 'ready') return
      void updates.install()
    }
    return
  }
  if (type === 'onboarding-skip-bundled') {
    if (!onboarding || runtime.safeMode || runtime.recoveryMode || input.profile !== runtime.selected) throw new Error('Onboarding is unavailable for this Profile')
    const install = bundledPluginInstall
    if (install !== undefined) {
      install.controller.abort()
      await install.done.catch(() => {})
    }
    return
  }
  if (type === 'onboarding-install-bundled') {
    if (runtime.busy || quitting) throw new Error(t('另一项操作正在进行，请稍候。', 'Another operation is in progress.'))
    if (!onboarding || runtime.safeMode || runtime.recoveryMode || input.profile !== runtime.selected) throw new Error('Onboarding is unavailable for this Profile')
    if (bundledPluginInstall !== undefined) throw new Error(t('另一项操作正在进行，请稍候。', 'Another operation is in progress.'))
    const controller = new AbortController()
    const install: BundledPluginInstall = { profile: runtime.selected, controller, done: Promise.resolve(undefined) }
    bundledPluginInstall = install
    runtime.busy = true; native.refresh()
    install.done = (async () => {
      try {
        return await installBundledProfilePlugins(controller.signal)
      } finally {
        if (bundledPluginInstall === install) bundledPluginInstall = undefined
        runtime.busy = false; native.refresh()
      }
    })()
    return await install.done
  }
  if (type === 'onboarding-complete' || type === 'onboarding-skip') {
    if (!onboarding || runtime.safeMode || runtime.recoveryMode || input.profile !== runtime.selected) throw new Error('Onboarding is unavailable for this Profile')
    let install = bundledPluginInstall
    while (install !== undefined) {
      install.controller.abort()
      await install.done.catch(() => {})
      install = bundledPluginInstall
    }
  }
  if (runtime.busy || quitting) throw new Error(t('另一项操作正在进行，请稍候。', 'Another operation is in progress.'))
  runtime.busy = true; native.refresh()
  try {
    if (type === 'onboarding-complete' || type === 'onboarding-skip') {
      if (!onboarding || runtime.safeMode || runtime.recoveryMode || input.profile !== runtime.selected) throw new Error('Onboarding is unavailable for this Profile')
      await runtime.restart(async () => {
        runtime.profiles.finishOnboarding(runtime.selected, type === 'onboarding-complete'
          ? { features: input.features } : undefined)
        onboarding = false
      })
      await reloadMain()
      return
    }
    if (type === 'restart-onboarding') {
      if (onboarding) { openMain(); return }
      if (runtime.safeMode || runtime.recoveryMode) throw new Error('Onboarding is unavailable in safe or recovery mode')
      if (!await confirmed(t('重新打开设置向导？', 'Reopen the setup wizard?'),
        t('应用将重启，并带入当前 Profile 的设置。正在运行的任务会中断。', 'The app will restart with your current Profile settings selected. Running tasks will be interrupted.'))) return
      relaunch = relaunchArguments(process.argv.slice(1), false, false, true)
      app.quit()
      return
    }
    if (type === 'restart-app' || type === 'restart-recovery') {
      if (!await confirmed(type === 'restart-recovery'
        ? t('重启应用并进入恢复模式？', 'Restart the application in recovery mode?')
        : t('现在重启 Nonead DSH Desktop？', 'Restart Nonead DSH Desktop now?'), type === 'restart-recovery'
        ? t('应用将先打开恢复助手，暂不加载当前 Profile 和插件。正在运行的任务会中断。', 'The recovery assistant will open before loading the current Profile and plugins. Running tasks will be interrupted.')
        : undefined)) return
      relaunch = relaunchArguments(process.argv.slice(1), type === 'restart-recovery', runtime.safeMode)
      app.quit()
      return
    }
    if (type === 'create') { runtime.profiles.create(profileName(input.name)); return }
    if (type === 'delete') {
      const name = profileName(input.name)
      if (name === runtime.selected || name === DEFAULT_PROFILE) throw new Error(t('不能移除当前或默认 Profile。', 'Cannot remove the active or default Profile.'))
      if (await confirmed(t('移除 Profile「{name}」？', 'Remove Profile “{name}”?', { name }), t('其文件将移入恢复备份目录。共享的会话和设置会保留。', 'Its files move to recovery backups. Shared sessions and settings are retained.'))) runtime.recovery.removeProfile(name, runtime.selected)
      return
    }
    if (type === 'reload') {
      if (runtime.recoveryMode) { openMain(); return }
      await reloadMain(); return
    }
    if (type === 'devtools') { openMain(); (runtime.recoveryMode ? shellWindow : mainWindow)!.webContents.toggleDevTools(); return }
    if (type === 'recovery-action') {
      await recoveryAction(input)
      return
    }
    if (type === 'terminal') {
      const target = runtime.terminalTarget(source === 'shell')
      openDesktopTerminal({ platform: process.platform, appExecutable: process.execPath, dshBootstrapPath: join(root, 'lib', 'desktop-cli.js'),
        pnpmBinPath: bundledPnpmEntry(NEXT_PACKAGE), electronVersion: process.versions.electron, ...target, language: windowsLanguage,
        productVersion: version, stateDir: desktopTerminalStateDirectory(join(target.homeDir, 'electron-user-data'), target.profileName),
        spawn, onLaunchError: error => runtime.report(error) })
      return
    }
    if (type === 'open-home') { await openPath(home); return }
    if (type === 'open-profile') { await openPath(runtime.profiles.directory(runtime.selected)); return }
    if (type === 'open-logs') { runtime.diagnostics.flush(); await openPath(dirname(runtime.diagnostics.file)); return }
    if (type === 'open-backups') { privateDirectory(runtime.recovery.directory); await openPath(runtime.recovery.directory); return }
    if (type === 'open-browser' || type === 'open-lan') { await shell.openExternal(runtime.browserLink(type === 'open-lan')); return }
    if (type === 'copy-browser' || type === 'copy-lan') { clipboard.writeText(runtime.browserLink(type === 'copy-lan')); return }
    if (type === 'open-browser-url' || type === 'copy-browser-url') {
      const url = runtime.resolveBrowserLink(input.url)
      if (type === 'copy-browser-url') clipboard.writeText(url)
      else await shell.openExternal(url)
      return
    }
    if (type === 'export-ca' || type === 'diagnostics') {
      const certificate = runtime.lan?.caCertificate
      if (type === 'export-ca' && !certificate) throw new Error('LAN certificate is unavailable')
      const owner = raiseDialogOwner()
      const options = { title: type === 'export-ca' ? t('导出局域网 CA 证书', 'Export LAN CA certificate') : t('导出诊断（分享前请检查内容）', 'Export diagnostics (review before sharing)'),
        defaultPath: type === 'export-ca' ? 'nonead-dsh-desktop-ca.crt' : `nonead-dsh-desktop-diagnostics-${Date.now()}.json`,
        filters: [{ name: type === 'export-ca' ? 'CA certificate' : 'Diagnostics', extensions: [type === 'export-ca' ? 'crt' : 'json'] }] }
      const result = await (owner === undefined ? dialog.showSaveDialog(options) : dialog.showSaveDialog(owner, options))
      if (!result.canceled && result.filePath && !quitting) {
        if (type === 'export-ca') await writeFile(result.filePath, certificate!, { mode: 0o600 })
        else await runtime.diagnostics.exportTo(result.filePath, state())
        if (type === 'diagnostics') diagnosticsFile = result.filePath
      }
      return
    }
    if (type === 'preferences') {
      if (runtime.safeMode) throw new Error(t('安全模式使用固定的桌面设置。', 'Safe Mode uses fixed desktop settings.'))
      const preferences = parsePreferences(input.preferences)
      if (portsChanged(runtime.preferences, preferences)) {
        if (!await confirmed(t('应用访问设置并重启 Host？', 'Apply access settings and restart the Host?'), preferences.browserAccess && preferences.networkExposure === 'lan'
          ? t('开启后，同一网络中的设备可通过 HTTPS 访问。登录链接可授予访问权限，请仅与可信设备共享。正在运行的任务会被中断。', 'Devices on your network can connect over HTTPS. Login links grant access; share only with trusted devices. Running tasks will be interrupted.')
          : undefined)) return
        await runtime.restart(() => runtime.writePreferences(preferences))
        if (mainWindow) await loadMainDocument(mainWindow)
      } else {
        if (preferences.browserAccess && preferences.networkExposure === 'lan'
          && (!runtime.preferences.browserAccess || runtime.preferences.networkExposure !== 'lan')
          && !await confirmed(t('允许局域网 HTTPS 访问？', 'Allow LAN access over HTTPS?'),
            t('同一网络中的设备可以连接。请仅向可信设备分享登录链接，并在设备上核对和信任 CA 证书。', 'Devices on your local network can connect. Share login links only with trusted devices, and verify and trust the CA certificate on each device.'))) return
        await runtime.applyPreferences(preferences)
      }
      if (mainWindow) applyWindowMaterial(mainWindow, preferences)
      return
    }
    if (!['switch', 'features', 'restart', 'recover', 'safe-mode', 'normal-mode', 'rollback', 'repair-global'].includes(String(type))) throw new Error('Invalid Next command')
    const next = type === 'switch' ? profileName(input.name) : runtime.selected
    if (type === 'switch' && next === runtime.selected && !runtime.safeMode && !runtime.recoveryMode && runtime.backend.state.phase === 'ready') return
    if (type === 'switch' && !runtime.profiles.selectable(next)) throw new Error('Profile is unavailable for Desktop Next')
    const features = type === 'features' ? parseFeatures(input.features) : undefined
    if (type === 'rollback' && !runtime.recovery.latest(next)) throw new Error(t('尚无成功启动的配置备份。', 'No successful-start configuration is available.'))
    const messages: Record<string, string> = {
      switch: t('切换到 Profile「{next}」并重启应用？', 'Switch to Profile “{next}” and restart the application?', { next }),
      recover: t('备份并修复当前 Profile？将禁用第三方插件和远程控制。', 'Back up and repair this Profile? Third-party plugins and remote control will be disabled.'),
      'repair-global': t('备份并停用全局补丁？这会影响所有 Next Profile。', 'Back up and disable the global patch? This affects every Next Profile.'),
      rollback: t('恢复最近成功启动的 Profile 配置？当前配置会先备份。', 'Restore the last successful-start Profile configuration? The current configuration will be backed up first.'),
      'safe-mode': t('在独立的临时环境中进入安全模式？原有数据和配置会保留。', 'Enter safe mode in a separate temporary environment? Existing data and configuration are preserved.'),
      'normal-mode': t('退出安全模式并重启原 Profile？', 'Exit Safe Mode and restart the original Profile?'),
    }
    if (!await confirmed(messages[String(type)] ?? t('重启工作环境以应用更改？', 'Restart the environment to apply this change?'))) return
    if (type === 'switch') {
      runtime.profiles.select(next)
      relaunch = relaunchArguments(process.argv.slice(1), false, false)
      app.quit()
      return
    }
    if (type === 'safe-mode' || type === 'normal-mode') {
      // Like Beta, mode changes cross an application relaunch boundary. The
      // existing quit owner hides windows and confirms Host exit before relaunch.
      if (type === 'safe-mode' && runtime.safeMode) return
      await recoveryStopping
      await runtime.backend.stop()
      relaunch = relaunchArguments(process.argv.slice(1), false, type === 'safe-mode')
      app.quit()
      return
    }
    if (type === 'features') {
      // Desktop settings changes (for example the Remote control switch) alter
      // which bundles the next Host boot loads. Restarting only the in-process
      // Host leaves the existing renderer reconnecting to a previous session;
      // use the same graceful desktop relaunch as the other settings actions.
      if (!features) throw new Error('Invalid Next command')
      runtime.profiles.setFeatures(next, features)
      relaunch = relaunchArguments(process.argv.slice(1), false, false)
      app.quit()
      return
    }
    // Recovery actions can always bypass first-run setup to repair or inspect a Profile.
    onboarding = false
    await recoveryStopping
    const change = async (): Promise<void> => {
      if (type === 'recover') await runtime.profiles.recover(next)
      if (type === 'rollback') await restoreCheckpoint()
      if (type === 'repair-global') runtime.recovery.repairGlobalPatch()
    }
    if (runtime.safeMode) {
      await runtime.backend.stop()
      await change()
      relaunch = relaunchArguments(process.argv.slice(1), false, type === 'restart')
      app.quit()
      return
    }
    await runtime.restart(change)
    await reloadMain()
    if (!runtime.safeMode && mainWindow) shellWindow?.close()
  } catch (error) {
    if (type === 'recovery-action' || onboarding && (type === 'onboarding-complete' || type === 'onboarding-skip')) runtime.diagnostics.append(String(error), 'error')
    else runtime.report(error)
    throw error
  } finally { runtime.busy = false; native.refresh() }
}

async function restoreCheckpoint(id?: string): Promise<void> {
  await runtime.recovery.restore(runtime.selected, id)
  // A checkpoint holds configuration only, so the restored manifest deliberately disagrees with the
  // lockfile until this install reconciles them. pnpm refuses that reconciliation whenever it treats
  // the environment as CI, which would make recovery fail exactly where it is needed.
  try { await runRecoveryPlugin(['install', '--no-frozen-lockfile']) } catch (error) {
    throw new Error(t('配置已恢复，但插件依赖安装失败。请检查以下错误并重试恢复：', 'Configuration was restored, but plugin dependencies could not be installed. Check the error and retry recovery:') + '\n' + String(error))
  }
  recoveryNotice = { tone: 'success', title: t('检查点已恢复', 'Checkpoint restored'),
    body: runtime.safeMode
      ? t('配置和所需插件依赖已恢复。请点击“退出安全模式并重启”使恢复生效。', 'Configuration and required plugin dependencies have been restored. Choose “Exit Safe Mode and Restart” to apply them.')
      : t('配置和所需插件依赖已恢复。请点击“退出并重启”使恢复生效。', 'Configuration and required plugin dependencies have been restored. Choose “Quit and restart” to apply them.') }
  runtime.diagnostics.append(`Recovered checkpoint ${id} for ${runtime.selected}`)
}

/** Reconcile dependencies through the same official CLI for recovery install and removal. */
async function runRecoveryPlugin(args: readonly string[]): Promise<void> {
  const directory = runtime.profiles.directory(runtime.selected)
  const runner = recoveryRunner = createPackageRunner({ command: process.execPath, args: [], env: { ELECTRON_RUN_AS_NODE: '1' } }, directory)
  let output = ''
  try {
    const operation = runner.runPlugin(args, directory, AbortSignal.timeout(120_000))
    const append = (chunk: unknown): void => {
      output = (output + String(chunk)).slice(-16_384)
      runtime.diagnostics.hostChunk(String(chunk))
    }
    operation.stdout.on('data', append)
    operation.stderr.on('data', append)
    const result = await operation.done
    if (result.exitCode !== 0) throw new Error(maskSecrets(`Plugin ${args[0]} failed (exit ${result.exitCode}): ${output}`))
  } finally { await runner.dispose(); if (recoveryRunner === runner) recoveryRunner = undefined }
}

async function recoveryAction(input: Record<string, unknown>): Promise<void> {
  if (!runtime.recoveryMode && !runtime.safeMode) throw new Error('Open recovery before changing its configuration')
  const action = input.action
  recoveryNotice = undefined
  if (action === 'restart') {
    if (!await confirmed(runtime.safeMode ? t('退出安全模式并重启？', 'Exit Safe Mode and restart?') : t('现在重启 Nonead DSH Desktop？', 'Restart Nonead DSH Desktop now?'),
      runtime.safeMode
        ? t('应用将返回原 Profile，并移除临时环境。临时数据不会保留，正在运行的任务会中断。', 'The app will return to the original Profile and remove the temporary environment. Temporary data will not be kept, and running tasks will be interrupted.')
        : t('应用将退出恢复助手，重新启动原 Profile。', 'The app will leave the recovery assistant and restart the original Profile.'))) return
    relaunch = relaunchArguments(process.argv.slice(1), false, false)
    app.quit()
    return
  }
  const directory = runtime.profiles.directory(runtime.selected)
  const files: Record<string, string> = {
    'open-settings-document': join(home, 'settings.yaml'),
    'open-profile-patch': join(directory, 'cordis.patch.yml'),
    'open-profile-manifest': join(directory, 'package.json'),
  }
  if (typeof action !== 'string') throw new Error('Invalid recovery action')
  if (Object.hasOwn(files, action)) { await openPath(files[action]!); return }
  if (action === 'show-diagnostics') {
    if (!diagnosticsFile) throw new Error('No exported diagnostics')
    shell.showItemInFolder(diagnosticsFile); return
  }
  if (action === 'open-checkpoint' || action === 'preview-checkpoint') {
    const checkpoint = runtime.recovery.find(runtime.selected, String(input.id))
    if (!checkpoint) throw new Error('Recovery checkpoint is no longer available')
    if (action === 'open-checkpoint') { await openPath(checkpoint.directory); return }
    if (!await confirmed(t('还原所选配置备份？', 'Restore the selected configuration backup?'),
      t('备份时间：{saved}。当前配置会先备份，然后恢复配置并安装所需插件依赖。共享数据不会回滚。', 'Saved: {saved}. Current configuration will be backed up, then the saved configuration and required plugin dependencies will be restored. Shared data is not rolled back.', { saved: checkpoint.created }))) return
    await recoveryStopping
    if (!runtime.safeMode) await runtime.backend.stop()
    await restoreCheckpoint(checkpoint.id)
    return
  }
  if (action === 'preview-disable' || action === 'preview-enable') {
    const enable = action === 'preview-enable'
    const bundle = runtime.recovery.bundles(runtime.selected).find(item => item.bundleId === input.id)
    if (!bundle || bundle.toggle !== (enable ? 'enable' : 'disable')
      || !/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u.test(bundle.packageName)) throw new Error('This plugin cannot be changed')
    if (!await confirmed(
      enable ? t('启用插件「{name}」？', 'Enable “{name}”?', { name: bundle.packageName })
        : t('禁用插件「{name}」？', 'Disable “{name}”?', { name: bundle.packageName }),
      enable ? t('下次启动时会重新加载此插件。', 'The plugin will load again on the next start.')
        : t('不会删除任何内容：插件、版本声明和配置都会保留，只是下次启动时不再加载。随时可以重新启用。',
          'Nothing is deleted: the plugin, its version declaration and its configuration all stay. It simply will not load on the next start, and you can enable it again at any time.'))) return
    await recoveryStopping
    if (!runtime.safeMode) await runtime.backend.stop()
    await runtime.recovery.setBundleSelected(runtime.selected, bundle.packageName, enable)
    recoveryNotice = { tone: 'success', title: bundle.packageName, body: enable
      ? t('插件已重新启用。请点击“退出并重启”使其生效。', 'The plugin is enabled again. Choose “Quit and restart” to apply it.')
      : t('插件已禁用，安装内容仍然保留。请点击“退出并重启”使其生效。', 'The plugin is disabled and still installed. Choose “Quit and restart” to apply it.') }
    runtime.diagnostics.append(`${enable ? 'Enabled' : 'Disabled'} bundle for ${runtime.selected}`)
    return
  }
  if (action === 'preview-uninstall') {
    const bundle = runtime.recovery.bundles(runtime.selected).find(item => item.bundleId === input.id)
    if (!bundle || bundle.action !== 'uninstall' || !/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u.test(bundle.packageName)) throw new Error('This bundle cannot be uninstalled')
    if (!await confirmed(t('卸载插件「{name}」？', 'Uninstall “{name}”?', { name: bundle.packageName }),
      t('先备份当前 Profile 配置，然后卸载所选插件。', 'Back up the Profile configuration, then uninstall the selected plugin.'))) return
    await recoveryStopping
    if (!runtime.safeMode) await runtime.backend.stop()
    runtime.recovery.backup(runtime.selected, 'before-plugin-uninstall')
    await runRecoveryPlugin(['remove', bundle.packageName])
    return
  }
  if (action === 'begin-change-data-directory' || action === 'restore-default-data-directory') {
    const owner = action === 'begin-change-data-directory' ? raiseDialogOwner() : undefined
    const choice = action !== 'begin-change-data-directory' ? undefined
      : await (owner === undefined
        ? dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
        : dialog.showOpenDialog(owner, { properties: ['openDirectory', 'createDirectory'] }))
    if (choice?.canceled) return
    const target = action === 'restore-default-data-directory' ? defaultHome : choice?.filePaths[0]
    if (!target || !isAbsolute(target)) return
    const destination = validateDataDirectory(target, home, defaultHome)
    if (destination === home) return
    if (!await confirmed(t('切换数据目录并重启？', 'Change data directory and restart?'),
      t('新目录：{directory}。原目录的数据会保留，不会自动迁移。', 'New directory: {directory}. Existing data remains in its original directory and is not moved.', { directory: destination }))) return
    atomicJson(locationFile, { home: destination })
    relaunch = relaunchArguments(process.argv.slice(1), false, false)
    app.quit(); return
  }
  if (action === 'factory-reset') {
    if (!await confirmed(t('重置当前数据目录并重启？', 'Reset the current data directory and restart?'),
      t('Profile、会话、设置和凭据将移入 recovery 备份目录，应用将重新初始化。', 'Profiles, sessions, settings and credentials will move to a recovery backup. The app will initialize again.'))) return
    await recoveryStopping
    await runtime.backend.stop()
    runtime.diagnostics.flush()
    runtime.recovery.factoryReset()
    relaunch = relaunchArguments(process.argv.slice(1), false, false)
    app.quit(); return
  }
  throw new Error('Unknown recovery action')
}

async function main(): Promise<void> {
  await app.whenReady()
  if (quitting) return
  // A packaged build claims the scheme itself; a source run registers this executable plus the
  // application directory, which is the command a protocol launch then replays. Failure is
  // non-fatal (the OS may reserve the scheme), so the shell keeps starting without it.
  registerDeepLinkProtocol(app, app.isPackaged ? undefined : process.execPath, app.isPackaged ? undefined : [root])
  let inputRevision = 0
  let inputBlocked = false
  desktopShortcuts = installDesktopShortcuts(() => mainWindow, app.getPath('userData'),
    process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux', () => {}, () => {
      const blocked = runtime.recoveryMode || onboardingSurfaceActive
      if (blocked !== inputBlocked) { inputBlocked = blocked; inputRevision++ }
      return { revision: inputRevision, blocked }
    })
  app.once('will-quit', () => { desktopShortcuts?.dispose() })
  if (process.platform === 'darwin' && !app.isPackaged) app.dock?.setIcon(join(root, 'build', 'app-icon-mac.png'))
  // Windows 10 composites the window a frame later than 11; on the reported machines the client
  // area showed the platform's white before the document's first paint. The switch must be set
  // before `ready`; Windows 11 keeps GPU compositing.
  const windowsBuild = process.platform === 'win32' ? Number((process.getSystemVersion?.() ?? '').split('.')[2] ?? '0') : 0
  if (windowsBuild > 0 && windowsBuild < 22_000) app.commandLine.appendSwitch('disable-gpu-compositing')
  // Recovery can open without a Host; Chromium's app locale may differ from the OS language.
  windowsLanguage = preferredDesktopLocale([...app.getPreferredSystemLanguages(), app.getLocale()])
  // Finder and Dock launches carry no login-shell exports, so the Host, its terminals and tool subprocesses
  // would run with the minimal system PATH and no locale. Recover the exports the Desktop variants
  // recover, then make sure a UTF-8 locale is set, as Terminal.app does for the shells it opens.
  const shellEnvironment = await resolveDesktopShellEnvironment({ environment: process.env, home: app.getPath('home'), isPackaged: app.isPackaged, platform: process.platform })
  for (const [name, value] of Object.entries(shellEnvironment.updates)) process.env[name] = value
  const fallbackLocale = ensureUtf8Locale(process.env, process.platform, app.getPreferredSystemLanguages())
  // Read once, before anything can start a Host: a proxy client's "system proxy" switch sets no
  // environment variable, and only Chromium can evaluate it (PAC/WPAD included). Changing the
  // proxy takes effect on the next application start.
  systemProxy = await probeSystemProxy(session.defaultSession)
  protocol.handle('dsh-app', async request => {
    const url = new URL(request.url)
    if (url.hostname === 'shell') {
      const response = await serveWebDocument(request, join(root, 'lib/native-ui'), false, windowsLanguage)
      response.headers.set('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-src 'none'; base-uri 'none'")
      return response
    }
    if (url.hostname !== 'app') return new Response(null, { status: 404 })
    if (url.pathname === '/' || url.pathname === '/index.html' || url.pathname.startsWith('/assets/')
      || ['/favicon.svg', '/manifest.webmanifest'].includes(url.pathname)) return serveWebDocument(request, webRoot, true, windowsLanguage)
    const auth = runtime.auth
    if (!runtime.backend.host || !auth) return new Response(null, { status: 503 })
    return forwardWebRequest(request, auth.url, auth.cookie, auth.token)
  })
  ipcMain.handle(IPC.boot, async event => {
    assertSender(event, mainWindow, APP_URL)
    await runtime.startup
    if (!runtime.backend.host || !runtime.auth) throw new Error('Next Host is unavailable')
    return { injections: await runtime.injections(), streamBaseUrl: new URL(runtime.auth.url).origin }
  })
  ipcMain.handle(IPC.failed, (event, message: unknown) => {
    assertSender(event, mainWindow, APP_URL)
    if (typeof message !== 'string') throw new Error('Invalid boot error')
    runtime.report(new Error(message.slice(0, 4096)))
  })
  ipcMain.handle(IPC.state, event => { assertDesktopSender(event); return state() })
  ipcMain.handle('dsh-desktop:setup-onboarding', async (event, request: unknown) => {
    assertSender(event, mainWindow, APP_URL)
    if (!request || typeof request !== 'object' || Array.isArray(request)) throw new Error('Invalid setup request')
    const value = request as { action?: unknown; profile?: unknown; selection?: unknown; active?: unknown }
    if (value.action === 'active') {
      if (typeof value.active !== 'boolean') throw new Error('Invalid onboarding state')
      onboardingSurfaceActive = value.active
      return
    }
    if (value.action === 'read') {
      if (runtime.safeMode) return null
      // Recovery keeps the first-run wizard reachable: a launch that cannot prepare its Profile
      // must still show where to start, and a failed exchange later reports the real error.
      const required = onboarding
      let accountPending = false
      let input = { appVersion: version, profileName: runtime.selected, platform: process.platform,
        mode: 'compatibility', macosMaterial: 'off', windowsMaterial: 'off', openBrowser: false, networkExposure: 'loopback',
        market: 'disabled' as 'disabled' | 'community-market' | 'dsh-market', aaEnabled: false,
        notifications: { enabled: true, notifyOnTurnCompletion: true, notifyOnTurnFailure: true, notifyOnJobCompletion: false, notifyOnJobFailure: false, notifyOnScheduleCompletion: true, notifyOnScheduleFailure: true } }
      try {
        const features = runtime.profiles.features(runtime.selected)
        accountPending = !onboarding && runtime.profiles.accountSetupPending(runtime.selected)
        input = { ...input, aaEnabled: features.remoteControl }
      } catch (error) {
        runtime.diagnostics.append(`Onboarding settings unavailable: ${String(error)}`, 'warn')
      }
      return { required, edition: 'next', profile: runtime.selected, accountPending, input,
        ...(runtime.recoveryMode ? { recovery: String(startupFailure ?? 'Recovery mode') } : {}) }
    }
    if (value.action === 'dismiss-account') {
      if (onboarding || value.profile !== runtime.selected || runtime.safeMode) throw new Error('Account setup is unavailable')
      runtime.profiles.dismissAccountSetup(runtime.selected)
      return
    }
    if (value.action !== 'finish' || !onboarding || value.profile !== runtime.selected || runtime.safeMode) throw new Error('Setup is unavailable')
    if (value.selection === undefined) return command({ type: 'onboarding-skip', profile: value.profile })
    const choice = value.selection as Record<string, unknown>
    if (!choice || typeof choice !== 'object' || typeof choice.aaEnabled !== 'boolean') throw new Error('Invalid setup choices')
    return command({ type: 'onboarding-complete', profile: value.profile, features: { remoteControl: choice.aaEnabled } })
  })
  ipcMain.handle(IPC.settingsTake, event => {
    assertSender(event, mainWindow, APP_URL)
    const page = pendingSettings
    pendingSettings = undefined
    return page
  })
  ipcMain.handle(IPC.browserLinks, event => { assertDesktopSender(event); return runtime.browserLinks() })
  ipcMain.handle(IPC.browserAcquire, (event, workspace: unknown) => {
    assertSender(event, mainWindow, APP_URL)
    if (quitting) throw new Error('Desktop browser is unavailable')
    return browserGuests.acquire(event.sender, workspace)
  })
  ipcMain.handle(IPC.browserRelease, (event, lease: unknown) => {
    assertSender(event, mainWindow, APP_URL)
    return browserGuests.release(event.sender, lease)
  })
  ipcMain.handle(IPC.permissionQuery, (event, permission: unknown) => { assertDesktopSender(event); return permissions.query(permission) })
  const permissionGesture = async (event: IpcMainInvokeEvent): Promise<void> => {
    assertDesktopSender(event)
    if (!event.sender.isFocused() || !await event.sender.executeJavaScript('navigator.userActivation.isActive')) {
      throw new Error('Desktop permission requests require a focused window and user gesture')
    }
    assertDesktopSender(event)
  }
  ipcMain.handle(IPC.permissionRequest, async (event, permission: unknown) => {
    await permissionGesture(event); return permissions.request(permission)
  })
  ipcMain.handle(IPC.permissionSettings, async (event, permission: unknown) => {
    await permissionGesture(event); await permissions.openSettings(permission)
  })
  installMediaPermissions(session.defaultSession, {
    window: () => mainWindow, language: () => windowsLanguage, warn: error => runtime.diagnostics.append(String(error), 'warn'),
  })
  installAppDownloads(session.defaultSession, {
    window: () => mainWindow, language: () => windowsLanguage, downloads: () => app.getPath('downloads'),
    warn: error => runtime.diagnostics.append(String(error), 'warn'),
    // The same gate as renderer fetches; the marker is supplied here because the download bypassed webRequest.
    forward: async url => {
      const auth = runtime.auth
      if (!runtime.backend.host || !auth) return new Response(null, { status: 503 })
      return forwardWebRequest(new Request(url, { headers: { [NATIVE_ACCESS_HEADER]: auth.token } }), auth.url, auth.cookie, auth.token)
    },
  })
  ipcMain.handle(IPC.material, event => { assertSender(event, mainWindow, APP_URL); return windowMaterial(runtime.preferences) })
  ipcMain.handle(IPC.command, (event, value: unknown) => { assertDesktopSender(event); return command(value, event.sender === shellWindow?.webContents ? 'shell' : 'app') })
  let picking: Promise<string | null> | undefined
  ipcMain.handle(IPC.directory, event => {
    assertSender(event, mainWindow, APP_URL)
    const window = mainWindow!
    show(window)
    picking ??= dialog.showOpenDialog(window, { properties: ['openDirectory', 'createDirectory'] })
      .then(result => result.canceled ? null : result.filePaths[0] ?? null).finally(() => { picking = undefined })
    return picking
  })
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'] }, (details, callback) => {
    const auth = runtime.auth
    const owner = mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : undefined
    const requestHeaders = appRequestHeaders(details, owner, auth?.token)
    const target = new URL(details.url)
    if (target.protocol !== 'ws:' || target.hostname !== '127.0.0.1'
      || !auth || details.webContentsId !== owner?.id) return callback({ requestHeaders })
    const host = new URL(auth.url)
    if (target.host !== host.host) return callback({ requestHeaders })
    const headers = Object.fromEntries(Object.entries(requestHeaders).map(([key, value]) => [key.toLowerCase(), value]))
    if (headers.origin !== 'dsh-app://app') return callback({ cancel: true })
    callback({ requestHeaders: { ...headers, origin: host.origin, cookie: auth.cookie, [NATIVE_ACCESS_HEADER]: auth.token, 'sec-fetch-site': 'same-origin' } })
  })
  ipcMain.on(IPC.nativeThemeSet, (event, source: unknown) => {
    try { assertSender(event, mainWindow, APP_URL) } catch { return }
    if (source === 'light' || source === 'dark' || source === 'system') nativeTheme.themeSource = source
  })
  ipcMain.on(IPC.locale, (event, language: unknown) => {
    try { assertSender(event, mainWindow, APP_URL) } catch { return }
    if (typeof language !== 'string' || !/^[a-zA-Z]+(?:-[a-zA-Z0-9]+)*$/u.test(language)) return
    if (!runtime.safeMode) {
      try { nativeLocale.remember(runtime.selected, language) } catch (error) { runtime.diagnostics.append(String(error), 'warn') }
    }
    if (language === windowsLanguage) return
    windowsLanguage = language
    native.refresh()
  })
  ipcMain.handle(IPC.localeRead, event => {
    assertSender(event, mainWindow, APP_URL)
    return { languages: [...app.getPreferredSystemLanguages(), app.getLocale()], preference: null }
  })
  nativeTheme.on('updated', () => { if (mainWindow && !mainWindow.isDestroyed()) applyWindowMaterial(mainWindow, runtime.preferences) })
  runtime.safeMode = safeModeRequested
  runtime.recoveryMode = process.argv.includes(RECOVERY_ARGUMENT)
  try { runtime.initialize() } catch (error) { runtime.recoveryMode = true; startupFailure ??= error }
  runtime.diagnostics.record({ source: 'desktop', event: 'shell-environment.resolved', fields: { source: shellEnvironment.source,
    fallbackReason: shellEnvironment.fallbackReason ?? null, recovered: Object.keys(shellEnvironment.updates).join(' ') || null, fallbackLocale: fallbackLocale ?? null } })
  if (dataLocation.error && !runtime.safeMode) { runtime.recoveryMode = true; startupFailure = dataLocation.error }
  // Chromium could not use the selected data directory; the app is running from a
  // throwaway one, so recovery must explain the real problem instead of pretending
  // the profile is healthy.
  if (earlyStartupFailure !== undefined && !runtime.safeMode) { runtime.recoveryMode = true; startupFailure ??= earlyStartupFailure }
  if (app.isPackaged) {
    // Packaging sealed the payload with the shell, dsh, platform and architectures it was released for.
    try { verifyPackagedRuntimeIdentity(join(root, DESKTOP_RUNTIME_FILE), { version, dshVersion: readInstalledPackageVersion(root, '@deepseek-ai/dsh'), platform: process.platform, arch: process.arch }) }
    catch (error) { runtime.recoveryMode = true; startupFailure ??= error }
  }
  if (!runtime.safeMode && !runtime.recoveryMode) {
    try {
      runtime.profiles.ensure(runtime.selected)
      onboarding = process.argv.includes(ONBOARDING_ARGUMENT) || runtime.profiles.onboardingRequired(runtime.selected)
    } catch (error) {
      // Keep the first-run wizard reachable: when the completion marker cannot be read,
      // treating the launch as never onboarded is what the user can act on.
      startupFailure ??= error
      runtime.recoveryMode = true
      try { onboarding = process.argv.includes(ONBOARDING_ARGUMENT) || runtime.profiles.onboardingRequired(runtime.selected) } catch { onboarding = true }
    }
  }
  try { native.createTray() } catch (error) { runtime.diagnostics.append(`Tray unavailable: ${String(error)}`, 'warn') }
  try { updates.start() } catch (error) { runtime.diagnostics.append(`Updater unavailable: ${String(error)}`, 'warn') }
  Menu.setApplicationMenu(process.platform === 'win32' ? null : Menu.buildFromTemplate([
    { label: 'Nonead DSH Desktop', submenu: native.items() }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
  ]))
  if (process.platform === 'win32') {
    ipcMain.handle(IPC.windowsMenu, (event, name: unknown, x: unknown, y: unknown) => {
      assertSender(event, mainWindow, APP_URL)
      if ((name !== 'application' && name !== 'edit') || typeof x !== 'number' || typeof y !== 'number'
        || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 100_000 || y > 100_000) throw new Error('Invalid native menu request')
      const window = mainWindow!
      const messages = resolveDesktopLocale(windowsLanguage).messages
      const editItem = (label: string, keyCode: string, modifiers: Array<'control'>, accelerator?: string): MenuItemConstructorOptions => ({
        label, accelerator, click: () => {
          window.webContents.focus()
          desktopShortcuts!.sendEditingKey(keyCode, modifiers)
        },
      })
      const items: MenuItemConstructorOptions[] = name === 'application' ? native.items() : [
        editItem(messages.undo, 'Z', ['control'], 'Ctrl+Z'), editItem(messages.redo, 'Y', ['control'], 'Ctrl+Y'),
        { type: 'separator' }, editItem(messages.cut, 'X', ['control'], 'Ctrl+X'), editItem(messages.copy, 'C', ['control'], 'Ctrl+C'),
        editItem(messages.paste, 'V', ['control'], 'Ctrl+V'), editItem(messages.delete, 'Delete', []),
        { type: 'separator' }, editItem(messages.selectAll, 'A', ['control'], 'Ctrl+A'),
      ]
      const zoom = window.webContents.getZoomFactor()
      return new Promise<void>(resolvePopup => { Menu.buildFromTemplate(items).popup({ window, x: Math.round(x * zoom), y: Math.round(y * zoom), callback: resolvePopup }) })
    })
    ipcMain.on(IPC.windowsAppearance, (event, language: unknown, sidebarFill: unknown, symbolColor: unknown) => {
      try { assertSender(event, mainWindow, APP_URL) } catch { return }
      // Caption paint can run before the official locale service initializes;
      // IPC.locale is the only renderer authority for the application language.
      // The recorded upstream preload still reports its sidebar fill; see WINDOWS_CAPTION_FILL.
      const validColor = (value: unknown): value is string => typeof value === 'string' && /^(?:#[\da-f]{3,8}|rgba?\([\d.,%\s]+\))$/iu.test(value)
      if (validColor(symbolColor)) mainWindow!.setTitleBarOverlay({ color: WINDOWS_CAPTION_FILL, symbolColor })
    })
  }
  if (runtime.recoveryMode) void reportStartupFailure(startupFailure)
  else { void runtime.start().catch(() => {}); openMain() }
  app.on('activate', openMain)
  // Deliver a protocol launch (argv) or an `open-url` that arrived before a window existed.
  const initialLink = pendingDeepLink ?? deepLinkFromArgv(process.argv)
  pendingDeepLink = undefined
  if (initialLink) handleDeepLink(initialLink)
  app.on('window-all-closed', () => { if (process.platform !== 'darwin' && !native.available && !replacingWindow) app.quit() })
}

app.on('before-quit', event => {
  if (quitting || !ownsInstance) return
  event.preventDefault()
  quitting = true
  runtime.diagnostics.record({ source: 'electron', event: 'shutdown.start' })
  runtime.diagnostics.flush()
  // Bound the whole shutdown, including cleanup before Host termination starts.
  let finished = false
  const timeout = setTimeout(() => {
    if (finish()) {
      runtime.diagnostics.record({ source: 'electron', event: 'shutdown.timeout', level: 'error', message: `Shutdown exceeded the ${String(DESKTOP_SHUTDOWN_TIMEOUT_MS)} ms grace`, fields: { pending: JSON.stringify(runtime.diagnostics.pendingOperations()) } })
      runtime.diagnostics.end(false)
      // The grace bounds how long the quit waits, not whether a requested restart happens. A slow
      // Host teardown overruns this deadline on an ordinary machine, and dropping the queued
      // relaunch here closed the app without starting it again.
      if (relaunch) relaunchApp(app, relaunch)
      app.exit(1)
    }
  }, DESKTOP_SHUTDOWN_TIMEOUT_MS)
  timeout.unref()
  function finish(): boolean {
    if (finished) return false
    finished = true
    clearTimeout(timeout)
    return true
  }
  // Keep disconnection/reconnection chrome out of the quit/relaunch transition.
  for (const window of [mainWindow, shellWindow]) {
    if (window && !window.isDestroyed()) window.hide()
  }
  native.close()
  platformLogin.close()
  const updatesDone = runtime.diagnostics.operation('electron', 'updates.dispose')
  const recoveryDone = runtime.diagnostics.operation('electron', 'recovery.dispose')
  void Promise.all([updates.dispose(installingUpdate).then(() => updatesDone(), error => { updatesDone(error); throw error }), (async () => { try { await recoveryRunner?.dispose(); recoveryDone() } catch (error) { recoveryDone(error); throw error }; await runtime.close() })()]).then(async () => {
    if (finished) return
    // A staged installer must survive until handoff; the next boot removes it.
    if (safeModeRequested && !installingUpdate) {
      // Windows may still hold Chromium files until process exit; a normal boot
      // retries the same bounded, junction-safe cleanup when those locks are gone.
      try { cleanupDisposableTree(safeElectronData) }
      catch (error) { runtime.diagnostics.append(`Safe Mode desktop state cleanup failed: ${String(error)}`, 'warn'); runtime.diagnostics.flush() }
    }
    if (installingUpdate) {
      const installerDone = runtime.diagnostics.operation('electron', 'installer.launch')
      try { await updateInstaller.launch(); installerDone() }
      catch (error) {
        installerDone(error)
        if (!finish()) return
        runtime.diagnostics.record({ source: 'electron', event: 'installer.failed', level: 'error', error })
        runtime.diagnostics.end(true)
        dialog.showErrorBox(t('更新未能安装', 'Update could not be installed'), t('应用将重新打开，请在设置中重试更新。', 'The application will reopen. Retry the update in Settings.'))
        relaunchApp(app, relaunchArguments(process.argv.slice(1), false, false))
        app.quit()
        return
      }
      if (process.platform === 'darwin') { if (finish()) runtime.diagnostics.end(true); return }
    }
    if (!finish()) return
    runtime.diagnostics.end(true)
    // An armed installer owns the restart: relaunching here would start a second instance that
    // competes with the installer for the application files it is replacing.
    if (relaunch && !installingUpdate) relaunchApp(app, relaunch)
    app.quit()
  }).catch(error => { if (finish()) { runtime.diagnostics.record({ source: 'electron', event: 'shutdown.failed', level: 'error', error }); runtime.diagnostics.end(false); app.exit(1) } })
})
if (ownsInstance) {
  process.on('uncaughtExceptionMonitor', (error, origin) => {
    runtime.diagnostics.record({ source: 'electron', event: 'uncaught-exception', level: 'error', error, fields: { origin } })
    runtime.diagnostics.end(false)
  })
  app.on('child-process-gone', (_event, details) => runtime.diagnostics.record({ source: 'electron', event: 'child-process-gone', level: 'error',
    fields: { type: details.type, reason: details.reason, exitCode: details.exitCode, service: details.serviceName ?? null } }))
  app.once('will-quit', () => runtime.diagnostics.flush())
  runtime.diagnostics.begin({ version, platform: process.platform, electron: process.versions.electron ?? '', node: process.version, safeMode: safeModeRequested,
    ...(dshVersion === undefined ? {} : { dsh: dshVersion }) })
  void main().catch(error => runtime.report(error))
}
