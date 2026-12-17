/** Exercise Desktop continuation in the actual official frontend and Loader, in a temporary home. */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { DesktopHostProcess } from '../lib/host-process.js'
import { NextProfiles } from '../lib/profiles.js'
import { serveWebDocument } from '../lib/web-document.js'

// Renderer capability header. `lib/desktop-browser-access.js` is emitted under a content-hashed
// name, so the contract value is mirrored here instead of imported (`src/desktop-contract.ts`).
const RENDERER_ACCESS_HEADER = 'x-dsh-desktop-renderer'

const root = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const webRoot = dirname(require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html'))
const bundledPluginManifest = JSON.parse(readFileSync(join(root, '..', 'plugin', 'manifest.json'), 'utf8'))
const bundledPlugins = bundledPluginManifest.plugins.map(plugin => ({
  name: plugin.name, version: plugin.version, category: plugin.category, author: plugin.author,
  description: plugin.description, descriptionEn: plugin.descriptionEn,
}))
const bundledCategories = new Set(bundledPlugins.map(plugin => plugin.category))
let bundledProgress
const home = mkdtempSync(join(tmpdir(), 'dsh-official-onboarding-'))
const profiles = new NextProfiles(home)
profiles.ensure('desktop')
// Exercise both fresh official progress and an already completed official flow.
// Desktop eligibility must not depend on either condition.
const officialPending = process.argv.includes('--official-pending')
writeFileSync(join(profiles.directory('desktop'), 'cordis.patch.yml'), JSON.stringify([
  { id: 'ui-settings-account', config: { step: officialPending ? 'welcome' : 'done', completion: officialPending ? null : 'skipped' } },
]), { mode: 0o600 })
// The Host reads its renderer credential from the private stdin pipe and gates ordinary browser
// traffic with it, so this harness mints one and hands it over exactly like the app does.
const credential = randomBytes(32).toString('base64url')
const host = new DesktopHostProcess(process.execPath, root, profiles.directory('desktop'), undefined,
  { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1' }, undefined, undefined, undefined, join(root, 'lib/host.js'),
  undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, credential)
const screenshots = join(root, '.nonead-dsh-desktop/verification')
mkdirSync(screenshots, { recursive: true })
let browser, page
let required = true, accountPending = false, rejectDismiss = true, rejectSave = false, rejectRead = true
let holdInstall = false, releaseInstall, rejectInstall = false, installRequests = 0, skippedBundled = 0
const finishes = [], errors = []
const selection = { mode: 'compatibility', macosMaterial: 'off', windowsMaterial: 'off', openBrowser: false,
  networkExposure: 'loopback', market: 'disabled',
  notifications: { enabled: true, notifyOnTurnCompletion: true, notifyOnTurnFailure: true, notifyOnJobCompletion: false, notifyOnJobFailure: false } }
try {
  const ready = await host.start()
  const origin = new URL(ready.url).origin
  const cookie = ready.authenticationCookie, separator = cookie.indexOf('=')
  const document = await (await serveWebDocument(new Request('dsh-app://app/'), webRoot)).text()
  const browserChannel = process.env.DSH_NONEAD_TEST_BROWSER_CHANNEL ?? process.env.DSH_NEXT_TEST_BROWSER_CHANNEL
  browser = await chromium.launch({ headless: true, ...(browserChannel ? { channel: browserChannel } : {}) })
  const context = await browser.newContext({ viewport: { width: 1040, height: 720 }, locale: 'zh-CN', colorScheme: 'dark' })
  await context.grantPermissions(['local-network-access'], { origin })
  // Ordinary browser traffic is denied by the Host's browser-access gate, exactly as in the app;
  // the Electron renderer reaches the Host because its session attaches this capability header.
  await context.setExtraHTTPHeaders({ [RENDERER_ACCESS_HEADER]: credential })
  await context.addCookies([{ url: origin, name: cookie.slice(0, separator), value: cookie.slice(separator + 1) }])
  await context.route(origin + '/', route => route.fulfill({ contentType: 'text/html', body: document }))
  await context.exposeFunction('__boot', async () => ({ injections: await host.collectInjections(), streamBaseUrl: origin }))
  await context.exposeFunction('__bootFailed', message => { errors.push(message) })
  await context.exposeFunction('__readSetup', () => {
    if (rejectRead) { rejectRead = false; throw new Error('Fixture: setup state unavailable') }
    return { required, accountPending, edition: 'next', profile: 'desktop',
      input: { ...selection, appVersion: '2.0.14-next', platform: 'darwin', profileName: 'desktop' } }
  })
  await context.exposeFunction('__finishSetup', async (profile, value) => {
    if (rejectSave) { rejectSave = false; throw new Error('Fixture: could not save Profile') }
    finishes.push({ profile, selection: value })
    required = false; accountPending = value !== undefined
  })
  await context.exposeFunction('__desktopState', () => ({ bundledPlugins, bundledPluginProgress: bundledProgress }))
  await context.exposeFunction('__desktopCommand', async command => {
    if (command?.type === 'onboarding-skip-bundled') { skippedBundled += 1; return }
    if (command?.type !== 'onboarding-install-bundled') throw new Error(`Fixture: unexpected desktop command ${String(command?.type)}`)
    installRequests += 1
    if (rejectInstall) { rejectInstall = false; throw new Error('Fixture: bundled install failed') }
    if (holdInstall) await new Promise(resolve => { releaseInstall = resolve })
    return { installed: bundledPlugins.map(plugin => plugin.name), failed: [] }
  })
  await context.exposeFunction('__dismissAccount', profile => {
    assert.equal(profile, 'desktop')
    if (rejectDismiss) { rejectDismiss = false; throw new Error('Fixture: account choice save failed') }
    accountPending = false
  })
  await context.addInitScript(() => {
    globalThis.dshDesktop = { protocolVersion: 1 }
    globalThis.dshDesktopBoot = { ready: () => globalThis.__boot(), failed: message => globalThis.__bootFailed(message) }
    globalThis.dshDesktopSetup = { read: () => globalThis.__readSetup(), finish: (profile, value) => globalThis.__finishSetup(profile, value), dismissAccount: profile => globalThis.__dismissAccount(profile) }
    globalThis.desktopNext = { state: () => globalThis.__desktopState(), command: command => globalThis.__desktopCommand(command) }
  })
  page = await context.newPage(); page.setDefaultTimeout(20_000)
  page.on('pageerror', error => errors.push(error.stack ?? error.message))
  const surface = page.locator('[data-desktop-onboarding="desktop-extension"]')
  const settleAnimations = () => page.evaluate(async () => {
    await Promise.race([
      Promise.all(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map(animation => animation.finished.catch(() => {}))),
      new Promise(resolve => setTimeout(resolve, 2_000)),
    ])
  })
  const captureAccount = async name => {
    await settleAnimations()
    await page.screenshot({ path: join(screenshots, name) })
  }
  const navigate = async (name, delta) => {
    const current = Number(await surface.locator('[data-page]').getAttribute('data-page'))
    const target = String(current + delta)
    // A dialog that is still closing can swallow the first click, so confirm the wizard actually
    // moved to the target page instead of trusting a transient render of it.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      // A dialog that is still animating out leaves `pointer-events: none` on the body, so the
      // click lands nowhere. Wait for the exit to finish before pressing.
      await page.waitForFunction(() => getComputedStyle(document.body).pointerEvents !== 'none', undefined, { timeout: 5_000 }).catch(() => {})
      await surface.getByRole('button', { name }).click()
      const moved = await page.waitForFunction(expected =>
        document.querySelector('[data-desktop-onboarding="desktop-extension"] [data-page]')?.getAttribute('data-page') === expected,
      target, { timeout: 5_000 }).then(() => true, () => false)
      if (moved) return
    }
    await surface.locator(`[data-page="${target}"]`).waitFor()
  }
  const next = () => navigate(/^(下一步|Continue)$/, 1)
  // The final page animates its footer in, so a role-based click can time out on a button that the
  // DOM already exposes (hidden elements are skipped by role queries). Press it through the DOM.
  const press = async (labels, timeout = 20_000) => {
    const deadline = Date.now() + timeout
    while (Date.now() < deadline) {
      const clicked = await page.evaluate(names => {
        const scope = document.querySelector('[data-desktop-onboarding="desktop-extension"]')
        const button = [...(scope?.querySelectorAll('button') ?? [])]
          .find(item => names.includes((item.textContent ?? '').trim()))
        if (!button || button.disabled) return false
        button.click()
        return true
      }, labels)
      if (clicked) return
      await page.waitForTimeout(200)
    }
    const observed = await page.evaluate(() => ({
      surfaces: document.querySelectorAll('[data-desktop-onboarding="desktop-extension"]').length,
      page: document.querySelector('[data-desktop-onboarding="desktop-extension"] [data-page]')?.getAttribute('data-page'),
      buttons: [...document.querySelectorAll('[data-desktop-onboarding="desktop-extension"] button')].map(item => (item.textContent ?? '').trim()),
      alerts: [...document.querySelectorAll('[data-desktop-onboarding="desktop-extension"] [role="alert"]')].map(item => (item.textContent ?? '').trim()),
    }))
    throw new Error(`verify-onboarding: none of ${labels.join('/')} is available (${JSON.stringify(observed)})`)
  }
  const finish = () => press(['完成并开始', 'Finish and start'])
  const skip = () => press(['跳过', 'Skip'])
  const back = () => navigate(/^(上一步|Back)$/, -1)
  const open = async () => {
    await page.goto(origin); await surface.waitFor()
    // Activate native macOS CSS after the browser-only Host boot (which has no
    // native shortcut service). Click tests alone do not cover app drag regions.
    await page.evaluate(() => { document.documentElement.dataset.platform = 'darwin' })
  }
  await open()
  await surface.getByRole('alert').filter({ hasText: 'setup state unavailable' }).waitFor()
  await surface.getByRole('button', { name: /^(重试|Retry)$/ }).first().click()
  await surface.locator('[data-page="0"]').waitFor()
  assert.notEqual(await surface.evaluate(element => getComputedStyle(element).getPropertyValue('--spacing').trim()), '')
  assert.match(await surface.locator('h1').innerText(), /Nonead DSH Desktop/)
  assert.equal(await page.locator('#root').evaluate(element => element.inert), true)
  await page.screenshot({ path: join(screenshots, 'onboarding-official-welcome.png') })
  await next()
  const backBounds = await surface.getByRole('button', { name: /^(上一步|Back)$/ }).boundingBox()
  const progressBounds = await surface.locator('.next-onboarding-progress').boundingBox()
  const mainBounds = await surface.locator('main').boundingBox()
  assert.ok(progressBounds.y >= 36 && progressBounds.y + progressBounds.height <= mainBounds.y, 'Progress belongs above the content, clear of traffic lights')
  assert.ok(backBounds.y >= mainBounds.y + mainBounds.height, 'Official Back navigation belongs below the content')
  await surface.locator('[data-page="1"]').waitFor()
  assert.match(await surface.locator('h1').innerText(), /用插件/)
  assert.match(await surface.locator('.next-onboarding-market-title').innerText(), /插件市场 · 逛一逛，点一下，装好。/)
  assert.equal(await surface.locator('[role="switch"], [role="radio"]').count(), 0, 'The market page is an introduction with no choices')
  await page.screenshot({ path: join(screenshots, 'onboarding-official-market-macos.png') })
  await next()
  await surface.locator('[data-page="2"]').waitFor()
  assert.match(await surface.locator('h1').innerText(), /离开电脑/)
  assert.equal(await surface.locator('figure.next-onboarding-devices img').count(), 2, 'The remote connection page keeps its device artwork')
  assert.equal(await surface.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0)), true)
  const remoteSwitch = surface.getByRole('switch')
  assert.equal(await remoteSwitch.count(), 1)
  assert.equal(await remoteSwitch.getAttribute('aria-checked'), 'false', 'Remote control is off by default')
  await remoteSwitch.click()
  await surface.waitForFunction(() => document.querySelector('[data-desktop-onboarding="desktop-extension"] [role="switch"]')?.getAttribute('aria-checked') === 'true')
  await back()
  await surface.locator('[data-page="1"]').waitFor()
  await next(); await next()
  await surface.locator('[data-page="3"]').waitFor()
  assert.match(await surface.locator('h1').innerText(), /让 AI/)
  assert.equal(await surface.locator('[role="switch"]').count(), 0, 'The Computer Use page is an introduction with no switch')
  assert.equal(await surface.locator('.next-onboarding-computer-list li').count(), 3, 'The Computer Use page lists the three kernel capabilities')
  assert.equal(await surface.locator('figure.next-onboarding-computer').count(), 1, 'The Computer Use page keeps its illustration')
  await page.screenshot({ path: join(screenshots, 'onboarding-official-computer-use.png') })
  await next()
  await surface.locator('[data-page="4"]').waitFor()
  assert.match(await surface.locator('h1').innerText(), /这些插件/)
  assert.equal(await surface.locator('.next-onboarding-recovery-title small').innerText(), String(bundledPlugins.length), 'The bundled page carries the shipped plugin count')
  assert.equal(await surface.locator('.next-onboarding-categories li').count(), bundledCategories.size, 'The bundled page lists the categories actually shipped')
  assert.match(await surface.locator('.next-onboarding-categories').innerText(), /7/, 'The workspace category count comes from the manifest')
  await settleAnimations()
  await page.screenshot({ path: join(screenshots, 'onboarding-official-bundled.png') })
  rejectInstall = true
  await press(['安装插件', 'Install plugins'])
  await surface.getByRole('alert').filter({ hasText: 'bundled install failed' }).waitFor()
  assert.equal(await surface.locator('[data-page]').getAttribute('data-page'), '4', 'A failed bundled install stays on the bundled page')
  bundledProgress = { done: 3, total: bundledPlugins.length, current: bundledPlugins[2].name }
  holdInstall = true
  await press(['安装插件', 'Install plugins'])
  await surface.locator('.next-onboarding-installing').waitFor()
  await surface.locator('.next-onboarding-installing-name').filter({ hasText: bundledPlugins[2].name }).waitFor()
  assert.equal(await surface.locator('.next-onboarding-installing-count').innerText(), `3/${bundledPlugins.length}`)
  await page.screenshot({ path: join(screenshots, 'onboarding-official-installing.png') })
  holdInstall = false
  releaseInstall?.()
  await surface.locator('[data-page="5"]').waitFor()
  assert.equal(installRequests, 2, 'A failed bundled install can be retried')
  assert.match(await surface.locator('h1').innerText(), /遇到问题/)
  await settleAnimations()
  await page.screenshot({ path: join(screenshots, 'onboarding-official-recovery.png') })
  rejectSave = true
  await finish()
  await surface.getByRole('alert').filter({ hasText: 'could not save Profile' }).waitFor()
  await finish()
  await surface.waitFor({ state: 'hidden' })
  assert.equal(finishes.length, 1)
  assert.deepEqual(finishes[0], { profile: 'desktop', selection: { ...selection, aaEnabled: true } })
  // The native app restarts after saving. No authorization should start in the old renderer.
  await page.reload()
  await surface.getByRole('heading', { name: '桌面设置已完成' }).waitFor()
  await captureAccount('onboarding-official-account-choice.png')
  await surface.getByRole('button', { name: '访问 NONEAD', exact: true }).click()
  assert.equal(await surface.count(), 1)
  await surface.getByRole('button', { name: '暂时跳过', exact: true }).click()
  await surface.getByRole('alert').filter({ hasText: 'account choice save failed' }).waitFor()
  await surface.getByRole('button', { name: '重试', exact: true }).click()
  await surface.getByRole('button', { name: '暂时跳过', exact: true }).click()
  await surface.waitFor({ state: 'hidden' })
  assert.equal(await surface.count(), 0)
  assert.equal(accountPending, false)
  await page.reload()
  await page.getByRole('button', { name: /^(插件|Plugins)$/ }).waitFor()
  assert.equal(await surface.count(), 0)
  accountPending = true
  await page.reload()
  await surface.getByRole('button', { name: '暂时跳过', exact: true }).click()
  await surface.waitFor({ state: 'hidden' })
  assert.equal(accountPending, false)
  await page.waitForFunction(() => document.getElementById('root')?.inert === false)
  const installRequestsBeforeSkip = installRequests
  required = true
  await open()
  for (let step = 0; step < 4; step += 1) await next()
  await surface.locator('[data-page="4"]').waitFor()
  await skip()
  await surface.locator('[data-page="5"]').waitFor()
  assert.match(await surface.locator('h1').innerText(), /遇到问题/)
  assert.equal(installRequests, installRequestsBeforeSkip, 'Skipping the bundled page must not install plugins')
  assert.equal(finishes.length, 1, 'Skipping a wizard page does not finish onboarding')
  await page.waitForTimeout(300)
  assert.equal(skippedBundled, 1, 'Skipping the bundled page tells the host to cancel a pending install')
  await skip()
  await surface.waitFor({ state: 'hidden' })
  assert.equal(finishes.at(-1).selection, undefined)
  required = true
  await open(); await next()
  await page.setViewportSize({ width: 680, height: 560 })
  const headingBounds = await surface.locator('h1').boundingBox()
  const footerBounds = await surface.locator('footer').boundingBox()
  assert.ok(headingBounds.y >= 0 && footerBounds.y + footerBounds.height <= 560)
  assert.equal(await surface.locator('h1').evaluate(heading => heading === document.activeElement), true)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await page.screenshot({ path: join(screenshots, 'onboarding-official-next-small.png') })
  await next(); await skip()
  await surface.waitFor({ state: 'hidden' })
  assert.equal(finishes.at(-1).selection, undefined)
  assert.equal(skippedBundled, 1)
  assert.deepEqual(errors, [])
  console.log(`Original Next onboarding passed inside the official surface: independent native eligibility, official progress ${officialPending ? 'unfinished' : 'completed'}, state-read and save retries, six pages, bundled plugin categories, in-page install progress, install retry, recovery after install, bundled skip without install, remote control switch defaulting off and saved on finish, artwork, back navigation, completion, inert cleanup, and no repeat.`)
} catch (error) {
  console.error(errors)
  if (page) { console.error(await page.locator('body').innerText()); await page.screenshot({ path: join(screenshots, 'onboarding-failure.png') }).catch(() => {}) }
  throw error
} finally {
  await browser?.close()
  await host.stop()
  rmSync(home, { recursive: true, force: true })
}
