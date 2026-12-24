/**
 * Install the plugins the installer ships into a freshly set-up Profile.
 *
 * `plugin/manifest.json` lists every bundled plugin and the directory holding its
 * `package.json`. Installation goes through the same official operation `dsh plugin add`
 * uses, so pnpm mutation and bundle reconciliation stay in one place and the Market's
 * "installed" tab sees a normal Profile dependency it can disable or remove.
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import reviewedArchives from '../../plugin/integrity.json' with { type: 'json' }
import { runPluginCommand } from '@deepseek-ai/dsh-plugin-manager/operations'
import { withFileLock, writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { bundledPnpmEntry } from './extensions.ts'
import { NEXT_PACKAGE } from './profiles.ts'

/** One plugin shipped beside the application. */
export interface BundledPlugin {
  readonly name: string
  readonly version: string
  /** Archive file name inside the bundled plugins directory. */
  readonly file: string
  /** What the plugin does, shown by the wizard while it installs. */
  readonly description?: string
  /** Coarse group the wizard summarises the bundle by (for example `core` or `docs`). */
  readonly category?: string
  /** Display name of the plugin author, thanked while the plugin installs. */
  readonly author?: string
  /** The package's own English description, shown alongside the localized one. */
  readonly descriptionEn?: string
  /** Reviewed SHA-512 SRI of the archive bytes; required by manifest schema v5. */
  readonly integrity?: string
}

/**
 * Manifest schemas this reader understands. v3 predates `category`/`author`/`descriptionEn`;
 * v4 adds them; v5 adds the reviewed archive digest. Older manifests remain readable so a
 * wizard can still describe an existing bundle, while installation always requires v5 digests.
 */
const SUPPORTED_SCHEMAS = new Set([
  'nonead-dsh-desktop/plugin-bundle/v3',
  'nonead-dsh-desktop/plugin-bundle/v4',
  'nonead-dsh-desktop/plugin-bundle/v5',
])
const REQUIRE_INTEGRITY_SCHEMA = 'nonead-dsh-desktop/plugin-bundle/v5'
const SHA512_SRI = /^sha512-[A-Za-z0-9+/]{86}==$/u
const ARCHIVE_NAME = /^[A-Za-z0-9@._+-]+\.(?:tgz|tar\.gz)$/u

export interface BundledPluginManifest {
  readonly count: number
  readonly plugins: readonly BundledPlugin[]
  /** Why the manifest is unusable, surfaced by the setup wizard when it shows no plugins. */
  readonly issue?: string
}

export interface InstalledBundledPlugins {
  readonly installed: readonly string[]
  readonly failed: readonly { readonly name: string; readonly error: string }[]
}

/** One install attempt's observable outcome. */
interface InstallOutcome {
  readonly exitCode: number
  readonly output: string
}

function isOptionalText(value: unknown): boolean {
  return value === undefined || typeof value === 'string'
}

function isBundledPlugin(value: unknown): value is BundledPlugin {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return typeof record.name === 'string' && record.name.length > 0
    && typeof record.version === 'string'
    && typeof record.file === 'string' && record.file.length > 0
    // The v4 fields stay optional: a v3 manifest has none of them and must keep loading.
    && isOptionalText(record.category)
    && isOptionalText(record.author)
    && isOptionalText(record.descriptionEn)
    && isOptionalText(record.integrity)
}

/**
 * Read the bundled plugin manifest, never throwing: the wizard and the installer both need to
 * keep working when this build ships no plugins or the file is damaged. Whatever stopped the
 * read is reported in `issue` instead.
 * @param file - Absolute path to `manifest.json` beside the unpacked plugin archives.
 */
export function readBundledPlugins(file: string): BundledPluginManifest {
  if (!existsSync(file)) return { count: 0, plugins: [], issue: `manifest not found: ${file}` }
  try {
    const decoded: unknown = JSON.parse(readFileSync(file, 'utf8'))
    const record = decoded as { schema?: unknown; plugins?: unknown }
    const schema = record.schema
    // A manifest without a schema predates the field; unknown schemas are refused outright so
    // a future format cannot be misread as if it still had this field shape.
    if (typeof schema === 'string' && !SUPPORTED_SCHEMAS.has(schema)) {
      return { count: 0, plugins: [], issue: `unsupported manifest schema: ${schema}` }
    }
    const plugins = record.plugins
    if (!Array.isArray(plugins)) return { count: 0, plugins: [], issue: 'manifest has no plugins array' }
    const valid = plugins.filter(plugin => isBundledPlugin(plugin)
      && (schema !== REQUIRE_INTEGRITY_SCHEMA || (typeof plugin.integrity === 'string' && SHA512_SRI.test(plugin.integrity))))
    const malformed = plugins.length - valid.length
    return {
      count: valid.length,
      plugins: valid,
      ...(malformed === 0 ? {} : { issue: `${String(malformed)} of ${String(plugins.length)} manifest entries are malformed` }),
    }
  } catch (error) {
    return { count: 0, plugins: [], issue: `manifest unreadable: ${error instanceof Error ? error.message : String(error)}` }
  }
}

/**
 * Absolute `file:` specs for one plugins directory, in manifest order.
 * @param pluginDir - Directory holding the unpacked plugin trees and `manifest.json`.
 * @param manifest - Parsed manifest.
 */
export function bundledPluginSpecs(pluginDir: string, manifest: BundledPluginManifest): readonly { name: string; spec: string }[] {
  return manifest.plugins.map(plugin => ({
    name: plugin.name,
    spec: `file:${join(pluginDir, plugin.file)}`,
  }))
}

/**
 * Verify a bundled archive against the digest recorded in the shipped application manifest.
 * Runs before pnpm sees the archive, so a locally modified tarball cannot be installed merely
 * because its file name and embedded package identity still look right.
 * @param pluginDir - Directory holding the bundled archives.
 * @param plugin - Manifest entry naming the archive and its pinned SHA-512 SRI.
 */
export function verifyBundledPluginArchive(pluginDir: string, plugin: BundledPlugin): void {
  if (!ARCHIVE_NAME.test(plugin.file)) throw new Error(`unsafe bundled archive name: ${plugin.file}`)
  if (typeof plugin.integrity !== 'string' || !SHA512_SRI.test(plugin.integrity)) {
    throw new Error(`bundled archive has no pinned sha512 integrity: ${plugin.file}`)
  }
  const reviewed = reviewedArchives.archives[plugin.file as keyof typeof reviewedArchives.archives]
  if (reviewed !== plugin.integrity) {
    throw new Error(`bundled archive integrity differs from the reviewed lock: ${plugin.file}`)
  }
  let bytes: Buffer
  try {
    bytes = readFileSync(join(pluginDir, plugin.file))
  } catch (error) {
    throw new Error(`cannot read bundled archive ${plugin.file}: ${error instanceof Error ? error.message : String(error)}`)
  }
  const expected = Buffer.from(plugin.integrity.slice('sha512-'.length), 'base64')
  const actual = createHash('sha512').update(bytes).digest()
  if (expected.byteLength !== actual.byteLength || !timingSafeEqual(expected, actual)) {
    throw new Error(`bundled archive does not match pinned sha512 integrity: ${plugin.file}`)
  }
}

/** Structured counts behind the setup wizard's progress bar. */
export interface InstallProgress {
  readonly done: number
  readonly total: number
  readonly current?: string
}

/** Options shared by both install passes. */
export interface InstallBundledPluginsOptions {
  readonly pluginDir: string
  readonly manifest: BundledPluginManifest
  readonly profileName: string
  readonly profileDir: string
  readonly homeDir: string
  readonly cwd: string
  readonly signal?: AbortSignal
  /** Progress text plus counts, suitable for the Desktop log and the wizard's progress bar. */
  readonly onProgress?: (message: string, progress?: InstallProgress) => void
}

/**
 * Run one `dsh plugin add` pass.
 * @param options - Install context.
 * @param specs - Specs added by this pass.
 */
async function addPlugins(
  options: InstallBundledPluginsOptions,
  specs: readonly string[],
  expected: { readonly name: string; readonly version: string },
): Promise<InstallOutcome> {
  const chunks: string[] = []
  const result = await runPluginCommand({
    profile: options.profileName,
    home: options.homeDir,
    dir: options.profileDir,
    installAnchor: NEXT_PACKAGE,
    cwd: options.cwd,
  }, ['add', '--config.strictDepBuilds=false', ...specs], {
    execution: 'cli',
    command: process.execPath,
    args: ['--expose-internals', bundledPnpmEntry(NEXT_PACKAGE)],
    // The packaged executable is Electron. Without this it starts a GUI process that ignores
    // the pnpm entry entirely and installs nothing, while exiting as if it had run.
    env: { ELECTRON_RUN_AS_NODE: '1' },
    outputBytes: 64 * 1024,
    lockWaitMs: 300_000,
    // A single plugin must never hang the wizard; an explicit cancellation still wins.
    signal: options.signal === undefined
      ? AbortSignal.timeout(180_000)
      : AbortSignal.any([options.signal, AbortSignal.timeout(180_000)]),
    onOutput: (text) => {
      chunks.push(text)
      const tail = text.trim()
      if (tail.length > 0) options.onProgress?.(tail)
    },
    // pnpm can exit non-zero after leaving an older direct dependency in place.
    // The operation then has to reject it and roll back, instead of this pass
    // mistaking the pre-existing dependency name for a successful install.
    expected,
  })
  return { exitCode: result.exitCode, output: [chunks.join(''), result.output ?? ''].join('').slice(-8000) }
}

/** Whether this exact bundled package is now both on disk and declared by the Profile. */
function installedPackageMatches(dir: string, name: string, version: string): boolean {
  if (!profileDependencies(dir).has(name)) return false
  try {
    const installed = JSON.parse(readFileSync(join(dir, 'node_modules', name, 'package.json'), 'utf8')) as {
      name?: unknown
      version?: unknown
    }
    return installed.name === name && installed.version === version
  } catch {
    // A missing or damaged installed manifest is a failed install, not a reason to
    // abort the remaining independent plugins.
    return false
  }
}

/**
 * Dependency names currently recorded in a Profile manifest.
 *
 * A missing manifest means "nothing installed yet" and yields an empty set. Any other failure —
 * unreadable file, malformed JSON — is raised instead: reporting it as an empty set made the
 * caller blame pnpm (`exit N but the Profile was not updated`) for a corrupt manifest.
 * @param dir - Profile directory.
 */
function profileDependencies(dir: string): Set<string> {
  try {
    const decoded = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { dependencies?: Record<string, unknown> }
    return new Set(Object.keys(decoded.dependencies ?? {}))
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === 'ENOENT') return new Set()
    throw cause
  }
}

/**
 * Record packages in `dsh.profile.bundles`, which is what makes a Profile actually load them.
 *
 * The official operation writes `dependencies` but does not reliably append to the bundle
 * list when many specs are added at once (and never for a spec already present), leaving
 * every plugin installed-but-disabled. Appending is the same shape the operation produces:
 * new bundles go after the existing ones.
 * @param dir - Profile directory.
 * @param names - Package names that must appear in the bundle list.
 */
async function ensureBundles(dir: string, names: readonly string[]): Promise<void> {
  if (names.length === 0) return
  const file = join(dir, 'package.json')
  // pnpm and `dsh plugin` serialize manifest mutation through `<file>.lock`. The
  // add command has already released it by the time it returns, so this second
  // read-modify-write must take that same lock itself: otherwise a concurrent
  // Profile update made in this gap is overwritten by our older snapshot.
  await withFileLock(file, async () => {
    const decoded = JSON.parse(readFileSync(file, 'utf8')) as { dsh?: { profile?: { bundles?: unknown } } }
    const profile = decoded.dsh?.profile ?? {}
    if (profile.bundles !== undefined && !Array.isArray(profile.bundles)) {
      throw new Error('Profile bundles must be an array')
    }
    const bundles = profile.bundles ?? []
    if (!bundles.every((bundle): bundle is string => typeof bundle === 'string')) {
      throw new Error('Profile bundles must contain only package names')
    }
    const present = new Set(bundles)
    const missing = names.filter(name => !present.has(name))
    if (missing.length === 0) return
    decoded.dsh = { ...decoded.dsh, profile: { ...profile, bundles: [...bundles, ...missing] } }
    // Atomic publication keeps a failed/full-disk write from truncating the
    // Profile manifest that is also the list of everything installed.
    await writeFileAtomic(file, `${JSON.stringify(decoded, null, 2)}\n`, { mode: 0o600 })
  }, { waitMs: 300_000 })
}

/**
 * Install every bundled plugin, preferring one pass and falling back to one plugin at a
 * time. The fallback exists because the operation rejects the whole run when any named
 * spec fails its compatibility preflight; a single bad plugin must not cost the rest.
 *
 * Success is judged from the Profile manifest rather than the exit code: the packaged
 * executable can exit 0 without running pnpm at all, which previously made a total failure
 * look like a clean install.
 * @param options - Install context.
 * @returns Which plugins installed and why the others did not.
 */
export async function installBundledPlugins(options: InstallBundledPluginsOptions): Promise<InstalledBundledPlugins> {
  if (!isAbsolute(options.pluginDir) || !isAbsolute(options.profileDir) || !isAbsolute(options.homeDir)) {
    throw new Error('bundled plugin installation requires absolute directories')
  }
  const entries = bundledPluginSpecs(options.pluginDir, options.manifest)
  if (entries.length === 0) return { installed: [], failed: [] }

  // Installed one at a time: the wizard shows a progress bar, one failing plugin must not
  // cost the rest, and each add registers its own bundle entry.
  const installed: string[] = []
  const failed: { name: string; error: string }[] = []
  for (const [index, entry] of entries.entries()) {
    options.signal?.throwIfAborted()
    options.onProgress?.(`installing ${entry.name}`, { done: index, total: entries.length, current: entry.name })
    try {
      const plugin = options.manifest.plugins[index]
      if (plugin === undefined) throw new Error(`manifest entry missing for ${entry.name}`)
      verifyBundledPluginArchive(options.pluginDir, plugin)
      const single = await addPlugins(options, [entry.spec], { name: plugin.name, version: plugin.version })
      // Do not trust a dependency name by itself: it may be a failed run leaving
      // an older/incompatible copy behind. A successful exit AND the exact
      // on-disk package version AND its declared dependency are all required.
      if (single.exitCode === 0 && installedPackageMatches(options.profileDir, plugin.name, plugin.version)) {
        installed.push(entry.name)
      } else {
        const reason = single.exitCode !== 0
          ? `exit ${String(single.exitCode)} but ${entry.name}@${plugin.version} was not installed`
          : `${entry.name}@${plugin.version} is not both installed and recorded as a Profile dependency`
        failed.push({ name: entry.name, error: single.output || reason })
      }
    } catch (error) {
      if (options.signal?.aborted === true) throw error
      failed.push({ name: entry.name, error: error instanceof Error ? error.message : String(error) })
    }
    options.onProgress?.(`${entry.name} handled`, { done: index + 1, total: entries.length, current: entry.name })
  }
  // Only what actually installed: a failed plugin must not be enabled, or the next launch tries
  // to load a bundle that is not in the Profile.
  await ensureBundles(options.profileDir, installed)
  return { installed, failed }
}
