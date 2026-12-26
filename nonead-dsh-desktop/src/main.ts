/** Official Desktop transport with a Host-independent native shell. */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, Notification, protocol, safeStorage, session, shell, type IpcMainInvokeEvent, type MenuItemConstructorOptions } from 'electron'
import { appRequestHeaders, forwardWebRequest, serveWebDocument } from './web-document.ts'
import { installAppDownloads } from './app-downloads.ts'
import { claimDesktopSingleInstance } from './single-instance.ts'
import { DesktopWindowStateStore } from './window-state.ts'
import { readOpenAtLogin } from './login-item.ts'
import { deepLinkFromArgv, parseDeepLink, registerDeepLinkProtocol, type DesktopDeepLink } from './deep-link.ts'
import { NEXT_PACKAGE } from './profiles.ts'
import { APP_URL, IPC } from './ipc.ts'
import { preferredDesktopLocale, resolveDesktopLocale } from './menu-locale.ts'
import { INSTALLER_LANGUAGE_FILE, NativeLocaleStore, readInstallerLocale } from './native-locale.ts'
import { NextDesktopRuntime } from './desktop-runtime.ts'
import type { EnvLayer } from './env-file.ts'
import { probeSystemProxy, type DesktopSystemProxyProbe } from './system-proxy.ts'
import { resolveDesktopShellEnvironment } from '../../dsh-plugin-desktop-beta/src/shell-environment.ts'
import { ensureUtf8Locale } from './shell-locale.ts'
import { NATIVE_ACCESS_HEADER, type DesktopCommand, type DesktopState } from './desktop-contract.ts'
import { NativeDesktop, applyWindowMaterial } from './native-desktop.ts'
import { desktopLanAddresses } from './lan-addresses.ts'
import { createLanHttpsCertificate, lanHttpsCertificateDiagnostic } from './lan-https-certificate.ts'
import { applyDesktopPackageAgePolicy } from './pnpm-policy.ts'
import { cleanupDisposableTree } from '../../dsh-plugin-desktop-beta/src/disposable-tree.ts'
import { readBundledPlugins } from './preinstall-plugins.ts'
import { privateDirectory } from './private-files.ts'
import { windowMaterial } from './window-material.ts'
import { ONBOARDING_ARGUMENT, RECOVERY_ARGUMENT, SAFE_ARGUMENT, relaunchApp, relaunchArguments } from './relaunch.ts'
import { DESKTOP_RUNTIME_FILE, readInstalledPackageVersion, verifyPackagedRuntimeIdentity } from './runtime-tree.ts'
import { installMediaPermissions } from './electron-permissions.ts'
import { defaultDataDirectory, readDataDirectory } from './data-directory.ts'
import { DesktopBrowserGuests } from './browser-guests.ts'
import { PlatformLoginWindow } from './platform-login-window.ts'
import { DESKTOP_SHUTDOWN_TIMEOUT_MS } from '../../dsh-plugin-desktop-beta/src/shutdown.ts'
import { installDesktopShortcuts } from './keyboard.ts'
import { createContext } from './desktop-context.ts'
import { createWindowManager, WINDOWS_CAPTION_FILL } from './window-manager.ts'
import { createUpdateWiring } from './update-wiring.ts'
import { createCommandRunner } from './commands.ts'

export { mainDocumentTiming } from './window-manager.ts'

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
const installerLocale = app.isPackaged ? readInstallerLocale(join(dirname(process.resourcesPath), INSTALLER_LANGUAGE_FILE)) : undefined
const nativeLocale = new NativeLocaleStore(safeModeRequested ? electronData : home, installerLocale)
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

// Storage partitions outlive individual windows, so the guest owner is process-scoped.
const browserGuests = new DesktopBrowserGuests(() => runtime.auth ? [new URL(runtime.auth.url).origin] : [])
// Geometry lives beside the normal userData, so a Safe Mode session never overwrites it.
const windowState = new DesktopWindowStateStore(electronDataRoot)
let systemProxy: DesktopSystemProxyProbe = {}
const require = createRequire(NEXT_PACKAGE)
const webRoot = dirname(require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html'))
const version = (JSON.parse(readFileSync(NEXT_PACKAGE, 'utf8')) as { version: string }).version
/** The dsh runtime beside this shell; a development tree may hoist it elsewhere, and the packaged check then reports it. */
let dshVersion: string | undefined
try { dshVersion = readInstalledPackageVersion(root, '@deepseek-ai/dsh') } catch { /* Not installed beside the shell; only diagnostics lose the field. */ }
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

// The shared context: the bootstrap facts above plus the mutable window/session state. The
// window manager, the update wiring and the command runner read and write it instead of
// main.ts's former module-level `let` declarations.
const ctx = createContext({ root, home, defaultHome, locationFile, electronData, version, bundledPluginsDir, earlyStartupFailure })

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
  onFailure: () => { if (app.isReady()) windows.openControls('recovery') },
  onChange: () => { if (app.isReady()) ctx.native.refresh() },
  onRestart: () => run({ type: 'restart' }),
  onTerminal: () => run({ type: 'terminal' }),
  onNotification: notification => ctx.native.notify(notification),
  onPlatformLogin: (request) => {
    if (ctx.quitting || !app.isReady()) return
    if (request.action === 'close') {
      platformLogin.close()
      if (request.focus) openMain()
      return
    }
    const url = platformLoginUrl(request.url)
    // A system browser reaches the Host's loopback callback only while browser access is on;
    // otherwise the built-in window replays the callback with the native credentials.
    if (runtime.state().browserUrl !== null) {
      void shell.openExternal(url).catch(error => ctx.runtime.diagnostics.append(String(error), 'warn'))
    } else platformLogin.open(url)
  },
})
ctx.runtime = runtime

const platformLogin = new PlatformLoginWindow({
  BrowserWindow, session: partition => session.fromPartition(partition), host: () => ctx.runtime.auth,
  parent: () => ctx.mainWindow, title: () => ctx.t('登录 DeepSeek', 'Sign in to DeepSeek'), dark: () => nativeTheme.shouldUseDarkColors,
  warn: error => ctx.runtime.diagnostics.append(String(error), 'warn'),
})

const native = new NativeDesktop({ root, language: () => ctx.windowsLanguage, state, window: () => ctx.mainWindow,
  show: openMain, run, warn: error => ctx.runtime.diagnostics.append(String(error), 'warn') })
ctx.native = native

const windows = createWindowManager(ctx, { windowState, browserGuests, nativeLocale })
const updateWiring = createUpdateWiring(ctx, { windows })
const commands = createCommandRunner(ctx, { windows, updateWiring, state })

function state(): DesktopState {
  let recovery: DesktopState['recovery']
  try {
    recovery = { bundles: [], checkpoints: runtime.recovery.list(runtime.selected),
      profileDirectory: runtime.profiles.directory(runtime.selected), usingDefaultDirectory: home === defaultHome, diagnosticsFile: ctx.diagnosticsFile, notice: ctx.recoveryNotice }
    try { recovery.bundles = runtime.recovery.bundles(runtime.selected) } catch (error) { recovery.error = String(error) }
  } catch (error) {
    recovery = { bundles: [], checkpoints: [], profileDirectory: join(home, 'profiles', runtime.selected),
      usingDefaultDirectory: home === defaultHome, error: String(error), diagnosticsFile: ctx.diagnosticsFile, notice: ctx.recoveryNotice }
  }
  return { ...runtime.state(), recovery, onboarding: ctx.onboarding, platform: process.platform, version, updates: updateWiring.updates.snapshot(),
    openAtLogin: readOpenAtLogin(app), trayAvailable: native.available, notificationsAvailable: Notification.isSupported() }
}
function run(value: DesktopCommand): void { void commands.run(value, 'native').catch(error => runtime.report(error)) }

/** A later launch focuses the owner window and forwards any `dsh-desktop://` argument. */
function focusFromArguments(argv: string[] = []): void { windows.focusFromArguments(argv) }
function handleDeepLink(link: DesktopDeepLink): void { windows.handleDeepLink(link) }
function openMain(): void { windows.openMain() }

function assertSender(event: Pick<IpcMainInvokeEvent, 'sender' | 'senderFrame'>, owner: BrowserWindow | undefined, origin: string): void {
  if (!owner || owner.isDestroyed() || event.sender !== owner.webContents
    || event.senderFrame !== owner.webContents.mainFrame || !event.senderFrame.url.startsWith(origin)) throw new Error('Rejected Next IPC sender')
}
function assertDesktopSender(event: Pick<IpcMainInvokeEvent, 'sender' | 'senderFrame'>): void {
  if (event.sender === ctx.mainWindow?.webContents) assertSender(event, ctx.mainWindow, APP_URL)
  else assertSender(event, ctx.shellWindow, 'dsh-app://shell/')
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

async function main(): Promise<void> {
  // Windows 10 composites the window a frame later than 11; on the reported machines the client
  // area showed the platform's white before the document's first paint. The switch must be set
  // before `ready`; Windows 11 keeps GPU compositing.
  const windowsBuild = process.platform === 'win32' ? Number((process.getSystemVersion?.() ?? '').split('.')[2] ?? '0') : 0
  if (windowsBuild > 0 && windowsBuild < 22_000) app.commandLine.appendSwitch('disable-gpu-compositing')
  await app.whenReady()
  if (ctx.quitting) return
  // A packaged build claims the scheme itself; a source run registers this executable plus the
  // application directory, which is the command a protocol launch then replays. Failure is
  // non-fatal (the OS may reserve the scheme), so the shell keeps starting without it.
  registerDeepLinkProtocol(app, app.isPackaged ? undefined : process.execPath, app.isPackaged ? undefined : [root])
  let inputRevision = 0
  let inputBlocked = false
  ctx.desktopShortcuts = installDesktopShortcuts(() => ctx.mainWindow, app.getPath('userData'),
    process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux', () => {}, () => {
      const blocked = ctx.runtime.recoveryMode || ctx.onboardingSurfaceActive
      if (blocked !== inputBlocked) { inputBlocked = blocked; inputRevision++ }
      return { revision: inputRevision, blocked }
    })
  app.once('will-quit', () => { ctx.desktopShortcuts?.dispose() })
  if (process.platform === 'darwin' && !app.isPackaged) app.dock?.setIcon(join(root, 'build', 'app-icon-mac.png'))
  // Renderer modules are read from the installed app.asar through `dsh-app://app`. Drop Chromium's
  // persisted HTTP cache before the first window opens so an in-place upgrade cannot reuse a
  // previous build's shell or wizard under the same application version.
  const clearRendererCache = session.defaultSession.clearCache?.bind(session.defaultSession)
  if (clearRendererCache !== undefined) {
    try { await clearRendererCache() } catch (error) {
      runtime.diagnostics.append(`startup renderer cache clear: ${error instanceof Error ? error.message : String(error)}`, 'warn')
    }
  }
  // The fresh-install wizard follows the language picked in Setup; later Settings choices
  // and explicit Profile overrides persist through NativeLocaleStore ahead of the marker.
  const systemLanguage = preferredDesktopLocale([...app.getPreferredSystemLanguages(), app.getLocale()])
  ctx.windowsLanguage = nativeLocale.resolve(runtime.selected, systemLanguage)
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
      const response = await serveWebDocument(request, join(root, 'lib/native-ui'), false, ctx.windowsLanguage)
      response.headers.set('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-src 'none'; base-uri 'none'")
      return response
    }
    if (url.hostname !== 'app') return new Response(null, { status: 404 })
    if (url.pathname === '/' || url.pathname === '/index.html' || url.pathname.startsWith('/assets/')
      || ['/favicon.svg', '/manifest.webmanifest'].includes(url.pathname)) return serveWebDocument(request, webRoot, true, ctx.windowsLanguage)
    const auth = runtime.auth
    if (!runtime.backend.host || !auth) return new Response(null, { status: 503 })
    return forwardWebRequest(request, auth.url, auth.cookie, auth.token)
  })
  ipcMain.handle(IPC.boot, async event => {
    assertSender(event, ctx.mainWindow, APP_URL)
    await runtime.startup
    if (!runtime.backend.host || !runtime.auth) throw new Error('Next Host is unavailable')
    return { injections: await runtime.injections(), streamBaseUrl: new URL(runtime.auth.url).origin }
  })
  ipcMain.handle(IPC.failed, (event, message: unknown) => {
    assertSender(event, ctx.mainWindow, APP_URL)
    if (typeof message !== 'string') throw new Error('Invalid boot error')
    runtime.report(new Error(message.slice(0, 4096)))
  })
  ipcMain.handle(IPC.state, event => { assertDesktopSender(event); return state() })
  ipcMain.handle('dsh-desktop:setup-onboarding', async (event, request: unknown) => {
    assertSender(event, ctx.mainWindow, APP_URL)
    if (!request || typeof request !== 'object' || Array.isArray(request)) throw new Error('Invalid setup request')
    const value = request as { action?: unknown; profile?: unknown; selection?: unknown; active?: unknown }
    if (value.action === 'active') {
      if (typeof value.active !== 'boolean') throw new Error('Invalid onboarding state')
      ctx.onboardingSurfaceActive = value.active
      return
    }
    if (value.action === 'read') {
      if (runtime.safeMode) return null
      // Recovery keeps the first-run wizard reachable: a launch that cannot prepare its Profile
      // must still show where to start, and a failed exchange later reports the real error.
      const required = ctx.onboarding
      let accountPending = false
      let input = { appVersion: version, profileName: runtime.selected, platform: process.platform,
        mode: 'compatibility', macosMaterial: 'off', windowsMaterial: 'off', openBrowser: false, networkExposure: 'loopback',
        market: 'disabled' as 'disabled' | 'community-market' | 'dsh-market',
        notifications: { enabled: true, notifyOnTurnCompletion: true, notifyOnTurnFailure: true, notifyOnJobCompletion: false, notifyOnJobFailure: false, notifyOnScheduleCompletion: true, notifyOnScheduleFailure: true } }
      try {
        accountPending = !ctx.onboarding && runtime.profiles.accountSetupPending(runtime.selected)
      } catch (error) {
        runtime.diagnostics.append(`Onboarding settings unavailable: ${String(error)}`, 'warn')
      }
      return { required, edition: 'next', profile: runtime.selected, accountPending, input,
        ...(runtime.recoveryMode ? { recovery: String(ctx.startupFailure ?? 'Recovery mode') } : {}) }
    }
    if (value.action === 'dismiss-account') {
      if (ctx.onboarding || value.profile !== runtime.selected || runtime.safeMode) throw new Error('Account setup is unavailable')
      runtime.profiles.dismissAccountSetup(runtime.selected)
      return
    }
    if (value.action !== 'finish' || !ctx.onboarding || value.profile !== runtime.selected || runtime.safeMode) throw new Error('Setup is unavailable')
    if (value.selection === undefined) return commands.run({ type: 'onboarding-skip', profile: value.profile })
    return commands.run({ type: 'onboarding-complete', profile: value.profile })
  })
  ipcMain.handle(IPC.settingsTake, event => {
    assertSender(event, ctx.mainWindow, APP_URL)
    const page = ctx.pendingSettings
    ctx.pendingSettings = undefined
    return page
  })
  ipcMain.handle(IPC.browserLinks, event => { assertDesktopSender(event); return runtime.browserLinks() })
  ipcMain.handle(IPC.browserAcquire, (event, workspace: unknown) => {
    assertSender(event, ctx.mainWindow, APP_URL)
    if (ctx.quitting) throw new Error('Desktop browser is unavailable')
    return browserGuests.acquire(event.sender, workspace)
  })
  ipcMain.handle(IPC.browserRelease, (event, lease: unknown) => {
    assertSender(event, ctx.mainWindow, APP_URL)
    return browserGuests.release(event.sender, lease)
  })
  installMediaPermissions(session.defaultSession, {
    window: () => ctx.mainWindow, language: () => ctx.windowsLanguage, warn: error => runtime.diagnostics.append(String(error), 'warn'),
  })
  installAppDownloads(session.defaultSession, {
    window: () => ctx.mainWindow, language: () => ctx.windowsLanguage, downloads: () => app.getPath('downloads'),
    warn: error => runtime.diagnostics.append(String(error), 'warn'),
    // The same gate as renderer fetches; the marker is supplied here because the download bypassed webRequest.
    forward: async url => {
      const auth = runtime.auth
      if (!runtime.backend.host || !auth) return new Response(null, { status: 503 })
      return forwardWebRequest(new Request(url, { headers: { [NATIVE_ACCESS_HEADER]: auth.token } }), auth.url, auth.cookie, auth.token)
    },
  })
  ipcMain.handle(IPC.material, event => { assertSender(event, ctx.mainWindow, APP_URL); return windowMaterial(runtime.preferences) })
  ipcMain.handle(IPC.command, (event, value: unknown) => { assertDesktopSender(event); return commands.run(value, event.sender === ctx.shellWindow?.webContents ? 'shell' : 'app') })
  let picking: Promise<string | null> | undefined
  ipcMain.handle(IPC.directory, event => {
    assertSender(event, ctx.mainWindow, APP_URL)
    const window = ctx.mainWindow!
    windows.show(window)
    picking ??= dialog.showOpenDialog(window, { properties: ['openDirectory', 'createDirectory'] })
      .then(result => result.canceled ? null : result.filePaths[0] ?? null).finally(() => { picking = undefined })
    return picking
  })
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'] }, (details, callback) => {
    const auth = runtime.auth
    const owner = ctx.mainWindow && !ctx.mainWindow.isDestroyed() ? ctx.mainWindow.webContents : undefined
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
    try { assertSender(event, ctx.mainWindow, APP_URL) } catch { return }
    if (source === 'light' || source === 'dark' || source === 'system') nativeTheme.themeSource = source
  })
  ipcMain.on(IPC.locale, (event, language: unknown) => {
    try { assertSender(event, ctx.mainWindow, APP_URL) } catch { return }
    if (typeof language !== 'string' || !/^[a-zA-Z]+(?:-[a-zA-Z0-9]+)*$/u.test(language)) return
    if (!runtime.safeMode) {
      try { nativeLocale.remember(runtime.selected, language) } catch (error) { runtime.diagnostics.append(String(error), 'warn') }
    }
    if (language === ctx.windowsLanguage) return
    ctx.windowsLanguage = language
    ctx.native.refresh()
  })
  ipcMain.handle(IPC.localeRead, event => {
    assertSender(event, ctx.mainWindow, APP_URL)
    const systemLanguages = [...app.getPreferredSystemLanguages(), app.getLocale()]
    const preferred = nativeLocale.resolve(runtime.selected, preferredDesktopLocale(systemLanguages))
    return { languages: [preferred, ...systemLanguages], preference: null }
  })
  nativeTheme.on('updated', () => { if (ctx.mainWindow && !ctx.mainWindow.isDestroyed()) applyWindowMaterial(ctx.mainWindow, runtime.preferences) })
  runtime.safeMode = safeModeRequested
  runtime.recoveryMode = process.argv.includes(RECOVERY_ARGUMENT)
  try { runtime.initialize() } catch (error) { runtime.recoveryMode = true; ctx.startupFailure ??= error }
  runtime.diagnostics.record({ source: 'desktop', event: 'shell-environment.resolved', fields: { source: shellEnvironment.source,
    fallbackReason: shellEnvironment.fallbackReason ?? null, recovered: Object.keys(shellEnvironment.updates).join(' ') || null, fallbackLocale: fallbackLocale ?? null } })
  if (dataLocation.error && !runtime.safeMode) { runtime.recoveryMode = true; ctx.startupFailure = dataLocation.error }
  // Chromium could not use the selected data directory; the app is running from a
  // throwaway one, so recovery must explain the real problem instead of pretending
  // the profile is healthy.
  if (earlyStartupFailure !== undefined && !runtime.safeMode) { runtime.recoveryMode = true; ctx.startupFailure ??= earlyStartupFailure }
  if (app.isPackaged) {
    // Packaging sealed the payload with the shell, dsh, platform and architectures it was released for.
    try { verifyPackagedRuntimeIdentity(join(root, DESKTOP_RUNTIME_FILE), { version, dshVersion: readInstalledPackageVersion(root, '@deepseek-ai/dsh'), platform: process.platform, arch: process.arch }) }
    catch (error) { runtime.recoveryMode = true; ctx.startupFailure ??= error }
  }
  if (!runtime.safeMode && !runtime.recoveryMode) {
    try {
      runtime.profiles.ensure(runtime.selected)
      ctx.onboarding = process.argv.includes(ONBOARDING_ARGUMENT) || runtime.profiles.onboardingRequired(runtime.selected)
    } catch (error) {
      // Keep the first-run wizard reachable: when the completion marker cannot be read,
      // treating the launch as never onboarded is what the user can act on.
      ctx.startupFailure ??= error
      runtime.recoveryMode = true
      try { ctx.onboarding = process.argv.includes(ONBOARDING_ARGUMENT) || runtime.profiles.onboardingRequired(runtime.selected) } catch { ctx.onboarding = true }
    }
  }
  try { native.createTray() } catch (error) { runtime.diagnostics.append(`Tray unavailable: ${String(error)}`, 'warn') }
  try { updateWiring.updates.start() } catch (error) { runtime.diagnostics.append(`Updater unavailable: ${String(error)}`, 'warn') }
  Menu.setApplicationMenu(process.platform === 'win32' ? null : Menu.buildFromTemplate([
    { label: 'Nonead DSH Desktop', submenu: native.items() }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
  ]))
  if (process.platform === 'win32') {
    ipcMain.handle(IPC.windowsMenu, (event, name: unknown, x: unknown, y: unknown) => {
      assertSender(event, ctx.mainWindow, APP_URL)
      if ((name !== 'application' && name !== 'edit') || typeof x !== 'number' || typeof y !== 'number'
        || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 100_000 || y > 100_000) throw new Error('Invalid native menu request')
      const window = ctx.mainWindow!
      const messages = resolveDesktopLocale(ctx.windowsLanguage).messages
      const editItem = (label: string, keyCode: string, modifiers: Array<'control'>, accelerator?: string): MenuItemConstructorOptions => ({
        label, accelerator, click: () => {
          window.webContents.focus()
          ctx.desktopShortcuts!.sendEditingKey(keyCode, modifiers)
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
      try { assertSender(event, ctx.mainWindow, APP_URL) } catch { return }
      // Caption paint can run before the official locale service initializes;
      // IPC.locale is the only renderer authority for the application language.
      // The recorded upstream preload still reports its sidebar fill; see WINDOWS_CAPTION_FILL.
      const validColor = (value: unknown): value is string => typeof value === 'string' && /^(?:#[\da-f]{3,8}|rgba?\([\d.,%\s]+\))$/iu.test(value)
      if (validColor(symbolColor)) ctx.mainWindow!.setTitleBarOverlay({ color: WINDOWS_CAPTION_FILL, symbolColor })
    })
  }
  if (runtime.recoveryMode) void windows.reportStartupFailure(ctx.startupFailure)
  else { void runtime.start().catch(() => {}); openMain() }
  app.on('activate', openMain)
  // Deliver a protocol launch (argv) or an `open-url` that arrived before a window existed.
  const initialLink = ctx.pendingDeepLink ?? deepLinkFromArgv(process.argv)
  ctx.pendingDeepLink = undefined
  if (initialLink) handleDeepLink(initialLink)
  app.on('window-all-closed', () => { if (process.platform !== 'darwin' && !native.available && !ctx.replacingWindow) app.quit() })
}

app.on('before-quit', event => {
  if (ctx.quitting || !ownsInstance) return
  event.preventDefault()
  ctx.quitting = true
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
      if (ctx.relaunch) relaunchApp(app, ctx.relaunch)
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
  for (const window of [ctx.mainWindow, ctx.shellWindow]) {
    if (window && !window.isDestroyed()) window.hide()
  }
  native.close()
  platformLogin.close()
  const updatesDone = runtime.diagnostics.operation('electron', 'updates.dispose')
  const recoveryDone = runtime.diagnostics.operation('electron', 'recovery.dispose')
  void Promise.all([updateWiring.updates.dispose(ctx.installingUpdate).then(() => updatesDone(), error => { updatesDone(error); throw error }), (async () => { try { await ctx.recoveryRunner?.dispose(); recoveryDone() } catch (error) { recoveryDone(error); throw error }; await runtime.close() })()]).then(async () => {
    if (finished) return
    // A staged installer must survive until handoff; the next boot removes it.
    if (safeModeRequested && !ctx.installingUpdate) {
      // Windows may still hold Chromium files until process exit; a normal boot
      // retries the same bounded, junction-safe cleanup when those locks are gone.
      try { cleanupDisposableTree(safeElectronData) }
      catch (error) { runtime.diagnostics.append(`Safe Mode desktop state cleanup failed: ${String(error)}`, 'warn'); runtime.diagnostics.flush() }
    }
    if (ctx.installingUpdate) {
      const installerDone = runtime.diagnostics.operation('electron', 'installer.launch')
      try { await updateWiring.installer.launch(); installerDone() }
      catch (error) {
        installerDone(error)
        if (!finish()) return
        runtime.diagnostics.record({ source: 'electron', event: 'installer.failed', level: 'error', error })
        runtime.diagnostics.end(true)
        dialog.showErrorBox(ctx.t('更新未能安装', 'Update could not be installed'), ctx.t('应用将重新打开，请在设置中重试更新。', 'The application will reopen. Retry the update in Settings.'))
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
    if (ctx.relaunch && !ctx.installingUpdate) relaunchApp(app, ctx.relaunch)
    app.quit()
  }).catch(error => {
    if (finish()) {
      runtime.diagnostics.record({ source: 'electron', event: 'shutdown.failed', level: 'error', error })
      runtime.diagnostics.end(false)
      // The grace bound must not discard an explicitly requested restart just because cleanup
      // rejected; mirror the timeout path before exiting the old process.
      if (ctx.relaunch) relaunchApp(app, ctx.relaunch)
      app.exit(1)
    }
  })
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