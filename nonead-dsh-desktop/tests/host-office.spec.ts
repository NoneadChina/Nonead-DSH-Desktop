import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { sep, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import { PersistedSessionDataService } from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import * as ToolRegistryNative from '@deepseek-ai/dsh-tool-registry-native'
import { expect, it } from 'vitest'
import * as desktopOffice from '../src/host/office.ts'
import { PRIMARY_RUNTIME_INSTALL_NAME, resolveOfficeConfig } from '../src/host/office.ts'

const require = createRequire(import.meta.url)
const officeAssets = join(dirname(require.resolve('@deepseek-ai/dsh-skill-office/package.json')), 'assets')
const nodeName = process.platform === 'win32' ? 'node.exe' : 'node'

it('loads Office skills from the bundled payload and removes them on disposal', async () => {
  const root = await mkdtemp(join(tmpdir(), 'next-office-'))
  const ctx = new Context()
  try {
    const source = join(root, 'runtime', 'arm64', 'primary-runtime')
    const assets = join(root, 'runtime', 'arm64', 'office-skills')
    await cp(officeAssets, assets, { recursive: true })
    const nodeDirectory = join(source, 'dependencies', 'node', 'bin')
    await mkdir(nodeDirectory, { recursive: true })
    await cp(process.execPath, join(nodeDirectory, nodeName))
    ctx.baseUrl = pathToFileURL(root).href + '/'
    await ctx.use(Loader)
    expect('default' in desktopOffice).toBe(false)
    expect(ctx.loader.unwrapExports(desktopOffice)).toBe(desktopOffice)
    // 0.3 projects session state from the `sessionData` service, so a concrete provider must be
    // live before the projection registry mounts. The persisted provider keeps events in memory
    // while no session persistence backend is mounted, which is what this fixture needs.
    // 0.4.1-alpha.2 adds `sessionProjections` to the Agent and SystemPrompt inject lists, so the
    // registry must mount before both of them.
    await ctx.use(PersistedSessionDataService)
    await ctx.use(SessionProjectionRegistry)
    await ctx.use(AgentRegistry)
    await ctx.use(SystemPrompt)
    await ctx.use(ToolRuntime)
    await ctx.use(ToolRegistryNative)
    await ctx.use(SkillRegistry)
    const officeFiber = ctx.use(desktopOffice, { source, root: join(root, 'installed') })
    await officeFiber
    expect((await ctx.skills.list()).map(skill => skill.name)).toEqual(['office'])
    expect((await ctx.skills.get('office'))?.resourceBase).toEqual({ kind: 'directory', path: join(assets, 'office').split(sep).join('/') })
    const content = (await ctx.skills.get('office'))?.content ?? ''
    expect(content).toContain('document_recalculate')
    expect(content).not.toContain(nodeDirectory)
    expect(ctx.tools.getAll().map(tool => tool.name)).toEqual(['load_workspace_dependencies'])
    expect(officeFiber).toBeDefined()
    await officeFiber.dispose()
    expect(await ctx.skills.list()).toEqual([])
    expect(ctx.tools.getAll()).toEqual([])
  } finally {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

it('defers the Office skill provider to the Web composition and requires a prepared payload for a packaged Host', async () => {
  const root = await mkdtemp(join(tmpdir(), 'next-office-config-'))
  try {
    const home = join(root, 'home')
    // macOS and Windows are the platforms whose package carries the payload this composition reads.
    const platform = 'darwin'
    const source = join(root, '.desktop-build', 'runtime', 'arm64', 'primary-runtime')
    expect(resolveOfficeConfig(root, undefined, home, platform)).toBeUndefined()
    expect(resolveOfficeConfig(root, source, home, platform)).toBeUndefined()
    await mkdir(source, { recursive: true })
    await writeFile(join(source, 'runtime.json'), '{}')
    // The official Web composition mounts the `skill-office` row unconditionally in every mode
    // (the row has shipped in dsh-web-app since 0.4.0-rc.1), so this composition must never
    // register a second `dsh-office` provider — a duplicate aborts Host startup with
    // `a skill provider named "dsh-office" is already registered`.
    expect(resolveOfficeConfig(root, source, home, platform)).toEqual({ source, root: join(home, 'dsh-runtimes', PRIMARY_RUNTIME_INSTALL_NAME), mountSkills: false })
    const archive = join(root, 'Resources', 'app.asar')
    const packaged = join(root, 'Resources', 'runtime', 'x64', 'primary-runtime')
    expect(() => resolveOfficeConfig(archive, undefined, home, platform)).toThrow('requires the bundled primary runtime path')
    expect(resolveOfficeConfig(archive, packaged, home, platform)).toEqual({ source: packaged, root: join(home, 'dsh-runtimes', PRIMARY_RUNTIME_INSTALL_NAME), mountSkills: false })
    expect(PRIMARY_RUNTIME_INSTALL_NAME).not.toBe('dsh-primary-runtime')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

it('exposes no Office composition on a platform whose package ships no payload', async () => {
  const root = await mkdtemp(join(tmpdir(), 'next-office-config-linux-'))
  try {
    const home = join(root, 'home')
    const source = join(root, 'Resources', 'runtime', 'x64', 'primary-runtime')
    const archive = join(root, 'Resources', 'app.asar')
    // A Linux package forwards the payload path unconditionally but ships no payload: configuring
    // the skill registry from it would abort Host startup instead of leaving Office unavailable.
    expect(resolveOfficeConfig(archive, source, home, 'linux')).toBeUndefined()
    expect(resolveOfficeConfig(archive, undefined, home, 'linux')).toBeUndefined()
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
