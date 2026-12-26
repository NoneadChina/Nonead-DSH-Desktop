/** Exercise the six-page Desktop onboarding in the real official frontend and Loader. */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createTempDirectory } from './temp-directory.mjs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { DesktopHostProcess } from '../lib/host-process.js'
import { NextProfiles } from '../lib/profiles.js'
import { serveWebDocument } from '../lib/web-document.js'

const RENDERER_ACCESS_HEADER = 'x-dsh-desktop-renderer'
const root = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const webRoot = dirname(require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html'))
const manifest = JSON.parse(readFileSync(join(root, '..', 'plugin', 'manifest.json'), 'utf8'))
const bundledPlugins = manifest.plugins.map(plugin => ({
  name: plugin.name, version: plugin.version, category: plugin.category, author: plugin.author,
  description: plugin.description, descriptionEn: plugin.descriptionEn,
}))
let bundledProgress
const home = createTempDirectory('official-onboarding-')
const profiles = new NextProfiles(home)
profiles.ensure('desktop')
const profileFile = join(profiles.directory('desktop'), 'package.json')
writeFileSync(join(profiles.directory('desktop'), 'cordis.patch.yml'), JSON.stringify([
  { id: 'ui-settings-account', config: { step: 'done', completion: 'skipped' } },
]), { mode: 0o600 })
const credential = randomBytes(32).toString('base64url')
const host = new DesktopHostProcess(process.execPath, root, profiles.directory('desktop'), undefined,
  { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1' }, undefined, undefined, undefined, join(root, 'lib/host.js'),
  undefined, undefined, undefined, undefined, undefined, undefined, undefined, credential)
const screenshots = join(root, '.nonead-dsh-desktop/verification')
mkdirSync(screenshots, { recursive: true })
let browser, page
let required = true, rejectRead = true, rejectSave = true
let holdInstall = false, releaseInstall, rejectInstall = false, partialInstall = false
let installRequests = 0, skippedBundled = 0
const finishes = [], errors = []
const selection = { mode: 'compatibility', macosMaterial: 'off', windowsMaterial: 'off', openBrowser: false,
  networkExposure: 'loopback', market: 'disabled',
  notifications: { enabled: true, notifyOnTurnCompletion: true, notifyOnTurnFailure: true, notifyOnJobCompletion: false, notifyOnJobFailure: false } }
const assertCleanLayout = async label => {
  const layout = await page.evaluate(() => {
    const rect = selector => {
      const element = document.querySelector(selector)
      if (element === null) return null
      const box = element.getBoundingClientRect()
      return { x: box.x, y: box.y, right: box.right, bottom: box.bottom }
    }
    return {
      horizontal: document.documentElement.scrollWidth - innerWidth,
      vertical: document.documentElement.scrollHeight - innerHeight,
      cta: rect('[data-desktop-onboarding="desktop-extension"] .cta'),
      back: rect('[data-desktop-onboarding="desktop-extension"] .back-link'),
      footer: rect('[data-desktop-onboarding="desktop-extension"] .footer'),
    }
  })
  assert.ok(layout.horizontal <= 0 && layout.vertical <= 0, `${label}: the wizard fits the viewport (${JSON.stringify(layout)})`)
  const { cta, back, footer } = layout
  if (cta !== null && back !== null) {
    const intersects = cta.x < back.right && cta.right > back.x && cta.y < back.bottom && cta.bottom > back.y
    assert.equal(intersects, false, `${label}: the primary action does not overlap Back`)
  }
  if (cta !== null && footer !== null) {
    assert.ok(cta.bottom <= footer.y - 16, `${label}: the primary action keeps clear space above the footer (${cta.bottom} vs ${footer.y})`)
  }
}
try {
  const ready = await host.start()
  const origin = new URL(ready.url).origin
  const cookie = ready.authenticationCookie, separator = cookie.indexOf('=')
  const document = await (await serveWebDocument(new Request('dsh-app://app/'), webRoot)).text()
  const browserExecutable = process.env.DSH_NONEAD_TEST_BROWSER_EXECUTABLE ?? process.env.DSH_NEXT_TEST_BROWSER_EXECUTABLE
  browser = await chromium.launch({ headless: true, ...(browserExecutable ? { executablePath: browserExecutable } : {}) })
  // Capture the review screenshots at the approved 1440 x 900 logical size.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', colorScheme: 'light' })
  await context.grantPermissions(['local-network-access'], { origin })
  await context.setExtraHTTPHeaders({ [RENDERER_ACCESS_HEADER]: credential })
  await context.addCookies([{ url: origin, name: cookie.slice(0, separator), value: cookie.slice(separator + 1) }])
  await context.route(origin + '/', route => route.fulfill({ contentType: 'text/html', body: document }))
  await context.exposeFunction('__boot', async () => ({ injections: await host.collectInjections(), streamBaseUrl: origin }))
  await context.exposeFunction('__bootFailed', message => { errors.push(message) })
  await context.exposeFunction('__readSetup', () => {
    if (rejectRead) { rejectRead = false; throw new Error('Fixture: setup state unavailable') }
    return { required, accountPending: false, edition: 'next', profile: 'desktop',
      input: { ...selection, appVersion: '3.0.9', platform: 'win32', profileName: 'desktop' } }
  })
  await context.exposeFunction('__finishSetup', async (profile, value) => {
    if (rejectSave) { rejectSave = false; throw new Error('Fixture: could not save Profile') }
    finishes.push({ profile, selection: value })
    required = false
  })
  await context.exposeFunction('__desktopState', () => ({ bundledPlugins, bundledPluginProgress: bundledProgress }))
  await context.exposeFunction('__desktopCommand', async command => {
    if (command?.type === 'onboarding-skip-bundled') { skippedBundled += 1; return }
    if (command?.type !== 'onboarding-install-bundled') throw new Error(`Fixture: unexpected desktop command ${String(command?.type)}`)
    installRequests += 1
    if (rejectInstall) { rejectInstall = false; throw new Error('Fixture: bundled install failed') }
    if (holdInstall) await new Promise(resolve => { releaseInstall = resolve })
    if (partialInstall) {
      partialInstall = false
      return {
        installed: bundledPlugins.slice(0, -1).map(plugin => plugin.name),
        failed: [{ name: bundledPlugins.at(-1).name, error: 'Fixture: plugin install failed' }],
      }
    }
    return { installed: bundledPlugins.map(plugin => plugin.name), failed: [] }
  })
  await context.addInitScript(() => {
    globalThis.dshDesktop = { protocolVersion: 1 }
    globalThis.dshDesktopBoot = { ready: () => globalThis.__boot(), failed: message => globalThis.__bootFailed(message) }
    globalThis.dshDesktopSetup = { read: () => globalThis.__readSetup(), finish: (profile, value) => globalThis.__finishSetup(profile, value), dismissAccount: () => Promise.resolve() }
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
  const capture = async name => {
    await settleAnimations()
    await assertCleanLayout(name)
    await page.screenshot({ path: join(screenshots, name) })
  }
  const open = async () => {
    await page.goto(origin)
    await surface.locator('[data-page]').waitFor()
  }
  const waitPage = n => surface.locator(`[data-page="${n}"]`).waitFor()
  const next = async target => {
    await surface.locator('.cta').click()
    await waitPage(target)
  }
  const waitVisible = (locator, label) => locator.waitFor({ state: 'visible', timeout: 8_000 }).catch(error => {
    throw new Error(`${label} did not become visible: ${error.message}`)
  })
  await page.goto(origin)
  await surface.getByRole('alert').filter({ hasText: 'setup state unavailable' }).waitFor()
  await surface.getByRole('button', { name: /^(重试|Retry)$/ }).first().click()
  await waitPage(0)
  await settleAnimations()

  // 01 — Welcome, including the requested company attribution. No way to skip.
  assert.match(await surface.locator('h1').innerText(), /欢迎使用[\s\S]*Nonead DSH Desktop/)
  assert.equal((await surface.locator('.hero-company').innerText()).trim(), '苏州拓德机器人科技有限公司')
  assert.equal(await surface.locator('.hero-company').isVisible(), true)
  assert.match(await surface.locator('.cta').innerText(), /开始设置/)
  assert.match(await surface.locator('.cta-meta').innerText(), /约5分钟，如果跳过预装插件 约 1分钟/)
  assert.equal(await surface.locator('.skip-btn').count(), 0, 'Welcome has no Skip action')
  assert.equal(await surface.locator('.footer').count(), 0, 'Welcome keeps the footer clear')
  assert.equal(await surface.locator('[role="switch"]').count(), 0, 'Welcome has no switches')
  await capture('onboarding-official-welcome.png')
  await next(1)

  // 02 — Plugin market: introduction only, Back available, no Skip.
  assert.match(await surface.locator('h1').innerText(), /需要的能力[\s\S]*一键装进工作台/)
  assert.equal(await surface.locator('.skip-btn').count(), 0, 'Plugin market has no Skip action')
  assert.equal(await surface.locator('.back-link').count(), 1, 'Plugin market has Back')
  assert.equal(await surface.locator('[role="switch"]').count(), 0, 'Plugin market has no switches')
  assert.match(await surface.locator('.top-count').innerText(), /02 \/ 06/)
  await capture('onboarding-official-market.png')
  await next(2)

  // 03 — Computer use: three capabilities, no switches, no Skip.
  assert.match(await surface.locator('h1').innerText(), /把重复操作[\s\S]*交给 AI 完成/)
  assert.equal(await surface.locator('.skip-btn').count(), 0, 'Computer use has no Skip action')
  assert.equal(await surface.locator('.back-link').count(), 1, 'Computer use has Back')
  assert.equal(await surface.locator('[role="switch"]').count(), 0, 'Computer use is informational')
  assert.deepEqual(await surface.locator('.ability strong').allInnerTexts(), ['看懂屏幕', '操作应用', '由你掌控'])
  assert.equal(await surface.locator('.pointer-wrap').count(), 1, 'Computer use keeps its clicking illustration')
  await capture('onboarding-official-computer-use.png')
  await surface.locator('.back-link').click(); await waitPage(1)
  await next(2)
  await next(3)

  // 04 — Bundled plugins: real manifest counts, Skip only here with the adjacent hint.
  assert.match(await surface.locator('h1').innerText(), /开箱即用[\s\S]*常用能力已备好/)
  assert.equal(await surface.locator('.skip-btn').count(), 1, 'Bundled plugins is the only page with Skip')
  assert.match(await surface.locator('.bundle-badge').innerText(), /随安装包内置/)
  assert.match(await surface.locator('.copy .eyebrow').innerText(), new RegExp(String(bundledPlugins.length)))
  assert.equal(await surface.locator('.categories .cat').count(), 8, 'Seven categories plus the one-click callout')
  assert.equal(await surface.locator('.cat.callout').count(), 1)
  assert.match(await surface.locator('.cta').innerText(), /安装预装插件/)
  const hint = surface.locator('.skip-hint'), skip = surface.locator('.skip-btn')
  assert.match(await hint.innerText(), /如果你自己能在插件市场安装需要的插件，或此次是升级安装、不需要改动已安装的插件，请点击/)
  const hintBox = await hint.boundingBox(), skipBox = await skip.boundingBox()
  assert.ok(hintBox && skipBox && hintBox.x + hintBox.width <= skipBox.x + 1, 'The hint sits immediately beside the Skip button')
  assert.ok(hintBox.y >= 0 && hintBox.y + hintBox.height <= 900 && skipBox.y >= 0 && skipBox.y + skipBox.height <= 900, 'Hint and Skip stay on screen')
  await capture('onboarding-official-bundled.png')

  // A partially failed install settles on this page with Continue, an in-view alert and no second install action.
  partialInstall = true
  await surface.locator('.cta').click()
  const partialError = surface.getByRole('alert').filter({ hasText: '部分预装插件未安装' })
  await waitVisible(partialError, 'partial install alert')
  assert.ok((await partialError.innerText()).includes(bundledPlugins.at(-1).name))
  await waitPage(3)
  assert.match(await surface.locator('.cta').innerText(), /下一步|继续下一步/)
  assert.equal(installRequests, 1)
  assert.equal(await surface.getByRole('button', { name: '安装预装插件' }).count(), 0)
  await assertCleanLayout('partial failure')
  await settleAnimations()
  await page.screenshot({ path: join(screenshots, 'onboarding-official-bundled-partial.png') })
  await next(4)

  // 05 — Remote control: off by default, wired to the real Agent Bridge host bundle, and no Skip.
  assert.match(await surface.locator('h1').innerText(), /离开电脑[\s\S]*也能继续/)
  assert.equal(await surface.locator('.skip-btn').count(), 0, 'Remote control has no Skip action')
  assert.equal(await surface.locator('.back-link').count(), 1)
  assert.match(await surface.locator('.top-count').innerText(), /05 \/ 06/)
  assert.equal(await surface.locator('.version-notice').isVisible(), true)
  assert.match(await surface.locator('.version-notice').innerText(), /Agents Anywhere 3\.0\.0/)
  const remoteSwitch = surface.locator('.switch-demo')
  await waitVisible(remoteSwitch, 'remote control switch')
  await page.waitForFunction(() => {
    const button = document.querySelector('[data-desktop-onboarding="desktop-extension"] .switch-demo')
    return button instanceof HTMLButtonElement && !button.disabled
  })
  assert.equal(await remoteSwitch.getAttribute('aria-checked'), 'false', 'Remote control starts off')
  assert.match(await surface.locator('.remote-state').innerText(), /默认关闭/)
  await capture('onboarding-official-remote-off.png')
  const profileHasBridge = () => readFileSync(profileFile, 'utf8').includes('@agents-anywhere/dsh-agent-bridge')
  assert.equal(profileHasBridge(), false, 'A fresh Profile does not pre-enable Agent Bridge')
  await remoteSwitch.click()
  await page.waitForFunction(() => document.querySelector('[data-desktop-onboarding="desktop-extension"] .switch-demo')?.getAttribute('aria-checked') === 'true')
  assert.match(await surface.locator('.remote-state').innerText(), /已启用/)
  assert.equal(profileHasBridge(), true, 'Turning remote control on persists Agent Bridge in the Profile bundle list')
  await capture('onboarding-official-remote-on.png')
  await remoteSwitch.click()
  await page.waitForFunction(() => document.querySelector('[data-desktop-onboarding="desktop-extension"] .switch-demo')?.getAttribute('aria-checked') === 'false')
  assert.match(await surface.locator('.remote-state').innerText(), /默认关闭/)
  assert.equal(profileHasBridge(), false, 'Turning remote control off disables Agent Bridge in the Profile bundle list')
  await next(5)

  // 06 — Recovery: final page, Back only, no Skip.
  assert.match(await surface.locator('h1').innerText(), /遇到问题[\s\S]*也有从容的退路/)
  assert.equal(await surface.locator('.skip-btn').count(), 0, 'Recovery has no Skip action')
  assert.equal(await surface.locator('.back-link').count(), 1)
  assert.match(await surface.locator('.cta').innerText(), /完成并开始/)
  assert.match(await surface.locator('.top-count').innerText(), /06 \/ 06/)
  assert.equal(await surface.locator('.recovery-step').count(), 3)
  await capture('onboarding-official-recovery.png')

  // Back through Remote to Bundled: returning does not reinstall; Skip advances without finishing.
  await surface.locator('.back-link').click(); await waitPage(4)
  await surface.locator('.back-link').click(); await waitPage(3)
  assert.match(await surface.locator('.cta').innerText(), /下一步|继续下一步/)
  assert.equal(installRequests, 1)
  await surface.locator('.skip-btn').click(); await waitPage(4)
  await page.waitForTimeout(250)
  assert.equal(skippedBundled, 1, 'Skip advances to Remote and cancels a pending bundled install')
  assert.equal(finishes.length, 0, 'Skipping a page does not finish onboarding')
  await next(5)

  // Completion retries a rejected save in place.
  await surface.locator('.cta').click()
  await waitVisible(surface.getByRole('alert').filter({ hasText: 'could not save Profile' }), 'save failure alert')
  await waitPage(5)
  await surface.locator('.cta').click()
  await surface.waitFor({ state: 'hidden' })
  assert.equal(finishes.length, 1)
  assert.deepEqual(finishes[0], { profile: 'desktop', selection })
  assert.deepEqual(errors, [])

  // Re-open for the remaining install states on a fresh mount.
  required = true
  await open()
  for (const target of [1, 2, 3]) await next(target)
  rejectInstall = true
  const beforeReject = installRequests
  await surface.locator('.cta').click()
  await waitVisible(surface.getByRole('alert').filter({ hasText: 'bundled install failed' }), 'install failure alert')
  await waitPage(3)
  assert.match(await surface.locator('.cta').innerText(), /下一步|继续下一步/)
  assert.equal(installRequests, beforeReject + 1)
  await settleAnimations()
  await page.screenshot({ path: join(screenshots, 'onboarding-official-bundled-error.png') })
  await next(4)
  assert.equal(installRequests, beforeReject + 1, 'Continue after an error does not retry the install')

  required = true
  await open()
  for (const target of [1, 2, 3]) await next(target)
  const beforeSuccess = installRequests
  bundledProgress = { done: 3, total: bundledPlugins.length, current: bundledPlugins[2].name }
  holdInstall = true
  await surface.locator('.cta').click()
  const panel = surface.locator('.install-panel')
  await waitVisible(panel, 'in-page install progress')
  await page.waitForFunction(expected => document.querySelector('[data-desktop-onboarding="desktop-extension"] .install-count')?.textContent?.trim() === expected,
    `3/${bundledPlugins.length}`, { timeout: 8_000 })
  assert.equal((await surface.locator('.install-name').innerText()).trim(), bundledPlugins[2].name)
  assert.equal((await surface.locator('.install-count').innerText()).trim(), `3/${bundledPlugins.length}`)
  assert.equal(await surface.locator('.install-panel .install-desc').isVisible(), true)
  await settleAnimations()
  await page.screenshot({ path: join(screenshots, 'onboarding-official-bundled-installing.png') })
  holdInstall = false
  releaseInstall?.()
  await waitPage(4)
  assert.equal(installRequests, beforeSuccess + 1)
  bundledProgress = undefined

  // A smaller window keeps the whole wizard in view without document scrolling.
  await page.setViewportSize({ width: 1024, height: 720 })
  await page.waitForTimeout(100)
  await waitPage(4)
  await settleAnimations()
  await assertCleanLayout('1024 x 720')
  await page.screenshot({ path: join(screenshots, 'onboarding-official-remote-small.png') })
  assert.equal(errors.length, 0)
  console.log('Onboarding redesign passed inside the official surface: six pages, company attribution, Skip only on Bundled and beside its hint, default-off Agent Bridge wiring that persists on/off, partial and rejected installs, in-page progress, completion retry and no repeat.')
} catch (error) {
  console.error(errors)
  if (page) {
    console.error(await page.locator('body').innerText())
    await page.screenshot({ path: join(screenshots, 'onboarding-redesign-failure.png') }).catch(() => {})
  }
  throw error
} finally {
  await browser?.close()
  await host.stop()
  rmSync(home, { recursive: true, force: true })
}
