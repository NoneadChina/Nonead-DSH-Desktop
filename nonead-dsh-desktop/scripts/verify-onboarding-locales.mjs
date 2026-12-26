/** Check every onboarding page in every Desktop locale inside the real official frontend and Host. */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createTempDirectory } from './temp-directory.mjs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const RENDERER_ACCESS_HEADER = 'x-dsh-desktop-renderer'
const root = fileURLToPath(new URL('..', import.meta.url))
if (!existsSync(join(root, 'lib', 'host-process.js'))) {
  throw new Error('verify:onboarding:locales needs lib/ — run `yarn build` first (the check chain builds before this script).')
}
const { DesktopHostProcess } = await import('../lib/host-process.js')
const { NextProfiles } = await import('../lib/profiles.js')
const { serveWebDocument } = await import('../lib/web-document.js')
const require = createRequire(import.meta.url)
const webRoot = dirname(require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html'))
const manifest = JSON.parse(readFileSync(join(root, '..', 'plugin', 'manifest.json'), 'utf8'))
const bundledPlugins = manifest.plugins.map(plugin => ({
  name: plugin.name, version: plugin.version, category: plugin.category, author: plugin.author,
  description: plugin.description, descriptionEn: plugin.descriptionEn,
}))
const home = createTempDirectory('onboarding-locales-')
const shotDir = process.env.DSH_NONEAD_ONBOARDING_SHOTS
if (shotDir) mkdirSync(shotDir, { recursive: true })
const profiles = new NextProfiles(home)
profiles.ensure('desktop')
const credential = randomBytes(32).toString('base64url')
const host = new DesktopHostProcess(process.execPath, root, profiles.directory('desktop'), undefined,
  { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1' }, undefined, undefined, undefined, join(root, 'lib/host.js'),
  undefined, undefined, undefined, undefined, undefined, undefined, undefined, credential)
const locales = [
  ['zh', 'zh-CN'], ['en', 'en-US'], ['ja', 'ja-JP'], ['es', 'es-ES'],
  ['fr', 'fr-FR'], ['de', 'de-DE'], ['ru', 'ru-RU'], ['pt', 'pt-BR'],
]
let browser
const errors = []
const measure = async page => page.evaluate(() => {
  const rect = selector => {
    const element = document.querySelector(selector)
    if (element === null) return null
    const box = element.getBoundingClientRect()
    return { x: +box.x.toFixed(1), y: +box.y.toFixed(1), right: +box.right.toFixed(1), bottom: +box.bottom.toFixed(1), width: +box.width.toFixed(1), height: +box.height.toFixed(1) }
  }
  const text = selector => document.querySelector(selector)?.textContent?.trim() ?? null
  const selectors = ['.topbar', '.stepper', '.slide', '.copy', '.copy .eyebrow', '.copy h1', '.copy .lede', '.cta-row', '.cta', '.cta-meta', '.remote-control-card', '.remote-desc', '.version-notice', '.right-tools', '.footer', '.footer-note', '.skip-hint', '.skip-btn', '.back-link', '.bundle-card', '.hero', '.market-card', '.ai-stage', '.remote-stage', '.recovery-card', '.onboarding-alert']
  return {
    lang: document.querySelector('.next-onboarding')?.getAttribute('lang'), page: document.querySelector('.next-onboarding')?.getAttribute('data-page'),
    viewport: [innerWidth, innerHeight],
    horizontal: document.documentElement.scrollWidth - innerWidth,
    vertical: document.documentElement.scrollHeight - innerHeight,
    labels: { cta: text('.cta'), back: text('.back-link'), skip: text('.skip-btn'), hint: text('.skip-hint') },
    rects: Object.fromEntries(selectors.map(selector => [selector, rect(selector)])),
    overflowing: [...document.querySelectorAll('[data-desktop-onboarding="desktop-extension"] .app *')]
      .filter(element => element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1)
      .slice(0, 20).map(element => `${element.tagName}.${element.className}:${element.scrollWidth}/${element.clientWidth}`),
  }
})
try {
  const ready = await host.start()
  const origin = new URL(ready.url).origin
  const cookie = ready.authenticationCookie, separator = cookie.indexOf('=')
  const documentHtml = await (await serveWebDocument(new Request('dsh-app://app/'), webRoot)).text()
  const browserExecutable = process.env.DSH_NONEAD_TEST_BROWSER_EXECUTABLE ?? process.env.DSH_NEXT_TEST_BROWSER_EXECUTABLE
  browser = await chromium.launch({ headless: true, ...(browserExecutable ? { executablePath: browserExecutable } : {}) })
  for (const [locale, browserLocale] of locales) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: browserLocale, colorScheme: 'light' })
    await context.grantPermissions(['local-network-access'], { origin })
    await context.setExtraHTTPHeaders({ [RENDERER_ACCESS_HEADER]: credential })
    await context.addCookies([{ url: origin, name: cookie.slice(0, separator), value: cookie.slice(separator + 1) }])
    await context.route(origin + '/', route => route.fulfill({ contentType: 'text/html', body: documentHtml }))
    await context.exposeFunction('__boot', async () => ({ injections: await host.collectInjections(), streamBaseUrl: origin }))
    await context.exposeFunction('__bootFailed', message => { errors.push(message) })
    await context.exposeFunction('__readSetup', () => ({
      required: true, accountPending: false, edition: 'next', profile: 'desktop',
      input: { mode: 'compatibility', macosMaterial: 'off', windowsMaterial: 'off', openBrowser: false, networkExposure: 'loopback', market: 'disabled', notifications: { enabled: true, notifyOnTurnCompletion: true, notifyOnTurnFailure: true, notifyOnJobCompletion: false, notifyOnJobFailure: false }, appVersion: '3.0.9', platform: 'win32', profileName: 'desktop' },
    }))
    await context.exposeFunction('__finishSetup', async () => {})
    await context.exposeFunction('__desktopState', () => ({ bundledPlugins }))
    await context.exposeFunction('__desktopCommand', async command => {
      if (command?.type === 'onboarding-install-bundled') return { installed: bundledPlugins.map(plugin => plugin.name), failed: [] }
      return undefined
    })
    await context.addInitScript(() => {
      globalThis.dshDesktop = { protocolVersion: 1 }
      globalThis.dshDesktopBoot = { ready: () => globalThis.__boot(), failed: message => globalThis.__bootFailed(message) }
      globalThis.dshDesktopSetup = { read: () => globalThis.__readSetup(), finish: (profile, value) => globalThis.__finishSetup(profile, value), dismissAccount: () => Promise.resolve() }
      globalThis.desktopNext = { state: () => globalThis.__desktopState(), command: command => globalThis.__desktopCommand(command) }
    })
    const page = await context.newPage()
    page.setDefaultTimeout(20_000)
    page.on('pageerror', error => errors.push(`${locale}: ${error.message}`))
    await page.goto(origin)
    const surface = page.locator('[data-desktop-onboarding="desktop-extension"]')
    await surface.locator('[data-page]').waitFor()
    let minimumGap = Infinity
    for (let target = 0; target <= 5; target += 1) {
      await surface.locator(`[data-page="${target}"]`).waitFor()
      if (target === 4) await page.waitForFunction(() => document.querySelector('[data-desktop-onboarding="desktop-extension"] .cta')?.disabled === false)
      await page.waitForTimeout(180)
      const item = await measure(page)
      const label = `${locale} page ${target + 1}`
      const r = item.rects
      const cta = r['.cta'], back = r['.back-link'], footer = r['.footer'], copy = r['.copy']
      assert.equal(item.lang, locale, `${label}: wizard language attribute matches the Desktop locale`)
      assert.equal(item.page, String(target), `${label}: wizard is on the expected page`)
      assert.ok(item.horizontal <= 0 && item.vertical <= 0, `${label}: wizard fits the viewport (${item.horizontal}/${item.vertical})`)
      assert.ok(cta !== null, `${label}: primary action is rendered`)
      if (target > 0) {
        assert.ok(back !== null && footer !== null && copy !== null, `${label}: footer and copy are rendered`)
        const overlap = cta.x < back.right && cta.right > back.x && cta.y < back.bottom && cta.bottom > back.y
        assert.equal(overlap, false, `${label}: primary action does not overlap Back (${JSON.stringify({ cta, back })})`)
        assert.ok(copy.bottom <= footer.y - 8, `${label}: copy stays above the footer (${copy.bottom} vs ${footer.y})`)
        assert.ok(cta.bottom <= footer.y - 16, `${label}: primary action keeps clear space above the footer (${cta.bottom} vs ${footer.y})`)
        const meta = r['.cta-meta']
        if (meta !== null) {
          assert.ok(meta.right <= copy.right + 0.5, `${label}: supporting action note stays within the copy column (${meta.right} vs ${copy.right})`)
          for (const stageSelector of ['.bundle-card', '.remote-stage']) {
            const stage = r[stageSelector]
            if (stage === null) continue
            const coversStage = meta.x < stage.right && meta.right > stage.x && meta.y < stage.bottom && meta.bottom > stage.y
            assert.equal(coversStage, false, `${label}: supporting action note does not run under the illustration`)
          }
        }
        const steps = await page.evaluate(() => {
          const items = [...document.querySelectorAll('[data-desktop-onboarding="desktop-extension"] .step')]
          return items.map(step => {
            const label = step.querySelector('.step-label').getBoundingClientRect()
            const dot = step.querySelector('.step-dot').getBoundingClientRect()
            return { labelRight: label.right, dotLeft: dot.left, labelRightEdge: label.right }
          })
        })
        for (let index = 0; index + 1 < steps.length; index += 1) {
          assert.ok(steps[index].labelRight <= steps[index + 1].dotLeft - 4, `${label}: step label ${index + 1} stays clear of the next step marker (${steps[index].labelRight} vs ${steps[index + 1].dotLeft})`)
        }
        minimumGap = Math.min(minimumGap, +(footer.y - cta.bottom).toFixed(1))
      }
      if (shotDir) {
        await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur() })
        await page.waitForTimeout(200)
        await page.screenshot({ path: join(shotDir, `${locale}-${target + 1}.png`) })
      }
      if (target < 5) {
        // Traverse the page fixtures synchronously; the official verifier covers real pointer interaction.
        if (target === 3) await surface.locator('.skip-btn').evaluate(element => element.click())
        else await surface.locator('.cta').evaluate(element => element.click())
      }
    }
    console.log(`${locale}: all 6 pages fit; minimum primary-action to footer gap ${minimumGap}px`)
    await context.close()
  }
  assert.deepEqual(errors, [], 'Official frontend and onboarding emit no page errors')
  console.log('Onboarding locale layouts passed: 8 locales, 48 pages, no action/footer collisions.')
} catch (error) {
  console.error('AUDIT_ERROR', error)
  console.error('PAGE_ERRORS', errors)
  throw error
} finally {
  await browser?.close().catch(() => {})
  await host.stop().catch(() => {})
  await new Promise(resolve => setTimeout(resolve, 500))
  try { rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch (error) { console.error('CLEANUP', error.message) }
}
