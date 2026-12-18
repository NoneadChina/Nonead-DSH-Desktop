/** Native lifecycle contracts exercised without starting Electron or a Host. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES, SAFE_MODE_PREFERENCES } from '../src/desktop-contract.ts'
import type { NextDesktopRuntime } from '../src/desktop-runtime.ts'
import { NextProfiles } from '../src/profiles.ts'
import { NextRecovery } from '../src/recovery.ts'
import { updateLabel, type NextUpdateState } from '../src/update-state.ts'

const originalMonitors = new Set(process.listeners('uncaughtExceptionMonitor'))
afterEach(() => { for (const listener of process.listeners('uncaughtExceptionMonitor')) if (!originalMonitors.has(listener)) process.off('uncaughtExceptionMonitor', listener) })

const fixture = vi.hoisted(() => ({
  windows: [] as any[], trays: [] as any[], handlers: new Map<string, (...args: any[]) => any>(),
  load: vi.fn(), report: vi.fn(), plugin: vi.fn(), pluginDone: vi.fn(), diagnosticAppend: vi.fn(),
  terminalTarget: vi.fn(), openTerminal: vi.fn(), popup: vi.fn(),
  stop: vi.fn(async () => {}),
  close: vi.fn(async () => {}), start: vi.fn(async () => {}), preferences: { closeToTray: true },
  phase: 'ready' as 'ready' | 'error',
  needsOnboarding: false, corruptProfile: false, restart: vi.fn(),
  appPaths: new Map<string, string>(), lockPaths: [] as string[], ownsInstance: true,
  runtimeOptions: undefined as ConstructorParameters<typeof NextDesktopRuntime>[0] | undefined,
  onPermission: undefined as ConstructorParameters<typeof NextDesktopRuntime>[0]['onPermission'],
}))
vi.mock('../src/desktop-runtime.ts', async () => { const { NextProfiles } = await import('../src/profiles.ts'); const { NextRecovery } = await import('../src/recovery.ts'); return { NextDesktopRuntime: class {
  preferences = { ...DEFAULT_PREFERENCES }
  busy = false
  bundledPluginProgress: { done: number; total: number; current?: string } | undefined
  selected = 'desktop'
  safeMode = false
  recoveryMode = false
  backend = { stop: fixture.stop, host: undefined, get state() { return { phase: fixture.phase } } }
  profiles: NextProfiles
  recovery: import('../src/recovery.ts').NextRecovery
  diagnostics = { append: fixture.diagnosticAppend, flush: vi.fn(), hostChunk: vi.fn(), record: fixture.diagnosticAppend, operation: vi.fn(() => vi.fn()), begin: vi.fn(), end: vi.fn(), pendingOperations: vi.fn(() => []) }
  constructor(options: ConstructorParameters<typeof NextDesktopRuntime>[0]) {
    fixture.runtimeOptions = options
    fixture.preferences = this.preferences; fixture.onPermission = options.onPermission
    this.profiles = new NextProfiles(options.home)
    this.recovery = new NextRecovery(this.profiles)
    this.profiles.ensure('desktop')
    if (!fixture.needsOnboarding) this.profiles.finishOnboarding('desktop')
    if (fixture.corruptProfile) writeFileSync(join(this.profiles.directory('desktop'), 'package.json'), '{broken')
  }
  initialize() { if (this.safeMode) Object.assign(this.preferences, SAFE_MODE_PREFERENCES) }
  start = fixture.start
  close = fixture.close
  async restart(change: () => Promise<void>) { await fixture.stop(); await change(); this.recoveryMode = false; await fixture.restart() }
  terminalTarget = fixture.terminalTarget
  browserLinks() { return { localUrl: null, lanUrls: [] } }
  state() { return { selected: 'desktop', profiles: ['desktop'], unavailableProfiles: [],
    preferences: this.preferences, phase: this.recoveryMode ? 'recovery' : fixture.phase, busy: this.busy, failure: 'Fixture Host failure', safeMode: this.safeMode,
    home: 'temporary', browserUrl: null, lan: null, checkpoint: null, logs: '',
    bundledPluginProgress: this.bundledPluginProgress } }
  report = fixture.report
} } })
vi.mock('../src/extensions.ts', async importOriginal => {
  const { EventEmitter } = await import('node:events')
  return { ...await importOriginal<typeof import('../src/extensions.ts')>(), createPackageRunner: () => ({
    runPlugin: (...args: unknown[]) => { fixture.plugin(...args); return { stdout: new EventEmitter(), stderr: new EventEmitter(), done: fixture.pluginDone() } },
    dispose: async () => {},
  }) }
})
vi.mock('../src/desktop-terminal.ts', async importOriginal => ({ ...await importOriginal<typeof import('../src/desktop-terminal.ts')>(), openDesktopTerminal: fixture.openTerminal }))
// The wizard installs bundled plugins through pnpm before finishing. That work must stay offline
// and fast in the lifecycle tests, so the operation is stubbed; the manifest read stays real so
// the flow still sees the shipped plugin list.
vi.mock('../src/preinstall-plugins.ts', async importOriginal => ({
  ...await importOriginal<typeof import('../src/preinstall-plugins.ts')>(),
  installBundledPlugins: vi.fn(async () => ({ installed: [], failed: [] })),
}))
vi.mock('electron', async () => {
  const { EventEmitter } = await import('node:events')
  const app = Object.assign(new EventEmitter(), {
    setName() {}, setPath: (name: string, path: string) => fixture.appPaths.set(name, path), getPath: (name: string) => fixture.appPaths.get(name) ?? process.env.DSH_DESKTOP_NONEAD_HOME, getLocale: () => 'en-US', getPreferredSystemLanguages: () => ['zh-Hans-CN', 'en-US'], isReady: () => true, whenReady: async () => {},
    requestSingleInstanceLock: () => { fixture.lockPaths.push(fixture.appPaths.get('userData')!); return fixture.ownsInstance }, exit: vi.fn(), relaunch: vi.fn(), quit: vi.fn(() => app.emit('before-quit', { preventDefault() {} })),
  })
  class BrowserWindow extends EventEmitter {
    visible = false
    loadedUrls: string[] = []
    webContents = Object.assign(new EventEmitter(), { id: fixture.windows.length + 1,
      mainFrame: { url: '' }, getURL: () => this.webContents.mainFrame.url, setWindowOpenHandler() {}, send: vi.fn(), isDestroyed: () => false,
      setIgnoreMenuShortcuts() {}, isFocused: () => true, executeJavaScript: vi.fn(async () => true), reloadIgnoringCache: vi.fn() })
    constructor(readonly options: any) { super(); fixture.windows.push(this) }
    destroyed = false
    isDestroyed() { return this.destroyed }
    isMinimized() { return false }
    isFocused() { return false }
    show() { this.visible = true }
    hide() { this.visible = false }
    focus() {}
    setSize() {}
    setResizable() {}
    setMinimumSize() {}
    close() { this.destroy() }
    destroy() { this.destroyed = true; this.visible = false; this.emit('closed') }
    setVibrancy() {}
    setBackgroundColor() {}
    setBackgroundMaterial() {}
    setTitleBarOverlay = vi.fn()
    async loadURL(url: string) { this.webContents.mainFrame.url = url; this.loadedUrls.push(url); await fixture.load(this, url) }
  }
  class Tray extends EventEmitter {
    destroyed = false
    menu: any
    tooltip = ''
    constructor() { super(); fixture.trays.push(this) }
    isDestroyed() { return this.destroyed }
    setToolTip(value: string) { this.tooltip = value }
    setTitle() {}
    setContextMenu(menu: any) { this.menu = menu }
    destroy() { this.destroyed = true }
  }
  return { app, BrowserWindow, Tray, autoUpdater: Object.assign(new EventEmitter(), { setFeedURL: vi.fn(), checkForUpdates: vi.fn(), quitAndInstall: vi.fn() }), net: { fetch: vi.fn() },
    Notification: class { static isSupported() { return false } },
    clipboard: {}, dialog: { showMessageBox: vi.fn(async () => ({ response: 0 })), showErrorBox: vi.fn() }, shell: {}, safeStorage: {}, nativeTheme: { shouldUseDarkColors: true, on() {} },
    nativeImage: { createFromPath: () => ({ isEmpty: () => false, setTemplateImage() {} }) },
    powerMonitor: new EventEmitter(),
    // Templates stay plain arrays for tray assertions; the popup spy is non-enumerable.
    Menu: { buildFromTemplate: (items: any) => Object.defineProperty(items, 'popup', { value: (options: unknown) => fixture.popup(items, options), configurable: true }), setApplicationMenu() {} },
    protocol: { registerSchemesAsPrivileged() {}, handle() {} },
    session: { defaultSession: { webRequest: { onBeforeSendHeaders() {} }, setPermissionCheckHandler() {}, setPermissionRequestHandler() {}, setDisplayMediaRequestHandler() {}, on() {} } },
    systemPreferences: { getMediaAccessStatus: () => 'not-determined', askForMediaAccess: vi.fn(async () => false), isTrustedAccessibilityClient: () => false },
    desktopCapturer: { getSources: vi.fn(async () => []) },
    ipcMain: { removeHandler: (name: string) => fixture.handlers.delete(name), handle: (name: string, action: (...args: any[]) => any) => fixture.handlers.set(name, action), on: (name: string, action: (...args: any[]) => any) => fixture.handlers.set(name, action) },
  }
})

beforeEach(async () => {
  vi.resetModules()
  fixture.windows.length = 0; fixture.trays.length = 0; fixture.handlers.clear()
  fixture.appPaths.clear(); fixture.lockPaths.length = 0; fixture.ownsInstance = true; fixture.runtimeOptions = undefined
  fixture.phase = 'ready'
  fixture.needsOnboarding = false; fixture.corruptProfile = false; fixture.restart.mockReset()
  fixture.plugin.mockReset(); fixture.pluginDone.mockReset().mockResolvedValue({ exitCode: 0 });
  fixture.load.mockReset(); fixture.report.mockReset(); fixture.diagnosticAppend.mockReset();
  fixture.terminalTarget.mockReset(); fixture.openTerminal.mockClear(); fixture.popup.mockClear();
  fixture.stop.mockReset().mockResolvedValue(undefined); fixture.start.mockClear(); fixture.close.mockReset().mockResolvedValue(undefined)
  const { app, autoUpdater } = await import('electron')
  autoUpdater.removeAllListeners()
  app.removeAllListeners()
  vi.mocked(app.relaunch).mockClear()
  vi.mocked(app.quit).mockClear()
  vi.mocked(app.exit).mockClear()
})

it('starts Safe Mode with fresh desktop and Chromium state while preserving normal state and its instance lock', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-safe-desktop-state-'))
  const normalState = join(home, 'electron-user-data')
  const safeState = join(normalState, 'safe-mode')
  mkdirSync(safeState, { recursive: true })
  const preferences = join(home, 'desktop-preferences.json')
  writeFileSync(preferences, '{broken normal settings')
  writeFileSync(join(normalState, 'normal-session'), 'keep normal session')
  writeFileSync(join(safeState, 'previous-session'), 'discard previous safe session')
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-safe-mode')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    expect(fixture.lockPaths).toEqual([normalState])
    expect(fixture.appPaths.get('userData')).toBe(safeState)
    expect(fixture.appPaths.get('sessionData')).toBe(safeState)
    expect(fixture.runtimeOptions).toMatchObject({ home, stateHome: safeState })
    expect(existsSync(join(safeState, 'previous-session'))).toBe(false)
    expect(fixture.preferences).toEqual(SAFE_MODE_PREFERENCES)
    expect(fixture.windows[0].options.transparent).not.toBe(true)
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    await expect(fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'preferences', preferences: DEFAULT_PREFERENCES })).rejects.toThrow('固定')
    expect(fixture.stop).not.toHaveBeenCalled()
    const { app } = await import('electron')
    app.quit()
    await vi.waitFor(() => expect(existsSync(safeState)).toBe(false))
    expect(readFileSync(preferences, 'utf8')).toBe('{broken normal settings')
    expect(readFileSync(join(normalState, 'normal-session'), 'utf8')).toBe('keep normal session')
  } finally {
    process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it.each([false, true])('does not create or reset safe desktop state owned by another instance (existing: %s)', async existing => {
  const home = mkdtempSync(join(tmpdir(), 'next-safe-second-instance-'))
  const safeState = join(home, 'electron-user-data', 'safe-mode')
  if (existing) {
    mkdirSync(safeState, { recursive: true })
    writeFileSync(join(safeState, 'running-session'), 'keep running session')
  }
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-safe-mode')
  fixture.ownsInstance = false
  try {
    await import('../src/main.ts')
    expect(fixture.windows).toHaveLength(0)
    expect(fixture.start).not.toHaveBeenCalled()
    expect(fixture.appPaths.get('userData')).toBe(join(home, 'electron-user-data'))
    expect(existsSync(safeState)).toBe(existing)
    if (existing) expect(readFileSync(join(safeState, 'running-session'), 'utf8')).toBe('keep running session')
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('preserves safe desktop state and blocks relaunch when final Host shutdown fails', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-safe-close-failure-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-safe-mode')
  const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    fixture.close.mockRejectedValueOnce(new Error('Host cannot close'))
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'normal-mode' })
    const { app } = await import('electron')
    await vi.waitFor(() => expect(app.exit).toHaveBeenCalledWith(1))
    expect(app.relaunch).not.toHaveBeenCalled()
    expect(existsSync(join(home, 'electron-user-data', 'safe-mode'))).toBe(true)
  } finally {
    logError.mockRestore()
    process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('captures scoped client errors with either Electron console-message signature without crashing on missing text', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-console-message-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    const { mainDocumentTiming } = await import('../src/main.ts')
    // This test exercises developer logging, not the boot window that records every level.
    mainDocumentTiming.bootLogMs = 0
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const consoleMessage = fixture.windows[0].webContents
    // Startup records how the login-shell environment and locale were resolved before any Host starts.
    expect(fixture.diagnosticAppend).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ source: 'desktop', event: 'shell-environment.resolved' }))
    fixture.diagnosticAppend.mockClear()
    Object.assign(fixture.preferences, { developerLogging: true })
    consoleMessage.emit('console-message', {}, 2, '[next-ui-diagnostic] aa=false')
    consoleMessage.emit('console-message', { message: "slot entry crashed in 'sidebar.footer.action': error" })
    consoleMessage.emit('console-message', {}, 2)
    consoleMessage.emit('console-message', {}, 2, 'unrelated output')
    expect(fixture.diagnosticAppend).toHaveBeenCalledTimes(3)
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'renderer', event: 'console', message: '[next-ui-diagnostic] aa=false', level: 'warn', developer: true }))
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'renderer', level: 'error', developer: false }))
  } finally {
    const { mainDocumentTiming } = await import('../src/main.ts')
    mainDocumentTiming.bootLogMs = 60_000
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('records every renderer console level during the boot window without developer logging', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-boot-console-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    fixture.diagnosticAppend.mockClear()
    const consoleMessage = fixture.windows[0].webContents
    // A module that fails before the client mounts logs here; nothing enabled developer mode.
    consoleMessage.emit('console-message', {}, 1, '[dsh-boot] failed to evaluate module graph')
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'renderer', event: 'console',
      level: 'info', developer: false, fields: expect.objectContaining({ boot: true }) }))
  } finally {
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('keeps the Windows caption buttons transparent so full-window official surfaces show beneath them', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-windows-caption-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const platform = Object.getOwnPropertyDescriptor(process, 'platform')!
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' })
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    expect(window.options.titleBarOverlay).toEqual({ height: 40, color: '#00000000', symbolColor: '#f9fafb' })
    // The first frame is painted by the window itself, not by Chromium's white default.
    expect(window.options.backgroundColor).toBe('#0f1115')
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const appearance = fixture.handlers.get('nonead-dsh-desktop:windows-appearance')!
    // The recorded preload reports the language, the sidebar fill and the primary label color.
    appearance(sender, 'zh-CN', 'rgba(27, 27, 28, 1)', 'rgba(249, 250, 251, 1)')
    expect(window.setTitleBarOverlay).toHaveBeenCalledWith({ color: '#00000000', symbolColor: 'rgba(249, 250, 251, 1)' })
    appearance(sender, 'zh-CN', 'rgba(27, 27, 28, 1)', 'red')
    appearance({ ...sender, senderFrame: { url: 'dsh-app://app/' } }, 'zh-CN', 'rgba(27, 27, 28, 1)', 'rgba(15, 17, 21, 1)')
    expect(window.setTitleBarOverlay).toHaveBeenCalledOnce()
  } finally {
    Object.defineProperty(process, 'platform', platform)
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('pops the official editing context menu with Windows labels in the application language', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-context-menu-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const platform = Object.getOwnPropertyDescriptor(process, 'platform')!
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' })
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const editFlags = { canUndo: true, canRedo: false, canCut: true, canCopy: true, canPaste: true, canDelete: true, canSelectAll: true, canEditRichly: false }
    window.webContents.emit('context-menu', {}, { isEditable: true, selectionText: '', editFlags })
    expect(fixture.popup).toHaveBeenCalledWith([
      { role: 'undo', enabled: true, label: '撤销', accelerator: '' },
      { role: 'redo', enabled: false, label: '重做', accelerator: '' },
      { type: 'separator', accelerator: '' },
      { role: 'cut', enabled: true, label: '剪切', accelerator: '' },
      { role: 'copy', enabled: true, label: '复制', accelerator: '' },
      { role: 'paste', enabled: true, label: '粘贴', accelerator: '' },
      { type: 'separator', accelerator: '' },
      { role: 'selectAll', enabled: true, label: '全选', accelerator: '' },
    ], { window })
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    fixture.handlers.get('nonead-dsh-desktop:locale')!(sender, 'en')
    window.webContents.emit('context-menu', {}, { isEditable: false, selectionText: 'DSH', editFlags })
    expect(fixture.popup).toHaveBeenLastCalledWith([{ role: 'copy', enabled: true, label: 'Copy', accelerator: '' }], { window })
    window.webContents.emit('context-menu', {}, { isEditable: false, selectionText: '', editFlags })
    expect(fixture.popup).toHaveBeenCalledTimes(2)
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'controls', page: 'profiles' })
    const controls = fixture.windows[1]
    controls.webContents.emit('context-menu', {}, { isEditable: true, selectionText: '', editFlags: { ...editFlags, canUndo: false } })
    expect(fixture.popup).toHaveBeenLastCalledWith(expect.arrayContaining([
      { role: 'undo', enabled: false, label: 'Undo', accelerator: '' },
      { role: 'paste', enabled: true, label: 'Paste', accelerator: '' },
    ]), { window: controls })
  } finally {
    Object.defineProperty(process, 'platform', platform)
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it.each(['normal', '--next-safe-mode'])('stages an explicit update before hiding windows, and preserves its installer until handoff in %s', async mode => {
  const home = mkdtempSync(join(tmpdir(), 'next-install-update-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  if (mode !== 'normal') process.argv.push(mode)
  let stageReady!: () => void
  const stagedPath = () => join(fixture.appPaths.get('userData')!, 'staged-update')
  const stage = vi.fn(() => new Promise<void>(resolve => { stageReady = () => { writeFileSync(stagedPath(), 'installer'); resolve() } }))
  // Mirror NextUpdateInstaller.launch(): the Install action and the shutdown handoff may both call
  // it, but the actual installer start stays single.
  const startInstaller = vi.fn(async () => { expect(readFileSync(stagedPath(), 'utf8')).toBe('installer') })
  let launching: Promise<void> | undefined
  const launch = vi.fn(() => launching ??= startInstaller())
  vi.doMock('../src/update-installer.ts', () => ({ NextUpdateInstaller: class { stage = stage; launch = launch } }))
  vi.doMock('../src/updates.ts', () => ({ NextUpdates: class {
    constructor(private options: { install(): Promise<void> }) {}
    snapshot() { return { phase: 'ready', version: '2.0.18-next.1', installable: true } }
    start() {}
    dispose = async () => {}
    install = () => this.options.install()
  } }))
  let closed!: () => void
  fixture.close.mockImplementationOnce(() => new Promise<void>(resolve => { closed = resolve }))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]; window.visible = true
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'install-update' })
    expect(stage).toHaveBeenCalledOnce(); expect(fixture.close).not.toHaveBeenCalled(); expect(window.visible).toBe(true)
    stageReady()
    // The installer must start before the quit begins: a shutdown that overruns its grace used to
    // exit before ever reaching the post-shutdown handoff, leaving the window closed with nothing
    // running. The handoff calls launch again, but it joins the same start, so only one installer
    // process is ever spawned.
    await vi.waitFor(() => expect(startInstaller).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(fixture.close).toHaveBeenCalledOnce())
    expect(window.visible).toBe(false)
    closed()
    // The handoff re-enters launch, joins the resolved start, and spawns nothing new.
    await vi.waitFor(() => expect(launch).toHaveBeenCalledTimes(2))
    expect(startInstaller).toHaveBeenCalledOnce()
  } finally {
    vi.doUnmock('../src/update-installer.ts'); vi.doUnmock('../src/updates.ts')
    process.argv.splice(0, process.argv.length, ...argv)
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('keeps a failing install retryable and owns an in-flight launch when a quit overtakes it', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-install-update-retry-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  let phase: 'ready' | 'error' = 'error'
  let finishLaunch!: () => void
  const started = vi.fn()
  let launching: Promise<void> | undefined
  const launch = vi.fn(() => launching ??= new Promise<void>(resolve => { started(); finishLaunch = resolve }))
  const stage = vi.fn(async () => {})
  const dispose = vi.fn(async (_keepInstaller?: boolean) => {})
  const retryInstall = vi.fn(async () => {})
  vi.doMock('../src/update-installer.ts', () => ({ NextUpdateInstaller: class { stage = stage; launch = launch } }))
  vi.doMock('../src/updates.ts', () => ({ NextUpdates: class {
    constructor(private options: { install(): Promise<void> }) {}
    snapshot() {
      return phase === 'ready'
        ? { phase: 'ready', version: '2.0.18-next.1', installable: true }
        : { phase: 'error', error: 'install', retryInstall: true, version: '2.0.18-next.1', installable: true }
    }
    start() {}
    dispose = dispose
    install = () => this.options.install()
    retryInstall = retryInstall
  } }))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    // A failed install that kept its package is surfaced as retryable and routed to the retry action.
    expect(fixture.handlers.get('nonead-dsh-desktop:state')!(sender).updates).toMatchObject({ phase: 'error', error: 'install', retryInstall: true })
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'retry-install-update' })
    expect(retryInstall).toHaveBeenCalledOnce()
    // Start an install whose launch stays pending, then let a user quit overtake it: before-quit must
    // already see the installer as owned, keep its package, and join the same launch.
    phase = 'ready'
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'install-update' })
    await vi.waitFor(() => expect(started).toHaveBeenCalledOnce())
    const { app } = await import('electron')
    app.quit()
    await vi.waitFor(() => expect(dispose).toHaveBeenCalled())
    expect(dispose.mock.calls[0]![0]).toBe(true)
    finishLaunch()
    await vi.waitFor(() => expect(launch).toHaveBeenCalledTimes(2))
    expect(started).toHaveBeenCalledOnce()
    expect(stage).toHaveBeenCalledOnce()
  } finally {
    vi.doUnmock('../src/update-installer.ts'); vi.doUnmock('../src/updates.ts')
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('retains the Host when hiding to tray, restores the window, keeps failed-Host controls, validates IPC, and stops on explicit quit', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-main-native-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const tray = fixture.trays[0]
    expect(tray.menu[0].label).toBe('打开 Nonead DSH Desktop')
    expect(tray.menu.at(-1).accelerator).toBe('CmdOrCtrl+Q')
    expect(tray.menu.some((item: any) => item.accelerator === 'CmdOrCtrl+,')).toBe(true)
    const preventDefault = vi.fn()
    window.visible = true
    window.emit('close', { preventDefault })
    expect(preventDefault).toHaveBeenCalledOnce()
    expect(window.visible).toBe(false)
    expect(fixture.close).not.toHaveBeenCalled()
    tray.emit('click')
    expect(window.visible).toBe(true)
    const state = fixture.handlers.get('nonead-dsh-desktop:state')!
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    expect(state(sender).phase).toBe('ready')
    expect(() => state({ ...sender, senderFrame: { url: 'dsh-app://app/' } })).toThrow('Rejected')
    expect(() => state({ sender: {}, senderFrame: { url: 'dsh-app://app/' } })).toThrow('Rejected')
    const browserLinks = fixture.handlers.get('nonead-dsh-desktop:browser-links')!
    const permissionQuery = fixture.handlers.get('nonead-dsh-desktop:permission-query')!
    expect(permissionQuery(sender, 'microphone').permission).toBe('microphone')
    expect(() => permissionQuery(sender, 'camera')).toThrow('Unsupported')
    expect(() => permissionQuery({ ...sender, senderFrame: {} }, 'screen')).toThrow('Rejected')
    const permissionRequest = fixture.handlers.get('nonead-dsh-desktop:permission-request')!
    window.webContents.executeJavaScript.mockResolvedValueOnce(false)
    await expect(permissionRequest(sender, 'microphone')).rejects.toThrow('user gesture')
    expect(browserLinks(sender)).toEqual({ localUrl: null, lanUrls: [] })
    expect(() => browserLinks({ ...sender, senderFrame: { url: 'dsh-app://app/' } })).toThrow('Rejected')
    expect(() => browserLinks({ sender: {}, senderFrame: { url: 'dsh-app://app/' } })).toThrow('Rejected')
    await expect(fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: ['restart'] })).rejects.toThrow('Invalid Next command')
    await expect(fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'controls', page: ['general'] })).rejects.toThrow('Invalid controls page')
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'controls' })
    expect(fixture.windows).toHaveLength(1)
    expect(window.visible).toBe(true)
    expect(window.webContents.send).toHaveBeenCalledWith('nonead-dsh-desktop:settings-open')
    const takeSettings = fixture.handlers.get('nonead-dsh-desktop:settings-take')!
    expect(() => takeSettings({ ...sender, senderFrame: {} })).toThrow('Rejected')
    expect(takeSettings(sender)).toBe('general')
    expect(takeSettings(sender)).toBeUndefined()
    tray.menu.find((item: any) => item.accelerator === 'CmdOrCtrl+,').click()
    expect(takeSettings(sender)).toBe('general')
    window.webContents.emit('before-input-event', { preventDefault() {} }, { type: 'keyDown', key: ',', meta: true })
    expect(takeSettings(sender)).toBe('general')
    expect(fixture.windows).toHaveLength(1)
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'controls', page: 'profiles' })
    expect(fixture.windows).toHaveLength(2)
    const controls = fixture.windows[1]
    expect(controls.webContents.mainFrame.url).toBe(`dsh-app://shell/index.html?locale=zh&platform=${process.platform}&frame=${process.platform !== 'linux'}#profiles`)
    expect(state({ sender: controls.webContents, senderFrame: controls.webContents.mainFrame }).failure).toBe('Fixture Host failure')
    expect(() => takeSettings({ sender: controls.webContents, senderFrame: controls.webContents.mainFrame })).toThrow('Rejected')
    fixture.phase = 'ready'
    fixture.handlers.get('nonead-dsh-desktop:locale')!({ ...sender, senderFrame: {} }, 'en')
    expect(tray.menu[0].label).toBe('打开 Nonead DSH Desktop')
    fixture.handlers.get('nonead-dsh-desktop:locale')!(sender, 'en')
    expect(tray.menu[0].label).toBe('Open Nonead DSH Desktop')
    const { app, dialog, systemPreferences, desktopCapturer } = await import('electron')
    const previousUrl = controls.webContents.mainFrame.url
    expect((await fixture.onPermission!('query', 'screen')).status).not.toBe('granted')
    expect(controls.webContents.mainFrame.url).toBe(previousUrl)
    expect(takeSettings(sender)).toBeUndefined()
    await fixture.onPermission!('request', 'screen')
    expect(takeSettings(sender)).toBe('permissions')
    await fixture.onPermission!('open-settings', 'microphone')
    expect(takeSettings(sender)).toBe('permissions')
    expect(controls.webContents.mainFrame.url).toBe(previousUrl)
    expect(fixture.windows).toHaveLength(2)
    expect(systemPreferences.askForMediaAccess).not.toHaveBeenCalled()
    expect(desktopCapturer.getSources).not.toHaveBeenCalled()
    vi.mocked(dialog.showMessageBox).mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'restart-recovery' })
    expect(fixture.close).not.toHaveBeenCalled()
    let finishClose!: () => void
    fixture.close.mockImplementationOnce(() => {
      expect(fixture.windows.every(window => !window.visible)).toBe(true)
      return new Promise<void>(resolve => { finishClose = resolve })
    })
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'restart-recovery' })
    expect(fixture.close).toHaveBeenCalledOnce()
    expect(app.relaunch).not.toHaveBeenCalled()
    expect(tray.destroyed).toBe(true)
    window.emit('ready-to-show')
    controls.emit('ready-to-show')
    app.emit('activate')
    expect(fixture.windows.every(window => !window.visible)).toBe(true)
    finishClose()
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledWith({ args: expect.arrayContaining(['--next-recovery']) }))
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it.each(['ready', 'error'] as const)('allows five seconds for native menu teardown when the Host is %s, then forces exit', async phase => {
  const home = mkdtempSync(join(tmpdir(), 'next-menu-exit-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.phase = phase
  let finishClose!: () => void
  fixture.close.mockImplementation(() => new Promise<void>(resolve => { finishClose = resolve }))
  fixture.stop.mockImplementation(() => new Promise<void>(() => {}))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.trays).toHaveLength(1))
    const { app } = await import('electron')
    const stopsBeforeQuit = fixture.stop.mock.calls.length
    vi.useFakeTimers()
    fixture.trays[0].menu.find((item: any) => item.accelerator === 'CmdOrCtrl+Q').click()
    await vi.advanceTimersByTimeAsync(0)
    expect(app.quit).toHaveBeenCalledOnce()
    expect(fixture.close).toHaveBeenCalledOnce()
    expect(app.exit).not.toHaveBeenCalled()
    expect(fixture.stop).toHaveBeenCalledTimes(stopsBeforeQuit)
    await vi.advanceTimersByTimeAsync(4_999)
    expect(app.exit).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(app.exit).toHaveBeenCalledExactlyOnceWith(1)
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'electron', event: 'shutdown.timeout', level: 'error' }))
    finishClose()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(app.quit).toHaveBeenCalledOnce()
    expect(app.exit).toHaveBeenCalledOnce()
    expect(app.relaunch).not.toHaveBeenCalled()
  } finally { vi.useRealTimers(); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it.each(['ready', 'error'] as const)('honours a requested restart when a blocked teardown forces exit (Host %s)', async phase => {
  const home = mkdtempSync(join(tmpdir(), 'next-menu-restart-exit-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.phase = phase
  let finishClose!: () => void
  fixture.close.mockImplementation(() => new Promise<void>(resolve => { finishClose = resolve }))
  fixture.stop.mockImplementation(() => new Promise<void>(() => {}))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.trays).toHaveLength(1))
    const { app } = await import('electron')
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    vi.useFakeTimers()
    // The tray restart item and the settings action share this command, and the confirmation
    // dialog defaults to accepted. The blocked Host teardown then overruns the grace, so only the
    // forced-exit path can honour the queued relaunch.
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'restart-app' })
    await vi.advanceTimersByTimeAsync(0)
    expect(app.quit).toHaveBeenCalledOnce()
    expect(app.relaunch).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(app.exit).toHaveBeenCalledExactlyOnceWith(1)
    expect(app.relaunch).toHaveBeenCalledWith({ args: expect.any(Array) })
    finishClose()
    await vi.advanceTimersByTimeAsync(10_000)
  } finally { vi.useRealTimers(); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('cancels the forced-exit deadline after graceful menu shutdown', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-menu-graceful-exit-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  let finishClose!: () => void
  fixture.close.mockImplementation(() => new Promise<void>(resolve => { finishClose = resolve }))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.trays).toHaveLength(1))
    const { app } = await import('electron')
    vi.useFakeTimers()
    fixture.trays[0].menu.find((item: any) => item.accelerator === 'CmdOrCtrl+Q').click()
    await vi.advanceTimersByTimeAsync(4_999)
    expect(fixture.close).toHaveBeenCalledOnce()
    expect(app.exit).not.toHaveBeenCalled()
    finishClose()
    await vi.advanceTimersByTimeAsync(0)
    expect(app.quit).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(app.exit).not.toHaveBeenCalled()
    expect(app.relaunch).not.toHaveBeenCalled()
  } finally { vi.useRealTimers(); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('boots recovery in the preferred OS language even when the app locale is English, without starting a Host', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-recovery-boot-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-recovery')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const controls = fixture.windows[0]
    expect(controls.webContents.mainFrame.url).toBe(`dsh-app://shell/index.html?locale=zh&platform=${process.platform}&frame=${process.platform !== 'linux'}#recovery`)
    const sender = { sender: controls.webContents, senderFrame: controls.webContents.mainFrame }
    expect(fixture.handlers.get('nonead-dsh-desktop:state')!(sender).phase).toBe('recovery')
    expect(fixture.trays[0].tooltip).toContain('recovery')
    expect(fixture.start).not.toHaveBeenCalled()
    fixture.trays[0].menu[0].click()
    expect(fixture.windows).toHaveLength(1)
    expect(fixture.start).not.toHaveBeenCalled()
    controls.visible = true
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'quit' })
    await vi.waitFor(() => expect(fixture.close).toHaveBeenCalledOnce())
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('retries safe-mode entry after background recovery cleanup failed', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-recovery-stop-retry-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    fixture.stop.mockRejectedValueOnce(new Error('Host did not exit'))
    await command({ sender: window.webContents, senderFrame: window.webContents.mainFrame }, { type: 'controls', page: 'recovery' })
    await vi.waitFor(() => expect(fixture.diagnosticAppend).toHaveBeenCalledWith('Error: Host did not exit', 'error'))
    const controls = fixture.windows[1]
    const sender = { sender: controls.webContents, senderFrame: controls.webContents.mainFrame }
    await expect(command(sender, { type: 'safe-mode' })).resolves.toBeUndefined()
    expect(fixture.stop).toHaveBeenCalledTimes(2)
    expect(fixture.restart).not.toHaveBeenCalled()
    const { app } = await import('electron')
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledOnce())
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).toContain('--next-safe-mode')
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('shares a failed safe-mode request and retries termination before changing modes', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-safe-mode-retry-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-recovery')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const controls = fixture.windows[0]
    const sender = { sender: controls.webContents, senderFrame: controls.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    let rejectStop!: (error: Error) => void
    fixture.stop.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectStop = reject }))
    const requests = [command(sender, { type: 'safe-mode' }), command(sender, { type: 'safe-mode' })]
    const results = Promise.allSettled(requests)
    await vi.waitFor(() => expect(fixture.stop).toHaveBeenCalledOnce())
    rejectStop(new Error('Host still running'))
    expect(await results).toEqual([
      { status: 'rejected', reason: new Error('Host still running') },
      { status: 'rejected', reason: new Error('Host still running') },
    ])
    expect(fixture.handlers.get('nonead-dsh-desktop:state')!(sender).safeMode).toBe(false)
    expect(fixture.restart).not.toHaveBeenCalled()
    const { app } = await import('electron')
    expect(app.relaunch).not.toHaveBeenCalled()
    await expect(command(sender, { type: 'safe-mode' })).resolves.toBeUndefined()
    expect(fixture.stop).toHaveBeenCalledTimes(2)
    expect(fixture.restart).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledOnce())
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).toContain('--next-safe-mode')
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('shares pending mode requests and allows a fresh relaunch request after cancellation', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-safe-mode-request-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-recovery')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const controls = fixture.windows[0]
    const sender = { sender: controls.webContents, senderFrame: controls.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const { app, dialog } = await import('electron')
    vi.mocked(dialog.showMessageBox).mockClear()
    let finishConfirmation!: (result: Electron.MessageBoxReturnValue) => void
    vi.mocked(dialog.showMessageBox).mockImplementationOnce(() => new Promise(resolve => { finishConfirmation = resolve }))
    const requests = [command(sender, { type: 'safe-mode' }), command(sender, { type: 'normal-mode' })]
    expect(dialog.showMessageBox).toHaveBeenCalledOnce()
    finishConfirmation({ response: 1, checkboxChecked: false })
    await Promise.all(requests)
    expect(fixture.stop).not.toHaveBeenCalled()
    await command(sender, { type: 'safe-mode' })
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledOnce())
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).toContain('--next-safe-mode')
    expect(dialog.showMessageBox).toHaveBeenCalledTimes(2)
    expect(fixture.restart).not.toHaveBeenCalled()
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('persists a Profile switch and relaunches the app only after hiding windows and closing its Host', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-profile-switch-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const manager = new NextProfiles(home)
    manager.create('work')
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const { app, dialog } = await import('electron')
    await command(sender, { type: 'switch', name: 'desktop' })
    expect(app.quit).not.toHaveBeenCalled()
    await expect(command(sender, { type: 'switch', name: 'missing' })).rejects.toThrow('unavailable')
    vi.mocked(dialog.showMessageBox).mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await command(sender, { type: 'switch', name: 'work' })
    expect(manager.active).toBe('desktop')
    expect(app.quit).not.toHaveBeenCalled()
    window.visible = true
    let finishClose!: () => void
    fixture.close.mockImplementationOnce(() => {
      expect(window.visible).toBe(false)
      expect(new NextProfiles(home).active).toBe('work')
      return new Promise<void>(resolve => { finishClose = resolve })
    })
    await command(sender, { type: 'switch', name: 'work' })
    expect(fixture.close).toHaveBeenCalledOnce()
    expect(fixture.restart).not.toHaveBeenCalled()
    expect(fixture.start).toHaveBeenCalledOnce()
    expect(window.loadedUrls).toEqual(['dsh-app://app/'])
    expect(app.relaunch).not.toHaveBeenCalled()
    finishClose()
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledWith({ args: expect.any(Array) }))
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).not.toContain('--next-recovery')
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).not.toContain('--next-safe-mode')
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('persists the Remote control switch and relaunches the desktop app instead of reloading the Host', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-features-relaunch-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const { app, dialog } = await import('electron')
    const loadsBefore = [...window.loadedUrls]
    vi.mocked(dialog.showMessageBox).mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await command(sender, { type: 'features', features: { remoteControl: true } })
    expect(new NextProfiles(home).features('desktop')).toEqual({ remoteControl: false })
    expect(app.quit).not.toHaveBeenCalled()
    await command(sender, { type: 'features', features: { remoteControl: true } })
    expect(new NextProfiles(home).features('desktop')).toEqual({ remoteControl: true })
    expect(fixture.restart).not.toHaveBeenCalled()
    expect(fixture.start).toHaveBeenCalledOnce()
    expect(window.loadedUrls).toEqual(loadsBefore)
    expect(app.quit).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledWith({ args: expect.any(Array) }))
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it.each(['complete', 'skip'] as const)('continues first-run setup in the official app and saves before restarting on %s', async outcome => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.needsOnboarding = true
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const setup = fixture.handlers.get('dsh-desktop:setup-onboarding')!
    const manager = new NextProfiles(home)
    expect(window.webContents.mainFrame.url).toBe('dsh-app://app/')
    expect(fixture.start).toHaveBeenCalledOnce()
    expect(await setup(sender, { action: 'read' })).toMatchObject({ required: true, edition: 'next' })
    await expect(setup({ ...sender, senderFrame: { url: 'dsh-app://app/' } }, { action: 'read' })).rejects.toThrow()
    await expect(setup(sender, { action: 'finish', profile: 'other' })).rejects.toThrow('unavailable')
    await expect(setup(sender, { action: 'finish', profile: 'desktop', selection: { aaEnabled: 'invalid' } })).rejects.toThrow('Invalid setup choices')
    expect(manager.onboardingRequired('desktop')).toBe(true)
    fixture.restart.mockImplementationOnce(async () => {
      expect(manager.onboardingRequired('desktop')).toBe(false)
    })
    await setup(sender, { action: 'finish', profile: 'desktop', ...(outcome === 'complete' ? {
      selection: { aaEnabled: false },
    } : {}) })
    expect(fixture.restart).toHaveBeenCalledOnce()
    expect(fixture.windows).toHaveLength(1)
    expect(window.loadedUrls).toEqual(['dsh-app://app/', 'dsh-app://app/'])
    expect(await setup(sender, { action: 'read' })).toMatchObject({ required: false })
    await expect(setup(sender, { action: 'finish', profile: 'desktop' })).rejects.toThrow('unavailable')
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('installs bundled plugins from the wizard page and can cancel them when the page is skipped', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-install-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.needsOnboarding = true
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const readState = () => fixture.handlers.get('nonead-dsh-desktop:state')!(sender)
    const { installBundledPlugins } = await import('../src/preinstall-plugins.ts')
    const install = vi.mocked(installBundledPlugins)
    let progress: ((message: string, state?: { done: number; total: number; current?: string }) => void) | undefined
    install.mockImplementationOnce(options => new Promise((_resolve, reject) => {
      progress = options.onProgress
      options.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
    }))

    const installing = command(sender, { type: 'onboarding-install-bundled', profile: 'desktop' })
    await vi.waitFor(() => expect(install).toHaveBeenCalledOnce())
    expect(install.mock.calls[0]![0].manifest.count).toBe(25)
    progress?.('installing', { done: 2, total: 26, current: '@example/plugin' })
    await vi.waitFor(() => expect(readState().bundledPluginProgress).toEqual({ done: 2, total: 26, current: '@example/plugin' }))
    expect(readState().busy).toBe(true)

    const skipping = command(sender, { type: 'onboarding-skip-bundled', profile: 'desktop' })
    await vi.waitFor(() => expect(install.mock.calls[0]![0].signal?.aborted).toBe(true))
    await skipping
    await expect(installing).resolves.toBeUndefined()
    expect(readState().busy).toBe(false)
    expect(readState().bundledPluginProgress).toBeUndefined()
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('reopens setup through a confirmed relaunch without resetting the Profile or stopping the Host before hiding windows', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-relaunch-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const manager = new NextProfiles(home)
    manager.finishOnboarding('desktop', { features: { remoteControl: false } })
    const { app, dialog } = await import('electron')
    window.visible = true
    vi.mocked(dialog.showMessageBox).mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await command(sender, { type: 'restart-onboarding' })
    expect(app.quit).not.toHaveBeenCalled()
    expect(window.visible).toBe(true)
    expect(fixture.close).not.toHaveBeenCalled()
    let finishClose!: () => void
    fixture.close.mockImplementationOnce(() => {
      expect(window.visible).toBe(false)
      return new Promise<void>(resolve => { finishClose = resolve })
    })
    await command(sender, { type: 'restart-onboarding' })
    expect(fixture.close).toHaveBeenCalledOnce()
    expect(app.relaunch).not.toHaveBeenCalled()
    expect(manager.onboardingRequired('desktop')).toBe(false)
    finishClose()
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledWith({ args: expect.arrayContaining(['--next-onboarding']) }))
    expect(fixture.start).toHaveBeenCalledOnce()
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it.each(['complete', 'skip', 'close'] as const)('reopens a completed Profile with its saved choices and handles %s', async outcome => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-reopen-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-onboarding')
  try {
    const manager = new NextProfiles(home)
    manager.ensure('desktop')
    manager.finishOnboarding('desktop', { features: { remoteControl: false } })
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    expect(window.webContents.mainFrame.url).toBe('dsh-app://app/')
    expect(fixture.start).toHaveBeenCalledOnce()
    expect(fixture.handlers.get('nonead-dsh-desktop:state')!(sender)).toMatchObject({ onboarding: true })
    // Reopening is a launch mode, not a deletion of the completion record.
    expect(manager.onboardingRequired('desktop')).toBe(false)
    if (outcome === 'close') {
      window.close()
      expect(fixture.start).toHaveBeenCalledOnce()
    } else {
      await command(sender, outcome === 'skip' ? { type: 'onboarding-skip', profile: 'desktop' }
        : { type: 'onboarding-complete', profile: 'desktop', features: { remoteControl: false } })
      expect(fixture.start).toHaveBeenCalledOnce()
      expect(fixture.restart).toHaveBeenCalledOnce()
      expect(window.loadedUrls).toEqual(['dsh-app://app/', 'dsh-app://app/'])
    }
    expect(manager.onboardingRequired('desktop')).toBe(false)
    if (outcome !== 'close') {
      const { app } = await import('electron')
      const main = fixture.windows[0]
      await command({ sender: main.webContents, senderFrame: main.webContents.mainFrame }, { type: 'restart-app' })
      await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalled())
      expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).not.toContain('--next-onboarding')
    }
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it.each(['--next-recovery', '--next-safe-mode'])('keeps %s independent of onboarding and clears its flag when switching Profiles', async mode => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-bypass-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.needsOnboarding = true
  const argv = [...process.argv]
  process.argv.push(mode, '--next-onboarding')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const manager = new NextProfiles(home)
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    expect(window.webContents.mainFrame.url).not.toContain('#onboarding')
    expect(manager.onboardingRequired('desktop')).toBe(true)
    expect(fixture.handlers.get('nonead-dsh-desktop:state')!(sender).onboarding).toBe(false)
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    await expect(command(sender, { type: 'onboarding-skip', profile: 'desktop' })).rejects.toThrow('unavailable')
    await expect(command(sender, { type: 'restart-onboarding' })).rejects.toThrow('unavailable')
    manager.create('work')
    await command(sender, { type: 'switch', name: 'work' })
    const { app } = await import('electron')
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalled())
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).not.toContain(mode)
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args).not.toContain('--next-onboarding')
    expect(manager.active).toBe('work')
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('opens recovery instead of onboarding when a Profile manifest is broken', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-broken-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.needsOnboarding = true; fixture.corruptProfile = true
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    expect(fixture.windows[0].webContents.mainFrame.url).toMatch(/#recovery$/)
    expect(fixture.start).not.toHaveBeenCalled()
    expect(fixture.trays).toHaveLength(1)
    // A failed startup keeps the first-run wizard armed so a later launch can still show it.
    const window = fixture.windows[0]
    const state = fixture.handlers.get('nonead-dsh-desktop:state')!({ sender: window.webContents, senderFrame: window.webContents.mainFrame })
    expect(state.onboarding).toBe(true)
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('reports a native error when the recovery surface cannot open', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-recovery-fallback-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.needsOnboarding = true; fixture.corruptProfile = true
  fixture.load.mockImplementation(async (_window: unknown, url: string) => {
    if (url.includes('#recovery')) throw new Error('shell unavailable')
  })
  const { dialog } = await import('electron')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(dialog.showErrorBox).toHaveBeenCalled())
    const [title] = vi.mocked(dialog.showErrorBox).mock.calls[0]!
    expect(String(title)).toContain('Nonead DSH Desktop')
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('does not mark an unfinished flow complete when its window closes', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-onboarding-close-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  fixture.needsOnboarding = true
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    fixture.windows[0].close()
    expect(new NextProfiles(home).onboardingRequired('desktop')).toBe(true)
    const { app } = await import('electron')
    app.emit('activate')
    expect(fixture.windows).toHaveLength(2)
    expect(fixture.windows[1].webContents.mainFrame.url).toBe('dsh-app://app/')
    expect(fixture.start).toHaveBeenCalledOnce()
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it.each([false, true])('only safe mode permits the main window alongside recovery (safe=%s)', async safe => {
  const home = mkdtempSync(join(tmpdir(), 'next-recovery-windows-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  if (safe) process.argv.push('--next-safe-mode')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const main = fixture.windows[0]
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    await command({ sender: main.webContents, senderFrame: main.webContents.mainFrame }, { type: 'controls', page: 'recovery' })
    const recovery = fixture.windows[1]
    expect(recovery.webContents.mainFrame.url).toMatch(/#recovery$/)
    expect(main.destroyed).toBe(!safe)
    expect(fixture.stop).toHaveBeenCalledTimes(safe ? 0 : 1)
    const { app } = await import('electron')
    app.emit('activate')
    expect(fixture.windows).toHaveLength(2)
    if (!safe) {
      const sender = { sender: recovery.webContents, senderFrame: recovery.webContents.mainFrame }
      expect(fixture.handlers.get('nonead-dsh-desktop:state')!(sender).phase).toBe('recovery')
      await command(sender, { type: 'restart' })
      expect(recovery.destroyed).toBe(true)
      expect(fixture.windows[2].webContents.mainFrame.url).toBe('dsh-app://app/')
      expect(fixture.windows[2].loadedUrls).toEqual(['dsh-app://app/'])
    }
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it('routes terminal commands by their authenticated window, ignoring a forged source in the payload', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-terminal-routing-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-safe-mode')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const main = fixture.windows[0]
    const sender = { sender: main.webContents, senderFrame: main.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    fixture.terminalTarget.mockImplementation(repair => ({ homeDir: repair ? home : join(home, 'safe'),
      profileDir: join(repair ? home : join(home, 'safe'), 'profiles', 'desktop'), profileName: 'desktop', mode: repair ? 'recovery' : 'safe' }))
    await command(sender, { type: 'terminal', source: 'shell' })
    expect(fixture.terminalTarget).toHaveBeenLastCalledWith(false)
    const safe = fixture.openTerminal.mock.calls.at(-1)![0]
    expect(safe).toMatchObject({ homeDir: join(home, 'safe'), mode: 'safe' })
    await command(sender, { type: 'controls', page: 'recovery' })
    const recovery = fixture.windows[1]
    await command({ sender: recovery.webContents, senderFrame: recovery.webContents.mainFrame }, { type: 'terminal', source: 'app' })
    expect(fixture.terminalTarget).toHaveBeenLastCalledWith(true)
    const original = fixture.openTerminal.mock.calls.at(-1)![0]
    expect(original).toMatchObject({ homeDir: home, mode: 'recovery' })
    expect(original.stateDir).not.toBe(safe.stateDir)
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it.each(['cancelled', 'retired', 'failed'] as const)('handles %s main-window navigation without confusing it with a Host failure', async kind => {
  const home = mkdtempSync(join(tmpdir(), 'next-navigation-failure-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  let rejectLoad!: (error: Error) => void
  fixture.load.mockImplementationOnce(() => new Promise<void>((_resolve, reject) => { rejectLoad = reject }))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const main = fixture.windows[0]
    if (kind === 'retired') {
      await fixture.handlers.get('nonead-dsh-desktop:command')!({ sender: main.webContents, senderFrame: main.webContents.mainFrame }, { type: 'controls', page: 'recovery' })
      expect(main.destroyed).toBe(true)
    }
    const error = Object.assign(new Error(kind === 'cancelled' ? 'ERR_ABORTED (-3)' : 'ERR_FAILED (-2)'),
      { code: kind === 'cancelled' ? 'ERR_ABORTED' : 'ERR_FAILED', errno: kind === 'cancelled' ? -3 : -2 })
    rejectLoad(error)
    // Flush the loadURL and navigation-handler promise chain.
    await new Promise(resolve => setImmediate(resolve))
    if (kind === 'failed') expect(fixture.report).toHaveBeenCalledWith(error)
    else expect(fixture.report).not.toHaveBeenCalled()
    if (kind === 'retired') {
      main.webContents.emit('did-fail-load', {}, -2, 'retired navigation', 'dsh-app://app/', true)
      expect(fixture.report).not.toHaveBeenCalled()
    }
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it.each([
  ['--next-recovery', 'safe-mode'],
  ['--next-safe-mode', 'normal-mode'],
] as const)('relaunches instead of reloading the current process from %s via %s', async (mode, type) => {
  const home = mkdtempSync(join(tmpdir(), 'next-recovery-safe-navigation-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push(mode)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const initial = fixture.windows[0]
    const sender = { sender: initial.webContents, senderFrame: initial.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const { app } = await import('electron')
    const navigation = [...initial.loadedUrls]
    let finishClose!: () => void
    initial.visible = true
    fixture.close.mockImplementationOnce(() => {
      expect(initial.visible).toBe(false)
      return new Promise<void>(resolve => { finishClose = resolve })
    })
    await command(sender, { type })
    expect(fixture.windows).toHaveLength(1)
    expect(initial.loadedUrls).toEqual(navigation)
    expect(fixture.restart).not.toHaveBeenCalled()
    expect(app.relaunch).not.toHaveBeenCalled()
    finishClose()
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledOnce())
    const args = vi.mocked(app.relaunch).mock.calls[0]![0]!.args!
    expect(args.includes('--next-safe-mode')).toBe(type === 'safe-mode')
    expect(args).not.toContain('--next-recovery')
    expect(fixture.report).not.toHaveBeenCalled()
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it.each([
  ['restart', true],
  ['recover', false],
] as const)('relaunches Safe Mode via %s with the correct next startup mode', async (type, remainSafe) => {
  const home = mkdtempSync(join(tmpdir(), 'next-safe-recovery-relaunch-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-safe-mode')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    await fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type })
    const { app } = await import('electron')
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledOnce())
    expect(fixture.restart).not.toHaveBeenCalled()
    expect(vi.mocked(app.relaunch).mock.calls[0]![0]!.args!.includes('--next-safe-mode')).toBe(remainSafe)
    expect(existsSync(join(home, 'electron-user-data', 'safe-mode'))).toBe(false)
    expect(new NextProfiles(home).selectable('desktop')).toBe(true)
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it.each(['--next-safe-mode', '--next-recovery'])('restarts the whole app in normal mode from the recovery footer after %s', async mode => {
  const home = mkdtempSync(join(tmpdir(), 'next-recovery-footer-restart-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push(mode, '--next-onboarding')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const initial = fixture.windows[0]
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    await command({ sender: initial.webContents, senderFrame: initial.webContents.mainFrame }, { type: 'controls', page: 'recovery' })
    const recovery = fixture.windows.at(-1)
    const sender = { sender: recovery.webContents, senderFrame: recovery.webContents.mainFrame }
    const { app, dialog } = await import('electron')
    vi.mocked(dialog.showMessageBox).mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await command(sender, { type: 'recovery-action', action: 'restart' })
    expect(app.quit).not.toHaveBeenCalled()
    let finishClose!: () => void
    fixture.windows.forEach(window => { window.visible = true })
    const navigations = fixture.windows.map(window => [...window.loadedUrls])
    fixture.close.mockImplementationOnce(() => {
      expect(fixture.windows.every(window => !window.visible)).toBe(true)
      return new Promise<void>(resolve => { finishClose = resolve })
    })
    await command(sender, { type: 'recovery-action', action: 'restart' })
    expect(fixture.close).toHaveBeenCalledOnce()
    expect(fixture.restart).not.toHaveBeenCalled()
    expect(fixture.windows.map(window => window.loadedUrls)).toEqual(navigations)
    expect(app.relaunch).not.toHaveBeenCalled()
    finishClose()
    await vi.waitFor(() => expect(app.relaunch).toHaveBeenCalledOnce())
    const args = vi.mocked(app.relaunch).mock.calls[0]![0]!.args!
    expect(args).not.toContain('--next-safe-mode')
    expect(args).not.toContain('--next-recovery')
    expect(args).not.toContain('--next-onboarding')
    expect(new NextProfiles(home).active).toBe('desktop')
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it.each(['success', 'cancel', 'failure'] as const)('restores a checkpoint with dependency reconciliation and accurate feedback: %s', async outcome => {
  const home = mkdtempSync(join(tmpdir(), 'next-checkpoint-feedback-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-recovery')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const manager = new NextProfiles(home), recovery = new NextRecovery(manager)
    const patch = join(manager.directory('desktop'), 'cordis.patch.yml')
    writeFileSync(patch, '# saved\n[]\n')
    recovery.checkpoint('desktop')
    const checkpoint = recovery.checkpoints('desktop')[0]!
    writeFileSync(patch, '# modified\n[]\n')
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const state = () => fixture.handlers.get('nonead-dsh-desktop:state')!(sender)
    const { dialog } = await import('electron')
    if (outcome === 'cancel') vi.mocked(dialog.showMessageBox).mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    let finish!: (value: { exitCode: number }) => void
    fixture.pluginDone.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const pending = command(sender, { type: 'recovery-action', action: 'preview-checkpoint', id: checkpoint.id })
    if (outcome === 'cancel') {
      await pending
      expect(fixture.plugin).not.toHaveBeenCalled()
      expect(readFileSync(patch, 'utf8')).toContain('modified')
      expect(state().recovery.notice).toBeUndefined()
      return
    }
    const failed = outcome === 'failure' ? expect(pending).rejects.toThrow('插件依赖安装失败') : undefined
    await vi.waitFor(() => expect(fixture.plugin).toHaveBeenCalled())
    // Recovery restores configuration without the lockfile, so its reconciling install must never
    // run frozen, which is what pnpm defaults to whenever it treats the environment as CI.
    expect(fixture.plugin.mock.calls[0]![0]).toEqual(['install', '--no-frozen-lockfile'])
    expect(fixture.plugin.mock.calls[0]![1]).toBe(manager.directory('desktop'))
    expect(readFileSync(patch, 'utf8')).toContain('saved')
    expect(state().busy).toBe(true)
    expect(state().recovery.notice).toBeUndefined()
    finish({ exitCode: outcome === 'success' ? 0 : 1 })
    if (failed) await failed
    else await pending
    expect(state().busy).toBe(false)
    if (outcome === 'success') expect(state().recovery.notice).toMatchObject({ tone: 'success', body: expect.stringContaining('退出并重启') })
    else expect(state().recovery.notice).toBeUndefined()
    expect(fixture.start).not.toHaveBeenCalled()
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})


it('disables and re-enables a Profile bundle from recovery without running the package manager', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-bundle-selection-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const argv = [...process.argv]
  process.argv.push('--next-recovery')
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const manager = new NextProfiles(home)
    const path = join(manager.directory('desktop'), 'package.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    manifest.dsh.profile.bundles.push('my-plugin')
    manifest.dependencies = { ...manifest.dependencies, 'my-plugin': '1.0.0' }
    writeFileSync(path, JSON.stringify(manifest))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const command = fixture.handlers.get('nonead-dsh-desktop:command')!
    const state = () => fixture.handlers.get('nonead-dsh-desktop:state')!(sender)
    const { dialog } = await import('electron')

    await command(sender, { type: 'recovery-action', action: 'preview-disable', id: 'my-plugin' })
    // Nothing is installed or removed, so a half-written package directory and a
    // Windows file lock can never block the one action that unblocks startup.
    expect(fixture.plugin).not.toHaveBeenCalled()
    const disabled = JSON.parse(readFileSync(path, 'utf8'))
    expect(disabled.dsh.profile.bundles).not.toContain('my-plugin')
    expect(disabled.dependencies['my-plugin']).toBe('1.0.0')
    expect(state().recovery.bundles.find((item: { packageName: string }) => item.packageName === 'my-plugin'))
      .toMatchObject({ status: 'disabled', toggle: 'enable' })
    expect(state().recovery.notice).toMatchObject({ tone: 'success' })

    vi.mocked(dialog.showMessageBox).mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await command(sender, { type: 'recovery-action', action: 'preview-enable', id: 'my-plugin' })
    expect(JSON.parse(readFileSync(path, 'utf8')).dsh.profile.bundles).not.toContain('my-plugin')

    await expect(command(sender, { type: 'recovery-action', action: 'preview-disable', id: 'my-plugin' }))
      .rejects.toThrow('cannot be changed')

    await command(sender, { type: 'recovery-action', action: 'preview-enable', id: 'my-plugin' })
    expect(JSON.parse(readFileSync(path, 'utf8')).dsh.profile.bundles).toContain('my-plugin')
    expect(fixture.plugin).not.toHaveBeenCalled()
  } finally { process.argv.splice(0, process.argv.length, ...argv); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('owns the informational update result dialog a tray check opens', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-update-info-dialog-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const snapshot: NextUpdateState = { phase: 'error', error: 'service', installable: true }
  const check = vi.fn(async () => {})
  vi.doMock('../src/updates.ts', () => ({ NextUpdates: class {
    snapshot() { return { ...snapshot } }
    start(): void {}
    check = check
    download = async (): Promise<void> => {}
    skip(): void {}
    clearSkip = async (): Promise<void> => {}
    install = async (): Promise<void> => {}
    retryInstall = async (): Promise<void> => {}
    dispose = async (): Promise<void> => {}
  } }))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.trays).toHaveLength(1))
    const window = fixture.windows[0]
    const { dialog } = await import('electron')
    vi.mocked(dialog.showMessageBox).mockClear()
    const label = updateLabel(snapshot, 'zh')
    const item = fixture.trays[0].menu.find((entry: any) => entry.label === label)
    expect(item).toBeDefined()
    item.click()
    await vi.waitFor(() => expect(check).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(dialog.showMessageBox).toHaveBeenCalledOnce())
    // An unowned message box can be buried behind the application on Windows, so the result of a
    // tray-initiated check has to belong to a window like every other prompt in this shell.
    expect(dialog.showMessageBox).toHaveBeenCalledWith(window, { type: 'info', title: 'Nonead DSH Desktop', message: label })
  } finally { vi.doUnmock('../src/updates.ts'); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('owns the update choice dialog and downloads only after the user accepts', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-update-choice-dialog-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  let available = false
  const check = vi.fn(async () => { available = true })
  const download = vi.fn(async () => {})
  const snapshot = (): NextUpdateState => available
    ? { phase: 'available', version: '2.1.17', installable: true }
    : { phase: 'idle', installable: true }
  vi.doMock('../src/updates.ts', () => ({ NextUpdates: class {
    snapshot(): NextUpdateState { return snapshot() }
    start(): void {}
    check = check
    download = download
    skip(): void {}
    clearSkip = async (): Promise<void> => {}
    install = async (): Promise<void> => {}
    retryInstall = async (): Promise<void> => {}
    dispose = async (): Promise<void> => {}
  } }))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.trays).toHaveLength(1))
    const window = fixture.windows[0]
    const { dialog } = await import('electron')
    vi.mocked(dialog.showMessageBox).mockClear()
    const item = fixture.trays[0].menu.find((entry: any) => entry.label === updateLabel({ phase: 'idle', installable: true }, 'zh'))
    expect(item).toBeDefined()
    item.click()
    await vi.waitFor(() => expect(check).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(download).toHaveBeenCalledOnce())
    expect(dialog.showMessageBox).toHaveBeenCalledWith(window, expect.objectContaining({
      type: 'info', title: 'Nonead DSH Desktop', buttons: ['下载更新', '稍后'], defaultId: 0, cancelId: 1,
    }))
  } finally { vi.doUnmock('../src/updates.ts'); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('keeps the prepared installer when a quit overtakes the native stage', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-install-stage-quit-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  let finishStage!: () => void
  const stage = vi.fn(() => new Promise<void>(resolve => { finishStage = resolve }))
  const launch = vi.fn(async () => {})
  const dispose = vi.fn(async (_keepInstaller?: boolean) => {})
  vi.doMock('../src/update-installer.ts', () => ({ NextUpdateInstaller: class { stage = stage; launch = launch } }))
  vi.doMock('../src/updates.ts', () => ({ NextUpdates: class {
    constructor(private options: { install(): Promise<void> }) {}
    snapshot() { return { phase: 'ready', version: '2.1.17', installable: true } }
    start() {}
    dispose = dispose
    install = () => this.options.install()
    retryInstall = async () => {}
  } }))
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    const sender = { sender: window.webContents, senderFrame: window.webContents.mainFrame }
    const install = fixture.handlers.get('nonead-dsh-desktop:command')!(sender, { type: 'install-update' })
    await vi.waitFor(() => expect(stage).toHaveBeenCalledOnce())
    const { app } = await import('electron')
    // The native stage is still serving the archive on macOS; shutting down must keep that directory
    // (`updates.dispose(true)`), otherwise the package vanishes under the updater's feed.
    app.quit()
    await vi.waitFor(() => expect(dispose).toHaveBeenCalledOnce())
    expect(dispose.mock.calls[0]![0]).toBe(true)
    finishStage()
    await install
    expect(launch).toHaveBeenCalledOnce()
  } finally {
    vi.doUnmock('../src/update-installer.ts'); vi.doUnmock('../src/updates.ts')
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('reloads a document that rendered nothing once, then hands a second blank document to recovery', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-blank-document-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const { mainDocumentTiming } = await import('../src/main.ts')
  // The window polls for a client that mounts asynchronously; keep the unit test fast.
  mainDocumentTiming.probeWaitMs = 800
  try {
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    // The page finished loading and the probe still finds an empty body.
    window.webContents.executeJavaScript.mockResolvedValue({ mounted: false, rootFound: true, rootElements: 0, bootPlaceholder: true })
    window.webContents.emit('did-finish-load')
    await vi.waitFor(() => expect(window.webContents.reloadIgnoringCache).toHaveBeenCalledOnce(), { timeout: 5000 })
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'renderer', event: 'blank-document', level: 'error', fields: expect.objectContaining({ attempt: 1 }) }))
    expect(fixture.report).not.toHaveBeenCalled()
    window.webContents.emit('did-finish-load')
    await vi.waitFor(() => expect(fixture.report).toHaveBeenCalledOnce(), { timeout: 5000 })
    // The message is localized from the Windows language, so match either wording.
    expect((fixture.report.mock.calls[0]![0] as Error).message).toMatch(/没有渲染出任何内容|loaded without rendering/)
    // The failure belongs to the renderer, not to the plugin service.
    expect(fixture.report.mock.calls[0]![1]).toBe('renderer-startup')
    expect(window.webContents.reloadIgnoringCache).toHaveBeenCalledOnce()
  } finally {
    mainDocumentTiming.probeWaitMs = 12_000
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('keeps a stalled load whose client already rendered instead of entering recovery', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-stalled-rendered-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const { mainDocumentTiming } = await import('../src/main.ts')
  try {
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    // A forwarded route can keep `did-finish-load` pending while React has already painted the
    // window. The stall deadline must not treat that painted document as a blank one: reloading it
    // cleared the cache once and a second stall handed a working window to the recovery assistant.
    window.webContents.executeJavaScript.mockResolvedValue({ mounted: true, readyState: 'complete', rootFound: true, rootElements: 1, rootTextLength: 5370, bodyElements: 6373 })
    mainDocumentTiming.stallMs = 25
    window.webContents.emit('did-start-loading')
    await vi.waitFor(() => expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'renderer', event: 'load-settled-late', level: 'info' })), { timeout: 3000 })
    expect(window.webContents.reloadIgnoringCache).not.toHaveBeenCalled()
    expect(fixture.report).not.toHaveBeenCalled()
  } finally {
    mainDocumentTiming.stallMs = 20_000
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('reloads a load that never finishes and reports a second stall', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-stalled-document-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const { mainDocumentTiming } = await import('../src/main.ts')
  try {
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    mainDocumentTiming.stallMs = 25
    const window = fixture.windows[0]
    // A document that never reaches `did-finish-load` used to stay white with no record at all.
    window.webContents.emit('did-start-loading')
    await vi.waitFor(() => expect(window.webContents.reloadIgnoringCache).toHaveBeenCalledOnce(), { timeout: 3000 })
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'renderer', event: 'load-stalled', level: 'error', fields: expect.objectContaining({ attempt: 1, finished: false }) }))
    // The reload arms the same deadline; a second stall goes to recovery.
    await vi.waitFor(() => expect(fixture.report).toHaveBeenCalledOnce(), { timeout: 3000 })
  } finally {
    mainDocumentTiming.stallMs = 20_000
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('keeps a document that rendered content without probing it twice', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-rendered-document-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  try {
    await import('../src/main.ts')
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    window.webContents.executeJavaScript.mockResolvedValue({ mounted: true, rootFound: true, rootElements: 1, rootTextLength: 42 })
    window.webContents.emit('did-finish-load')
    await vi.waitFor(() => expect(window.webContents.executeJavaScript).toHaveBeenCalledOnce(), { timeout: 5000 })
    expect(window.webContents.reloadIgnoringCache).not.toHaveBeenCalled()
    expect(fixture.report).not.toHaveBeenCalled()
  } finally { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }) }
})

it('reports a boot that never mounts when its deadline expires', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-boot-deadline-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const { mainDocumentTiming } = await import('../src/main.ts')
  try {
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    // The renderer answers, but `#root` never receives a child: the client did not mount.
    window.webContents.executeJavaScript.mockResolvedValue({ mounted: false, rootChildren: 0, splashVisible: true, readyState: 'loading' })
    mainDocumentTiming.bootDeadlineMs = 60
    mainDocumentTiming.bootTraceIntervalMs = 10_000
    mainDocumentTiming.bootTraceMs = 10_000
    mainDocumentTiming.stallMs = 10_000
    window.webContents.emit('did-start-loading')
    await vi.waitFor(() => expect(fixture.report).toHaveBeenCalledOnce(), { timeout: 3000 })
    expect((fixture.report.mock.calls[0]![0] as Error).message).toMatch(/启动期限|boot deadline/)
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'desktop', event: 'boot-deadline', level: 'error',
      fields: expect.objectContaining({ rootChildren: 0, splashVisible: true }) }))
  } finally {
    mainDocumentTiming.bootDeadlineMs = 120_000
    mainDocumentTiming.bootTraceIntervalMs = 1_000
    mainDocumentTiming.bootTraceMs = 90_000
    mainDocumentTiming.stallMs = 20_000
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('repaints once and reloads a mounted window whose captured surface is uniformly blank', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-blank-surface-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const { mainDocumentTiming } = await import('../src/main.ts')
  try {
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    Object.assign(window, { isVisible: () => true })
    const bitmap = Buffer.alloc(64 * 64 * 4, 255)
    window.webContents.capturePage = vi.fn(async () => ({ getSize: () => ({ width: 64, height: 64 }), toBitmap: () => bitmap }))
    window.webContents.invalidate = vi.fn()
    window.webContents.reload = vi.fn()
    window.webContents.executeJavaScript.mockResolvedValue({ mounted: true, rootChildren: 2, splashVisible: false, readyState: 'complete' })
    mainDocumentTiming.surfaceDelayMs = 10
    mainDocumentTiming.surfaceRepaintMs = 5
    window.webContents.emit('did-finish-load')
    await vi.waitFor(() => expect(window.webContents.reload).toHaveBeenCalledOnce(), { timeout: 3000 })
    expect(window.webContents.invalidate).toHaveBeenCalledOnce()
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'desktop', event: 'surface-blank', level: 'warn',
      fields: expect.objectContaining({ reason: 'load', rootChildren: 2, readyState: 'complete' }) }))
  } finally {
    mainDocumentTiming.surfaceDelayMs = 2_000
    mainDocumentTiming.surfaceRepaintMs = 400
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('leaves a mounted window whose captured surface has content alone', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-painted-surface-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const { mainDocumentTiming } = await import('../src/main.ts')
  try {
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    Object.assign(window, { isVisible: () => true })
    const bitmap = Buffer.alloc(16 * 16 * 4)
    for (let pixel = 0; pixel < 16 * 16; pixel += 1) {
      bitmap[pixel * 4] = pixel % 251
      bitmap[pixel * 4 + 1] = (pixel * 7) % 251
      bitmap[pixel * 4 + 2] = (pixel * 13) % 251
    }
    window.webContents.capturePage = vi.fn(async () => ({ getSize: () => ({ width: 16, height: 16 }), toBitmap: () => bitmap }))
    window.webContents.invalidate = vi.fn()
    window.webContents.executeJavaScript.mockResolvedValue({ mounted: true, rootChildren: 2, splashVisible: false, readyState: 'complete' })
    mainDocumentTiming.surfaceDelayMs = 10
    window.webContents.emit('did-finish-load')
    await vi.waitFor(() => expect(window.webContents.capturePage).toHaveBeenCalledOnce(), { timeout: 3000 })
    expect(window.webContents.invalidate).not.toHaveBeenCalled()
  } finally {
    mainDocumentTiming.surfaceDelayMs = 2_000
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})

it('reloads a window whose hidden root has no onboarding surface portal', async () => {
  const home = mkdtempSync(join(tmpdir(), 'next-hidden-root-'))
  vi.stubEnv('DSH_DESKTOP_NONEAD_HOME', home)
  const { mainDocumentTiming } = await import('../src/main.ts')
  try {
    await vi.waitFor(() => expect(fixture.windows).toHaveLength(1))
    const window = fixture.windows[0]
    Object.assign(window, { isVisible: () => true })
    window.webContents.capturePage = vi.fn()
    window.webContents.reload = vi.fn()
    // The onboarding wizard hides #root and expects a body portal; when that portal is missing the
    // document looks mounted while the user sees only the background.
    window.webContents.executeJavaScript.mockResolvedValue({ mounted: true, rootChildren: 1, rootOpacity: 0,
      splashVisible: false, hasOnboardingSurface: false, onboardingSurfaceVisible: false, readyState: 'complete' })
    mainDocumentTiming.surfaceDelayMs = 10
    window.webContents.emit('did-finish-load')
    await vi.waitFor(() => expect(window.webContents.reload).toHaveBeenCalledOnce(), { timeout: 3000 })
    expect(window.webContents.capturePage).not.toHaveBeenCalled()
    expect(fixture.diagnosticAppend).toHaveBeenCalledWith(expect.objectContaining({ source: 'desktop', event: 'onboarding-surface-hidden', level: 'error',
      fields: expect.objectContaining({ rootChildren: 1, hasOnboardingSurface: false }) }))
  } finally {
    mainDocumentTiming.surfaceDelayMs = 2_000
    vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true })
  }
})
