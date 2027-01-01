import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import * as cordis from '@deepseek-ai/cordis'
import { expect, it, vi } from 'vitest'

/** Run the installed official view; only React scheduling and external services are replaced. */
function fixture(nativeBridge = true, lastVisible: unknown = null, apiKeyBridge?: object) {
  const source = readFileSync(createRequire(import.meta.url).resolve('@deepseek-ai/dsh-client-ui-settings-account/client'), 'utf8')
    .replace('return module.exports', 'module.exports.testEntry = DesktopOnboardingEntry; module.exports.readKeys = readOnboardingApiKeyPresence; return module.exports')
  let entry: (props: any) => any
  let readKeys: (ctx?: any) => Promise<boolean>
  const jsx = (type: any, props: any) => ({ type, props })
  const require = (id: string) => {
    if (id === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'fragment' }
    if (id === 'react') return { useState: () => [lastVisible, vi.fn()], useEffect() {}, useLayoutEffect() {}, useRef: () => ({ current: null }) }
    if (id === 'react-dom') return { createPortal: (value: any) => value }
    if (id === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: (value: any) => ({ getSnapshot: () => value }) }
    if (id === '@deepseek-ai/dsh-client-ui-primitives' || id === '@deepseek-ai/dsh-client-ui-primitives/client') return { Button: 'button' }
    // 0.4.1-alpha.2 起的官方客户端 bundle 通过 require 取 Cordis 命名空间（Context.services 服务键）。
    if (id === '@deepseek-ai/cordis') return cordis
    throw new Error(`Unexpected dependency ${id}`)
  }
  // 0.2.2-alpha.2 起的官方客户端会通过 require.asset 解析资源引用（真实 loader 默认原样返回）。
  Object.assign(require, { asset: (reference: string) => reference })
  runInNewContext(source, {
    ...(nativeBridge ? { dshDesktopSetup: {} } : {}), dshOnboarding: apiKeyBridge,
    window: { matchMedia: () => ({ matches: false }), __ModuleLoader__: { load: (module: any) => { const exported = module.factory(require); entry = exported.testEntry; readKeys = exported.readKeys } } }, URL, console,
  })
  const renderSlot = vi.fn((_name, props, options) => ({ ...props, fallback: options.fallback }))
  const useOnboarding = vi.fn(), useAccount = vi.fn()
  // 真实宿主把 Portal 渲染到 document.body；测试里透传 children 便于断言内部组件。
  const Portal = ({ children }: any) => children
  return { readKeys: (ctx?: any) => readKeys(ctx), renderSlot, useOnboarding, render: (step = 'welcome', status = 'ready', account = 'signed-out', visible = false) => {
    useOnboarding.mockImplementation((select: any) => select({ visible, status, progress: { step }, error: null }))
    useAccount.mockImplementation((select: any) => select(account === 'failed' ? { failed: true } : { view: { status: account }, failed: false }))
    return entry!({
      useOnboarding, useAccount, t: () => 'en', renderSlot,
      // alpha.3 的官方入口从 slot 渲染选项里取这四个能力，测试里按最小语义替身。
      useDocumentPortal: () => Portal,
      useMediaQuery: () => false,
      useTheme: (select: any) => select({ active: { colorScheme: 'dark' } }),
      setVisible: () => {},
    })
  } }
}

/** alpha.3 把官方入口包进 useDocumentPortal 提供的 Portal，断言前先解开这一层。 */
const unwrapPortal = (element: any): any => {
  while (element && typeof element.type === 'function' && element.type.name === 'Portal') element = element.type(element.props)
  return element
}

it.each([
  ['welcome', 'loading', 'signed-out', false],
  ['welcome', 'ready', 'signed-out', false],
  ['welcome', 'ready', 'credential-stored', true],
  ['process', 'error', 'credential-stored', true],
  ['done', 'ready', 'signed-out', false],
  ['done', 'ready', 'credential-stored', false],
])('always checks Desktop first, independently of official state %s/%s/%s', (step, status, account, visible) => {
  const view = fixture()
  const result = unwrapPortal(view.render(String(step), String(status), String(account), Boolean(visible)))
  expect(view.renderSlot).toHaveBeenCalledWith('onboarding.desktop.before', expect.anything(), expect.anything())
  expect(view.useOnboarding).not.toHaveBeenCalled()
  expect(result.fallback.type.name).toBe('OnboardingSurface')
  const page = result.renderSurface('Existing Desktop wizard')
  expect(page.type(page.props).type.name).toBe('OnboardingSurface')
})

it.each([
  ['welcome', 'ready', 'signed-out', false, false],
  ['done', 'ready', 'signed-out', false, false],
  ['done', 'ready', 'credential-stored', false, false],
  ['welcome', 'ready', 'credential-stored', true, true],
  ['process', 'ready', 'credential-stored', true, true],
  ['welcome', 'loading', 'signed-out', false, true],
])('leaves the official trigger unchanged after Desktop releases the page: %s/%s/%s', (step, status, account, visible, expectedSurface) => {
  const view = fixture()
  const result = unwrapPortal(view.render(String(step), String(status), String(account), Boolean(visible)))
  const official = result.renderNext()
  const page = unwrapPortal(official.type(official.props))
  expect(view.useOnboarding).toHaveBeenCalledOnce()
  if (expectedSurface) expect(page.type.name).toBe(status === 'loading' ? 'OnboardingSurface' : 'DesktopOnboarding')
  else expect(page).toBeNull()
})

it('keeps the original official fallback when the Desktop bridge is absent', () => {
  const view = fixture(false)
  const result = view.render()
  expect(result.type.name).toBe('OfficialDesktopOnboardingEntry')
  expect(view.renderSlot).not.toHaveBeenCalled()
})

it('renders the Desktop slot through the document portal so its surface cannot hide itself', () => {
  const view = fixture()
  const portal = view.render()
  expect(portal.type.name).toBe('Portal')
  expect(portal.props.children.accountStatus).toBe('signed-out')
  expect(view.useOnboarding).not.toHaveBeenCalled()
})

it.each(['signed-out', 'credential-stored', 'failed'])('exposes reactive account state to the desktop flow: %s', status => {
  const view = fixture()
  const result = unwrapPortal(view.render('welcome', 'ready', status))
  expect(result.accountStatus).toBe(status === 'failed' ? 'error' : status)
})

it('renders the official navigation with Desktop callbacks and disabled state', () => {
  const onBack = vi.fn(), onSkip = vi.fn()
  const renderNavigation = unwrapPortal(fixture().render()).renderNavigation
  const navigation = renderNavigation({ busy: true, onBack, onSkip })
  expect(navigation.type.name).toBe('DesktopOnboardingNavigation')
  const footer = navigation.type(navigation.props)
  expect(footer.type).toBe('footer')
  expect(footer.props.className).toMatch(/_navigation$/)
  expect(footer.props.children.map((child: any) => child.props.disabled)).toEqual([true, true])
  expect(footer.props.children[0].props.onClick).toBe(onBack)
  expect(footer.props.children[1].props.onClick).toBe(onSkip)
  const first = renderNavigation({ busy: false, onSkip })
  expect(first.type(first.props).props.children[0].type).toBe('span')
})

it('retains the official exit animation after its own completion', () => {
  const view = fixture(true, { visible: true, progress: { step: 'process' } })
  const result = unwrapPortal(view.render('done', 'ready', 'credential-stored'))
  const official = result.renderNext()
  const page = unwrapPortal(official.type(official.props))
  expect(page.type.name).toBe('DesktopOnboarding')
  expect(page.props.exiting).toBe(true)
})


it.each([true, false])('preserves the official native API-key decision when present: %s', async present => {
  const hasApiKey = vi.fn(async () => present)
  expect(await fixture(true, null, { hasApiKey }).readKeys({})).toBe(present)
  expect(hasApiKey).toHaveBeenCalledOnce()
})

it('requires the native Desktop credential bridge', async () => {
  await expect(fixture(false).readKeys()).rejects.toThrow('desktop login bridge unavailable')
})

it('propagates native API-key discovery failures', async () => {
  const hasApiKey = vi.fn(async () => { throw new Error('directory unavailable') })
  await expect(fixture(true, null, { hasApiKey }).readKeys()).rejects.toThrow('directory unavailable')
  expect(hasApiKey).toHaveBeenCalledOnce()
})
