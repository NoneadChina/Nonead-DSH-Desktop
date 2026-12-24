import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

// Electron's asar-aware fs wrapper rejects copyFileSync for packed archive members
// with ENOENT. Reproduce that contract while keeping every real filesystem operation.
vi.mock('node:fs', async importOriginal => {
  const actual = await importOriginal<typeof import('node:fs')>()
  return {
    ...actual,
    copyFileSync(source: Parameters<typeof actual.copyFileSync>[0], destination: Parameters<typeof actual.copyFileSync>[1], mode?: Parameters<typeof actual.copyFileSync>[2]) {
      if (String(source).includes('.asar')) {
        const error = new Error(`ENOENT: ${String(source)} not found in app.asar`) as NodeJS.ErrnoException
        error.code = 'ENOENT'
        throw error
      }
      return actual.copyFileSync(source, destination, mode)
    },
  }
})

import { DSH_MARKET_PACKAGE, NextProfiles } from '../src/profiles.ts'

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

it('upgrades the market from an asar-packed bundle without copyFileSync on the archive', () => {
  const root = scratch('nonead-market-asar-')
  const app = join(root, 'app.asar')
  const modules = join(app, 'node_modules')
  const bundled = join(modules, DSH_MARKET_PACKAGE)
  writePackage(bundled, {
    name: DSH_MARKET_PACKAGE, version: '1.88.11', main: 'index.cjs',
    dependencies: { 'yaml-fixture': '^4.0.0' },
  }, {
    'index.cjs': "module.exports = { version: require('./package.json').version, yaml: require('yaml-fixture').load() }\n",
    'lib/new-only.txt': 'new implementation',
  })
  writePackage(join(modules, 'yaml-fixture'), {
    name: 'yaml-fixture', version: '4.3.3', main: 'index.cjs',
  }, { 'index.cjs': "exports.load = () => 'packed-dependency'\n" })

  const manager = new NextProfiles(join(root, 'home'), bundled)
  const dir = manager.ensure('desktop')
  const manifestFile = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
  manifest.dependencies = { ...manifest.dependencies, [DSH_MARKET_PACKAGE]: '1.88.8' }
  manifest.dsh.profile.bundles = [...manifest.dsh.profile.bundles, DSH_MARKET_PACKAGE]
  write(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`)
  const target = join(dir, 'node_modules', DSH_MARKET_PACKAGE)
  writePackage(target, { name: DSH_MARKET_PACKAGE, version: '1.88.8', main: 'index.cjs' }, {
    'index.cjs': 'exports.old = true\n',
  })

  manager.ensure('desktop')

  expect(JSON.parse(readFileSync(manifestFile, 'utf8')).dependencies).toMatchObject({ [DSH_MARKET_PACKAGE]: '1.88.11' })
  expect(JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version).toBe('1.88.11')
  expect(readFileSync(join(target, 'lib/new-only.txt'), 'utf8')).toBe('new implementation')
  expect(readFileSync(join(target, 'node_modules/yaml-fixture/index.cjs'), 'utf8')).toContain('packed-dependency')
})
