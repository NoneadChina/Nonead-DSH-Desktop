import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { DSH_MARKET_PACKAGE, NextProfiles } from '../src/profiles.ts'
import * as privateFiles from '../src/private-files.ts'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function scratch(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix))
  roots.push(root)
  return root
}

function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function writePackage(directory: string, manifest: Record<string, unknown>, files: Record<string, string> = {}): void {
  write(join(directory, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  for (const [name, content] of Object.entries(files)) write(join(directory, name), content)
}

/** A bundled market with one nested module and one hoisted module with its own dependency. */
function bundledMarket(version = '1.88.11') {
  const app = scratch('nonead-market-bundle-')
  const modules = join(app, 'node_modules')
  const market = join(modules, DSH_MARKET_PACKAGE)
  writePackage(market, {
    name: DSH_MARKET_PACKAGE, version, main: 'index.cjs',
    dependencies: { 'yaml-fixture': '^4.0.0', 'http-fixture': '^7.0.0' },
  }, {
    'index.cjs': "module.exports = { version: require('./package.json').version, yaml: require('yaml-fixture').load(), http: require('http-fixture').version }\n",
    'lib/new-only.txt': 'new implementation',
  })
  writePackage(join(market, 'node_modules', 'http-fixture'), {
    name: 'http-fixture', version: '7.30.5', main: 'index.cjs',
  }, { 'index.cjs': "exports.version = 'nested-http'\n" })
  writePackage(join(modules, 'yaml-fixture'), {
    name: 'yaml-fixture', version: '4.3.3', main: 'index.cjs',
    dependencies: { 'parser-fixture': '^2.0.0' },
  }, { 'index.cjs': "exports.load = () => require('parser-fixture').name\n" })
  writePackage(join(modules, 'parser-fixture'), {
    name: 'parser-fixture', version: '2.0.1', main: 'index.cjs',
  }, { 'index.cjs': "exports.name = 'transitive-parser'\n" })
  return { app, market, version }
}

function profileWithInstalledMarket(manager: NextProfiles, oldVersion = '1.88.8') {
  const dir = manager.ensure('desktop')
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dependencies = { ...manifest.dependencies, [DSH_MARKET_PACKAGE]: oldVersion, 'other-plugin': '1.2.3' }
  manifest.dsh.profile.bundles = [...manifest.dsh.profile.bundles, DSH_MARKET_PACKAGE, 'other-plugin']
  manifest.custom = 'keep-me'
  write(file, `${JSON.stringify(manifest, null, 2)}\n`)
  const target = join(dir, 'node_modules', DSH_MARKET_PACKAGE)
  writePackage(target, { name: DSH_MARKET_PACKAGE, version: oldVersion, main: 'index.cjs' }, {
    'index.cjs': "exports.old = true\n", 'lib/removed.txt': 'old implementation',
  })
  write(join(dir, '.dsh-market', 'state.json'), '{"user":"choice"}')
  return { dir, file, target, manifest }
}

function recoveryReasons(manager: NextProfiles): string[] {
  const root = join(manager.home, 'recovery')
  if (!existsSync(root)) return []
  return readdirSync(root).flatMap(entry => {
    const snapshot = join(root, entry, 'snapshot.json')
    return existsSync(snapshot) ? [JSON.parse(readFileSync(snapshot, 'utf8')).reason as string] : []
  })
}

it('replaces an older Profile market with a self-contained bundled copy and preserves user state', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { dir, file, target } = profileWithInstalledMarket(manager)
  const state = readFileSync(join(dir, '.dsh-market', 'state.json'), 'utf8')

  manager.ensure('desktop')

  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  expect(manifest.dependencies).toMatchObject({ [DSH_MARKET_PACKAGE]: bundle.version, 'other-plugin': '1.2.3' })
  expect(manifest.dsh.profile.bundles).toEqual(expect.arrayContaining([DSH_MARKET_PACKAGE, 'other-plugin']))
  expect(manifest.custom).toBe('keep-me')
  expect(readFileSync(join(dir, '.dsh-market', 'state.json'), 'utf8')).toBe(state)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe(bundle.version)
  expect(existsSync(join(target, 'lib', 'removed.txt'))).toBe(false)
  // The hoisted js-yaml-like package and its transitive dependency, plus the nested
  // module, all load from the Profile without the application's node_modules.
  const loaded = createRequire(join(target, 'package.json'))(target) as { version: string; yaml: string; http: string }
  expect(loaded).toEqual({ version: bundle.version, yaml: 'transitive-parser', http: 'nested-http' })
  expect(readdirSync(join(dir, 'node_modules')).filter(name => name.startsWith(`.${DSH_MARKET_PACKAGE}-`))).toEqual([])
  expect(recoveryReasons(manager)).toContain('before-dsh-market-upgrade')

  const saved = readFileSync(file, 'utf8')
  const recoveries = recoveryReasons(manager)
  manager.ensure('desktop')
  expect(readFileSync(file, 'utf8')).toBe(saved)
  expect(recoveryReasons(manager)).toEqual(recoveries)
})

it('ships a real self-contained market closure from the workspace bundle', () => {
  const manager = new NextProfiles(scratch('nonead-market-real-home-'))
  const { target } = profileWithInstalledMarket(manager)
  const bundled = JSON.parse(readFileSync(join(manager.bundledMarketDirectory, 'package.json'), 'utf8')).version

  manager.ensure('desktop')

  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe(bundled)
  const requireFromMarket = createRequire(join(target, 'package.json'))
  expect(requireFromMarket('js-yaml').load('answer: 42')).toEqual({ answer: 42 })
  expect(typeof requireFromMarket('undici').fetch).toBe('function')
})

it('leaves a disabled market disabled and its installed files untouched', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, target } = profileWithInstalledMarket(manager)
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dsh.profile.bundles = manifest.dsh.profile.bundles.filter((name: string) => name !== DSH_MARKET_PACKAGE)
  write(file, `${JSON.stringify(manifest, null, 2)}\n`)
  const before = readFileSync(file, 'utf8')

  manager.ensure('desktop')

  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe('1.88.8')
  expect(recoveryReasons(manager)).not.toContain('before-dsh-market-upgrade')
})

it('never downgrades a newer user-installed market', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, target } = profileWithInstalledMarket(manager, '2.4.0')
  const before = readFileSync(file, 'utf8')

  manager.ensure('desktop')

  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe('2.4.0')
  expect(recoveryReasons(manager)).not.toContain('before-dsh-market-upgrade')
})

it.each([
  ['1.0.0-9007199254740992', '1.0.0-9007199254740993'],
  ['9007199254740992.0.0', '9007199254740993.0.0'],
  ['1.9007199254740992.0', '1.9007199254740993.0'],
  ['1.0.9007199254740992', '1.0.9007199254740993'],
])('compares large semver identifiers without losing precision (%s -> %s)', (older, newer) => {
  const bundle = bundledMarket(newer)
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, target } = profileWithInstalledMarket(manager, older)

  manager.ensure('desktop')

  expect(JSON.parse(readFileSync(file, 'utf8')).dependencies[DSH_MARKET_PACKAGE]).toBe(newer)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe(newer)
})

it('does not replace a user market linked from a custom source', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, target } = profileWithInstalledMarket(manager)
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dependencies[DSH_MARKET_PACKAGE] = 'link:../my-market'
  write(file, `${JSON.stringify(manifest, null, 2)}\n`)
  const before = readFileSync(file, 'utf8')

  manager.ensure('desktop')

  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe('1.88.8')
  expect(recoveryReasons(manager)).not.toContain('before-dsh-market-upgrade')
})

it.each([
  'gitlab:owner/dshmarket',
  'bitbucket:owner/dshmarket',
  'gist:0123456789abcdef',
  'github:owner/dshmarket',
  'owner/dshmarket#v1.0.0',
  'git://example.test/dshmarket.git',
  'git+ssh://git@example.test/dshmarket.git',
  'ssh://git@example.test/dshmarket.git',
  'git@example.test:dshmarket.git',
  'https://example.test/dshmarket-1.0.0.tgz',
  'npm:dsh-market-fork@1.0.0',
  'file:../dshmarket',
  'workspace:*',
  'portal:../dshmarket',
  'patch:dshmarket@1.0.0#../dshmarket.patch',
  'catalog:',
  'jsr:@scope/dshmarket@1.0.0',
  '../dshmarket',
  '.\\dshmarket',
  '/opt/dshmarket',
  'C:\\plugins\\dshmarket',
  '~/dshmarket',
])('does not replace a user market tracked from custom source %s', (source) => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, target } = profileWithInstalledMarket(manager)
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dependencies[DSH_MARKET_PACKAGE] = source
  write(file, `${JSON.stringify(manifest, null, 2)}\n`)
  const before = readFileSync(file, 'utf8')

  manager.ensure('desktop')

  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe('1.88.8')
  expect(recoveryReasons(manager)).not.toContain('before-dsh-market-upgrade')
})

it('only repairs a missing installed market when the dependency was recorded', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, dir } = profileWithInstalledMarket(manager)
  const target = join(dir, 'node_modules', DSH_MARKET_PACKAGE)
  rmSync(target, { recursive: true, force: true })

  manager.ensure('desktop')

  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe(bundle.version)
  expect(JSON.parse(readFileSync(file, 'utf8')).dependencies[DSH_MARKET_PACKAGE]).toBe(bundle.version)

  // An enabled bundle that pnpm has not installed yet is not ours to install here.
  const untouchedHome = scratch('nonead-market-home-')
  const untouched = new NextProfiles(untouchedHome, bundle.market)
  const untouchedDir = untouched.ensure('desktop')
  const untouchedFile = join(untouchedDir, 'package.json')
  const manifest = JSON.parse(readFileSync(untouchedFile, 'utf8'))
  manifest.dsh.profile.bundles.push(DSH_MARKET_PACKAGE)
  write(untouchedFile, `${JSON.stringify(manifest, null, 2)}\n`)
  const before = readFileSync(untouchedFile, 'utf8')
  untouched.ensure('desktop')
  expect(readFileSync(untouchedFile, 'utf8')).toBe(before)
  expect(existsSync(join(untouchedDir, 'node_modules', DSH_MARKET_PACKAGE))).toBe(false)
})

it('finishes a manifest update after a package was already replaced before an interruption', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { dir, file, target } = profileWithInstalledMarket(manager)
  writePackage(target, { name: DSH_MARKET_PACKAGE, version: bundle.version }, { 'keep.txt': 'already swapped' })
  const modules = join(dir, 'node_modules')
  const staleBackup = join(modules, `.${DSH_MARKET_PACKAGE}-backup-interrupted`)
  cpSync(target, staleBackup, { recursive: true })

  manager.ensure('desktop')

  expect(JSON.parse(readFileSync(file, 'utf8')).dependencies[DSH_MARKET_PACKAGE]).toBe(bundle.version)
  expect(readFileSync(join(target, 'keep.txt'), 'utf8')).toBe('already swapped')
  expect(existsSync(staleBackup)).toBe(false)
  expect(recoveryReasons(manager)).toContain('before-dsh-market-upgrade')
})

it('recovers a complete previous package when an interrupted swap left the target missing', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, dir, target } = profileWithInstalledMarket(manager)
  const modules = join(dir, 'node_modules')
  const backup = join(modules, `.${DSH_MARKET_PACKAGE}-backup-interrupted`)
  const staging = join(modules, `.${DSH_MARKET_PACKAGE}-upgrade-interrupted`)
  renameSync(target, backup)
  cpSync(bundle.market, staging, { recursive: true })

  manager.ensure('desktop')

  expect(JSON.parse(readFileSync(file, 'utf8')).dependencies[DSH_MARKET_PACKAGE]).toBe(bundle.version)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe(bundle.version)
  expect(readdirSync(modules).filter(name => name.startsWith(`.${DSH_MARKET_PACKAGE}-`))).toEqual([])
  expect(recoveryReasons(manager)).toContain('before-dsh-market-upgrade')
})

it('cleans partial staging leftovers without discarding an intact installed market', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, dir, target } = profileWithInstalledMarket(manager, bundle.version)
  const modules = join(dir, 'node_modules')
  const partial = join(modules, `.${DSH_MARKET_PACKAGE}-upgrade-partial`)
  mkdirSync(partial)
  write(join(partial, 'package.json'), '{"name":"dshmarket"')
  const before = readFileSync(file, 'utf8')

  manager.ensure('desktop')

  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe(bundle.version)
  expect(existsSync(partial)).toBe(false)
})

it('rolls the package swap back when the manifest cannot be saved, without blocking startup', () => {
  const bundle = bundledMarket()
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, target } = profileWithInstalledMarket(manager)
  const before = readFileSync(file, 'utf8')
  const original = privateFiles.atomicJson
  const write = vi.spyOn(privateFiles, 'atomicJson').mockImplementation((path, value) => {
    if (path === file) throw new Error('disk full')
    return original(path, value)
  })
  try {
    expect(() => manager.ensure('desktop')).not.toThrow()
    expect(readFileSync(file, 'utf8')).toBe(before)
    expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe('1.88.8')
    expect(readFileSync(join(target, 'lib', 'removed.txt'), 'utf8')).toBe('old implementation')
    expect(readdirSync(join(target, '..')).filter(name => name.startsWith(`.${DSH_MARKET_PACKAGE}-`))).toEqual([])
  } finally { write.mockRestore() }
})

it('leaves the installed market intact when the bundled dependency closure is incomplete', () => {
  const bundle = bundledMarket()
  rmSync(join(bundle.app, 'node_modules', 'parser-fixture'), { recursive: true, force: true })
  const manager = new NextProfiles(scratch('nonead-market-home-'), bundle.market)
  const { file, target } = profileWithInstalledMarket(manager)
  const before = readFileSync(file, 'utf8')

  expect(() => manager.ensure('desktop')).not.toThrow()

  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe('1.88.8')
  expect(readdirSync(join(target, '..')).filter(name => name.startsWith(`.${DSH_MARKET_PACKAGE}-`))).toEqual([])
  expect(recoveryReasons(manager)).not.toContain('before-dsh-market-upgrade')
})
