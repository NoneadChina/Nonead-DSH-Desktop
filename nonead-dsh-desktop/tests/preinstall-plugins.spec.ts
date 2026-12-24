import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import {
  readBundledPlugins,
  verifyBundledPluginArchive,
  type BundledPlugin,
} from '../src/preinstall-plugins.ts'

const temporaryDirectories: string[] = []

function temporaryDirectory(): string {
  const dir = mkdtempSync(join(tmpdir(), 'nonead-bundled-plugins-'))
  temporaryDirectories.push(dir)
  return dir
}

function digest(bytes: Uint8Array): string {
  return `sha512-${createHash('sha512').update(bytes).digest('base64')}`
}

afterEach(() => {
  for (const dir of temporaryDirectories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('bundled plugin archive integrity', () => {
  it('matches every shipped archive to the digest in the reviewed manifest', () => {
    const pluginDir = fileURLToPath(new URL('../../plugin/', import.meta.url))
    const manifest = readBundledPlugins(join(pluginDir, 'manifest.json'))
    expect(manifest.issue).toBeUndefined()
    expect(manifest.count).toBe(27)
    expect(manifest.plugins).toHaveLength(27)
    for (const plugin of manifest.plugins) expect(() => verifyBundledPluginArchive(pluginDir, plugin)).not.toThrow()
  })

  it('accepts the pinned archive and rejects tampering, absent digests and unsafe names', () => {
    const dir = temporaryDirectory()
    const shippedDir = fileURLToPath(new URL('../../plugin/', import.meta.url))
    const manifest = readBundledPlugins(join(shippedDir, 'manifest.json'))
    const plugin = manifest.plugins[0] as BundledPlugin
    writeFileSync(join(dir, plugin.file), readFileSync(join(shippedDir, plugin.file)))
    expect(() => verifyBundledPluginArchive(dir, plugin)).not.toThrow()
    writeFileSync(join(dir, plugin.file), Buffer.from('tampered archive bytes'))
    expect(() => verifyBundledPluginArchive(dir, plugin)).toThrow(/does not match pinned sha512/)
    expect(() => verifyBundledPluginArchive(dir, { ...plugin, integrity: digest(Buffer.from('tampered archive bytes')) })).toThrow(/differs from the reviewed lock/)
    expect(() => verifyBundledPluginArchive(dir, { ...plugin, integrity: undefined })).toThrow(/no pinned sha512/)
    expect(() => verifyBundledPluginArchive(dir, { ...plugin, integrity: 'sha1-AAAA' })).toThrow(/no pinned sha512/)
    expect(() => verifyBundledPluginArchive(dir, { ...plugin, file: '../example-1.0.0.tgz' })).toThrow(/unsafe bundled/)
  })

  it('refuses a v5 manifest entry without a pinned digest', () => {
    const dir = temporaryDirectory()
    const manifestFile = join(dir, 'manifest.json')
    const entry = { name: 'example', version: '1.0.0', file: 'example-1.0.0.tgz' }
    writeFileSync(manifestFile, JSON.stringify({ schema: 'nonead-dsh-desktop/plugin-bundle/v5', count: 1, plugins: [entry] }))
    const unsigned = readBundledPlugins(manifestFile)
    expect(unsigned.count).toBe(0)
    expect(unsigned.issue).toMatch(/1 of 1 manifest entries are malformed/)
    writeFileSync(manifestFile, JSON.stringify({
      schema: 'nonead-dsh-desktop/plugin-bundle/v5', count: 1, plugins: [{ ...entry, integrity: digest(Buffer.from('reviewed')) }],
    }))
    expect(readBundledPlugins(manifestFile).count).toBe(1)
  })

  it('keeps older manifest versions readable for display without treating them as installable', () => {
    const dir = temporaryDirectory()
    const manifestFile = join(dir, 'manifest.json')
    writeFileSync(manifestFile, JSON.stringify({
      schema: 'nonead-dsh-desktop/plugin-bundle/v4',
      count: 1,
      plugins: [{ name: 'example', version: '1.0.0', file: 'example-1.0.0.tgz' }],
    }))
    const legacy = readBundledPlugins(manifestFile)
    expect(legacy.count).toBe(1)
    expect(() => verifyBundledPluginArchive(dir, legacy.plugins[0]!)).toThrow(/no pinned sha512/)
  })
})
