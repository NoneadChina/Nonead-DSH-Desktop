/** Next-owned profile state. Recovery works without importing any user plugin. */
// Drift-review baseline @ 262ba07b: intentionally diverged from the dsh-plugin-desktop-beta counterpart at the same repo path; review both copies before editing one.
import { existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { initProfile, loadOverlayPatches, loadProfileDirectory, readProfilePatches, type Profile, type ProfileContext } from '@deepseek-ai/dsh-app-boot'
import { PROFILE_TEMPLATES, RETIRED_BUNDLES } from '@deepseek-ai/dsh-official-bundles'
import { withFileLock } from '@deepseek-ai/dsh-atomic-write'
import { atomicJson, atomicText, isLinkedPath, linkedPathTarget, readPrivateFile, removeLinkedPath, sameResolvedPath } from './private-files.ts'
import { existingPath, LEGACY, readPrivateFileWithLegacy } from './legacy-names.ts'
import { NextRecovery } from './recovery.ts'
import { DEFAULT_PROFILE } from './desktop-contract.ts'
import { retiredSchedulePatch } from './profile-schedule.ts'
import { applyOnboardingCostMeterLayout, applyOnboardingExperimentalBundles, computerUseEnabledPatch, sessionModesEnabledPatch } from './profile-defaults.ts'
import { removeLinkProjectionsSafely } from '../../dsh-plugin-desktop-beta/src/link-projections.ts'
import { insideArchive } from './asar-archive-policy.ts'
import { withProfileWriteLock } from './recovery-support.ts'
import { bundledDshMarketDirectory, DSH_MARKET_PACKAGE, reconcileBundledDshMarket } from './dsh-market-upgrade.ts'
export { DSH_MARKET_PACKAGE } from './dsh-market-upgrade.ts'

export const NEXT_PACKAGE = fileURLToPath(new URL('../package.json', import.meta.url))
export const WEB_BUNDLES = [...PROFILE_TEMPLATES.web!.bundles]
const NEXT_BUNDLE_PATCH = fileURLToPath(new URL('../cordis.patch.yml', import.meta.url))
/** Current AA bridge (AA v3 Connector), offered as an ordinary optional Desktop bundle. */
export const AA_AGENT_BRIDGE_PACKAGE = '@agents-anywhere/dsh-agent-bridge'
/** AA v2 bridge earlier desktop releases enrolled; upgraded to the current bridge on load. */
const LEGACY_AA_BUNDLE = '@agents-anywhere/dsh-bridge-next'
/**
 * Bundles enabled in a brand-new Profile: only the upstream Web composition.
 * The AA v3 bridge ships as an optional bundle and is switched on by the
 * onboarding remote-control page. Existing Profiles that already enabled it
 * keep their selection.
 */
export const FRESH_PROFILE_BUNDLES = [...WEB_BUNDLES]
export const COMMUNITY_MARKET_PACKAGE = 'dsh-community-market'
/** Retired by the rc.3 kernel, which mounts Computer Use in the Web profile itself. */
export const CUA_BUNDLE_PACKAGE = '@deepseek-ai/dsh-cua-bundle'

interface ProfileManifest {
  dsh: {
    /** Legacy feature-record marker written by earlier desktop releases. */
    desktopNextPlugins?: number
    /**
     * Scheduled Tasks migration step: 1 carried 0.1.7 Web-row choices onto the
     * rc.2 optional bundle, 2 retired that bundle once upstream removed it, 3
     * removed the desktop-era Computer Use bundle now built into the kernel.
     */
    desktopNextScheduleBundle?: number
    desktopNextOnboarding?: { version: number; outcome: 'completed' | 'skipped'; accountPending?: boolean }
    /** Which market the wizard chose in the removed desktop selector; legacy records only. */
    desktopNextMarket?: 'none' | 'community' | 'dsh'
    /** Names recovery removed from `profile.bundles`; a UI ledger, never a policy. */
    desktopNextDeselectedBundles?: string[]
    profile: { bundles: string[] }
  }
  [key: string]: unknown
}

export function profileName(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u.test(value)
    || /^(?:node_modules|con|prn|aux|nul|com[1-9]|lpt[1-9])$/iu.test(value)) {
    throw new Error('Profile 名称需为 1–64 个英文字母、数字、下划线或连字符，且不能是系统保留名称。')
  }
  return value
}

/**
 * Shell-owned Profile configuration.
 *
 * The Profile files are shared with the Host's profile manager, so every method
 * that reads configuration and writes it back runs under `withProfileWriteLock`
 * over `<profile>/lock.lock` — the same lock file the asynchronous recovery
 * writers take through `withFileLock(join(dir, 'lock'))`. Reads stay lock-free:
 * the atomic rename commit means a reader observes either the whole old or the
 * whole new file. Methods documented as "unlocked" assume the caller already
 * holds that lock, which is how a nested migration reuses one critical section.
 */
export class NextProfiles {
  constructor(readonly home: string, readonly bundledMarketDirectory = bundledDshMarketDirectory(NEXT_PACKAGE)) {
    if (!isAbsolute(home)) throw new Error('Next home must be absolute')
  }
  directory(name: string): string {
    const root = join(this.home, 'profiles')
    const dir = join(root, profileName(name))
    for (const path of [this.home, root, dir]) {
      if (existsSync(path) && (!lstatSync(path).isDirectory() || isLinkedPath(path))) {
        throw new Error(`Next profile path must be a real directory: ${path}`)
      }
    }
    return dir
  }
  get active(): string {
    const text = readPrivateFileWithLegacy(this.home, 'nonead-dsh-desktop.json', LEGACY.selection)
    if (text === undefined) return DEFAULT_PROFILE
    return profileName((JSON.parse(text) as { active?: unknown }).active)
  }
  select(name: string): void {
    if (!this.selectable(name)) throw new Error('Profile is unavailable for Desktop Next')
    atomicJson(join(this.home, 'nonead-dsh-desktop.json'), { version: 1, active: name })
  }
  /** Read configuration only; never load plugins just to render the native selector. */
  selectable(name: string): boolean {
    try {
      const value = JSON.parse(readPrivateFile(join(this.directory(name), 'package.json')) ?? 'null') as { dsh?: { profile?: { bundles?: unknown } } } | null
      const bundles = value?.dsh?.profile?.bundles
      return Array.isArray(bundles) && bundles.every(item => typeof item === 'string')
        && PROFILE_TEMPLATES.web!.bundles.every(bundle => bundles.includes(bundle))
    } catch { return false }
  }
  list(): string[] {
    const root = join(this.home, 'profiles')
    if (!existsSync(root)) return []
    return readdirSync(root, { withFileTypes: true }).filter(entry => {
      if (!entry.isDirectory()) return false
      try { return existsSync(join(this.directory(entry.name), 'package.json')) } catch { return false }
    }).map(entry => entry.name).sort()
  }
  ensure(name: string): string {
    const dir = this.directory(name)
    // Create the directory before locking, so a first-time Profile is already
    // covered by the shared writer lock while `initProfile` renders it.
    if (!existsSync(join(dir, 'package.json'))) mkdirSync(dir, { recursive: true, mode: 0o700 })
    return withProfileWriteLock(dir, () => this.writeEnsure(name, dir))
  }
  /** Unlocked: the caller holds the Profile writer lock. */
  private writeEnsure(name: string, dir: string): string {
    const existing = existsSync(join(dir, 'package.json'))
    if (!existing) initProfile(dir, FRESH_PROFILE_BUNDLES)
    if (existing) {
      const manifest = this.manifest(name)
      if (manifest.dsh.profile.bundles.includes('nonead-dsh-desktop')) {
        // Retire the former Next-specific selection from the shared manifest.
        // Other launchers must not inherit this application's capability.
        new NextRecovery(this).backup(name, 'before-next-bundle-removal')
        const migrated = this.manifest(name)
        migrated.dsh.profile.bundles = migrated.dsh.profile.bundles.filter(bundle => bundle !== 'nonead-dsh-desktop')
        atomicJson(join(dir, 'package.json'), migrated)
      }
      this.writeMigrateAgentsAnywhere(name, dir)
      this.writeMigrateDshMarket(name, dir)
    }
    this.writeMigrateSchedule(name)
    return dir
  }
  create(name: string): string {
    const dir = this.directory(name)
    mkdirSync(dirname(dir), { recursive: true, mode: 0o700 })
    mkdirSync(dir, { mode: 0o700 })
    // The directory exists before the lock is taken, so a concurrent manager
    // contends on this Profile instead of racing the initial manifest render.
    return withProfileWriteLock(dir, () => {
      initProfile(dir, FRESH_PROFILE_BUNDLES)
      this.writeMigrateSchedule(name)
      return dir
    })
  }
  /**
   * Upgrade Profiles that enabled the retired AA v2 bridge to the current AA
   * bridge, which Desktop now offers as an ordinary optional bundle. The old
   * desktop-generated overlay and feature files are removed; AA3 keeps its own
   * bundle configuration and the official Plugins page owns later changes.
   * Unlocked: the caller holds the Profile writer lock.
   */
  private writeMigrateAgentsAnywhere(name: string, dir: string): void {
    const manifest = this.manifest(name)
    const bundles = manifest.dsh.profile.bundles
    if (bundles.includes(LEGACY_AA_BUNDLE)) {
      new NextRecovery(this).backup(name, 'before-agents-anywhere-bridge-upgrade')
      manifest.dsh.profile.bundles = [...bundles.filter(bundle => bundle !== LEGACY_AA_BUNDLE),
        ...(bundles.includes(AA_AGENT_BRIDGE_PACKAGE) ? [] : [AA_AGENT_BRIDGE_PACKAGE])]
      atomicJson(join(dir, 'package.json'), manifest)
    }
    for (const file of ['nonead-dsh-desktop.cordis.patch.json', LEGACY.overlay, 'nonead-dsh-desktop.features.json', LEGACY.features]) rmSync(join(dir, file), { force: true })
    withdrawLegacyAgentsAnywhereExemption(dir)
  }
  /**
   * Upgrade the official market to the copy shipped with this Desktop before the Host
   * resolves bundles. Older previews wrote an incompatible market into the Profile and
   * it would otherwise be disabled on the first start after an application upgrade.
   * The plugin stays installed and enabled, with its data and the user's choices intact.
   */
  private writeMigrateDshMarket(name: string, dir: string): void {
    try {
      reconcileBundledDshMarket(dir, this.bundledMarketDirectory, () => {
        new NextRecovery(this).backup(name, 'before-dsh-market-upgrade')
      })
    } catch (cause) {
      // An optional market migration must not prevent the rest of the Profile from starting.
      process.stderr.write(`nonead-dsh-desktop: could not upgrade the official plugin market for ${name}: ${String(cause)}\n`)
    }
  }
  onboardingRequired(name: string): boolean {
    const saved = this.manifest(name).dsh.desktopNextOnboarding
    return saved?.version !== 1 || !['completed', 'skipped'].includes(saved.outcome)
  }
  accountSetupPending(name: string): boolean {
    return !this.onboardingRequired(name) && this.manifest(name).dsh.desktopNextOnboarding?.accountPending === true
  }
  dismissAccountSetup(name: string): void {
    const dir = this.directory(name)
    withProfileWriteLock(dir, () => {
      const manifest = this.manifest(name)
      if (manifest.dsh.desktopNextOnboarding?.accountPending !== true) return
      delete manifest.dsh.desktopNextOnboarding.accountPending
      atomicJson(join(dir, 'package.json'), manifest)
    })
  }
  /** Save choices before completion. Skip preserves both bundles and the user's patch verbatim. */
  finishOnboarding(name: string, completed = true): void {
    const dir = this.directory(name)
    withProfileWriteLock(dir, () => this.writeOnboarding(name, dir, completed))
  }
  /**
   * Switch on the Session modes defaults in the user patch layer before the
   * wizard installs bundled plugins, so the install runs with them already
   * recorded. Idempotent; a malformed patch is left for recovery to handle.
   */
  applyOnboardingSessionModes(name: string): void {
    const dir = this.directory(name)
    withProfileWriteLock(dir, () => {
      const patchPath = join(dir, 'cordis.patch.yml')
      let patch: string | undefined
      try { patch = sessionModesEnabledPatch(readPrivateFile(patchPath) ?? '[]\n') } catch { patch = undefined }
      if (patch !== undefined) atomicText(patchPath, patch)
    })
  }
  /**
   * Unlocked: the caller holds the Profile writer lock, so the manifest read and
   * the commit cannot interleave with another writer.
   */
  private writeOnboarding(name: string, dir: string, completed: boolean): void {
    const manifest = this.manifest(name)
    if (completed) {
      // Completing the wizard silently switches on the install defaults: the
      // official plugin market bundle (which displaces the exclusive community
      // market, exactly as enabling it on the Plugins page does), Computer Use,
      // and the Session modes switches, all recorded in the user patch layer
      // where the Plugins and Settings pages read and write them. Each remains
      // an ordinary user choice those pages can turn off later.
      const bundles = manifest.dsh.profile.bundles
      if (!bundles.includes(DSH_MARKET_PACKAGE)) {
        manifest.dsh.profile.bundles = [...bundles.filter(bundle => bundle !== COMMUNITY_MARKET_PACKAGE), DSH_MARKET_PACKAGE]
      }
      manifest.dsh.profile.bundles = applyOnboardingExperimentalBundles(manifest.dsh.profile.bundles)
      applyOnboardingCostMeterLayout(this.home)
      const patchPath = join(dir, 'cordis.patch.yml')
      // A malformed patch is left for recovery to handle; completion still applies the bundle default.
      let patch: string | undefined
      try {
        const text = readPrivateFile(patchPath) ?? '[]\n'
        const withComputerUse = computerUseEnabledPatch(text)
        patch = sessionModesEnabledPatch(withComputerUse ?? text) ?? withComputerUse
      } catch { patch = undefined }
      // Both passes are idempotent, so a completion whose manifest write is
      // interrupted simply repeats them on the next attempt.
      if (patch !== undefined) atomicText(patchPath, patch)
    }
    manifest.dsh.desktopNextOnboarding = { version: 1, outcome: completed ? 'completed' : 'skipped',
      ...(completed ? { accountPending: true } : {}) }
    // Completion is the final write: a failed/interrupted save must never start the Host.
    atomicJson(join(dir, 'package.json'), manifest)
  }
  /**
   * Once per Profile: upstream retired the Scheduled Tasks bundle and the Web
   * composition now mounts Schedule. Drop the bundle (app-boot would on load,
   * but Next reads the list first) and the `time-context` overrides that no
   * longer match a row; overrides on `schedule` and `ui-schedule` keep applying.
   * Unlocked: `ensure` and `create` call it while holding the Profile writer lock.
   */
  private writeMigrateSchedule(name: string): void {
    const manifest = this.manifest(name)
    if (manifest.dsh.desktopNextScheduleBundle === 3) return
    const patchPath = join(this.directory(name), 'cordis.patch.yml')
    let patch: string | undefined
    // A malformed patch is left for recovery to handle; retry on the next start.
    try { patch = retiredSchedulePatch(readPrivateFile(patchPath) ?? '[]\n') } catch { return }
    // Upstream keeps the retired list in `@deepseek-ai/dsh-official-bundles`; following it
    // means a bundle retired in a later DSH release is dropped here without another edit.
    const bundles = manifest.dsh.profile.bundles.filter(bundle => !RETIRED_BUNDLES.has(bundle) && bundle !== CUA_BUNDLE_PACKAGE)
    if (patch !== undefined || bundles.length !== manifest.dsh.profile.bundles.length) {
      new NextRecovery(this).backup(name, 'before-schedule-bundle-retirement')
    }
    // Patch first: both steps are idempotent, so an interrupted run simply repeats.
    if (patch !== undefined) atomicText(patchPath, patch)
    manifest.dsh.profile.bundles = bundles
    manifest.dsh.desktopNextScheduleBundle = 3
    atomicJson(join(this.directory(name), 'package.json'), manifest)
  }
  private manifest(name: string): ProfileManifest {
    const value = JSON.parse(readPrivateFile(join(this.directory(name), 'package.json')) ?? 'null')
    if (!value || !Array.isArray(value.dsh?.profile?.bundles) || value.dsh.profile.bundles.some((item: unknown) => typeof item !== 'string')) throw new Error('Invalid Next Profile manifest')
    return value
  }
  /** The shell must stop this profile's Host before calling recovery. */
  async recover(name: string): Promise<string | undefined> {
    const dir = this.directory(name)
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    return withFileLock(join(dir, 'lock'), async () => {
      const backup = new NextRecovery(this).backup(name, 'before-profile-repair')
      let manifest: Record<string, unknown> = { name, private: true }
      try {
        const value: unknown = JSON.parse(readPrivateFile(join(dir, 'package.json')) ?? '{}')
        if (value && typeof value === 'object' && !Array.isArray(value)) manifest = value as Record<string, unknown>
      } catch { /* The original bytes have already been backed up. */ }
      // Keep installed dependencies, but remove malformed activation metadata.
      const onboarding = (manifest.dsh as Partial<ProfileManifest['dsh']> | undefined)?.desktopNextOnboarding
      manifest.dsh = { profile: { bundles: FRESH_PROFILE_BUNDLES },
        ...(onboarding?.version === 1 && ['completed', 'skipped'].includes(onboarding.outcome) ? { desktopNextOnboarding: onboarding } : {}) }
      atomicJson(join(dir, 'package.json'), manifest)
      atomicText(join(dir, 'cordis.patch.yml'), '[]\n')
      return readPrivateFile(join(backup, 'cordis.patch.yml')) === undefined ? undefined : join(backup, 'cordis.patch.yml')
    })
  }
}

/**
 * Remove the package links a dsh 0.1.5 launcher (Stable before 2.0.14, the 0.1.5 CLI)
 * projected into this shared Profile. They point at that launcher's installation, so the
 * Host would load a second copy of every Harness package through them: a second
 * `dsh-scope` loses preset scope tags and new sessions fail with `agent-preset/invalid`.
 * Upstream sweeps them in `loadProfile`, which Next bypasses. A locked link must not keep
 * the Host from starting; the next launch retries.
 */
function retireLinkProjections(projectDir: string): void {
  try {
    removeLinkProjectionsSafely(projectDir)
  } catch (cause) {
    process.stderr.write(`nonead-dsh-desktop: could not remove dsh 0.1.5 link projections from ${projectDir}: ${String(cause)}\n`)
  }
}


/** Add product capabilities without replacing the upstream Web presentation. */
export function loadNextProfile(projectDir: string, home: string, installAnchor = NEXT_PACKAGE): Profile {
  const manager = new NextProfiles(home, bundledDshMarketDirectory(installAnchor))
  if (manager.directory(basename(projectDir)) !== resolve(projectDir)) throw new Error('Profile must belong to Next home')
  manager.ensure(basename(projectDir))
  retireLinkProjections(projectDir)
  // Upstream bundle discovery walks physical node_modules before installing its
  // runtime resolver. Project only this application's bundle, not its dependency
  // tree; the alpha.2 runtime resolver owns all other package fallbacks. No
  // filesystem link can enter app.asar: a packaged application leaves the resolver
  // to supply its own package and removes a link a development launch left behind.
  const modules = join(home, 'profiles', 'node_modules')
  const existingModules = lstatSync(modules, { throwIfNoEntry: false })
  if (existingModules && !existingModules.isDirectory()) throw new Error('Next bundle fallback must be a real directory')
  mkdirSync(modules, { recursive: true, mode: 0o700 })
  const link = join(modules, 'nonead-dsh-desktop')
  const target = realpathSync(dirname(installAnchor))
  // Compare through `realpathSync.native`: a junction is invisible to `lstat` and `readlink`
  // throws EINVAL on it, so both would treat a planted junction as an unmanaged directory.
  const linkTarget = insideArchive(installAnchor) ? undefined : realpathSync.native(dirname(installAnchor))
  const existingLink = lstatSync(link, { throwIfNoEntry: false })
  const existingTarget = existingLink ? linkedPathTarget(link) : undefined
  if (existingLink && existingTarget === undefined) throw new Error('Next bundle fallback is occupied by an unmanaged package')
  if (existingLink && (linkTarget === undefined || existingTarget === undefined || !sameResolvedPath(existingTarget, linkTarget))) removeLinkedPath(link)
  if (linkTarget !== undefined && !lstatSync(link, { throwIfNoEntry: false })) symlinkSync(linkTarget, link, 'junction')
  const profile = loadProfileDirectory('nonead-dsh-desktop', projectDir, installAnchor)
  profile.layers.push({ packageName: 'nonead-dsh-desktop', packageDir: target,
    patchPaths: [NEXT_BUNDLE_PATCH], patches: loadOverlayPatches('nonead-dsh-desktop', NEXT_BUNDLE_PATCH) })
  return profile
}

/**
 * Withdraw runtime compatibility exemptions earlier desktop releases recorded for
 * the retired AA v2 bridge. Other entries, including any for the current AA
 * bridge, are left untouched.
 */
function withdrawLegacyAgentsAnywhereExemption(profileDir: string): void {
  const file = join(profileDir, 'compatibility.json')
  const text = readPrivateFile(file)
  if (text === undefined) return
  let parsed: unknown
  // The runtime asks the user to repair an unreadable record; never overwrite it.
  try { parsed = JSON.parse(text) } catch { return }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return
  const record = parsed as Record<string, unknown>
  const stale = Object.keys(record).filter(key => key.startsWith(`${LEGACY_AA_BUNDLE}@`))
  if (stale.length === 0) return
  for (const key of stale) delete record[key]
  atomicJson(file, record)
}

/** Recompose Next's own layer before user/global patches on every manager or HMR read. */
export function readNextProfilePatches(projectDir: string, home: string, overlays: readonly string[], profilePatches?: readonly Profile['patches'][number][]) {
  const profile = loadProfileDirectory('nonead-dsh-desktop', projectDir, NEXT_PACKAGE, { userLayer: false })
  profile.layers.push({ packageName: 'nonead-dsh-desktop', packageDir: dirname(NEXT_PACKAGE),
    patchPaths: [NEXT_BUNDLE_PATCH], patches: loadOverlayPatches('nonead-dsh-desktop', NEXT_BUNDLE_PATCH) })
  // A Profile created before the rename still carries its user layer under the legacy name,
  // and the boot path already reads it that way; both readers must see the same patches.
  const patchPath = existingPath(projectDir, basename(profile.patchPath), LEGACY.overlay)
  profile.patches = profilePatches === undefined
    ? existsSync(patchPath) ? loadOverlayPatches('nonead-dsh-desktop', patchPath) : []
    : [...profilePatches]
  const context: ProfileContext = { name: basename(projectDir), dir: projectDir, patchPath: profile.patchPath,
    installAnchor: NEXT_PACKAGE, cwd: process.cwd(), home, startedBundles: profile.layers.map(layer => layer.packageName),
    overlayPaths: [...overlays],
    telemetryDisabledEnv: process.env.DSH_TELEMETRY_DISABLED }
  return readProfilePatches('nonead-dsh-desktop', context, profile)
}
