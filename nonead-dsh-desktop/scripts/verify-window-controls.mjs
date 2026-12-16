/** Official Desktop boot in headless Chromium; simulated IPC/platform, no native window or user profile. */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { DesktopHostProcess } from '../lib/host-process.js'
import { desktopKeybindings } from '../lib/keybindings.js'
import { NextProfiles } from '../lib/profiles.js'
import { serveWebDocument } from '../lib/web-document.js'
import { browserFixture, verifySidebarBrowser, verifyWebBrowserFallback } from './verify-sidebar-browser-ui.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const webRoot = dirname(require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html'))
const home = mkdtempSync(join(tmpdir(), 'nonead-dsh-desktop-window-controls-'))
const workspace = join(home, 'workspace')
mkdirSync(workspace)
const screenshots = join(root, '.nonead-dsh-desktop', 'verification')
const manager = new NextProfiles(home)
manager.ensure('desktop')
const desktopManifestPath = join(manager.directory('desktop'), 'package.json')
const desktopManifest = JSON.parse(readFileSync(desktopManifestPath, 'utf8'))
desktopManifest.dsh.profile.bundles.push('dsh-community-market')
writeFileSync(desktopManifestPath, JSON.stringify(desktopManifest))
// A running Desktop hands its sampled LAN addresses to the Host as trusted authorities,
// and upstream's adaptive directory-picker row then mounts the in-app browsing panel for
// every browser it serves. Declare one here so the Host resolves `browse` on every
// platform: the picker under test is Next's own Desktop occupant over the injected
// `__DSH_DIRECTORY_PICKER__`, not the official native flow a trust-free Host would mount.
// The Host reads its renderer credential from the private stdin pipe and gates ordinary browser
// traffic with it, so this harness mints one and hands it over exactly like the app does.
const credential = randomBytes(32).toString('base64url')
const RENDERER_ACCESS_HEADER = 'x-dsh-desktop-renderer'
const host = new DesktopHostProcess(process.execPath, root, manager.directory('desktop'), undefined,
  { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1', DSH_NONEAD_TRUSTED_HOSTS: JSON.stringify(['192.0.2.10']),
    // The marker-free Web frontend section below loads a plain browser context, which the Host
    // admits only while ordinary browser access is enabled for this Host generation.
    DSH_NONEAD_PREFERENCES: JSON.stringify({ browserAccess: true }) },
  undefined, undefined, undefined, join(root, 'lib', 'host.js'),
  undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, credential)
const shortcutPreferences = desktopKeybindings(home, 'macos', () => {})
let browser
let page
let recoveryPage
const diagnostics = []
try {
  const ready = await host.start()
  // The trusted authority above made the Host compose the browse interaction; the Desktop
  // document below must still adopt the injected path through Next's own occupant.
  const pickerAdvertisement = (ready.injections ?? []).find(injection => typeof injection === 'object' && injection !== null
    && injection.kind === 'global' && injection.name === '__DSH_DIRECTORY_PICKER_BACKEND__')
  assert.equal(pickerAdvertisement?.value?.kind, 'browse', 'the Host mounted the browse directory flow')
  const streamBaseUrl = new URL(ready.url).origin
  const cookie = ready.authenticationCookie
  const cookieSeparator = cookie.indexOf('=')
  const documentResponse = await serveWebDocument(new Request('dsh-app://app/'), webRoot)
  assert.equal(documentResponse.status, 200)
  const desktopDocument = await documentResponse.text()
  const browserChannel = process.env.DSH_NONEAD_TEST_BROWSER_CHANNEL ?? process.env.DSH_NEXT_TEST_BROWSER_CHANNEL
  browser = await chromium.launch({ headless: true,
    ...(browserChannel ? { channel: browserChannel } : {}),
  })
  const context = await browser.newContext({ viewport: { width: 1280, height: 840 }, locale: 'zh-CN', colorScheme: 'dark' })
  const nativeBrowser = await browserFixture(context)
  await context.addInitScript(path => { globalThis.__DSH_DIRECTORY_PICKER__ = { pick: async () => path } }, workspace)
  // Chromium classifies the intercepted document separately from its loopback Host.
  await context.grantPermissions(['local-network-access'], { origin: streamBaseUrl })
  await context.setExtraHTTPHeaders({ [RENDERER_ACCESS_HEADER]: credential })
  await context.addCookies([{ url: streamBaseUrl, name: cookie.slice(0, cookieSeparator), value: cookie.slice(cookieSeparator + 1) }])
  const controlCommands = []
  const loginToken = 'L'.repeat(43)
  let rejectPreference = false
  const controlState = {
    selected: 'desktop', profiles: ['desktop', 'work', 'broken'], unavailableProfiles: ['broken'],
    preferences: { closeToTray: true, macosMaterial: 'transparent', windowsMaterial: 'off', browserAccess: false,
      networkExposure: 'loopback', port: 0, lanPort: 0, logLevel: 'info', notifications: true,
      turnCompleted: true, turnFailed: true, jobCompleted: false, jobFailed: false },
    features: { remoteControl: false },
    phase: 'ready', busy: false, failure: '', safeMode: false, home: '[temporary test home]', platform: 'darwin',
    version: '2.0.14-next', updates: { phase: 'idle', installable: true }, trayAvailable: true, notificationsAvailable: true, browserUrl: null, lan: null,
    recovery: { bundles: [{ bundleId: 'fixture-plugin', packageName: 'fixture-plugin', owner: 'profile', status: 'active', action: 'uninstall' }],
      checkpoints: [{ id: 'fixture-checkpoint', created: new Date().toISOString(), fileCount: 3, totalBytes: 128 }],
      profileDirectory: '[temporary profile]', usingDefaultDirectory: true },
    checkpoint: { created: new Date().toISOString() }, logs: 'Headless UI fixture; native actions are recorded only.',
  }
  await context.exposeFunction('__nextTestState', () => structuredClone(controlState))
  const browserLinks = () => ({
    localUrl: controlState.browserUrl ? controlState.browserUrl + '?token=' + loginToken : null,
    lanUrls: controlState.browserUrl && controlState.lan?.state === 'ready'
      ? controlState.lan.addresses.map(address => `https://${address}:${controlState.lan.actualPort}/?token=${loginToken}`) : [],
  })
  await context.exposeFunction('__nextTestBrowserLinks', browserLinks)
  const permissionActions = []
  const permissionStates = { microphone: 'not-determined', screen: 'denied', accessibility: 'unknown' }
  await context.exposeFunction('__nextTestPermission', (action, permission) => {
    permissionActions.push({ action, permission })
    if (action === 'request') permissionStates[permission] = 'granted'
    const status = permissionStates[permission]
    return { permission, status, canRequest: status === 'not-determined' || status === 'unknown', canOpenSettings: true }
  })
  await context.exposeFunction('__nextTestCommand', command => {
    if (command.type === 'preferences' && rejectPreference) { rejectPreference = false; throw new Error('Fixture: preference save rejected') }
    controlCommands.push(command)
    if (command.type === 'recovery-action' && command.action === 'preview-checkpoint') {
      controlState.recovery.notice = { tone: 'success', title: '检查点已恢复', body: '配置和所需插件依赖已恢复。请点击“退出并重启”使恢复生效。' }
    }
    if (command.type === 'preferences') {
      controlState.preferences = command.preferences
      controlState.browserUrl = command.preferences.browserAccess ? streamBaseUrl + '/' : null
      controlState.lan = command.preferences.networkExposure === 'lan'
        ? { state: 'ready', actualPort: 43121, addresses: ['192.168.1.20', '10.0.0.20'], caFingerprint: 'a'.repeat(64), errorCode: null }
        : null
    }
    if (command.type === 'switch') controlState.selected = command.name
    if (command.type === 'create') controlState.profiles.push(command.name)
    if (command.type === 'features') controlState.features = command.features
  })
  await context.addInitScript(() => {
    window.desktopNext = { state: () => window.__nextTestState(), browserLinks: () => window.__nextTestBrowserLinks(), command: command => window.__nextTestCommand(command) }
    window.desktopNext.onOpenSettings = listener => {
      window.__nextTestOpenSettings = listener
      return () => { delete window.__nextTestOpenSettings }
    }
    window.desktopNext.permissions = {
      query: permission => window.__nextTestPermission('query', permission),
      request: permission => window.__nextTestPermission('request', permission),
      openSettings: permission => window.__nextTestPermission('openSettings', permission),
    }
  })
  // Serve the Desktop document without the browser Host's inline injections.
  // The published entry must request them through its Desktop boot contract.
  await context.route(streamBaseUrl + '/', route => route.fulfill({ contentType: 'text/html', body: desktopDocument }))
  // Desktop answers this contract from the running Host, not from the table captured at startup:
  // dsh 0.1.7 addresses boot bundles by revision and republishes the table whenever a plugin
  // registers, so a reload that replays the startup table requests bundles that no longer exist.
  await context.exposeFunction('__nextTestBootPayload', async () => ({ injections: await host.collectInjections(), streamBaseUrl }))
  await context.exposeFunction('__nextTestShortcutsGet', async definitions => {
    shortcutPreferences.setDefinitions(definitions)
    return shortcutPreferences.readCurrent()
  })
  await context.exposeFunction('__nextTestShortcutsEdit', (edit, revision) => shortcutPreferences.edit(edit, revision))
  await context.addInitScript(() => {
    globalThis.__NEXT_TEST_BOOT__ = { calls: 0, failures: [] }
    // dsh 0.1.7 reads the native browser transport off this carrier; the bridge comes from
    // `browserFixture`, whose init script already ran.
    const inputListeners = new Set()
    globalThis.__nextTestShortcut = input => { for (const listener of inputListeners) listener({ ...input, revision: globalThis.__nextShortcutRevision }) }
    globalThis.dshDesktop = {
      protocolVersion: 1, browser: globalThis.__nextBrowserBridge,
      keyboard: { subscribe: listener => { inputListeners.add(listener); return () => inputListeners.delete(listener) }, closeWindow: async () => {} },
      shortcuts: {
        get: async definitions => {
          const snapshot = await globalThis.__nextTestShortcutsGet(definitions)
          globalThis.__nextShortcutRevision = snapshot.revision
          return snapshot
        },
        edit: (edit, revision) => globalThis.__nextTestShortcutsEdit(edit, revision),
        subscribe: () => () => {}, recording: async () => {},
      },
    }
    globalThis.dshDesktopBoot = {
      ready: async () => { globalThis.__NEXT_TEST_BOOT__.calls++; return window.__nextTestBootPayload() },
      failed: async message => { globalThis.__NEXT_TEST_BOOT__.failures.push(message) },
    }
    const mark = () => { document.documentElement.dataset.platform = 'darwin' }
    if (document.documentElement) mark()
    else document.addEventListener('DOMContentLoaded', mark, { once: true })
  })
  page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text()) })
  page.on('response', response => { if (response.status() >= 400) diagnostics.push(`${response.status()} ${new URL(response.url()).pathname}`) })
  await page.goto(streamBaseUrl)
  const collapse = page.getByRole('button', { name: /^(收起侧边栏|Collapse sidebar)$/ })
  const reopen = page.locator('[data-sidebar-header-controls]').getByRole('button', { name: /^(打开侧边栏|Open sidebar)$/ })
  const drag = page.locator('header[data-window-drag]:has([data-conversation-header-leading])')
  // rc.1 derives every macOS drag row from an explicit `data-window-drag` mark and resets
  // native regions for inert content, so a modal is checked by the absence of any drag row.
  const assertNoDragRow = async message => {
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-window-drag]')].map(element => ({
      tag: element.tagName, cls: String(element.className), inert: element.closest('[inert]') !== null,
      region: getComputedStyle(element).getPropertyValue('-webkit-app-region'),
      width: element.getBoundingClientRect().width,
    })))
    assert.ok(rows.length > 0, message)
    for (const row of rows) {
      assert.ok(row.region !== 'drag' && (row.region === 'no-drag' || row.inert),
        `${message}: ${JSON.stringify(row)}`)
    }
  }
  const assertControlNotDraggable = async (locator, message) => {
    const state = await locator.evaluate(element => ({
      region: getComputedStyle(element).getPropertyValue('-webkit-app-region'),
      inDragRow: element.closest('[data-window-drag]') !== null,
    }))
    assert.ok(state.region !== 'drag' && (!state.inDragRow || state.region === 'no-drag'), `${message}: ${JSON.stringify(state)}`)
  }
  await collapse.waitFor({ state: 'visible' })
  assert.deepEqual(await page.evaluate(() => globalThis.__DSH_TRANSPORT__), { ownsHost: true, streamBaseUrl },
    'The official entry must execute its Desktop boot branch')
  assert.equal(await page.evaluate(() => globalThis.__NEXT_TEST_BOOT__.calls), 1)
  // rc.2 moves official Desktop onboarding into its native shell. Older Web
  // notices may still appear when a persisted profile requests them.
  const welcome = page.getByRole('button', { name: /^(继续|Continue)$/ })
  if (await welcome.isVisible()) {
    await assertNoDragRow('Modal surfaces must not expose window drag regions')
    await welcome.click()
  }
  // Dismiss the optional Web credential dialog when present.
  const later = page.getByRole('button', { name: /^(稍后配置|Configure later|添加 API Key|Add API key)$/ })
  await later.click({ timeout: 2_000 }).catch(() => {})
  await page.locator('[aria-modal=true]').waitFor({ state: 'hidden' })
  await drag.waitFor({ state: 'visible' })
  await page.evaluate(() => globalThis.__nextTestShortcut({ kind: 'keyboard', frameName: '', code: 'KeyB', control: false, alt: false, shift: false, meta: true, repeat: false }))
  await reopen.waitFor({ state: 'visible' })
  await page.evaluate(() => globalThis.__nextTestShortcut({ kind: 'keyboard', frameName: '', code: 'KeyB', control: false, alt: false, shift: false, meta: true, repeat: false }))
  await collapse.waitFor({ state: 'visible' })
  // Simulate multiple extension entries in the official footer seat and check real geometry.
  const footer = page.locator('[data-slot="sidebar.footer.action"]')
  await footer.evaluate(element => {
    for (const label of ['手机连接', '插件市场', '扩展入口']) {
      const button = document.createElement('button')
      button.dataset.nextFooterFixture = ''
      button.textContent = label
      button.style.cssText = 'width:calc(100% + 4px);margin:-2px;padding:12px;text-align:left;border-radius:12px'
      element.appendChild(button)
    }
  })
  const footerEntries = footer.locator('[data-next-footer-fixture]')
  const footerBoxes = await footerEntries.evaluateAll(elements => elements.map(element => {
    const box = element.getBoundingClientRect()
    return { x: box.x, y: box.y, width: box.width, height: box.height }
  }))
  assert.equal(footerBoxes.length, 3)
  for (let i = 1; i < footerBoxes.length; i++) {
    assert.ok(footerBoxes[i].y >= footerBoxes[i - 1].y + footerBoxes[i - 1].height)
    assert.equal(footerBoxes[i].x, footerBoxes[0].x)
    assert.equal(footerBoxes[i].width, footerBoxes[0].width)
  }
  mkdirSync(screenshots, { recursive: true })
  await page.screenshot({ path: join(screenshots, 'sidebar-footer.png'), animations: 'disabled' })
  await footerEntries.evaluateAll(elements => elements.forEach(element => element.remove()))

  const checkDrag = async () => {
    const geometry = await drag.evaluate(element => {
      const frame = document.querySelector('[data-shell-overlay]').parentElement
      const columns = getComputedStyle(frame).gridTemplateColumns.split(' ').map(Number.parseFloat)
      const box = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return { left: box.left, width: box.width, height: box.height, columns, marked: element.hasAttribute('data-window-drag'),
        region: style.getPropertyValue('-webkit-app-region') }
    })
    assert.equal(geometry.marked, true)
    assert.equal(geometry.region, 'drag')
    assert.ok(geometry.left >= geometry.columns[0], JSON.stringify(geometry))
    assert.ok(geometry.left + geometry.width <= geometry.columns[0] + geometry.columns[1] + 1, JSON.stringify(geometry))
    assert.ok(geometry.width > 300 && geometry.height >= 30, JSON.stringify(geometry))
    assert.equal(await page.locator('[data-next-window-controls]').count(), 0, 'No extra visible titlebar or overlay component')
  }
  const expand = async () => {
    await reopen.waitFor({ state: 'visible' })
    await assertControlNotDraggable(reopen, 'The collapsed-sidebar opener stays clickable')
    await reopen.click()
    await reopen.waitFor({ state: 'hidden' })
    await collapse.waitFor({ state: 'visible' })
  }
  // 0.1.7 added `settings.launcher`, and the account plugin takes that seat, which suppresses
  // the labelled `settings.trigger` fallback button. Settings then lives in the launcher menu,
  // always as its first entry, so the entry is reached positionally rather than by label.
  const openSettingsPanel = async (root = page) => {
    const labelled = root.getByRole('button', { name: /^(设置|Settings)$/ })
    if (await labelled.count() > 0) { await labelled.click(); return }
    await root.locator('[data-slot="settings.launcher"] button').first().click()
    await root.getByRole('menu').getByRole('menuitem').first().click()
  }
  // No Workspace picked yet: reuse the official header frame and both native controls.
  // 0.1.7 always mounts the persistent header and opens on a blank Session, so the frame is
  // identified by its own marker instead of the removed unbound-only empty-header marker.
  assert.equal(await drag.count(), 1)
  assert.equal(await page.locator('[data-conversation-header-leading]').count(), 1)
  await checkDrag()
  await collapse.click()
  await reopen.waitFor({ state: 'visible' })
  assert.equal(await page.locator('[data-sidebar-header-controls] button').count(), 2,
    'Conversation headers keep both official sidebar and new-session controls')
  mkdirSync(screenshots, { recursive: true })
  await page.screenshot({ path: join(screenshots, 'new-session-collapsed.png'), animations: 'disabled' })
  // A tray/shortcut request activates the official Settings trigger even with the sidebar collapsed.
  await page.evaluate(() => window.__nextTestOpenSettings('general'))
  await page.getByRole('dialog', { name: /^(设置|Settings)$/ }).waitFor()
  assert.equal(await context.pages().length, 1, 'Settings must stay inside the existing app window')
  await page.evaluate(() => window.__nextTestOpenSettings('general'))
  assert.equal(await page.getByRole('dialog', { name: /^(设置|Settings)$/ }).count(), 1)
  await page.getByRole('button', { name: /^(关闭|Close)$/ }).click()
  await expand()

  // A transparent caption belongs to the frame, not the scrolling Plugins header.
  await page.getByRole('button', { name: /^(插件|Plugins)$/ }).click()
  await page.locator('[data-plugin-panel]').waitFor({ state: 'visible' })
  const controls = page.locator('[data-next-plugin-controls]')
  assert.equal(await controls.count(), 0, 'The Desktop must not add its own plugin overview controls')
  // Bundles are managed on the official Plugins page: the two optional markets and the
  // Agents Anywhere bridge stay selectable there.
  for (const name of ['dsh-community-market', 'dshmarket', '@agents-anywhere/dsh-bridge-next']) {
    await page.locator(`[data-plugin-package="${name}"]`).waitFor()
  }
  assert.equal(await page.locator('[data-plugin-item="nonead-dsh-desktop-computer-use"]').count(), 0)
  await page.screenshot({ path: join(screenshots, 'plugins-page.png'), animations: 'disabled' })
  // Permissions stay reachable from the Desktop settings launcher.
  await page.evaluate(() => window.__nextTestOpenSettings('permissions'))
  const permissionDialog = page.getByRole('dialog', { name: /^(系统权限|System permissions)$/ })
  await permissionDialog.getByRole('group', { name: /屏幕录制|Screen recording/ }).getByText(/未授权|Not granted/).waitFor()
  assert.equal(await permissionDialog.getByRole('group').count(), 3)
  assert.ok(permissionActions.every(item => item.action === 'query'), 'Opening the dialog must never prompt for permissions')
  await assertNoDragRow('Modal surfaces must not expose window drag regions')
  await page.screenshot({ path: join(screenshots, 'plugin-permissions.png'), animations: 'disabled' })
  await permissionDialog.press('Escape')
  await permissionDialog.waitFor({ state: 'hidden' })
  await page.evaluate(() => window.__nextTestOpenSettings('permissions'))
  await permissionDialog.getByRole('group', { name: /屏幕录制|Screen recording/ }).getByText(/未授权|Not granted/).waitFor()
  await page.evaluate(() => window.__nextTestOpenSettings('permissions'))
  assert.equal(await permissionDialog.count(), 1)
  assert.equal(await context.pages().length, 1)
  assert.ok(permissionActions.every(item => item.action === 'query'))
  await permissionDialog.press('Escape')
  await permissionDialog.waitFor({ state: 'hidden' })
  // The Plugins page has no conversation header; its chrome rows are checked by checkPluginHeader below.
  const refresh = page.getByRole('button', { name: /^(刷新|Refresh)$/ })
  await assertControlNotDraggable(refresh, 'The plugin refresh control stays clickable')
  await refresh.click()
  const pluginPanel = page.locator('[data-plugin-panel]')
  const pluginHeader = page.locator('[data-plugin-bar] > header[data-window-drag]')
  const pluginScroll = page.locator('[data-plugin-body]')
  const pluginDetailTop = page.locator('[data-plugin-detail] > [data-window-drag], [data-plugin-item-detail] > [data-window-drag]')
  // rc.1 gives every chrome row an explicit `data-window-drag` mark whose own box is its
  // draggable geometry: the plugin list header lives in the sticky bar, the detail page
  // in its own top row, and both must keep the mark and computed drag region.
  const checkPluginHeader = async header => {
    const geometry = await header.evaluate(element => {
      const panel = element.closest('[data-plugin-panel]')
      const frame = document.querySelector('[data-shell-overlay]').parentElement
      const columns = getComputedStyle(frame).gridTemplateColumns.split(' ').map(Number.parseFloat)
      const box = element.getBoundingClientRect()
      const pageBox = panel.getBoundingClientRect()
      const style = getComputedStyle(element)
      return { left: box.left, top: box.top, width: box.width, height: box.height,
        pageLeft: pageBox.left, pageTop: pageBox.top, pageWidth: panel.clientWidth,
        region: style.getPropertyValue('-webkit-app-region'), marked: element.hasAttribute('data-window-drag') }
    })
    assert.equal(geometry.marked, true, JSON.stringify(geometry))
    assert.equal(geometry.region, 'drag', JSON.stringify(geometry))
    assert.ok(geometry.width > 300 && geometry.height > 0, JSON.stringify(geometry))
    assert.ok(geometry.left >= geometry.pageLeft - 1
      && geometry.left + geometry.width <= geometry.pageLeft + geometry.pageWidth + 1, JSON.stringify(geometry))
    assert.ok(geometry.top >= geometry.pageTop - 1, JSON.stringify(geometry))
    return geometry
  }
  const checkPluginReopen = async () => {
    await reopen.waitFor({ state: 'visible' })
    await page.waitForFunction(() => Number.parseFloat(getComputedStyle(document.querySelector('[data-shell-overlay]').parentElement).gridTemplateColumns) === 0)
    // dsh 0.1.7 moved the occupant out of the per-page `plugins.header.leading` seat into the
    // frame's `shell.leading` seat, which renders both controls whatever page is showing.
    assert.equal(await page.locator('[data-sidebar-header-controls] button').count(), 2,
      'Plugins reuses the frame window-chrome seat with both sidebar and new-session controls')
    const geometry = await reopen.evaluate(button => {
      const box = button.getBoundingClientRect()
      return { x: box.x, y: box.y, width: box.width, height: box.height,
        inDragRow: !!button.closest('[data-window-drag]'),
        clickable: button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)),
        region: getComputedStyle(button).getPropertyValue('-webkit-app-region') }
    })
    // 0.1.7 positions that seat itself (`.leadingSeat` at top 11px / left 88px), so the seat's own
    // offset now decides the placement instead of Desktop's `[data-plugin-sidebar-control]` rule.
    assert.equal(geometry.x, 88)
    assert.equal(geometry.y, 11)
    assert.equal(geometry.width, 28)
    assert.equal(geometry.height, 28)
    assert.equal(geometry.clickable, true)
    assert.ok(geometry.region !== 'drag' && (!geometry.inDragRow || geometry.region === 'no-drag'), JSON.stringify(geometry))
  }
  await checkPluginHeader(pluginHeader)
  const titleBox = await pluginHeader.getByRole('heading', { level: 1 }).boundingBox()
  const contentBox = await page.locator('[data-plugin-group]').first().boundingBox()
  assert.ok(Math.abs(titleBox.x - contentBox.x) < 1, 'The official plugin title stays aligned with its content')
  // The official page head pads by `--dsh-frame-top-clearance` (48px on darwin), so the
  // title keeps at least its 28px inset and clears the window drag strip.
  const frameClearance = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dsh-frame-top-clearance')) || 0)
  assert.ok(titleBox.y >= 28 + frameClearance - 1, 'The official plugin title clears the window drag strip')
  await page.setViewportSize({ width: 1800, height: 840 })
  await checkPluginHeader(pluginHeader)
  assert.ok(Math.abs((await pluginHeader.getByRole('heading', { level: 1 }).boundingBox()).x - (await page.locator('[data-plugin-group]').first().boundingBox()).x) < 1,
    'A wide window keeps the title aligned with the centered content column')
  const addPlugin = page.getByRole('button', { name: /^(添加插件|Add plugin)$/ })
  await assertControlNotDraggable(addPlugin, 'The add-plugin control stays clickable')
  await addPlugin.click()
  await page.getByRole('dialog').waitFor()
  await page.getByRole('dialog').press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 1280, height: 480 })
  const beforeScroll = await pluginHeader.boundingBox()
  await pluginScroll.evaluate(element => { element.scrollTop = 220 })
  const scrollTop = await pluginScroll.evaluate(element => element.scrollTop)
  assert.ok(scrollTop > 0)
  assert.ok(Math.abs((await pluginHeader.boundingBox()).y - beforeScroll.y) < 1,
    'The official plugin header stays pinned to the top of the scroll viewport')
  await checkPluginHeader(pluginHeader)
  // Scroll a real plugin row into the header strip and confirm it stays clickable there.
  const firstItem = page.locator('[data-plugin-item]').first()
  const firstItemY = (await firstItem.boundingBox()).y
  await pluginScroll.evaluate((element, delta) => { element.scrollTop += delta }, firstItemY - 16)
  assert.ok((await firstItem.boundingBox()).y < 52)
  await page.screenshot({ path: join(screenshots, 'plugins-scrolled.png'), animations: 'disabled' })
  await pluginScroll.evaluate(element => { element.scrollTop = 0 })
  await page.setViewportSize({ width: 1280, height: 840 })
  await page.locator('[data-plugin-item]').first().getByRole('button').first().click()
  const detailHeader = pluginDetailTop
  await detailHeader.waitFor()
  await checkPluginHeader(detailHeader)
  await collapse.click()
  await checkPluginHeader(detailHeader)
  await checkPluginReopen()
  await expand()
  await detailHeader.getByRole('button').first().click()
  await page.locator('[data-plugin-group]').first().waitFor({ state: 'visible' })
  await collapse.click()
  for (const width of [1800, 800, 1280]) {
    await page.setViewportSize({ width, height: 840 })
    await checkPluginHeader(pluginHeader)
    await checkPluginReopen()
    assert.ok(await pluginPanel.evaluate(panel => Math.abs(panel.querySelector('h1').getBoundingClientRect().x
      - panel.querySelector('[data-plugin-group]').getBoundingClientRect().x) < 1),
      'Collapsing the sidebar must not shift the official title away from its content')
    if (width === 800) await page.screenshot({ path: join(screenshots, 'plugins-collapsed-narrow.png'), animations: 'disabled' })
  }
  await addPlugin.click()
  await page.getByRole('dialog').waitFor()
  await assertNoDragRow('Modal surfaces must not expose window drag regions')
  assert.equal(await page.evaluate(() => !!document.elementFromPoint(102, 26)?.closest('[data-plugin-sidebar-control]')), false,
    'The fixed sidebar toggle must not sit above a modal')
  await page.getByRole('dialog').press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.screenshot({ path: join(screenshots, 'plugins-collapsed.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 1280, height: 480 })
  await pluginScroll.evaluate(element => { element.scrollTop = 220 })
  assert.ok(await pluginScroll.evaluate(element => element.scrollTop) > 0)
  await checkPluginReopen()
  await expand()
  await page.setViewportSize({ width: 1280, height: 840 })
  // Re-entering the homepage must retain a working sidebar action after navigation.
  await page.getByRole('button', { name: /^(新建会话|New session)$/i }).last().click()
  await collapse.click()
  await expand()
  // Selecting a real temporary Workspace mounts the normal strict-Session header.
  const emptyHeaderClass = await drag.getAttribute('class')
  await page.getByRole('button', { name: /^(选择工作区|Select workspace)$/ }).click()
  await drag.waitFor()
  assert.equal(await drag.getAttribute('class'), emptyHeaderClass,
    'The unbound and blank Session states share the exact official header frame')
  assert.equal(await drag.count(), 1)
  await checkDrag()
  await collapse.click()
  await reopen.waitFor({ state: 'visible' })
  await page.screenshot({ path: join(screenshots, 'blank-session-collapsed.png'), animations: 'disabled' })
  await expand()
  await verifySidebarBrowser(page, nativeBrowser, screenshots)

  // Other platforms retain their own native chrome; no macOS drag region leaks through.
  for (const platform of ['win32', 'linux']) {
    await page.evaluate(value => { document.documentElement.dataset.platform = value }, platform)
    const regions = await page.evaluate(() => [...document.querySelectorAll('[data-window-drag]')]
      .map(element => getComputedStyle(element).getPropertyValue('-webkit-app-region')))
    assert.ok(regions.every(region => region !== 'drag'),
      'Other platforms retain their own native chrome; no macOS drag region leaks through')
    await reopen.waitFor({ state: 'hidden' })
  }
  await page.evaluate(() => { document.documentElement.dataset.platform = 'darwin' })
  await openSettingsPanel()
  // Native shortcuts appear on every official Settings section, like the original Desktop.
  const actions = page.locator('.dshDesktopNativeActions[data-placement="settings"]')
  await actions.getByRole('button', { name: /^(打开 DSH 终端|Open DSH Terminal)$/ }).click()
  assert.equal(controlCommands.at(-1).type, 'terminal')
  const restartOptions = actions.getByRole('button', { name: /^(重启|Restart)$/ })
  await restartOptions.click()
  await actions.getByRole('menu').press('Escape')
  assert.equal(await actions.getByRole('menu').count(), 0)
  assert.equal(await restartOptions.evaluate(element => element === document.activeElement), true)
  await restartOptions.press('ArrowDown')
  await actions.getByRole('menuitem', { name: /^(重启到恢复模式|Restart in Recovery Mode)$/ }).click()
  assert.equal(controlCommands.at(-1).type, 'restart-recovery')
  await page.getByRole('button', { name: /^(桌面设置|Desktop settings)$/ }).click()
  const settings = page.locator('[data-next-desktop-settings]')
  await settings.getByRole('heading', { name: /^(Nonead DSH Desktop 设置|Nonead DSH Desktop settings)$/ }).waitFor()
  assert.equal(await settings.locator('nav').count(), 0)
  const updateSection = settings.locator('[data-next-updates]')
  await updateSection.getByRole('button', { name: /检查更新|Check for updates/ }).click()
  assert.equal(controlCommands.at(-1).type, 'check-updates')
  controlState.updates = { phase: 'downloading', version: '2.0.18-next.1', installable: true, received: 50, total: 100 }
  await updateSection.getByText(/正在下载更新 50%|Downloading update 50%/).waitFor()
  assert.equal(await updateSection.locator('progress').getAttribute('value'), '50')
  await updateSection.scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(screenshots, 'desktop-update-progress.png'), animations: 'disabled' })
  controlState.updates = { phase: 'ready', version: '2.0.18-next.1', installable: true }
  await updateSection.getByRole('button', { name: /安装并重启|Install and restart/ }).click()
  assert.equal(controlCommands.at(-1).type, 'install-update')
  controlState.updates = { phase: 'idle', installable: true }
  const setupWizard = settings.getByRole('button', { name: /^(设置向导|Setup wizard)$/ })
  await setupWizard.click()
  assert.equal(controlCommands.at(-1).type, 'restart-onboarding')
  assert.equal(await setupWizard.evaluate(button => button === button.parentElement.firstElementChild), true)
  await page.waitForFunction(() => [...document.querySelectorAll('[data-next-desktop-settings] button')].some(button => /^(设置向导|Setup wizard)$/.test(button.textContent) && !button.disabled))
  controlState.safeMode = true
  await page.waitForFunction(() => [...document.querySelectorAll('[data-next-desktop-settings] button')].some(button => /^(设置向导|Setup wizard)$/.test(button.textContent) && button.disabled))
  controlState.safeMode = false
  await page.waitForFunction(() => [...document.querySelectorAll('[data-next-desktop-settings] button')].some(button => /^(设置向导|Setup wizard)$/.test(button.textContent) && !button.disabled))
  await settings.locator('.dshDesktopSettingsGroup').filter({ has: page.getByRole('heading', { name: /^(桌面工具|Desktop tools)$/ }) }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(screenshots, 'desktop-setup-wizard-entry.png'), animations: 'disabled' })
  assert.equal(await settings.getByRole('radio', { name: /^broken/ }).getAttribute('aria-disabled'), 'true')
  assert.equal(await settings.getByRole('radio', { name: /增强模式|扩展模式|Advanced mode|Extended mode/ }).count(), 0)
  assert.equal(await settings.locator('#dsh-desktop-market-title, #dsh-desktop-aa-title').count(), 0)
  const closeToTray = settings.getByRole('switch', { name: /关闭窗口后保持后台运行|Keep running after closing the window/ })
  assert.equal(await closeToTray.isChecked(), true)
  await closeToTray.click()
  await page.waitForFunction(() => !document.querySelector('.dshDesktopSettingsGroup:last-child button')?.disabled)
  assert.ok(controlCommands.some(command => command.type === 'preferences' && !command.preferences.closeToTray))
  assert.equal(await settings.getByRole('heading', { name: /^(端口设置|Port settings)$/ }).count(), 0)
  assert.equal(await settings.getByRole('spinbutton').count(), 0)
  const notifications = settings.getByRole('switch', { name: /启用桌面通知|Enable Desktop notifications/ })
  assert.equal(await settings.getByRole('switch', { name: /后台任务|Background job/ }).count(), 0)
  const permissions = settings.getByRole('region', { name: /系统权限|System permissions/ })
  await permissions.getByRole('button', { name: /^(授权设置|Permissions)$/ }).click()
  const permissionSettings = page.getByRole('dialog', { name: /^(系统权限|System permissions)$/ })
  const microphone = permissionSettings.getByRole('group', { name: /麦克风|Microphone/ })
  await microphone.getByRole('button', { name: /请求授权|Request access/ }).waitFor()
  await page.screenshot({ path: join(screenshots, 'desktop-permissions.png'), animations: 'disabled' })
  assert.ok(permissionActions.every(item => item.action === 'query'), 'Rendering settings must never prompt for permissions')
  await microphone.getByRole('button', { name: /请求授权|Request access/ }).click()
  await microphone.getByText(/已允许|Allowed/).waitFor()
  const screen = permissionSettings.getByRole('group', { name: /屏幕录制|Screen recording/ })
  await screen.getByRole('button', { name: /打开系统设置|Open system settings/ }).click()
  assert.ok(permissionActions.some(item => item.action === 'openSettings' && item.permission === 'screen'))
  await screen.getByText(/未授权|Not granted/).waitFor()
  await permissionSettings.getByRole('button', { name: /^(关闭|Close)$/ }).click()
  await notifications.click()
  await page.waitForFunction(() => document.querySelector('[aria-labelledby="dsh-desktop-notifications-title"] [role="switch"]')?.getAttribute('aria-checked') === 'false')
  assert.equal(await settings.getByRole('switch', { name: /本轮任务完成|Current turn completed/ }).isDisabled(), true)
  assert.ok(controlCommands.some(command => command.type === 'preferences' && !command.preferences.notifications && !command.preferences.closeToTray))
  rejectPreference = true
  await closeToTray.click()
  await settings.getByText('Fixture: preference save rejected').waitFor()
  assert.equal(await closeToTray.isChecked(), false)
  controlState.platform = 'win32'
  await settings.locator('.dshDesktopSettingsMaterialField select').first().locator('option[value="transparent"]').waitFor({ state: 'detached' })
  // Windows offers no window material, so the material selector disappears entirely.
  assert.equal(await settings.locator('option[value="transparent"]').count(), 0)
  controlState.platform = 'linux'
  await actions.getByRole('button', { name: /打开 DSH 终端|Open DSH Terminal/ }).waitFor({ state: 'hidden' })
  controlState.platform = 'darwin'
  await actions.getByRole('button', { name: /打开 DSH 终端|Open DSH Terminal/ }).waitFor({ state: 'visible' })
  // Each local/LAN login link has its own row and native open/copy target.
  const webSettings = settings.locator('section[aria-labelledby="dsh-desktop-web-title"]')
  const browserAccess = webSettings.getByRole('switch', { name: /允许在浏览器中打开|Allow opening this Profile in a browser/ })
  const lanAccess = webSettings.getByRole('switch', { name: /局域网访问|Local-network access/ })
  const loginRows = webSettings.locator('.dshDesktopSettingsUrlRow')
  const exportCa = webSettings.getByRole('button', { name: /导出 CA 证书|Export CA certificate/ })
  assert.equal(await loginRows.count(), 0)
  assert.equal(await settings.getByRole('button', { name: /复制本机登录链接|Copy local login link|复制局域网登录链接|Copy LAN login link/ }).count(), 0)
  await browserAccess.click()
  await loginRows.first().waitFor()
  assert.equal(await loginRows.count(), 1)
  assert.equal(await exportCa.count(), 0)
  await lanAccess.click()
  await loginRows.nth(2).waitFor()
  assert.equal(await loginRows.count(), 3)
  for (const [index, url] of [browserLinks().localUrl, ...browserLinks().lanUrls].entries()) {
    const row = loginRows.nth(index)
    const link = row.getByRole('link')
    assert.equal(await link.textContent(), url)
    assert.equal(await link.getAttribute('href'), url)
    await row.getByRole('button', { name: /复制地址|Copy address/ }).click()
    await row.locator('button[title="已复制"], button[title="Copied"]').waitFor()
    assert.deepEqual(controlCommands.at(-1), { type: 'copy-browser-url', url })
    await link.click()
    assert.deepEqual(controlCommands.at(-1), { type: 'open-browser-url', url })
  }
  await exportCa.click()
  assert.deepEqual(controlCommands.at(-1), { type: 'export-ca' })
  await page.waitForFunction(() => !document.querySelector('.dshDesktopSettingsUrlCopy[title="已复制"], .dshDesktopSettingsUrlCopy[title="Copied"]'))
  await settings.getByRole('heading').first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(screenshots, 'desktop-settings.png'), animations: 'disabled' })
  await webSettings.evaluate(element => element.scrollIntoView({ block: 'start' }))
  await page.screenshot({ path: join(screenshots, 'desktop-access-settings.png'), animations: 'disabled' })
  await lanAccess.click()
  await loginRows.nth(1).waitFor({ state: 'hidden' })
  assert.equal(await exportCa.count(), 0)
  assert.equal(await loginRows.count(), 1)
  await browserAccess.click()
  await loginRows.first().waitFor({ state: 'hidden' })
  await settings.locator('#dsh-desktop-notifications-title').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(screenshots, 'desktop-notification-settings.png'), animations: 'disabled' })
  await settings.getByRole('radio', { name: /^work/ }).click()
  await page.waitForFunction(() => [...document.querySelectorAll('[role="radio"]')].some(el => el.textContent.startsWith('work') && el.getAttribute('aria-checked') === 'true'))
  assert.deepEqual(controlCommands.at(-1), { type: 'switch', name: 'work' })

  // Render the existing Desktop Recovery/Profile pages without a Host.
  recoveryPage = await context.newPage()
  const recoveryErrors = []
  recoveryPage.on('pageerror', error => { recoveryErrors.push(error.message); diagnostics.push('Recovery: ' + error.message) })
  recoveryPage.on('console', message => { if (message.type() === 'error') diagnostics.push('Recovery: ' + message.text()) })
  controlState.phase = 'error'; controlState.failure = 'Fixture: invalid Profile manifest <script>unsafe()</script>'
  await recoveryPage.route('http://next-recovery.test/**', async route => {
    const response = await serveWebDocument(new Request(route.request().url()), join(root, 'lib/native-ui'), false)
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) })
  })
  await recoveryPage.goto('http://next-recovery.test/?locale=zh&platform=darwin&frame=true#recovery')
  await recoveryPage.getByRole('tab', { name: '快速恢复' }).waitFor()
  assert.equal(await recoveryPage.getByText(controlState.failure, { exact: true }).textContent(), controlState.failure)
  assert.equal(await recoveryPage.locator('pre script').count(), 0)
  assert.equal(await recoveryPage.getByRole('tab').count(), 6)
  await recoveryPage.getByRole('link', { name: '退出并重启', exact: true }).click()
  assert.deepEqual(controlCommands.at(-1), { type: 'recovery-action', action: 'restart' })
  await recoveryPage.getByRole('link', { name: '进入安全模式', exact: true }).click()
  assert.equal(controlCommands.at(-1).type, 'safe-mode')
  await recoveryPage.screenshot({ path: join(screenshots, 'recovery-assistant.png'), animations: 'disabled', fullPage: true })
  await recoveryPage.getByRole('tab', { name: /插件/ }).click()
  await recoveryPage.locator('a[href*="preview-uninstall"]').click()
  assert.deepEqual(controlCommands.at(-1), { type: 'recovery-action', action: 'preview-uninstall', id: 'fixture-plugin' })
  await recoveryPage.getByRole('tab', { name: /回滚/ }).click()
  await recoveryPage.locator('a[href*="preview-checkpoint"]').click()
  assert.deepEqual(controlCommands.at(-1), { type: 'recovery-action', action: 'preview-checkpoint', id: 'fixture-checkpoint' })
  await recoveryPage.locator('[data-sonner-toast]').getByText('检查点已恢复', { exact: true }).waitFor()
  await recoveryPage.getByText('配置和所需插件依赖已恢复。请点击“退出并重启”使恢复生效。', { exact: true }).waitFor()
  await recoveryPage.getByRole('tab', { name: /数据/ }).click()
  await recoveryPage.locator('a[href*="begin-change-data-directory"]').click()
  assert.deepEqual(controlCommands.at(-1), { type: 'recovery-action', action: 'begin-change-data-directory' })
  await recoveryPage.getByRole('tab', { name: /诊断/ }).click()
  await recoveryPage.locator('a[href*="open-profile-manifest"]').click()
  assert.deepEqual(controlCommands.at(-1), { type: 'recovery-action', action: 'open-profile-manifest' })
  await recoveryPage.getByRole('link', { name: /保存诊断|导出诊断/ }).click()
  assert.equal(controlCommands.at(-1).type, 'diagnostics')
  assert.deepEqual(recoveryErrors, [])
  await recoveryPage.goto('http://next-recovery.test/?locale=zh&platform=darwin&frame=true#create-profile')
  await recoveryPage.locator('#profile-name').waitFor()
  assert.equal(await recoveryPage.locator('#profile-name').evaluate(element => element === document.activeElement), true)
  await recoveryPage.locator('#profile-name').fill('from-tray')
  await recoveryPage.getByRole('button', { name: /创建/ }).click()
  await recoveryPage.waitForFunction(() => document.querySelector('#profile-name')?.disabled === false)
  assert.deepEqual(controlCommands.slice(-3), [{ type: 'create', name: 'from-tray' }, { type: 'switch', name: 'from-tray' }, { type: 'close-controls' }])
  await recoveryPage.goto('http://next-recovery.test/?locale=zh&platform=darwin&frame=true#profiles')
  await recoveryPage.getByRole('heading', { name: '可用 Profile', exact: true }).first().waitFor()
  await recoveryPage.screenshot({ path: join(screenshots, 'profile-selector.png'), animations: 'disabled' })
  assert.deepEqual(recoveryErrors, [])
  await recoveryPage.close()
  controlState.safeMode = true
  // A reload re-runs the Desktop boot contract, which must pick up the Host's current boot table.
  await page.reload()
  await page.locator('.dshNextSafeModeNotice').waitFor({ state: 'visible' })
  assert.equal(await page.evaluate(() => globalThis.__NEXT_TEST_BOOT__.calls), 1)
  // 0.1.7 ships a default model and remembers the dismissal, so the reloaded document usually has
  // no credential step left; older cores show one again and it has to be cleared before the notice.
  await page.getByRole('button', { name: /^(稍后配置|Configure later)$/ }).click({ timeout: 2_000 }).catch(() => {})
  await page.locator('.dshNextSafeModeNotice').getByRole('button', { name: /打开恢复助手|Open recovery assistant/ }).click()
  assert.deepEqual(controlCommands.at(-1), { type: 'controls', page: 'recovery' })
  await page.locator('.dshNextSafeModeNotice').getByRole('button', { name: /关闭提示|Dismiss notice/ }).click()
  await page.locator('.dshNextSafeModeNotice').waitFor({ state: 'detached' })
  // The marker-free Web frontend must not inherit any native Settings actions.
  const webContext = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1280, height: 840 } })
  await webContext.addCookies([{ url: streamBaseUrl, name: cookie.slice(0, cookieSeparator), value: cookie.slice(cookieSeparator + 1) }])
  const webPage = await webContext.newPage()
  webPage.setDefaultTimeout(15_000)
  await webPage.goto(streamBaseUrl)
  const webWelcome = webPage.getByRole('button', { name: /^(继续|Continue)$/ })
  await webWelcome.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {})
  if (await webWelcome.isVisible()) await webWelcome.click()
  // The rc.2 Web entry can open directly when the default model is available.
  await webPage.getByRole('button', { name: /^(稍后配置|Configure later)$/ }).click({ timeout: 2_000 }).catch(() => {})
  // A Web entry without a configured model shows the getting-started dialog, which closes directly.
  const webDialog = webPage.locator('[aria-modal=true]')
  if (await webDialog.isVisible()) await webDialog.getByRole('button', { name: /^(关闭|Close)$/ }).click()
  await webPage.locator('[aria-modal=true]').waitFor({ state: 'hidden' })
  await openSettingsPanel(webPage)
  assert.equal(await webPage.locator('.dshDesktopNativeActions').count(), 0)
  assert.equal(await webPage.getByRole('button', { name: /^(桌面设置|Desktop settings)$/ }).count(), 0)
  assert.equal(await webPage.evaluate(() => window.desktopNext === undefined), true)
  assert.equal(await webPage.evaluate(() => globalThis.__DSH_TRANSPORT__?.ownsHost === true), false)
  assert.equal(await webPage.evaluate(() => window.dshDesktop === undefined), true)
  assert.equal(await webPage.locator('#dsh-desktop-sidebar-footer-styles').count(), 0)
  await webPage.getByRole('button', { name: /^(关闭|Close)$/ }).click()
  await webPage.getByRole('button', { name: /^(插件|Plugins)$/ }).click()
  await webPage.locator('[data-plugin-panel]').waitFor()
  assert.equal(await webPage.locator('[data-next-computer-use]').count(), 0,
    'Computer Use is provided by the kernel optional bundle, not by the Desktop panel')
  await verifyWebBrowserFallback(webPage)
  await webContext.close()
  assert.deepEqual(errors, [])
  assert.deepEqual(await page.evaluate(() => globalThis.__NEXT_TEST_BOOT__.failures), [])
  console.log('Next window controls passed through the official 0.2.1-alpha.5 Desktop boot branch: stacked sidebar extension entries, homepage/plugin collapse and reopen, navigation, caption geometry, clickable actions, existing-header and platform isolation, official Settings header shortcuts and keyboard navigation, grouped Desktop Settings and immediate saves, per-address login URL rows with exact open/copy targets, Profile cards and tray creation, the Host-independent recovery artifact, and native Browser toolbar, navigation, pane geometry, overlay isolation, tab lifetime and Web iframe fallback. Chromium simulates the preload contract; native Electron window movement and page loading are not tested here.')
  console.log(`Screenshots: ${screenshots}`)
} catch (error) {
  console.error(error)
  if (recoveryPage && !recoveryPage.isClosed()) {
    await recoveryPage.screenshot({ path: join(screenshots, 'recovery-failure.png') }).catch(capture => console.error(capture.message))
    console.error(await recoveryPage.locator('body').innerText())
  }
  if (page && !page.isClosed()) {
    console.error(diagnostics)
    mkdirSync(screenshots, { recursive: true })
    await page.screenshot({ path: join(screenshots, 'failure.png') }).catch(capture => console.error(capture.message))
    console.error(await page.evaluate(() => {
      const controls = document.querySelector('header[data-window-drag], [data-plugin-bar], [data-plugin-detail] > [data-window-drag]')
      const parents = []
      for (let node = controls; node && parents.length < 5; node = node.parentElement) {
        parents.push({ tag: node.tagName, class: node.className, display: getComputedStyle(node).display,
          columns: getComputedStyle(node).gridTemplateColumns, attributes: [...node.attributes].map(a => [a.name, a.value]) })
      }
      const drags = [...document.querySelectorAll('[data-window-drag]')].map(element => { const box = element.getBoundingClientRect()
        return { tag: element.tagName, cls: String(element.className), x: box.x, y: box.y, w: box.width, h: box.height } })
      return { platform: document.documentElement.dataset.platform,
        headers: document.querySelectorAll('[data-conversation-header-leading]').length,
        dialogs: document.querySelectorAll('[aria-modal=true]').length, drags, parents }
    }))
  }
  throw error
} finally {
  shortcutPreferences.dispose()
  await browser?.close()
  await host.stop()
  rmSync(home, { recursive: true, force: true })
}
