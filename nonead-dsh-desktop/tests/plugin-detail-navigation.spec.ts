import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import * as cordis from '@deepseek-ai/cordis'
import { expect, it, vi } from 'vitest'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Button: 'button', PluginArtworkDefault: 'svg', Switch: 'input', StateDot: 'span',
  Toast: 'aside', Modal: 'dialog', IconSettingsOutlineRegular: 'svg',
}))

type Node = { type: string | ((props: any) => Node); props: Record<string, any> }
const jsx = (type: Node['type'], props: Node['props']): Node => ({ type, props })
const nodes = (value: unknown): Node[] => Array.isArray(value) ? value.flatMap(nodes)
  : value && typeof value === 'object' && 'type' in value && 'props' in value
    ? [value as Node, ...nodes((value as Node).props.children)] : []
const component = (tree: Node, name: string): Node | undefined => nodes(tree).find(node => typeof node.type === 'function' && node.type.name === name)
const workspace = (tree: Node): Node => component(tree, 'MyPluginsWorkspace')!
const groups = (tree: Node): string[] => workspace(tree).props.groups.filter((group: any) => group.entries.length > 0).map((group: any) => group.id)
const visibleEntries = (tree: Node): any[] => workspace(tree).props.groups.flatMap((group: any) => group.entries)

/** Execute the installed official page, replacing only its external services and React hooks. */
function fixture() {
  const hookState: unknown[] = []
  const refs: { current: unknown }[] = []
  let cursor = 0
  let Page: (props: Record<string, unknown>) => Node
  let navigation: any
  let apply: (context: unknown) => void
  const source = createRequire(import.meta.url).resolve('@deepseek-ai/dsh-client-ui-plugin-manager/client')
  const require = (id: string) => {
    if (id === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'fragment' }
    if (id === 'react') return {
      useState(initial: unknown) {
        const index = cursor++
        if (!(index in hookState)) hookState[index] = initial
        return [hookState[index], (value: unknown) => { hookState[index] = value }]
      },
      useEffect() {}, useLayoutEffect() {}, useId: () => 'description',
      useRef(initial: unknown) { const index = cursor++; return refs[index] ??= { current: initial } },
      useCallback: (callback: unknown) => callback, useMemo: (factory: () => unknown) => factory(),
    }
    if (id === 'react-dom') return {}
    if (id === '@deepseek-ai/dsh-client-ui-primitives' || id === '@deepseek-ai/dsh-client-ui-primitives/client') return new Proxy({}, { get: (_, name) => (props: Node['props']) => jsx(String(name), props) })
    if (id === '@deepseek-ai/dsh-client-ui-slots' || id === '@deepseek-ai/dsh-client-ui-slots/client') return { resolveSlotLabel: (label: unknown) => label }
    if (id === '@deepseek-ai/dsh-client-store') return {
      createSnapshotStore: (state: unknown) => ({ getSnapshot: () => state, subscribe: () => () => {}, set: () => {} }),
      defineStore: ({ init, actions }: any) => ({ create: () => {
        let state = init()
        return { getSnapshot: () => state, subscribe: () => () => {}, set: (next: unknown) => { state = next },
          actions: Object.fromEntries(Object.entries(actions).map(([name, action]) => [name, (...args: unknown[]) => (action as any)(state, ...args)])) }
      } }),
    }
    // 0.4.1-alpha.2 起的官方客户端 bundle 通过 require 取 Cordis 命名空间（Context.services 服务键）。
    if (id === '@deepseek-ai/cordis') return cordis
    throw new Error(`Unexpected browser dependency: ${id}`)
  }
  Object.assign(require, { asset: (reference: string) => reference })
  runInNewContext(readFileSync(source, 'utf8'), {
    window: { __ModuleLoader__: { load: (entry: { factory: (require: unknown) => { apply: typeof apply } }) => { apply = entry.factory(require).apply } } },
    document: { baseURI: 'http://localhost/' },
  })
  const noop = () => () => {}
  const ctx: any = { effect: (effect: () => void) => effect(), provide: noop, on: noop,
    remoteAccess: { whenAccess: (_name: string, generator: () => Generator<unknown>) => { for (const step of generator()) void step; return () => {} } },
    locale: { register: noop, bind: () => (key: string) => key, resolveText: (text: unknown) => String(text) }, remote: { $on: noop },
    layout: { panelInfo: { subscribe: noop }, selectPanel: vi.fn() }, reflect: { provide: noop },
    configForms: { describe: () => ({ getSnapshot: () => ({}), subscribe: noop }), get: () => undefined }, get: () => undefined,
    slots: { registerFactory: () => () => {}, inject: (_name: string, register: () => unknown) => {
      const result = register()
      if (result && typeof result === 'object' && Symbol.iterator in result) [...result as Iterable<unknown>]
    }, register: (options: { name: string; store?: any }, view: typeof Page) => {
      if (options.name === 'main') { Page = view; navigation = options.store.create() }
      return () => {}
    } },
  }
  // 0.4.1-alpha.2 的 bundle 经 ctx[Context.services].provide 发布导航服务；替身按同键提供。
  ctx[cordis.Context.services] = { provide: noop }
  ctx.inject = (_dependencies: unknown, callback: (scope: typeof ctx) => void) => {
    callback({ ...ctx, inputTriggers: { register: noop, registerSource: noop() }, uiConversation: { userText: { register: noop } } })
    return noop()
  }
  apply!(ctx)
  const remote = { name: '@example/community-bundle', enabled: true, installed: false, optional: true, official: true, version: '0.1.0', description: 'Community bundle',
    rows: [{ entryId: undefined as string | undefined, rowId: 'bundle', moduleName: 'bundle', enabled: true, phase: 'active' }] }
  const official = { ...remote, name: 'official-team', rows: [] }
  const state = { status: 'ready', packages: [official, remote], busy: [] as string[], notice: null, highlight: null, confirm: null, versions: {}, update: null, install: { open: false } }
  const item = { id: 'nonead-dsh-desktop-computer-use', label: 'Computer Use' }
  const ledger = { items: [item], bundles: new Set([remote.name]), rows: new Set(), sections: [] as { module: string }[],
    hiddenBundles: new Set([remote.name]), hiddenItems: new Set([item.id]) }
  const setEnabled = vi.fn()
  const setRowEnabled = vi.fn()
  const props = {
    useStore: (select: (state: unknown) => unknown) => select(navigation.getSnapshot()), actions: navigation.actions,
    t: (key: string) => key, ensure: vi.fn(), resolveText: (text: string) => text,
    useConfigurations: (select: (snapshot: unknown) => unknown) => select({ view: { namespaces: [] } }),
    usePluginManager: (select: (snapshot: unknown) => unknown) => select(state),
    useConfigLedger: (select: (snapshot: unknown) => unknown) => select(ledger), setEnabled, setRowEnabled,
    useSections: (select: (snapshot: unknown) => unknown) => select([]), usePluginTabs: (select: (snapshot: unknown) => unknown) => select([]),
    useBundleDetails: (select: (snapshot: unknown) => unknown) => select({}), useLocale: (select: (snapshot: unknown) => unknown) => select({ active: 'en', available: [] }),
    useClientSync: (select: (snapshot: unknown) => unknown) => select({ syncing: false, failures: [] }), retryClient: () => {},
    useDocumentPortal: () => ({ children }: any) => children, useMediaQuery: () => false,
    useTheme: (select: (snapshot: unknown) => unknown) => select({ active: { colorScheme: 'dark' } }),
    renderSlot: (name: string, owner: Record<string, unknown>, options?: unknown) => jsx('slot', { name, owner, options }),
    renderFactorySlot: (name: string, owner: Record<string, unknown>, options?: unknown) => jsx('factory', { name, owner, options }),
  }
  return { state, remote, official, item, ledger, setEnabled, setRowEnabled, navigation,
    page: () => { cursor = 0; return Page!(props) } }
}

it('hides ledger-owned bundles and items from the alpha workspace without unloading their packages', () => {
  const app = fixture()
  const hidden = app.page()
  expect(groups(hidden)).toEqual(['experimental'])
  expect(visibleEntries(hidden).map(entry => entry.id)).toEqual(['experimental:official-team'])
  expect(app.state.packages.map(pkg => pkg.name)).toContain(app.remote.name)
  expect(app.ledger.hiddenBundles.has(app.remote.name)).toBe(true)
  expect(app.ledger.hiddenItems.has(app.item.id)).toBe(true)

  app.ledger.hiddenBundles.clear()
  app.ledger.hiddenItems.clear()
  const visible = app.page()
  expect(groups(visible)).toEqual(['builtin', 'experimental'])
  expect(visibleEntries(visible).map(entry => entry.id)).toEqual([
    `item:${app.item.id}`,
    'experimental:official-team',
    `experimental:${app.remote.name}`,
  ])
})

it('navigates from the workspace to the official bundle detail and preserves the native enable action', () => {
  const app = fixture()
  app.ledger.hiddenBundles.clear()
  app.ledger.hiddenItems.clear()
  workspace(app.page()).props.onSelect('experimental:official-team')
  const detail = component(app.page(), 'PackageDetail')!
  expect(detail.props.pkg.name).toBe('official-team')
  detail.props.onSetEnabled(false)
  expect(app.setEnabled).toHaveBeenCalledWith('official-team', false)
  app.navigation.actions.setView({ kind: 'list' })
  expect(workspace(app.page()).props.selected).toBeUndefined()
  expect(groups(app.page())).toEqual(['builtin', 'experimental'])
})

it('excludes hidden bundles and items from direct detail lookup as well as the workspace', () => {
  const app = fixture()
  app.navigation.actions.setView({ kind: 'package', name: app.remote.name })
  expect(component(app.page(), 'PackageDetail')).toBeUndefined()
  app.navigation.actions.setView({ kind: 'item', id: app.item.id })
  expect(component(app.page(), 'ItemDetail')).toBeUndefined()

  app.ledger.hiddenBundles.clear()
  app.ledger.hiddenItems.clear()
  app.navigation.actions.setView({ kind: 'package', name: app.remote.name })
  expect(component(app.page(), 'PackageDetail')?.props.pkg.name).toBe(app.remote.name)
  app.navigation.actions.setView({ kind: 'item', id: app.item.id })
  expect(component(app.page(), 'ItemDetail')?.props.item.id).toBe(app.item.id)
})
