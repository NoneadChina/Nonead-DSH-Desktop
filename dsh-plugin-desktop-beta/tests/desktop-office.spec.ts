import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import Include from '@deepseek-ai/cordis-plugin-include'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import { PersistedSessionDataService } from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import * as ToolRegistryNative from '@deepseek-ai/dsh-tool-registry-native'
import { expect, it } from 'vitest'
import * as desktopOffice from '../src/desktop-office.ts'
import { desktopPrimaryRuntime, PRIMARY_RUNTIME_INSTALL_NAME, resolveDesktopOfficeConfig } from '../src/desktop-office.ts'
import { DESKTOP_PACKAGE_NAME } from '../src/product-identity.ts'

const require = createRequire(import.meta.url)
const officeAssets = join(dirname(require.resolve('@deepseek-ai/dsh-skill-office/package.json')), 'assets')
const nodeName = process.platform === 'win32' ? 'node.exe' : 'node'

it('loads Office skills from the bundled payload and removes them on disposal', async () => {
  const root = await mkdtemp(join(tmpdir(), 'desktop-office-'))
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
    ctx.loader.builtins.include = Include
    expect('default' in desktopOffice).toBe(false)
    expect(ctx.loader.unwrapExports(desktopOffice)).toBe(desktopOffice)
    const modules = new Map<string, unknown>([
      // 0.3 projects session state from the `sessionData` service, so a concrete provider has to
      // be mounted before the projection registry can apply.
      ['sessionData', PersistedSessionDataService], ['sessionProjections', SessionProjectionRegistry],
      ['agents', AgentRegistry], ['systemPrompt', SystemPrompt], ['tools', ToolRuntime],
      ['skills', SkillRegistry], ['office', desktopOffice],
    ])
    ctx.loader.internal = {
      version: 'v2',
      async import(specifier: string) {
        if (!modules.has(specifier)) throw new Error(`unexpected plugin ${specifier}`)
        return modules.get(specifier)
      },
    } as unknown as NonNullable<typeof ctx.loader.internal>
    const config = join(root, 'cordis.yml')
    await writeFile(config, [
      '- name: sessionData', '- name: sessionProjections', '- name: agents', '- name: systemPrompt', '- name: tools', '- name: skills', '- name: office',
      '  config:', `    source: ${JSON.stringify(source)}`,
      `    root: ${JSON.stringify(join(root, 'installed'))}`, '',
    ].join('\n'))
    await ctx.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(config).href } })
    await ctx.loader.await()
    for (const entry of ctx.loader.entries()) await entry.fiber?.await()
    // The native registry injects `tools`, so it can only mount after the composition provides them.
    await ctx.use(ToolRegistryNative)
    expect((await ctx.skills.list()).map(skill => skill.name)).toEqual(['office'])
    expect((await ctx.skills.get('office'))?.resourceBase).toEqual({
      kind: 'directory',
      path: join(assets, 'office').replaceAll('\\', '/'),
    })
    const content = (await ctx.skills.get('office'))?.content ?? ''
    expect(content).toContain('document_recalculate')
    expect(content.length).toBeGreaterThan(0)
    // The bundled skill document no longer interpolates the runtime paths, so only its own content
    // is asserted here; `resourceBase` above still proves the asset directory is the one we ship.
    expect(ctx.tools.getAll().map(tool => tool.name)).toEqual(['load_workspace_dependencies'])
    const entry = [...ctx.loader.entries()].find(entry => entry.options.name === 'office')
    expect(entry).toBeDefined()
    await entry?.fiber?.dispose()
    expect(await ctx.skills.list()).toEqual([])
    expect(ctx.tools.getAll()).toEqual([])
  } finally {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

it('locates the payload beside the packaged application or under the development build tree', () => {
  const packageRoot = join('/repo', DESKTOP_PACKAGE_NAME)
  expect(desktopPrimaryRuntime({ packaged: true, resourcesPath: '/app/Contents/Resources', packageRoot: '/app/Contents/Resources/app', arch: 'arm64', environment: {} }))
    .toEqual({ source: join('/app/Contents/Resources', 'runtime', 'arm64', 'primary-runtime'), required: true })
  expect(desktopPrimaryRuntime({ packaged: false, resourcesPath: '/electron/resources', packageRoot, arch: 'x64', environment: {} }))
    .toEqual({ source: join(packageRoot, '.desktop-build', 'runtime', 'x64', 'primary-runtime'), required: false })
  // The upstream development launcher names the payload directory explicitly; the override keeps the packaged requirement.
  expect(desktopPrimaryRuntime({ packaged: true, resourcesPath: '/app/Contents/Resources', packageRoot, arch: 'x64', environment: { DSH_DESKTOP_PRIMARY_RUNTIME_DIR: '/custom/primary-runtime' } }))
    .toEqual({ source: resolve('/custom/primary-runtime'), required: true })
  expect(desktopPrimaryRuntime({ packaged: false, resourcesPath: '/electron/resources', packageRoot, arch: 'x64', environment: { DSH_DESKTOP_PRIMARY_RUNTIME_DIR: '' } }))
    .toEqual({ source: join(packageRoot, '.desktop-build', 'runtime', 'x64', 'primary-runtime'), required: false })
})

it('defers the Office skill provider to the Web composition and requires a prepared payload for a packaged Host', async () => {
  const root = await mkdtemp(join(tmpdir(), 'desktop-office-config-'))
  try {
    const home = join(root, 'home')
    const source = join(root, '.desktop-build', 'runtime', 'arm64', 'primary-runtime')
    expect(resolveDesktopOfficeConfig(undefined, home)).toBeUndefined()
    expect(resolveDesktopOfficeConfig({ source, required: false }, home)).toBeUndefined()
    expect(() => resolveDesktopOfficeConfig({ source, required: true }, home)).toThrow('bundled primary runtime is missing')
    await mkdir(source, { recursive: true })
    await writeFile(join(source, 'runtime.json'), '{}')
    const expected = { source, root: join(home, 'dsh-runtimes', PRIMARY_RUNTIME_INSTALL_NAME) }
    // The official Web composition mounts the `skill-office` row unconditionally in every mode
    // (the row has shipped in dsh-web-app since 0.4.0-rc.1), so this composition must never
    // register a second `dsh-office` provider — a duplicate aborts Host startup with
    // `a skill provider named "dsh-office" is already registered`.
    expect(resolveDesktopOfficeConfig({ source, required: false }, home)).toEqual({ ...expected, mountSkills: false })
    expect(resolveDesktopOfficeConfig({ source, required: true }, home)).toEqual({ ...expected, mountSkills: false })
    // The official Desktop installs its payload as dsh-primary-runtime in the shared ~/.dsh; an edition must not replace it.
    expect(PRIMARY_RUNTIME_INSTALL_NAME).toBe(`${DESKTOP_PACKAGE_NAME}-primary-runtime`)
    expect(PRIMARY_RUNTIME_INSTALL_NAME).not.toBe('dsh-primary-runtime')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
