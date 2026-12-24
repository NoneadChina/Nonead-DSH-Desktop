/** Keep the official market installed in a Profile compatible with the bundled Desktop. */
import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { atomicJson, isLinkedPath, readPrivateFile } from './private-files.ts'

export const DSH_MARKET_PACKAGE = 'dshmarket'

interface PackageManifest {
  readonly name?: unknown
  readonly version?: unknown
  readonly dependencies?: unknown
}

interface Version {
  readonly core: readonly [bigint, bigint, bigint]
  readonly prerelease: readonly string[]
}

export interface DshMarketUpgrade {
  readonly from: string | undefined
  readonly to: string
  readonly packageReplaced: boolean
  readonly manifestUpdated: boolean
}

type BeforeChange = () => void

/** Bundled package directory for an installation anchored at `installAnchor/package.json`. */
export function bundledDshMarketDirectory(installAnchor: string): string {
  return join(dirname(installAnchor), 'node_modules', DSH_MARKET_PACKAGE)
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

function readPackage(directory: string): PackageManifest | undefined {
  try {
    return record(JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))) as PackageManifest | undefined
  } catch {
    return undefined
  }
}

/** Parse strict three-component semantic versions, ignoring build metadata. */
function parseVersion(value: unknown): Version | undefined {
  if (typeof value !== 'string') return undefined
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u.exec(value.trim())
  if (!match) return undefined
  return { core: [BigInt(match[1]!), BigInt(match[2]!), BigInt(match[3]!)], prerelease: match[4]?.split('.') ?? [] }
}

function compareVersions(left: Version, right: Version): number {
  for (let index = 0; index < left.core.length; index++) {
    const a = left.core[index]!
    const b = right.core[index]!
    if (a !== b) return a > b ? 1 : -1
  }
  if (left.prerelease.length === 0) return right.prerelease.length === 0 ? 0 : 1
  if (right.prerelease.length === 0) return -1
  for (let index = 0; ; index++) {
    const a = left.prerelease[index]
    const b = right.prerelease[index]
    if (a === undefined || b === undefined) return a === undefined ? (b === undefined ? 0 : -1) : 1
    if (a === b) continue
    const numeric = /^\d+$/u.test(a) && /^\d+$/u.test(b)
    if (numeric) {
      const leftNumber = BigInt(a)
      const rightNumber = BigInt(b)
      if (leftNumber !== rightNumber) return leftNumber > rightNumber ? 1 : -1
      continue
    }
    if (/^\d+$/u.test(a)) return -1
    if (/^\d+$/u.test(b)) return 1
    return a < b ? -1 : 1
  }
}

function isCustomSource(specification: string): boolean {
  const spec = specification.trim()
  // A package spec can be a local path, hosted git shorthand, tarball URL,
  // alias, workspace/catalog reference or patched dependency. Those are explicit
  // user choices: replacing one with the bundled registry copy would silently
  // detach the Profile from the source the user tracks.
  if (/^(?:file:|link:|workspace:|portal:|patch:|catalog:|git\+|git:\/\/|ssh:\/\/|git@|https?:|github:|gitlab:|bitbucket:|gist:|jsr:|npm:|~?[\\/]|[A-Za-z]:[\\/]|\.{1,2}[\\/])/iu.test(spec)) {
    return true
  }
  // pnpm also accepts `owner/repository` without a `github:` prefix. Scoped
  // registry packages start with `@` and do not match this shorthand.
  return /^[a-z0-9][a-z0-9._-]*\/[a-z0-9._-]+(?:#[^\s]+)?$/iu.test(spec)
}

/** Resolve a dependency from the package's own nested modules, then its host's flat modules. */
function resolveDependency(name: string, from: string): string | undefined {
  if (!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/iu.test(name)) return undefined
  let directory = from
  for (;;) {
    const candidate = join(directory, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return candidate
    const parent = dirname(directory)
    if (parent === directory) return undefined
    directory = parent
  }
}

/**
 * Materialize one package and its runtime dependency closure for a Profile that pnpm
 * installed with a different layout. Dependencies are nested under their dependent so
 * Node resolves the same versions without the bundled application's node_modules.
 */
function copyPackage(directory: string, destination: string, ancestors: ReadonlySet<string>): void {
  const manifest = readPackage(directory)
  if (manifest === undefined) throw new Error(`Bundled package has no readable manifest: ${directory}`)
  const identity = directory
  if (ancestors.has(identity)) throw new Error(`Bundled package dependency cycle at ${directory}`)
  mkdirSync(destination, { recursive: true, mode: 0o700 })
  for (const entry of readdirSync(directory)) {
    if (entry === 'node_modules') continue
    const source = join(directory, entry)
    const target = join(destination, entry)
    const info = statSync(source)
    if (info.isDirectory()) copyPackageContents(source, target)
    else if (info.isFile()) copyPackageFile(source, target, info.mode)
  }
  const dependencies = record(manifest.dependencies)
  if (dependencies === undefined) return
  const nextAncestors = new Set(ancestors).add(identity)
  for (const name of Object.keys(dependencies)) {
    const source = resolveDependency(name, directory)
    if (source === undefined) throw new Error(`Bundled package ${manifest.name ?? directory} is missing dependency ${name}`)
    copyPackage(source, join(destination, 'node_modules', name), nextAncestors)
  }
}

/**
 * Electron's patched `copyFileSync` cannot materialize a packed file from `app.asar`.
 * Reading and writing separately works for both archive members and regular files.
 */
function copyPackageFile(source: string, destination: string, mode: number): void {
  writeFileSync(destination, readFileSync(source), { mode })
}

/** Copy package files only; nested dependencies are arranged by `copyPackage`. */
function copyPackageContents(source: string, destination: string): void {
  mkdirSync(destination, { recursive: true, mode: 0o700 })
  for (const entry of readdirSync(source)) {
    const from = join(source, entry)
    const to = join(destination, entry)
    const info = statSync(from)
    if (info.isDirectory()) copyPackageContents(from, to)
    else if (info.isFile()) copyPackageFile(from, to, info.mode)
  }
}

function removeQuietly(path: string): void {
  try { rmSync(path, { recursive: true, force: true }) } catch { /* A leftover hidden backup never blocks the next start. */ }
}

const MARKET_WORK_PREFIXES = ['backup', 'rollback', 'upgrade'] as const

function marketWorkDirectories(modules: string): string[] {
  try {
    return readdirSync(modules)
      .filter(name => MARKET_WORK_PREFIXES.some(kind => name.startsWith(`.${DSH_MARKET_PACKAGE}-${kind}-`)))
      .sort()
  } catch {
    return []
  }
}

/** A complete market package in a real directory; partial copies are not recoverable. */
function intactMarketDirectory(path: string): boolean {
  const info = lstatSync(path, { throwIfNoEntry: false })
  if (info === undefined || !info.isDirectory() || isLinkedPath(path)) return false
  const manifest = readPackage(path)
  return manifest?.name === DSH_MARKET_PACKAGE && parseVersion(manifest.version) !== undefined
}

/**
 * Finish or discard work left by a process that stopped during a package swap. A complete
 * backup/staging/rollback directory restores a missing target; once the target is intact,
 * remaining hidden directories are ours to remove. Nothing is removed when no intact target
 * can be established, so a recoverable copy is never thrown away.
 */
function recoverInterruptedMarketSwap(modules: string, target: string): void {
  const work = marketWorkDirectories(modules)
  if (work.length === 0) return
  if (lstatSync(target, { throwIfNoEntry: false }) === undefined) {
    for (const kind of MARKET_WORK_PREFIXES) {
      const candidate = work.find(name => name.startsWith(`.${DSH_MARKET_PACKAGE}-${kind}-`))
      if (candidate === undefined || !intactMarketDirectory(join(modules, candidate))) continue
      renameSync(join(modules, candidate), target)
      break
    }
  }
  if (!intactMarketDirectory(target)) return
  for (const name of marketWorkDirectories(modules)) removeQuietly(join(modules, name))
}

/**
 * Upgrade a Profile that enables `dshmarket` when its installed copy is older than the
 * version bundled with this Desktop. A newer user-installed copy and custom `file:` /
 * `link:` sources are never replaced. A disabled bundle is left disabled.
 *
 * The package is staged completely before the old directory is moved. The manifest is
 * written atomically after the package swap; a failed write rolls the swap back. If a
 * previous process stopped between those two commits, the next start repairs the
 * manifest without copying or replacing the package again.
 *
 * @param profileDir Absolute Profile directory.
 * @param bundledDirectory Package directory inside this installation.
 * @param beforeChange Optional recovery snapshot taken before the first mutation.
 * @returns What changed, or undefined when the Profile needs no change.
 */
export function reconcileBundledDshMarket(
  profileDir: string,
  bundledDirectory: string | undefined,
  beforeChange?: BeforeChange,
): DshMarketUpgrade | undefined {
  if (bundledDirectory === undefined) return undefined
  const profileFile = join(profileDir, 'package.json')
  const profileText = readPrivateFile(profileFile)
  if (profileText === undefined) return undefined
  const manifest = record(JSON.parse(profileText))
  if (manifest === undefined) return undefined
  const dsh = record(manifest.dsh)
  const profile = record(dsh?.profile)
  const bundles = profile?.bundles
  if (!Array.isArray(bundles) || !bundles.includes(DSH_MARKET_PACKAGE)) return undefined
  const dependencies = record(manifest.dependencies)
  const requested = dependencies?.[DSH_MARKET_PACKAGE]
  if (typeof requested === 'string' && isCustomSource(requested)) return undefined

  const bundledManifest = readPackage(bundledDirectory)
  if (bundledManifest === undefined) return undefined
  const bundledVersion = parseVersion(bundledManifest.version)
  if (bundledManifest.name !== DSH_MARKET_PACKAGE || bundledVersion === undefined || typeof bundledManifest.version !== 'string') {
    throw new Error(`Invalid bundled ${DSH_MARKET_PACKAGE} package at ${bundledDirectory}`)
  }
  const version = bundledManifest.version

  const modules = join(profileDir, 'node_modules')
  const modulesInfo = lstatSync(modules, { throwIfNoEntry: false })
  if (modulesInfo && (!modulesInfo.isDirectory() || isLinkedPath(modules))) return undefined
  const target = join(modules, DSH_MARKET_PACKAGE)
  if (modulesInfo !== undefined) recoverInterruptedMarketSwap(modules, target)
  const targetInfo = lstatSync(target, { throwIfNoEntry: false })
  if (targetInfo && (!targetInfo.isDirectory() || isLinkedPath(target))) return undefined
  const installedManifest = targetInfo ? readPackage(target) : undefined
  const installedVersion = parseVersion(installedManifest?.version)
  // Bundles alone do not mean pnpm has installed this package yet. Only repair a
  // missing copy when the manifest also records it as an installed dependency.
  if (installedVersion === undefined && typeof requested !== 'string') return undefined
  const comparison = installedVersion === undefined ? -1 : compareVersions(installedVersion, bundledVersion)
  if (comparison > 0) return undefined

  const packageReplaced = comparison < 0
  const manifestUpdated = requested !== version
  if (!packageReplaced && !manifestUpdated) return undefined
  const from = typeof installedManifest?.version === 'string' ? installedManifest.version : undefined

  let staging: string | undefined
  let backup: string | undefined
  let installedNew = false
  let backedUp = false
  const snapshot = (): void => {
    if (backedUp) return
    beforeChange?.()
    backedUp = true
  }
  try {
    if (packageReplaced) {
      mkdirSync(modules, { recursive: true, mode: 0o700 })
      staging = join(modules, `.${DSH_MARKET_PACKAGE}-upgrade-${randomUUID()}`)
      copyPackage(bundledDirectory, staging, new Set())
      const staged = readPackage(staging)
      if (staged?.name !== DSH_MARKET_PACKAGE || staged.version !== version) {
        throw new Error(`Staged ${DSH_MARKET_PACKAGE} package does not match bundled version ${version}`)
      }
      snapshot()
      if (targetInfo) {
        backup = join(modules, `.${DSH_MARKET_PACKAGE}-backup-${randomUUID()}`)
        renameSync(target, backup)
      }
      try {
        renameSync(staging, target)
        installedNew = true
        staging = undefined
      } catch (error) {
        if (backup !== undefined) {
          renameSync(backup, target)
          backup = undefined
        }
        throw error
      }
    } else {
      snapshot()
    }

    if (manifestUpdated) {
      const next: Record<string, unknown> = { ...manifest, dependencies: { ...(dependencies ?? {}), [DSH_MARKET_PACKAGE]: version } }
      try {
        atomicJson(profileFile, next)
      } catch (error) {
        if (installedNew) {
          const discarded = join(modules, `.${DSH_MARKET_PACKAGE}-rollback-${randomUUID()}`)
          try {
            renameSync(target, discarded)
            installedNew = false
            if (backup !== undefined) {
              renameSync(backup, target)
              backup = undefined
            }
            removeQuietly(discarded)
          } catch { /* The next start can finish a package that is newer than the manifest. */ }
        }
        throw error
      }
    }
    if (backup !== undefined) {
      removeQuietly(backup)
      backup = undefined
    }
    return { from, to: version, packageReplaced, manifestUpdated }
  } finally {
    if (staging !== undefined) removeQuietly(staging)
  }
}
