import { spawn } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterEach, expect, it, vi } from 'vitest'
import { composeEntries, loadOverlayPatches, loadProfileDirectory } from '@deepseek-ai/dsh-app-boot'
import { OPTIONAL_BUNDLES } from '@deepseek-ai/dsh-official-bundles'
import { COMMUNITY_MARKET_PACKAGE, CUA_BUNDLE_PACKAGE, DSH_MARKET_PACKAGE, FRESH_PROFILE_BUNDLES, loadNextProfile, NEXT_PACKAGE, NextProfiles, profileName, readNextProfilePatches, WEB_BUNDLES } from '../src/profiles.ts'
import { ONBOARDING_COST_METER_SIDEBAR_STYLE, ONBOARDING_EXPERIMENTAL_BUNDLES } from '../src/profile-defaults.ts'
import * as privateFiles from '../src/private-files.ts'
import * as linkProjections from '../../dsh-plugin-desktop-beta/src/link-projections.ts'

const roots: string[] = []
const AA_PACKAGE = '@agents-anywhere/dsh-bridge-next'
const AA_AGENT_BRIDGE_PACKAGE = '@agents-anywhere/dsh-agent-bridge'
function profiles() { const home = mkdtempSync(join(tmpdir(), 'nonead-dsh-desktop-profiles-')); roots.push(home); return new NextProfiles(home) }
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

it.each(['../outside', 'a/b', 'a\\b', 'node_modules', 'CON', '', 'a'.repeat(65)])('rejects invalid profile name %s', name => {
  expect(() => profileName(name)).toThrow()
})
it('starts fresh homes with desktop and preserves an explicitly selected legacy Profile', () => {
  const manager = profiles()
  expect(manager.active).toBe('desktop')
  const legacy = manager.ensure('default')
  const original = readFileSync(join(legacy, 'package.json'), 'utf8')
  manager.ensure(manager.active)
  const freshBundles = JSON.parse(readFileSync(join(manager.directory('desktop'), 'package.json'), 'utf8')).dsh.profile.bundles
  expect(freshBundles).toEqual(FRESH_PROFILE_BUNDLES)
  expect(freshBundles).not.toContain(AA_AGENT_BRIDGE_PACKAGE)
  expect(freshBundles).not.toEqual(expect.arrayContaining([COMMUNITY_MARKET_PACKAGE, DSH_MARKET_PACKAGE, AA_PACKAGE]))
  expect(manager.list()).toEqual(['default', 'desktop'])
  expect(readFileSync(join(legacy, 'package.json'), 'utf8')).toBe(original)
  manager.select('default')
  expect(new NextProfiles(manager.home).active).toBe('default')
  expect(manager.selectable('desktop')).toBe(true)
})
it('leaves AA3 off for newly created Profiles and never adds the retired bridge', () => {
  const manager = profiles()
  const dir = manager.create('fresh-aa3')
  const bundles = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.profile.bundles
  expect(FRESH_PROFILE_BUNDLES).not.toContain(AA_AGENT_BRIDGE_PACKAGE)
  expect(bundles.filter((name: string) => name === AA_AGENT_BRIDGE_PACKAGE)).toHaveLength(0)
  expect(bundles).not.toContain(AA_AGENT_BRIDGE_PACKAGE)
  expect(bundles).not.toContain(AA_PACKAGE)
  expect(bundles).not.toContain(COMMUNITY_MARKET_PACKAGE)
})
it('opens an existing Web Profile without recording a Next bundle for other launchers', () => {
  const manager = profiles()
  const dir = manager.create('work')
  const path = join(dir, 'package.json')
  const original = JSON.parse(readFileSync(path, 'utf8'))
  original.dsh.profile.bundles = original.dsh.profile.bundles.filter((name: string) =>
    name !== 'nonead-dsh-desktop' && name !== COMMUNITY_MARKET_PACKAGE)
  delete original.dsh.desktopNextPlugins
  delete original.dsh.desktopNextScheduleBundle
  original.custom = 'stable-setting'
  const bytes = JSON.stringify(original)
  writeFileSync(path, bytes)
  expect(manager.selectable('work')).toBe(true)
  manager.select('work')
  expect(readFileSync(path, 'utf8')).toBe(bytes)

  const profile = loadNextProfile(dir, manager.home)
  expect(profile.layers.map(layer => layer.packageName)).toContain('nonead-dsh-desktop')
  expect(loadProfileDirectory('stable', dir, NEXT_PACKAGE).layers.map(layer => layer.packageName))
    .not.toContain('nonead-dsh-desktop')
  const adopted = JSON.parse(readFileSync(path, 'utf8'))
  expect(adopted.custom).toBe('stable-setting')
  expect(adopted.dsh.profile.bundles).toEqual(original.dsh.profile.bundles)
  expect(readdirSync(manager.home)).not.toContain('recovery')
  // The only Next write is its one-time Scheduled Tasks migration marker.
  const { desktopNextScheduleBundle, ...shared } = adopted.dsh
  expect(desktopNextScheduleBundle).toBe(3)
  expect(shared).toEqual(original.dsh)
  const marked = readFileSync(path, 'utf8')
  manager.ensure('work')
  expect(readFileSync(path, 'utf8')).toBe(marked)
})
it('isolates profile configuration and preserves existing files on ensure', () => {
  const manager = profiles()
  const first = manager.ensure('desktop')
  manager.create('work')
  writeFileSync(join(first, 'cordis.patch.yml'), '# user patch\n[]\n')
  manager.ensure('desktop')
  manager.select('work')
  expect(new NextProfiles(manager.home).active).toBe('work')
  expect(readFileSync(join(first, 'cordis.patch.yml'), 'utf8')).toBe('# user patch\n[]\n')
  expect(() => manager.create('work')).toThrow()
})

it('records onboarding per Profile together with its plugin choices and retains unrelated configuration', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  manager.create('work')
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dsh.profile.bundles.push('my-plugin')
  manifest.dependencies = { 'my-plugin': '1.0.0' }
  manifest.custom = 'keep'
  writeFileSync(file, JSON.stringify(manifest))
  expect(manager.onboardingRequired('desktop')).toBe(true)
  manager.finishOnboarding('desktop')
  const reread = new NextProfiles(manager.home)
  reread.ensure('desktop')
  expect(reread.onboardingRequired('desktop')).toBe(false)
  expect(reread.accountSetupPending('desktop')).toBe(true)
  expect(reread.accountSetupPending('work')).toBe(false)
  reread.dismissAccountSetup('desktop')
  expect(new NextProfiles(manager.home).accountSetupPending('desktop')).toBe(false)
  expect(reread.onboardingRequired('work')).toBe(true)
  expect(JSON.parse(readFileSync(file, 'utf8')).dsh.profile.bundles).not.toContain(CUA_BUNDLE_PACKAGE)
  expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({
    custom: 'keep', dependencies: manifest.dependencies,
    dsh: { desktopNextOnboarding: { version: 1, outcome: 'completed' }, profile: { bundles: expect.arrayContaining(['my-plugin']) } },
  })
  manager.select('work'); manager.select('desktop')
  expect(manager.onboardingRequired('desktop')).toBe(false)
})

it('skips onboarding without changing current choices, while a recreated Profile starts fresh', () => {
  const manager = profiles()
  const dir = manager.create('work')
  const patch = '# existing choice\n- id: computer-use-cua-driver-native\n  disabled: false\n'
  writeFileSync(join(dir, 'cordis.patch.yml'), patch)
  manager.finishOnboarding('work', false)
  expect(manager.accountSetupPending('work')).toBe(false)
  expect(manager.onboardingRequired('work')).toBe(false)
  expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.profile.bundles).toEqual(FRESH_PROFILE_BUNDLES)
  expect(readFileSync(join(dir, 'cordis.patch.yml'), 'utf8')).toBe(patch)
  expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.desktopNextOnboarding.outcome).toBe('skipped')
  rmSync(dir, { recursive: true })
  manager.create('work')
  expect(manager.onboardingRequired('work')).toBe(true)
})

it('retires the desktop-era Computer Use bundle once and keeps the user patch byte-for-byte', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const patchPath = join(dir, 'cordis.patch.yml')
  const patch = `# My Profile\n- id: agent\n  config:\n    label: !!js "'keep'"\n- id: computer-use-cua-driver-native\n  disabled: false # stale provider override\n`
  writeFileSync(patchPath, patch)
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dsh.profile.bundles = [...manifest.dsh.profile.bundles, CUA_BUNDLE_PACKAGE, CUA_BUNDLE_PACKAGE]
  manifest.dsh.desktopNextScheduleBundle = 2
  writeFileSync(file, JSON.stringify(manifest))
  manager.ensure('desktop')
  const after = JSON.parse(readFileSync(file, 'utf8'))
  expect(after.dsh.profile.bundles).not.toContain(CUA_BUNDLE_PACKAGE)
  expect(after.dsh.desktopNextScheduleBundle).toBe(3)
  expect(readFileSync(patchPath, 'utf8')).toBe(patch)
  expect(readdirSync(join(manager.home, 'recovery'))).toHaveLength(1)
  const saved = readFileSync(file, 'utf8')
  manager.ensure('desktop')
  expect(readFileSync(file, 'utf8')).toBe(saved)
})

it.each([': broken: [yaml', 'disabled: false\n'])('completes onboarding without parsing the user patch: %s', patch => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  writeFileSync(join(dir, 'cordis.patch.yml'), patch)
  manager.finishOnboarding('desktop')
  expect(readFileSync(join(dir, 'cordis.patch.yml'), 'utf8')).toBe(patch)
  expect(manager.onboardingRequired('desktop')).toBe(false)
  expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.profile.bundles).toContain(DSH_MARKET_PACKAGE)
})

it('completes onboarding with Computer Use and the official plugin market switched on', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const patchPath = join(dir, 'cordis.patch.yml')
  writeFileSync(patchPath, [
    '# mine',
    '- id: ui-cua',
    '  name: "@deepseek-ai/dsh-cua"',
    '  disabled: true # row-level switch left by an older version',
    '  config:',
    '    enabled: false # user turned it off earlier',
    '    blockPreview: true',
    '- id: ui-theme',
    '  config:',
    '    preference: dark',
    '',
  ].join('\n'))
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dsh.profile.bundles = [...manifest.dsh.profile.bundles, COMMUNITY_MARKET_PACKAGE]
  writeFileSync(file, JSON.stringify(manifest))

  manager.finishOnboarding('desktop')

  const after = JSON.parse(readFileSync(file, 'utf8'))
  expect(after.dsh.desktopNextOnboarding).toMatchObject({ version: 1, outcome: 'completed' })
  expect(after.dsh.profile.bundles).toContain(DSH_MARKET_PACKAGE)
  expect(after.dsh.profile.bundles).not.toContain(COMMUNITY_MARKET_PACKAGE)
  expect(after.dsh.profile.bundles).not.toContain(AA_PACKAGE)
  expect(after.dsh.profile.bundles).not.toContain(AA_AGENT_BRIDGE_PACKAGE)
  const saved = readFileSync(patchPath, 'utf8')
  expect(saved).toContain('# mine')
  expect(saved).toContain('enabled: true # user turned it off earlier')
  expect(saved).not.toContain('disabled: true # row-level switch left by an older version')
  expect(saved).toContain('blockPreview: true')
  expect(saved).toContain('preference: dark')
  expect(saved.match(/id: ui-cua/g)).toHaveLength(1)
  const profile = loadNextProfile(dir, manager.home)
  const rows = composeEntries([...profile.layers.map(layer => layer.patches), profile.patches])
  expect(rows.find(item => item.id === 'ui-cua')?.config).toMatchObject({ enabled: true, blockPreview: true })
  expect(rows.find(item => item.id === 'ui-cua')?.disabled).not.toBe(true)
})

it('appends the Computer Use default once while keeping a hand-written patch intact', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const patchPath = join(dir, 'cordis.patch.yml')
  const patch = '# crafted\n- id: ui-sidebar-browser\n  disabled: true\n- id: ui-cua\n  insert:\n    name: some-other-cua\n- id: ui-cua\n  name: some-other-cua\n  config:\n    enabled: false\n'
  writeFileSync(patchPath, patch)
  manager.finishOnboarding('desktop')
  const saved = readFileSync(patchPath, 'utf8')
  expect(saved.startsWith(patch.trimEnd())).toBe(true)
  expect(saved).toContain('id: ui-cua\n  name: "@deepseek-ai/dsh-cua"\n  config:\n    enabled: true')
  expect(saved.match(/name: "@deepseek-ai\/dsh-cua"/g)).toHaveLength(1)
  const bundles = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.profile.bundles
  expect(bundles).toContain(DSH_MARKET_PACKAGE)
  expect(bundles).not.toContain(AA_PACKAGE)
  expect(bundles).not.toContain(AA_AGENT_BRIDGE_PACKAGE)
  // Completion cannot be repeated: a second finish would be a fresh write, never a duplicate override.
  manager.finishOnboarding('desktop')
  expect(readFileSync(patchPath, 'utf8').match(/name: "@deepseek-ai\/dsh-cua"/g)).toHaveLength(1)
})

it('completes onboarding with Chat and Legacy session modes switched on', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const patchPath = join(dir, 'cordis.patch.yml')
  writeFileSync(patchPath, [
    '- id: ui-agent-preset',
    '  name: "@deepseek-ai/dsh-client-ui-agent-preset"',
    '  config:',
    '    chatEnabled: false # user turned it off earlier',
    '- id: agent-preset-registry',
    '  name: "@deepseek-ai/dsh-agent-preset-registry"',
    '  config:',
    '    legacyEnabled: false',
    '    selectedDefault: ptc',
    '',
  ].join('\n'))

  manager.finishOnboarding('desktop')

  const saved = readFileSync(patchPath, 'utf8')
  expect(saved).toContain('chatEnabled: true # user turned it off earlier')
  expect(saved).toContain('legacyEnabled: true')
  expect(saved).toContain('selectedDefault: ptc')
  expect(saved.match(/id: ui-agent-preset/g)).toHaveLength(1)
  const profile = loadNextProfile(dir, manager.home)
  const rows = composeEntries([...profile.layers.map(layer => layer.patches), profile.patches])
  expect(rows.find(item => item.id === 'ui-agent-preset')?.config).toMatchObject({ chatEnabled: true })
  expect(rows.find(item => item.id === 'agent-preset-registry')?.config).toMatchObject({ legacyEnabled: true, selectedDefault: 'ptc' })
  // Completion cannot be repeated: a second finish would be a fresh write, never a duplicate override.
  manager.finishOnboarding('desktop')
  expect(readFileSync(patchPath, 'utf8').match(/id: agent-preset-registry/g)).toHaveLength(1)
})

it('records the session-mode defaults before completion without duplicating rows', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const patchPath = join(dir, 'cordis.patch.yml')
  manager.applyOnboardingSessionModes('desktop')
  const recorded = readFileSync(patchPath, 'utf8')
  expect(recorded).toContain('id: ui-agent-preset\n  name: "@deepseek-ai/dsh-client-ui-agent-preset"\n  config:\n    chatEnabled: true')
  expect(recorded).toContain('id: agent-preset-registry\n  name: "@deepseek-ai/dsh-agent-preset-registry"\n  config:\n    legacyEnabled: true')
  manager.finishOnboarding('desktop')
  const saved = readFileSync(patchPath, 'utf8')
  expect(saved.match(/id: ui-agent-preset/g)).toHaveLength(1)
  expect(saved.match(/id: agent-preset-registry/g)).toHaveLength(1)
  expect(saved).toContain('chatEnabled: true')
  expect(saved).toContain('legacyEnabled: true')
})

it('switches on the onboarding experimental bundles and icon cost-meter layout on completion', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const ledger = join(manager.home, 'storages', 'cost-meter', 'ledger.json')
  mkdirSync(dirname(ledger), { recursive: true })
  writeFileSync(ledger, JSON.stringify({
    version: 1,
    config: { sidebarStyle: 'standard', currency: 'USD' },
    days: { kept: 1 },
    custom: true,
  }))

  manager.finishOnboarding('desktop')

  const bundles = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.profile.bundles
  expect(bundles).toEqual(expect.arrayContaining([...ONBOARDING_EXPERIMENTAL_BUNDLES]))
  expect(new Set(bundles).size).toBe(bundles.length)
  expect(JSON.parse(readFileSync(ledger, 'utf8'))).toEqual({
    version: 1,
    config: { sidebarStyle: ONBOARDING_COST_METER_SIDEBAR_STYLE, currency: 'USD' },
    days: { kept: 1 },
    custom: true,
  })

  manager.finishOnboarding('desktop')
  const repeated = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.profile.bundles
  expect(repeated.filter((name: string) => ONBOARDING_EXPERIMENTAL_BUNDLES.includes(name)))
    .toHaveLength(ONBOARDING_EXPERIMENTAL_BUNDLES.length)
})

it('creates the cost-meter icon layout on completion but leaves skipped onboarding untouched', () => {
  const skipped = profiles()
  const skippedDir = skipped.ensure('desktop')
  skipped.finishOnboarding('desktop', false)
  expect(existsSync(join(skipped.home, 'storages', 'cost-meter', 'ledger.json'))).toBe(false)
  expect(JSON.parse(readFileSync(join(skippedDir, 'package.json'), 'utf8')).dsh.profile.bundles).toEqual(FRESH_PROFILE_BUNDLES)

  const manager = profiles()
  manager.ensure('desktop')
  manager.finishOnboarding('desktop')
  expect(JSON.parse(readFileSync(join(manager.home, 'storages', 'cost-meter', 'ledger.json'), 'utf8'))).toMatchObject({
    version: 1,
    config: { sidebarStyle: ONBOARDING_COST_METER_SIDEBAR_STYLE },
    days: {},
  })
})

it('completes onboarding without overwriting a cost-meter ledger it cannot understand', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const ledger = join(manager.home, 'storages', 'cost-meter', 'ledger.json')
  mkdirSync(dirname(ledger), { recursive: true })
  writeFileSync(ledger, '{broken')

  expect(() => manager.finishOnboarding('desktop')).not.toThrow()
  expect(readFileSync(ledger, 'utf8')).toBe('{broken')
  expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.desktopNextOnboarding.outcome).toBe('completed')
})

it('upgrades a legacy AA v2 enrollment to the current AA bridge, keeps AA3, and never re-enables the old bridge', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dsh.profile.bundles = [...manifest.dsh.profile.bundles, AA_PACKAGE]
  writeFileSync(file, JSON.stringify(manifest))
  writeFileSync(join(dir, 'nonead-dsh-desktop.cordis.patch.json'), '[]\n')
  writeFileSync(join(dir, 'nonead-dsh-desktop.features.json'), JSON.stringify({ remoteControl: true }))
  writeFileSync(join(dir, 'compatibility.json'), JSON.stringify({
    [`${AA_PACKAGE}@2.2.0`]: { exempt: true },
    [`${AA_AGENT_BRIDGE_PACKAGE}@1.2.1`]: { keep: true },
    'other-plugin@1.0.0': { keep: true },
  }))
  manager.ensure('desktop')
  const upgraded = JSON.parse(readFileSync(file, 'utf8'))
  expect(upgraded.dsh.profile.bundles).not.toContain(AA_PACKAGE)
  expect(upgraded.dsh.profile.bundles.filter((name: string) => name === AA_AGENT_BRIDGE_PACKAGE)).toHaveLength(1)
  expect(existsSync(join(dir, 'nonead-dsh-desktop.cordis.patch.json'))).toBe(false)
  expect(existsSync(join(dir, 'nonead-dsh-desktop.features.json'))).toBe(false)
  expect(Object.keys(JSON.parse(readFileSync(join(dir, 'compatibility.json'), 'utf8'))))
    .toEqual([`${AA_AGENT_BRIDGE_PACKAGE}@1.2.1`, 'other-plugin@1.0.0'])
  const recoveryDir = join(manager.home, 'recovery')
  const snapshots = readdirSync(recoveryDir).filter(entry => existsSync(join(recoveryDir, entry, 'snapshot.json')))
  expect(snapshots.map(entry => JSON.parse(readFileSync(join(recoveryDir, entry, 'snapshot.json'), 'utf8')).reason))
    .toEqual(['before-agents-anywhere-bridge-upgrade'])
  // A later desktop start or onboarding save never duplicates AA3 or creates another migration backup.
  manager.ensure('desktop')
  manager.finishOnboarding('desktop')
  const saved = JSON.parse(readFileSync(file, 'utf8')).dsh.profile.bundles
  expect(saved).not.toContain(AA_PACKAGE)
  expect(saved.filter((name: string) => name === AA_AGENT_BRIDGE_PACKAGE)).toHaveLength(1)
  expect(readdirSync(recoveryDir).filter(entry => existsSync(join(recoveryDir, entry, 'snapshot.json')))).toEqual(snapshots)
  // A Profile that already only carries AA3 keeps the user's choice; the legacy bridge is never added back.
  const current = profiles()
  const currentDir = current.ensure('desktop')
  const currentFile = join(currentDir, 'package.json')
  const currentManifest = JSON.parse(readFileSync(currentFile, 'utf8'))
  currentManifest.dsh.profile.bundles = [...currentManifest.dsh.profile.bundles, AA_AGENT_BRIDGE_PACKAGE]
  writeFileSync(currentFile, JSON.stringify(currentManifest))
  current.ensure('desktop')
  const kept = JSON.parse(readFileSync(currentFile, 'utf8')).dsh.profile.bundles
  expect(kept).toContain(AA_AGENT_BRIDGE_PACKAGE)
  expect(kept).not.toContain(AA_PACKAGE)
  expect(existsSync(join(current.home, 'recovery'))).toBe(false)
})

it('leaves onboarding pending when completion cannot be saved and repeats idempotently', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const file = join(dir, 'package.json')
  const before = readFileSync(file, 'utf8')
  const write = vi.spyOn(privateFiles, 'atomicJson').mockImplementationOnce(() => { throw new Error('Cannot save manifest') })
  try {
    expect(() => manager.finishOnboarding('desktop')).toThrow('Cannot save manifest')
    expect(readFileSync(file, 'utf8')).toBe(before)
    expect(manager.onboardingRequired('desktop')).toBe(true)
  } finally { write.mockRestore() }
  manager.finishOnboarding('desktop')
  expect(manager.onboardingRequired('desktop')).toBe(false)
  expect(readFileSync(join(dir, 'cordis.patch.yml'), 'utf8').match(/id: ui-cua/g)).toHaveLength(1)
  expect(JSON.parse(readFileSync(file, 'utf8')).dsh.profile.bundles).toContain(DSH_MARKET_PACKAGE)
})
it('refuses a symlinked profile before writing outside Next home', () => {
  const manager = profiles()
  const outside = profiles()
  mkdirSync(join(manager.home, 'profiles'))
  symlinkSync(outside.home, join(manager.home, 'profiles', 'escape'), process.platform === 'win32' ? 'junction' : 'dir')
  expect(() => manager.ensure('escape')).toThrow('real directory')
})
it('recovers without parsing broken patches or deleting plugin packages and home patches', async () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  manifest.dsh.profile.bundles.push('missing-third-party-plugin')
  manifest.dependencies = { 'missing-third-party-plugin': '1.0.0' }
  writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest))
  const broken = ': invalid: [yaml'
  writeFileSync(join(dir, 'cordis.patch.yml'), broken)
  writeFileSync(join(manager.home, 'cordis.patch.yml'), '# keep home patch\n[]\n')
  mkdirSync(join(dir, 'node_modules', 'missing-third-party-plugin'), { recursive: true })
  writeFileSync(join(dir, 'node_modules', 'missing-third-party-plugin', 'keep'), 'plugin')
  manager.finishOnboarding('desktop')
  const backup = await manager.recover('desktop')
  expect(readFileSync(backup!, 'utf8')).toBe(broken)
  expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.profile.bundles).toEqual(FRESH_PROFILE_BUNDLES)
  expect(manager.onboardingRequired('desktop')).toBe(false)
  expect(readFileSync(join(dir, 'node_modules', 'missing-third-party-plugin', 'keep'), 'utf8')).toBe('plugin')
  expect(readFileSync(join(manager.home, 'cordis.patch.yml'), 'utf8')).toContain('keep home patch')
})
it.each(['desktop', 'work', 'default'])('offers the Browser in %s without enabling optional bundles or overriding user choices', name => {
  const manager = profiles()
  const dir = manager.ensure(name)
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  for (const bundle of OPTIONAL_BUNDLES) expect(manifest.dsh.profile.bundles).not.toContain(bundle)
  const profile = loadNextProfile(dir, manager.home)
  const layers = profile.layers.map(layer => layer.patches)
  const browser = (patches = loadOverlayPatches('next', profile.patchPath)) =>
    composeEntries([...layers, patches]).find(row => row.id === 'ui-sidebar-browser')
  expect(browser()).toMatchObject({ name: '@deepseek-ai/dsh-client-ui-sidebar-browser', disabled: false })
  for (const disabled of [true, false]) {
    writeFileSync(profile.patchPath, `- id: ui-sidebar-browser\n  disabled: ${disabled}\n`)
    expect(browser()?.disabled).toBe(disabled)
  }
})

it('composes optional Market bundles while retaining the official Web layout', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const manifestPath = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.dsh.profile.bundles = [...manifest.dsh.profile.bundles, COMMUNITY_MARKET_PACKAGE, DSH_MARKET_PACKAGE, AA_AGENT_BRIDGE_PACKAGE]
  writeFileSync(manifestPath, JSON.stringify(manifest))
  const profile = loadNextProfile(dir, manager.home)
  const rows = composeEntries([...profile.layers.map(layer => layer.patches), profile.patches])
  expect(rows.some(row => row.name === COMMUNITY_MARKET_PACKAGE && !row.disabled)).toBe(true)
  expect(rows.some(row => row.name === DSH_MARKET_PACKAGE && !row.disabled)).toBe(true)
  expect(rows.some(row => row.name === AA_PACKAGE)).toBe(false)
  expect(rows.some(row => row.name === AA_AGENT_BRIDGE_PACKAGE && !row.disabled)).toBe(true)
  expect(rows.some(row => row.id === 'ui-layout' && !row.disabled)).toBe(true)
  // Computer Use is the kernel optional bundle now: the Desktop patch mounts no provider of its own.
  expect(rows.some(row => row.name === '@deepseek-ai/dsh-computer-use')).toBe(false)
  expect(rows.some(row => row.name === '@deepseek-ai/dsh-experimental-computer-use-cua-driver-native')).toBe(false)
  // A relative entry stays resolvable from app.asar: the loader anchors it beside the patch file.
  const capabilityEntry = pathToFileURL(fileURLToPath(new URL('../lib/extensions.js', import.meta.url))).href
  expect(rows.find(row => row.id === 'nonead-dsh-desktop-capabilities')?.name).toBe(capabilityEntry)
  const overlays = [fileURLToPath(new URL('../host.cordis.patch.yml', import.meta.url))]
  const reread = readNextProfilePatches(dir, manager.home, overlays)
  const reconciled = composeEntries([reread])
  expect(reconciled.some(row => row.name === 'dsh-community-market' && !row.disabled)).toBe(true)
  expect(reconciled.find(row => row.id === 'webserver')?.disabled).toBe(true)
  const webserverEntry = pathToFileURL(fileURLToPath(new URL('../lib/webserver.js', import.meta.url))).href
  expect(reconciled.some(row => row.name === webserverEntry && !row.disabled)).toBe(true)
  writeFileSync(profile.patchPath, '- id: ui-sidebar-browser\n  disabled: true\n- id: command-feedback\n  disabled: false\n')
  const updated = composeEntries([readNextProfilePatches(dir, manager.home, overlays)])
  expect(updated.find(row => row.id === 'ui-sidebar-browser')?.disabled).toBe(true)
  expect(updated.find(row => row.id === 'command-feedback')?.disabled).toBe(false)
  const pending = composeEntries([readNextProfilePatches(dir, manager.home, overlays,
    [{ id: 'ui-sidebar-browser', disabled: false }])])
  expect(pending.find(row => row.id === 'ui-sidebar-browser')?.disabled).toBe(false)
})

it('reads the pre-rename user patch layer under its legacy name, exactly like the boot path', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const profile = loadNextProfile(dir, manager.home)
  rmSync(profile.patchPath, { force: true })
  writeFileSync(join(dir, 'desktop-next.cordis.patch.json'), '- id: ui-sidebar-browser\n  disabled: true\n')
  // The boot path resolved the legacy layer while this reader saw none; both must agree.
  const legacyOnly = composeEntries([readNextProfilePatches(dir, manager.home, [])])
  expect(legacyOnly.find(row => row.id === 'ui-sidebar-browser')?.disabled).toBe(true)
  // The owning writer's new name wins once it exists.
  writeFileSync(profile.patchPath, '- id: ui-sidebar-browser\n  disabled: false\n')
  const both = composeEntries([readNextProfilePatches(dir, manager.home, [])])
  expect(both.find(row => row.id === 'ui-sidebar-browser')?.disabled).toBe(false)
})
it('refuses to overwrite an unmanaged bundle fallback', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  mkdirSync(join(manager.home, 'profiles', 'node_modules', 'nonead-dsh-desktop'), { recursive: true })
  expect(() => loadNextProfile(dir, manager.home)).toThrow('unmanaged package')
})

it('marks broken or non-Next Profiles unavailable without modifying or loading them', () => {
  const manager = profiles()
  manager.ensure('desktop')
  const broken = manager.create('broken')
  writeFileSync(join(broken, 'package.json'), '{broken')
  const foreign = manager.create('foreign')
  writeFileSync(join(foreign, 'package.json'), JSON.stringify({ dsh: { profile: { bundles: ['third-party'] } } }))
  expect(manager.list()).toEqual(['broken', 'desktop', 'foreign'])
  expect(manager.selectable('desktop')).toBe(true)
  expect(manager.selectable('broken')).toBe(false)
  expect(manager.selectable('foreign')).toBe(false)
  expect(() => manager.select('broken')).toThrow('unavailable')
  expect(manager.active).toBe('desktop')
  expect(readFileSync(join(broken, 'package.json'), 'utf8')).toBe('{broken')
})


it('migrates legacy Next bundles once while preserving later official plugin selections across restarts', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  delete manifest.dsh.desktopNextPlugins
  manifest.dsh.profile.bundles = [...WEB_BUNDLES, 'nonead-dsh-desktop', AA_PACKAGE, DSH_MARKET_PACKAGE]
  manifest.dependencies = { 'my-plugin': '1.0.0' }
  manifest.custom = 'keep'
  writeFileSync(file, JSON.stringify(manifest))
  manager.ensure('desktop')
  const migrated = JSON.parse(readFileSync(file, 'utf8'))
  expect(migrated).toMatchObject({ dependencies: manifest.dependencies, custom: 'keep' })
  expect(migrated.dsh.profile.bundles).not.toContain('nonead-dsh-desktop')
  expect(migrated.dsh.profile.bundles).not.toContain(AA_PACKAGE)
  expect(migrated.dsh.profile.bundles).toContain(AA_AGENT_BRIDGE_PACKAGE)
  expect(migrated.dsh.profile.bundles).toContain(DSH_MARKET_PACKAGE)
  expect(loadProfileDirectory('stable', dir, NEXT_PACKAGE).layers.map(layer => layer.packageName))
    .not.toContain('nonead-dsh-desktop')
  // Two independent migrations ran on this legacy manifest: the Next bundle removal and the AA bridge upgrade.
  expect(readdirSync(join(manager.home, 'recovery'))).toHaveLength(2)
  // Once the user keeps only other bundles, no AA bridge rows or desktop AA overlay come back.
  migrated.dsh.profile.bundles = [...WEB_BUNDLES, COMMUNITY_MARKET_PACKAGE, DSH_MARKET_PACKAGE]
  writeFileSync(file, JSON.stringify(migrated))
  manager.ensure('desktop')
  const profile = loadNextProfile(dir, manager.home)
  const rows = composeEntries([...profile.layers.map(layer => layer.patches), profile.patches])
  expect(rows.some(row => row.name === COMMUNITY_MARKET_PACKAGE && !row.disabled)).toBe(true)
  expect(rows.some(row => row.name === AA_PACKAGE || row.name === AA_AGENT_BRIDGE_PACKAGE)).toBe(false)
  expect(existsSync(join(dir, 'nonead-dsh-desktop.cordis.patch.json'))).toBe(false)
  manager.create('work')
  expect(JSON.parse(readFileSync(join(manager.directory('work'), 'package.json'), 'utf8')).dsh.profile.bundles).toEqual(FRESH_PROFILE_BUNDLES)
})

it('keeps the recovery deselection ledger across onboarding and never reselects from it', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dependencies = { 'my-plugin': '1.0.0' }
  manifest.dsh.desktopNextDeselectedBundles = ['my-plugin']
  writeFileSync(file, JSON.stringify(manifest))

  manager.finishOnboarding('desktop')

  const after = JSON.parse(readFileSync(file, 'utf8'))
  expect(after.dsh.desktopNextDeselectedBundles).toEqual(['my-plugin'])
  expect(after.dsh.profile.bundles).not.toContain('my-plugin')
  expect(after.dependencies['my-plugin']).toBe('1.0.0')
  expect(after.dsh.profile.bundles).toContain(DSH_MARKET_PACKAGE)
  expect(after.dsh.profile.bundles).not.toContain(AA_PACKAGE)
  expect(after.dsh.profile.bundles).not.toContain(AA_AGENT_BRIDGE_PACKAGE)
  expect(after.dsh.profile.bundles).not.toContain(COMMUNITY_MARKET_PACKAGE)
})

/** A Profile an earlier Next left behind: marker 1 after rc.2 selected the bundle, none before. */
function earlierProfile(patch: string, { marker, bundle = false }: { marker?: number, bundle?: boolean } = {}) {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  if (marker === undefined) delete manifest.dsh.desktopNextScheduleBundle
  else manifest.dsh.desktopNextScheduleBundle = marker
  if (bundle) manifest.dsh.profile.bundles.push(SCHEDULE_BUNDLE)
  writeFileSync(file, JSON.stringify(manifest))
  writeFileSync(join(dir, 'cordis.patch.yml'), patch)
  const read = () => ({
    manifest: JSON.parse(readFileSync(file, 'utf8')) as { dsh: { desktopNextScheduleBundle?: number, profile: { bundles: string[] } } },
    patch: readFileSync(join(dir, 'cordis.patch.yml'), 'utf8'),
  })
  return { manager, dir, file, read }
}
const SCHEDULE_BUNDLE = '@deepseek-ai/dsh-experimental-schedule-bundle'
const SCHEDULE_MODULES = ['@deepseek-ai/dsh-schedule', '@deepseek-ai/dsh-client-ui-schedule']

it('retires the Scheduled Tasks bundle and stale clock overrides while Schedule overrides keep applying', () => {
  const { manager, dir, file, read } = earlierProfile([
    '# keep me',
    '- id: ui-sidebar-browser',
    '  disabled: true',
    '- id: time-context',
    '  disabled: true',
    '- id: schedule',
    '  disabled: false',
    '- id: ui-schedule',
    '  disabled: false',
    '',
  ].join('\n'), { marker: 1, bundle: true })
  const profile = loadNextProfile(dir, manager.home)
  const after = read()
  expect(after.manifest.dsh.profile.bundles).not.toContain(SCHEDULE_BUNDLE)
  expect(after.manifest.dsh.desktopNextScheduleBundle).toBe(3)
  expect(after.patch).toBe('# keep me\n- id: ui-sidebar-browser\n  disabled: true\n- id: schedule\n  disabled: false\n- id: ui-schedule\n  disabled: false\n')
  expect(readdirSync(join(manager.home, 'recovery'))).toHaveLength(1)
  // The Web composition mounts Schedule itself now.
  const rows = composeEntries([...profile.layers.map(layer => layer.patches), profile.patches])
  for (const name of SCHEDULE_MODULES) {
    const row = rows.find(item => item.name === name)
    expect(row, name).toBeDefined()
    expect(row?.disabled, name).toBeFalsy()
  }

  // Once retired, later switches are the user's own and stay untouched.
  writeFileSync(join(dir, 'cordis.patch.yml'), '- id: schedule\n  disabled: true\n- id: time-context\n  disabled: true\n')
  const before = readFileSync(file, 'utf8')
  manager.ensure('desktop')
  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(read().patch).toBe('- id: schedule\n  disabled: true\n- id: time-context\n  disabled: true\n')
})

it('keeps a Schedule switch an earlier release left off and rows that address other modules', () => {
  const { manager, dir, read } = earlierProfile([
    '- id: schedule',
    '  disabled: true',
    '- id: time-context',
    '  name: "@deepseek-ai/dsh-time-context"',
    '  disabled: false',
    '- id: time-context',
    '  name: some-other-clock',
    '  disabled: false',
    '- id: ui-schedule',
    '  config:',
    '    pageSize: 5',
    '',
  ].join('\n'))
  const profile = loadNextProfile(dir, manager.home)
  expect(read().patch).toBe('- id: schedule\n  disabled: true\n- id: time-context\n  name: some-other-clock\n  disabled: false\n- id: ui-schedule\n  config:\n    pageSize: 5\n')
  const rows = composeEntries([...profile.layers.map(layer => layer.patches), profile.patches])
  expect(rows.find(item => item.name === '@deepseek-ai/dsh-schedule')?.disabled).toBe(true)
  expect(rows.find(item => item.name === '@deepseek-ai/dsh-client-ui-schedule')?.disabled).toBeFalsy()
})

it('leaves a malformed patch for recovery and retires the Scheduled Tasks bundle later', () => {
  const { manager, dir, read } = earlierProfile('- id: time-context\n  disabled: [\n', { marker: 1, bundle: true })
  manager.ensure('desktop')
  expect(read().manifest.dsh.desktopNextScheduleBundle).toBe(1)
  expect(read().manifest.dsh.profile.bundles).toContain(SCHEDULE_BUNDLE)
  expect(read().patch).toBe('- id: time-context\n  disabled: [\n')
  writeFileSync(join(dir, 'cordis.patch.yml'), '- id: time-context\n  disabled: true\n')
  manager.ensure('desktop')
  expect(read().manifest.dsh.desktopNextScheduleBundle).toBe(3)
  expect(read().manifest.dsh.profile.bundles).not.toContain(SCHEDULE_BUNDLE)
  expect(read().patch).toBe('[]\n')
})

/** Lay out what a dsh 0.1.5 launcher left in the shared Profile: profile link -> owned link -> its installation. */
function projectLegacyPackages(home: string, dir: string) {
  const directoryLink = process.platform === 'win32' ? 'junction' : 'dir'
  const files: string[] = []
  const links: string[] = []
  for (const packageName of ['@deepseek-ai/dsh-scope', '@deepseek-ai/dsh-persona']) {
    const target = join(home, 'old-desktop', 'node_modules', packageName)
    mkdirSync(target, { recursive: true })
    writeFileSync(join(target, 'index.js'), 'old installation')
    files.push(join(target, 'index.js'))
    const owned = join(dir, '.dsh-module-fallback', 'node_modules', packageName)
    mkdirSync(dirname(owned), { recursive: true })
    symlinkSync(target, owned, directoryLink)
    const link = join(dir, 'node_modules', packageName)
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(owned, link, directoryLink)
    links.push(link)
  }
  return { files, links }
}

it('retires dsh 0.1.5 link projections before composing the Profile', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const { files, links } = projectLegacyPackages(manager.home, dir)
  loadNextProfile(dir, manager.home)
  for (const link of links) expect(lstatSync(link, { throwIfNoEntry: false })).toBeUndefined()
  expect(existsSync(join(dir, '.dsh-module-fallback'))).toBe(false)
  for (const file of files) expect(readFileSync(file, 'utf8')).toBe('old installation')
})

it('still loads the Profile when the projection sweep fails', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const sweep = vi.spyOn(linkProjections, 'removeLinkProjectionsSafely').mockImplementation(() => {
    throw Object.assign(new Error('EBUSY: junction is locked'), { code: 'EBUSY' })
  })
  const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
  try {
    expect(loadNextProfile(dir, manager.home).layers.map(layer => layer.packageName)).toContain('nonead-dsh-desktop')
    expect(sweep).toHaveBeenCalledWith(dir)
    expect(stderr).toHaveBeenCalledWith(expect.stringContaining('could not remove dsh 0.1.5 link projections'))
  } finally { sweep.mockRestore(); stderr.mockRestore() }
})

it('leaves no Profile link into an archived installation', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const resources = realpathSync(mkdtempSync(join(tmpdir(), 'nonead-dsh-desktop-resources-')))
  roots.push(resources)
  const archive = join(resources, 'app.asar')
  const uv = join(archive, 'node_modules', '@dataiku', `uv-${process.platform}-${process.arch}`)
  mkdirSync(uv, { recursive: true })
  writeFileSync(join(archive, 'package.json'), readFileSync(NEXT_PACKAGE))
  writeFileSync(join(uv, 'package.json'), JSON.stringify({ name: `@dataiku/uv-${process.platform}-${process.arch}`, version: '0.0.0' }))
  // A development launch left its link behind; the archived application removes it.
  const modules = join(manager.home, 'profiles', 'node_modules')
  mkdirSync(modules, { recursive: true })
  const link = join(modules, 'nonead-dsh-desktop')
  symlinkSync(dirname(NEXT_PACKAGE), link, 'junction')
  const profile = loadNextProfile(dir, manager.home, join(archive, 'package.json'))
  expect(lstatSync(link, { throwIfNoEntry: false })).toBeUndefined()
  expect(profile.layers.map(layer => layer.packageName)).toContain('nonead-dsh-desktop')
  // A physical installation keeps the managed link.
  loadNextProfile(dir, manager.home)
  expect(privateFiles.isLinkedPath(link)).toBe(true)
})

/**
 * The lock state observed at every manifest commit, so a read-modify-write path
 * that skipped the shared lock is visible as `unlocked` in the result.
 */
function commitLocks(directory: string, operation: () => void): string[] {
  const lock = join(directory, 'lock.lock')
  const observed: string[] = []
  const commit = privateFiles.atomicJson
  const spy = vi.spyOn(privateFiles, 'atomicJson').mockImplementation((path, value) => {
    observed.push(`${basename(path)}=${existsSync(lock) ? readFileSync(lock, 'utf8').trim() : 'unlocked'}`)
    commit(path, value)
  })
  try { operation() } finally { spy.mockRestore() }
  return observed
}

it('holds the shared writer lock across every configuration read-modify-write', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  manager.finishOnboarding('desktop')
  expect(manager.accountSetupPending('desktop')).toBe(true)
  const held = `package.json=${process.pid}`
  const writes = commitLocks(dir, () => {
    manager.dismissAccountSetup('desktop')
    manager.finishOnboarding('desktop')
  })
  expect(writes).toEqual([held, held])
  // The lock is released, so a finished shell write cannot block the Host.
  expect(existsSync(join(dir, 'lock.lock'))).toBe(false)
})

it('holds the lock while `ensure` migrates the manifest it just read', () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.dsh.profile.bundles = [...WEB_BUNDLES, 'nonead-dsh-desktop', DSH_MARKET_PACKAGE]
  delete manifest.dsh.desktopNextPlugins
  delete manifest.dsh.desktopNextScheduleBundle
  writeFileSync(file, JSON.stringify(manifest))
  writeFileSync(join(dir, 'cordis.patch.yml'), '- id: time-context\n  disabled: true\n')
  const writes = commitLocks(dir, () => { manager.ensure('desktop') })
  expect(writes.length).toBeGreaterThan(0)
  expect(writes.every(entry => entry.endsWith(`=${process.pid}`))).toBe(true)
  expect(existsSync(join(dir, 'lock.lock'))).toBe(false)
})

it('waits for another writer process instead of starting from a stale manifest', async () => {
  const manager = profiles()
  const dir = manager.ensure('desktop')
  manager.finishOnboarding('desktop')
  expect(manager.accountSetupPending('desktop')).toBe(true)
  const scripts = mkdtempSync(join(tmpdir(), 'nonead-dsh-desktop-writer-'))
  roots.push(scripts)
  const script = join(scripts, 'writer.cjs')
  const ready = join(scripts, 'held')
  const report = join(scripts, 'report.json')
  // A second process takes the same lock, holds it, and records what the
  // manifest still says at the moment it commits its own field.
  writeFileSync(script, [
    "const { closeSync, openSync, readFileSync, rmSync, writeFileSync, writeSync } = require('node:fs')",
    "const { join } = require('node:path')",
    'const [directory, ready, report] = process.argv.slice(2)',
    "const lock = join(directory, 'lock.lock')",
    'const descriptor = openSync(lock, "wx")',
    "writeSync(descriptor, process.pid + '\\n')",
    'closeSync(descriptor)',
    "writeFileSync(ready, 'held')",
    'Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1200)',
    "const path = join(directory, 'package.json')",
    "const manifest = JSON.parse(readFileSync(path, 'utf8'))",
    'writeFileSync(report, JSON.stringify({ accountPending: manifest.dsh.desktopNextOnboarding.accountPending === true }))',
    'manifest.dsh.childWrite = 1',
    "writeFileSync(path, JSON.stringify(manifest, null, 2) + '\\n')",
    'rmSync(lock, { force: true })',
  ].join('\n'))
  const child = spawn(process.execPath, [script, dir, ready, report], { stdio: 'ignore', windowsHide: true })
  const exited = new Promise<void>(resolve => { child.once('exit', () => resolve()) })
  try {
    const deadline = Date.now() + 15_000
    while (!existsSync(ready)) {
      if (Date.now() > deadline) throw new Error('the other writer never took the lock')
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)
    }
    // Blocks until the other process releases, then re-reads the committed state.
    manager.dismissAccountSetup('desktop')
    await exited
  } finally { child.kill() }
  // The other writer's critical section saw the pre-write manifest: the shell
  // writer was excluded from it rather than interleaved with it.
  expect(JSON.parse(readFileSync(report, 'utf8'))).toEqual({ accountPending: true })
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  // Its field survives, and the shell's change is applied on top of it.
  expect(manifest.dsh.childWrite).toBe(1)
  expect(manifest.dsh.desktopNextOnboarding.accountPending).toBeUndefined()
  expect(existsSync(join(dir, 'lock.lock'))).toBe(false)
})
