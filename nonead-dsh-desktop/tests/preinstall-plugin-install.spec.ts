import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withFileLock, writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { runPluginCommand } from '@deepseek-ai/dsh-plugin-manager/operations'
import { installBundledPlugins, readBundledPlugins } from '../src/preinstall-plugins.ts'

vi.mock('@deepseek-ai/dsh-plugin-manager/operations', () => ({ runPluginCommand: vi.fn() }))

const roots: string[] = []
const pluginDir = fileURLToPath(new URL('../../plugin/', import.meta.url))
const manifest = readBundledPlugins(join(pluginDir, 'manifest.json'))
const plugin = manifest.plugins[0]!
const run = vi.mocked(runPluginCommand)

function fixture(): { root: string; dir: string; file: string } {
  const root = mkdtempSync(join(tmpdir(), 'nonead-preinstall-'))
  roots.push(root)
  const dir = join(root, 'profile')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'package.json')
  writeFileSync(file, JSON.stringify({ name: 'fixture-profile', private: true, dependencies: {}, dsh: { profile: { bundles: [] } } }))
  return { root, dir, file }
}

function writeManifest(file: string, value: unknown): void {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
}

function install(dir: string, name: string, version: string): void {
  const packageDir = join(dir, 'node_modules', name)
  mkdirSync(packageDir, { recursive: true })
  writeFileSync(join(packageDir, 'package.json'), JSON.stringify({ name, version, dsh: { bundle: 'fixture' } }))
}

function report(exitCode: number, output = ''): Promise<never> {
  return Promise.resolve({ exitCode, output } as never)
}

beforeEach(() => {
  run.mockReset()
})

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('bundled plugin installation outcome', () => {
  it('asks the plugin manager to validate the exact version and rejects a failed add that leaves an old dependency', async () => {
    const { root, dir, file } = fixture()
    const oldVersion = '0.0.0-old'
    writeManifest(file, {
      name: 'fixture-profile', private: true, dependencies: { [plugin.name]: oldVersion },
      dsh: { profile: { bundles: ['existing-bundle'] } },
    })
    install(dir, plugin.name, oldVersion)
    run.mockImplementation(() => report(1))

    const result = await installBundledPlugins({
      pluginDir, manifest: { count: 1, plugins: [plugin] }, profileName: 'fixture', profileDir: dir,
      homeDir: root, cwd: root,
    })

    expect(result.installed).toEqual([])
    expect(result.failed).toEqual([{ name: plugin.name, error: expect.stringContaining('exit 1') }])
    expect(run.mock.calls[0]?.[2]).toMatchObject({ expected: { name: plugin.name, version: plugin.version } })
    const saved = JSON.parse(readFileSync(file, 'utf8')) as {
      dependencies: Record<string, string>
      dsh: { profile: { bundles: string[] } }
    }
    expect(saved.dependencies[plugin.name]).toBe(oldVersion)
    expect(saved.dsh.profile.bundles).toEqual(['existing-bundle'])
  })

  it('does not call a zero-exit run successful when an older package is still on disk', async () => {
    const { root, dir, file } = fixture()
    const oldVersion = '0.0.0-old'
    writeManifest(file, {
      name: 'fixture-profile', private: true, dependencies: { [plugin.name]: oldVersion },
      dsh: { profile: { bundles: [] } },
    })
    install(dir, plugin.name, oldVersion)
    run.mockImplementation(() => report(0))

    const result = await installBundledPlugins({
      pluginDir, manifest: { count: 1, plugins: [plugin] }, profileName: 'fixture', profileDir: dir,
      homeDir: root, cwd: root,
    })

    expect(result.installed).toEqual([])
    expect(result.failed[0]?.error).toContain(`not both installed and recorded`)
    expect(result.failed[0]?.error).toContain(plugin.version)
    const saved = JSON.parse(readFileSync(file, 'utf8')) as { dsh: { profile: { bundles: string[] } } }
    expect(saved.dsh.profile.bundles).toEqual([])
  })

  it('enables a package already present at the exact bundled version', async () => {
    const { root, dir, file } = fixture()
    run.mockImplementation(async () => {
      const saved = JSON.parse(readFileSync(file, 'utf8')) as { dependencies: Record<string, string> }
      saved.dependencies[plugin.name] = plugin.version
      writeManifest(file, saved)
      install(dir, plugin.name, plugin.version)
      return { exitCode: 0, output: '' } as never
    })
    writeManifest(file, {
      name: 'fixture-profile', private: true, dependencies: {}, dsh: { profile: { bundles: ['existing-bundle'] } },
    })

    const result = await installBundledPlugins({
      pluginDir, manifest: { count: 1, plugins: [plugin] }, profileName: 'fixture', profileDir: dir,
      homeDir: root, cwd: root,
    })

    expect(result).toEqual({ installed: [plugin.name], failed: [] })
    const saved = JSON.parse(readFileSync(file, 'utf8')) as {
      dependencies: Record<string, string>
      dsh: { profile: { bundles: string[] } }
    }
    expect(saved.dependencies[plugin.name]).toBe(plugin.version)
    expect(saved.dsh.profile.bundles).toEqual(['existing-bundle', plugin.name])
  })

  it('waits for the plugin manager manifest lock and preserves a concurrent bundle update', async () => {
    const { root, dir, file } = fixture()
    run.mockImplementation(async () => {
      const saved = JSON.parse(readFileSync(file, 'utf8')) as { dependencies: Record<string, string> }
      saved.dependencies[plugin.name] = plugin.version
      writeManifest(file, saved)
      install(dir, plugin.name, plugin.version)
      return { exitCode: 0, output: '' } as never
    })

    let locked!: () => void
    let release!: () => void
    const entered = new Promise<void>(resolve => { locked = resolve })
    const held = new Promise<void>(resolve => { release = resolve })
    const lockHolder = withFileLock(file, async () => {
      locked()
      await held
      const saved = JSON.parse(readFileSync(file, 'utf8')) as { dsh: { profile: { bundles: string[] } } }
      saved.dsh.profile.bundles.push('concurrent-bundle')
      await writeFileAtomic(file, `${JSON.stringify(saved, null, 2)}\n`, { mode: 0o600 })
    }, { waitMs: 5000 })
    await entered

    let settled = false
    const installing = installBundledPlugins({
      pluginDir, manifest: { count: 1, plugins: [plugin] }, profileName: 'fixture', profileDir: dir,
      homeDir: root, cwd: root,
    }).then((value) => { settled = true; return value })
    await vi.waitFor(() => expect(run).toHaveBeenCalledOnce())
    await new Promise(resolve => setTimeout(resolve, 100))
    expect(settled).toBe(false)
    release()
    await lockHolder

    await expect(installing).resolves.toEqual({ installed: [plugin.name], failed: [] })
    const saved = JSON.parse(readFileSync(file, 'utf8')) as {
      dependencies: Record<string, string>
      dsh: { profile: { bundles: string[] } }
    }
    expect(saved.dependencies[plugin.name]).toBe(plugin.version)
    expect(saved.dsh.profile.bundles).toEqual(['concurrent-bundle', plugin.name])
  })
})
