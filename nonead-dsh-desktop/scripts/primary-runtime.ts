/** Prepare pinned, relocatable script interpreters without installing into the build host; ported from the upstream builder. */
// Drift-review baseline @ 262ba07b: intentionally diverged from the dsh-plugin-desktop-beta counterpart at the same repo path; review both copies before editing one.

import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { closeSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import extractZip from 'extract-zip'
import { x as extractTar } from 'tar'
import { parsePrimaryRuntime, workspaceDependencyPaths, type PrimaryRuntimeManifest } from '@deepseek-ai/dsh-tool-workspace-dependencies'
import { prunePrimaryRuntimePythonTests } from '../../dsh-plugin-desktop-beta/scripts/prune-python-tests.ts'
import { createTempDirectory } from './temp-directory.mjs'

/** The pinned upstream checkout owns the interpreter and wheel lock and the Python smoke script. */
export const UPSTREAM_PRIMARY_RUNTIME = resolve(import.meta.dirname, '..', '..', 'deepseek-harness', 'scripts', 'primary-runtime')

/** One hash-verified download. */
export interface PrimaryRuntimeWheel {
  readonly url: string
  readonly sha256: string
}

/** Interpreter archives and native wheels locked for one target. */
export interface PrimaryRuntimeArtifact {
  readonly nodeArchive: string
  readonly nodeSha256: string
  readonly pythonTarget: string
  readonly pythonSha256: string
  readonly wheels: readonly PrimaryRuntimeWheel[]
}

/** Targets the upstream lock pins. */
export const PRIMARY_RUNTIME_TARGETS = ['mac-arm64', 'mac-x64', 'win-x64', 'linux-x64', 'linux-arm64'] as const
/** A locked interpreter and wheel target; `win-arm64` is locked by the Desktop distribution, not upstream. */
export type PrimaryRuntimeTarget = (typeof PRIMARY_RUNTIME_TARGETS)[number] | 'win-arm64'
/** Everything the Desktop build can assemble: the pinned upstream targets plus its own Windows arm64 payload. */
export const DESKTOP_RUNTIME_TARGETS = [...PRIMARY_RUNTIME_TARGETS, 'win-arm64'] as const

/** Desktop-owned supplement to the upstream lock; `win-arm64` is absent from the pinned checkout. */
export const DESKTOP_PRIMARY_RUNTIME_LOCK = join(import.meta.dirname, 'primary-runtime-win-arm64.json')

/** The upstream download lock: interpreter releases, per-target archives and the shared pure-Python wheels. */
export interface PrimaryRuntimeLock {
  readonly nodeVersion: string
  readonly pythonVersion: string
  readonly pythonRelease: string
  readonly targets: Readonly<Record<PrimaryRuntimeTarget, PrimaryRuntimeArtifact>>
  readonly wheels: readonly PrimaryRuntimeWheel[]
  readonly pythonPackages: Readonly<Record<string, string>>
}

const SHA256 = /^[a-f0-9]{64}$/u
const VERSION = /^\d+\.\d+\.\d+$/u

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isWheel(value: unknown): value is PrimaryRuntimeWheel {
  return isRecord(value) && typeof value.url === 'string' && value.url.startsWith('https://')
    && typeof value.sha256 === 'string' && SHA256.test(value.sha256)
}

function isArtifact(value: unknown): value is PrimaryRuntimeArtifact {
  return isRecord(value) && typeof value.nodeArchive === 'string' && typeof value.pythonTarget === 'string'
    && typeof value.nodeSha256 === 'string' && SHA256.test(value.nodeSha256)
    && typeof value.pythonSha256 === 'string' && SHA256.test(value.pythonSha256)
    && Array.isArray(value.wheels) && value.wheels.every(isWheel)
}

function isDistributionMap(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every(version => typeof version === 'string' && version.length > 0)
}

/**
 * Validate the decoded upstream lock without copying it, so the key order that forms the payload identity survives.
 * @param value - Decoded `lock.json`.
 * @returns The typed lock.
 * @throws For a lock missing a pinned target or carrying malformed digests.
 */
export function parsePrimaryRuntimeLock(value: unknown): PrimaryRuntimeLock {
  if (!isRecord(value) || !isRecord(value.targets) || !Array.isArray(value.wheels)) throw new Error('primary runtime lock: malformed document')
  const { nodeVersion, pythonVersion, pythonRelease, wheels, pythonPackages } = value
  if (typeof nodeVersion !== 'string' || !VERSION.test(nodeVersion) || typeof pythonVersion !== 'string' || !VERSION.test(pythonVersion)
    || typeof pythonRelease !== 'string' || !/^\d{8}$/u.test(pythonRelease)) {
    throw new Error('primary runtime lock: malformed interpreter versions')
  }
  const targets: Partial<Record<PrimaryRuntimeTarget, PrimaryRuntimeArtifact>> = {}
  for (const target of PRIMARY_RUNTIME_TARGETS) {
    const artifact = value.targets[target]
    if (!isArtifact(artifact)) throw new Error(`primary runtime lock: malformed target ${target}`)
    targets[target] = artifact
  }
  const desktopOnly = value.targets['win-arm64']
  if (desktopOnly !== undefined) {
    if (!isArtifact(desktopOnly)) throw new Error('primary runtime lock: malformed target win-arm64')
    targets['win-arm64'] = desktopOnly
  }
  if (!wheels.every(isWheel) || !isDistributionMap(pythonPackages)) throw new Error('primary runtime lock: malformed wheel records')
  return { nodeVersion, pythonVersion, pythonRelease, targets: targets as Record<PrimaryRuntimeTarget, PrimaryRuntimeArtifact>, wheels, pythonPackages }
}

/**
 * Resolve one target's locked artifact, failing explicitly when a malformed document left a target
 * unset: the lock type is total, but parsePrimaryRuntimeLock casts a Partial record, so a missing
 * target is a runtime possibility the `!` assertions used to hide.
 * @param lock - Parsed interpreter lock.
 * @param target - Target whose artifact is required.
 * @returns The target's locked artifact.
 */
function requirePrimaryRuntimeTarget(lock: PrimaryRuntimeLock, target: PrimaryRuntimeTarget): PrimaryRuntimeArtifact {
  const artifact: PrimaryRuntimeArtifact | undefined = lock.targets[target]
  if (artifact === undefined) throw new Error(`primary runtime lock: no artifact entry for target ${target}`)
  return artifact
}

/**
 * Validate the Desktop-owned supplement, which pins interpreter versions and the `win-arm64`
 * payload only; the other targets stay in the upstream lock.
 * @param value - Decoded supplement file.
 * @returns Interpreter versions and the Windows arm64 artifact.
 * @throws For a supplement missing its target or carrying malformed digests.
 */
function parseDesktopRuntimeLock(value: unknown): { readonly nodeVersion: string, readonly pythonVersion: string, readonly pythonRelease: string, readonly artifact: PrimaryRuntimeArtifact } {
  if (!isRecord(value) || !isRecord(value.targets)) throw new Error('primary runtime lock: malformed document')
  const { nodeVersion, pythonVersion, pythonRelease } = value
  if (typeof nodeVersion !== 'string' || !VERSION.test(nodeVersion) || typeof pythonVersion !== 'string' || !VERSION.test(pythonVersion)
    || typeof pythonRelease !== 'string' || !/^\d{8}$/u.test(pythonRelease)) {
    throw new Error('primary runtime lock: malformed interpreter versions')
  }
  const artifact = value.targets['win-arm64']
  if (!isArtifact(artifact)) throw new Error('primary runtime lock: malformed target win-arm64')
  return { nodeVersion, pythonVersion, pythonRelease, artifact }
}

/**
 * Read the upstream lock from the pinned checkout and merge the Desktop-owned Windows arm64 target.
 * The upstream checkout must stay a clean checkout, so its lock keeps only the targets it pins;
 * this merge adds `win-arm64` without rewriting upstream files.
 * @param path - Upstream lock file; defaults to the submodule's.
 * @param desktopLockPath - Desktop supplement; defaults to `primary-runtime-win-arm64.json`.
 * @returns The validated lock, including `win-arm64` when the supplement matches the pinned versions.
 */
export function readPrimaryRuntimeLock(path: string = join(UPSTREAM_PRIMARY_RUNTIME, 'lock.json'),
  desktopLockPath: string = DESKTOP_PRIMARY_RUNTIME_LOCK): PrimaryRuntimeLock {
  const lock = parsePrimaryRuntimeLock(JSON.parse(readFileSync(path, 'utf8')))
  const supplement = parseDesktopRuntimeLock(JSON.parse(readFileSync(desktopLockPath, 'utf8')))
  if (supplement.nodeVersion !== lock.nodeVersion || supplement.pythonVersion !== lock.pythonVersion
    || supplement.pythonRelease !== lock.pythonRelease) {
    throw new Error('primary runtime lock: the Desktop Windows arm64 supplement does not match the pinned interpreter versions')
  }
  return { ...lock, targets: { ...lock.targets, 'win-arm64': supplement.artifact } }
}

/**
 * Download or reuse an archive only when its bytes match the release lock.
 * @param url - Locked archive URL.
 * @param sha256 - Expected hexadecimal digest for the selected algorithm.
 * @param cache - Download cache directory.
 * @param algorithm - Digest algorithm; npm archives use SHA-512.
 * @returns Verified local archive path.
 */
export async function downloadPrimaryRuntimeAsset(url: string, sha256: string, cache: string, algorithm: 'sha256' | 'sha512' = 'sha256'): Promise<string> {
  mkdirSync(cache, { recursive: true })
  const destination = join(cache, sha256)
  let bytes: Buffer
  let cached = true
  try { bytes = readFileSync(destination) } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    cached = false
    const timeout = Number(process.env.DSH_RESOURCE_DOWNLOAD_TIMEOUT_MS ?? '300000')
    if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2_147_483_647) throw new Error('DSH_RESOURCE_DOWNLOAD_TIMEOUT_MS must be an integer from 1 to 2147483647')
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout) })
    if (!response.ok) throw new Error(`primary runtime download: ${String(response.status)} ${url}`)
    bytes = Buffer.from(await response.arrayBuffer())
  }
  if (createHash(algorithm).update(bytes).digest('hex') !== sha256) {
    rmSync(destination, { force: true })
    throw new Error(`primary runtime download: checksum mismatch for ${url}`)
  }
  if (cached) return destination
  const temporary = join(cache, `.${randomUUID()}`)
  try {
    writeFileSync(temporary, bytes)
    renameSync(temporary, destination)
  } finally {
    rmSync(temporary, { force: true })
  }
  return destination
}

/**
 * Prepare the locked standalone Node independently of Python and pnpm.
 * @param target - Target interpreter platform.
 * @param destination - Directory receiving bin/node and LICENSE.
 * @param cache - Verified archive cache.
 * @param lock - Upstream download lock.
 * @returns Resolves after extracting the interpreter.
 */
export async function downloadNodeRuntime(target: PrimaryRuntimeTarget, destination: string, cache: string, lock: PrimaryRuntimeLock): Promise<void> {
  const artifact = requirePrimaryRuntimeTarget(lock, target)
  const filename = `node-v${lock.nodeVersion}-${artifact.nodeArchive}`
  const archive = await downloadPrimaryRuntimeAsset(`https://nodejs.org/dist/v${lock.nodeVersion}/${filename}`, artifact.nodeSha256, cache)
  const staging = createTempDirectory('node-')
  const windows = target.startsWith('win-')
  try {
    if (windows) await extractZip(archive, { dir: staging })
    else await extractTar({ file: archive, cwd: staging })
    const source = join(staging, filename.replace(/\.(?:zip|tar\.gz)$/u, ''))
    mkdirSync(join(destination, 'bin'), { recursive: true })
    cpSync(join(source, ...(windows ? ['node.exe'] : ['bin', 'node'])),
      join(destination, 'bin', windows ? 'node.exe' : 'node'))
    cpSync(join(source, 'LICENSE'), join(destination, 'LICENSE'))
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

async function pythonArchive(target: PrimaryRuntimeTarget, cache: string, lock: PrimaryRuntimeLock): Promise<string> {
  const artifact = requirePrimaryRuntimeTarget(lock, target)
  const filename = `cpython-${lock.pythonVersion}+${lock.pythonRelease}-${artifact.pythonTarget}-install_only_stripped.tar.gz`
  return downloadPrimaryRuntimeAsset(`https://github.com/astral-sh/python-build-standalone/releases/download/${lock.pythonRelease}/${encodeURIComponent(filename)}`, artifact.pythonSha256, cache)
}

/**
 * Identify the inputs that assemble one target's payload, excluding unrelated target locks.
 * @param target - Runtime target whose archives are installed.
 * @param runtimeLock - Locked interpreter and wheel inputs.
 * @param pnpmVersion - Package-manager version copied into the payload.
 * @returns SHA-256 payload identity for installation reuse.
 */
export function primaryRuntimePayloadDigest(target: PrimaryRuntimeTarget, runtimeLock: PrimaryRuntimeLock, pnpmVersion: string | undefined): string {
  const { pythonVersion, pythonRelease, nodeVersion, wheels, pythonPackages } = runtimeLock
  // Identity preserves key order within the selected target, wheel records and distribution map, plus wheel-entry order.
  // Bump format when extraction or assembly changes payload bytes without changing locked inputs.
  return createHash('sha256').update(JSON.stringify({
    format: 6, target, pythonVersion, pythonRelease, nodeVersion: pnpmVersion === undefined ? undefined : nodeVersion,
    artifact: requirePrimaryRuntimeTarget(runtimeLock, target), wheels, pythonPackages, pnpm: pnpmVersion,
  })).digest('hex')
}

/**
 * Unpack a locked library wheel, retaining auxiliary scripts in its distribution data directory.
 * @param archive - Hash-verified wheel archive.
 * @param destination - Absolute site-packages directory.
 * @returns Resolves after extraction without command wrappers; rejects other wheel installation schemes.
 */
export async function unpackPrimaryRuntimeWheel(archive: string, destination: string): Promise<void> {
  await extractZip(archive, {
    dir: destination,
    onEntry: (entry) => {
      const [directory, scheme] = entry.fileName.split('/')
      if (directory?.endsWith('.data') && scheme !== '' && scheme !== 'scripts') {
        throw new Error(`primary runtime: wheel requires unsupported installation paths: ${entry.fileName}`)
      }
    },
  })
}

/**
 * Copy the skill package's complete asset tree to ordinary filesystem resources.
 * @param source - The package's assets directory.
 * @param destination - External Office skill resource directory.
 * @returns Resolves after replacing the external assets with the complete package tree.
 */
export async function prepareOfficeSkillAssets(source: string, destination: string): Promise<void> {
  rmSync(destination, { recursive: true, force: true })
  await cp(source, destination, { recursive: true, dereference: true })
}

/**
 * Remove interpreter components the Desktop runtime never imports: the Tk GUI toolkit with its
 * Tcl/Tk libraries, the bundled IDE and demos, the embedding headers and import libraries, and
 * CPython's extension test modules. Locked wheels, pip (the runtime smoke check still runs
 * `pip check`), ``ensurepip`` (``python -m venv`` bootstraps pip through it) and the interpreters
 * themselves stay untouched.
 * @param root - Staged payload root that contains `dependencies/python`.
 * @param pythonVersion - Locked interpreter version, selecting the POSIX library directory.
 * @returns Removed entries relative to the Python root.
 */
export function prunePrimaryRuntimePythonExtras(root: string, pythonVersion: string): string[] {
  const python = join(root, 'dependencies', 'python')
  if (!existsSync(python)) return []
  const minor = pythonVersion.split('.').slice(0, 2).join('.')
  const removed: string[] = []
  for (const path of ['Lib/idlelib', 'Lib/tkinter', 'Lib/turtledemo', 'Lib/test',
    `lib/python${minor}/idlelib`, `lib/python${minor}/tkinter`, `lib/python${minor}/turtledemo`, `lib/python${minor}/test`,
    'tcl', 'include', 'libs']) {
    const target = join(python, ...path.split('/'))
    if (!existsSync(target)) continue
    rmSync(target, { recursive: true, force: true })
    removed.push(path)
  }
  for (const [directory, pattern] of [
    ['DLLs', /^(?:_test[^.]*|_ctypes_test|_tkinter|tcl\d+t?|tk\d+t?)\.(?:pyd|dll)$/iu],
    [`lib/python${minor}/lib-dynload`, /^(?:_test[^.]*|_ctypes_test|_tkinter)\..*\.so$/iu],
  ] as const) {
    const folder = join(python, ...directory.split('/'))
    if (!existsSync(folder)) continue
    for (const entry of readdirSync(folder)) {
      if (!pattern.test(entry)) continue
      rmSync(join(folder, entry), { force: true })
      removed.push(`${directory}/${entry}`)
    }
  }
  // POSIX builds keep Tcl/Tk as shared libraries and scripted packages under lib/.
  const lib = join(python, 'lib')
  if (existsSync(lib)) {
    for (const entry of readdirSync(lib)) {
      if (!/^(?:(?:tcl|tk|tdbc|itcl|thread)\d|lib(?:tcl|tk|tdbc|itcl)[^/]*\.so)/iu.test(entry)) continue
      rmSync(join(lib, entry), { recursive: true, force: true })
      removed.push(`lib/${entry}`)
    }
  }
  return removed
}

/** Resource preparation inputs. */
export interface PreparePrimaryRuntimeOptions {
  /** Upstream download lock. */
  readonly lock: PrimaryRuntimeLock
  /** Target whose archives and wheels are downloaded. */
  readonly target: PrimaryRuntimeTarget
  /** Resource directory receiving primary-runtime/ and office-skills/. */
  readonly output: string
  /** SHA-256-addressed archive cache. */
  readonly cache: string
  /** Carrier release recorded in the legacy desktopVersion manifest field. */
  readonly version: string
  /** Ordinary filesystem Office assets; defaults to the installed skill package. */
  readonly skillSource?: string
}

/**
 * Materialize locked interpreters, libraries and Office resources without executing target code.
 * The pnpm distribution is the one installed beside this package, the same one the shell bundles.
 * @param options - Explicit target and output locations.
 * @returns Resolves after the complete payload and skills have been copied to the output directory.
 */
export async function preparePrimaryRuntime(options: PreparePrimaryRuntimeOptions): Promise<void> {
  const { target, lock } = options
  const paths = { runtime: resolve(options.output), downloads: resolve(options.cache) }
  mkdirSync(paths.runtime, { recursive: true })
  mkdirSync(paths.downloads, { recursive: true })
  const staging = createTempDirectory('primary-')
  try {
    const output = join(staging, 'payload')
    const dependencies = join(output, 'dependencies')
    mkdirSync(dependencies, { recursive: true })
    const node = join(dependencies, 'node')
    await downloadNodeRuntime(target, node, paths.downloads, lock)
    mkdirSync(join(node, 'node_modules'))
    writeFileSync(join(node, 'node_modules', 'README.txt'), 'Reserved for bundled Node packages. pnpm uses its default installation directories.\n')
    // pnpm exports only its manifest, which resolves the package entry to package.json itself.
    const pnpmManifest = createRequire(import.meta.url).resolve('pnpm')
    const pnpmVersion = (JSON.parse(readFileSync(pnpmManifest, 'utf8')) as { version: string }).version
    await cp(dirname(pnpmManifest), join(dependencies, 'pnpm'), { recursive: true, dereference: true })
    await extractTar({ file: await pythonArchive(target, paths.downloads, lock), cwd: dependencies })
    prunePrimaryRuntimePythonExtras(output, lock.pythonVersion)
    const manifest: PrimaryRuntimeManifest = {
      desktopVersion: options.version,
      platform: target.startsWith('win-') ? 'win32' : target.startsWith('linux-') ? 'linux' : 'darwin',
      arch: target.endsWith('-arm64') ? 'arm64' : 'x64',
      payloadDigest: primaryRuntimePayloadDigest(target, lock, pnpmVersion),
      python: lock.pythonVersion,
      node: lock.nodeVersion,
      pnpm: pnpmVersion,
      pythonPackages: lock.pythonPackages,
    }
    const entries = workspaceDependencyPaths(output, manifest)
    for (const wheel of [...requirePrimaryRuntimeTarget(lock, target).wheels, ...lock.wheels]) {
      await unpackPrimaryRuntimeWheel(await downloadPrimaryRuntimeAsset(wheel.url, wheel.sha256, paths.downloads), entries.pythonPackages)
    }
    const { numpy, pandas } = lock.pythonPackages
    if (numpy === undefined || pandas === undefined) throw new Error('primary runtime lock: numpy and pandas versions are required')
    prunePrimaryRuntimePythonTests(entries.pythonPackages, { numpy, pandas })
    writeFileSync(join(output, 'runtime.json'), `${JSON.stringify(manifest, undefined, 2)}\n`)
    const destination = join(paths.runtime, 'primary-runtime')
    rmSync(destination, { recursive: true, force: true })
    await cp(output, destination, { recursive: true, dereference: true })
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
  const assets = options.skillSource ?? join(dirname(createRequire(import.meta.url).resolve('@deepseek-ai/dsh-skill-office/package.json')), 'assets')
  await prepareOfficeSkillAssets(assets, join(paths.runtime, 'office-skills'))
}

/**
 * Whether this Apple Silicon host can run Intel executables.
 * @returns True when Rosetta accepts an x86_64 launch.
 */
export function rosettaAvailable(): boolean {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') return false
  return spawnSync('/usr/bin/arch', ['-x86_64', '/usr/bin/true'], { stdio: 'ignore' }).status === 0
}

/** Execution settings for one payload smoke. */
export interface PrimaryRuntimeSmokeOptions {
  /** Scrubbed subprocess environment; defaults to excluding credential-shaped names. */
  readonly environment?: NodeJS.ProcessEnv
  /** Command prefix that runs a foreign-CPU payload, such as `/usr/bin/arch -x86_64` under Rosetta. */
  readonly launcher?: readonly string[]
}

/**
 * Execute the payload's interpreters, package manager and Python libraries.
 * @param root - Final payload directory, including any platform signatures.
 * @param options - Environment and launcher.
 * @returns False when the payload targets another platform or CPU and no launcher runs it; true after the checks pass.
 */
export function smokePrimaryRuntime(root: string, options: PrimaryRuntimeSmokeOptions = {}): boolean {
  const manifest = parsePrimaryRuntime(JSON.parse(readFileSync(join(root, 'runtime.json'), 'utf8')))
  const launcher = options.launcher ?? []
  if (manifest.platform !== process.platform || (manifest.arch !== process.arch && launcher.length === 0)) return false
  if (Object.keys(manifest.pythonPackages).length === 0) throw new Error('primary runtime: missing Python distribution versions; prepare the payload before running its smoke checks.')
  const entries = workspaceDependencyPaths(root, manifest)
  if (entries.node === undefined || entries.pnpm === undefined) throw new Error('primary runtime: the Next payload must declare node and pnpm components.')
  const scrubbed = options.environment ?? Object.fromEntries(Object.entries(process.env).filter(([name]) => !/(?:KEY|SECRET|TOKEN|PASSWORD)/iu.test(name)))
  // The payload's Python may be confined to this checkout, so its temporary directory must live
  // inside it. The working directory must not: a repository that declares another package manager
  // makes the bundled pnpm refuse to run (`--version` included), so both are separated here.
  const scratch = mkdtempSync(join(dirname(root), 'smoke-'))
  const environment = { ...scrubbed, TEMP: scratch, TMP: scratch, TMPDIR: scratch }
  const cwd = homedir()
  const run = (file: string, args: readonly string[]): void => {
    const command = launcher[0] ?? file
    const prefix = launcher.length === 0 ? [] : launcher.slice(1)
    execFileSync(command, [...prefix, ...args], { stdio: 'inherit', timeout: 120_000, env: environment, cwd })
  }
  try {
    run(entries.python, ['-I', '-B', '-c', 'import decimal, xml.parsers.expat, lzma, uuid, numpy, pandas; assert numpy.arange(4).sum() == 6; assert pandas.DataFrame({"n": [1, 2]}).n.sum() == 3'])
    run(entries.python, ['-I', '-B', join(UPSTREAM_PRIMARY_RUNTIME, 'smoke.py'), JSON.stringify(manifest.pythonPackages),
      manifest.python, join(dirname(root), 'office-skills', 'scripts', 'check_office.py')])
    run(entries.python, ['-I', '-B', '-m', 'pip', 'check'])
    run(entries.node, ['-e', `if (process.versions.node !== ${JSON.stringify(manifest.node)}) process.exit(1)`])
    run(entries.node, [entries.pnpm, '--version'])
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
  return true
}

const MACH_O_MAGICS = new Set(['cafebabe', 'cafebabf', 'cefaedfe', 'cffaedfe', 'feedface', 'feedfacf', 'bebafeca', 'bfbafeca'])

function readHead(path: string, bytes: number): Buffer {
  const descriptor = openSync(path, 'r')
  try {
    const head = Buffer.alloc(bytes)
    return head.subarray(0, readSync(descriptor, head, 0, bytes, 0))
  } finally { closeSync(descriptor) }
}

/**
 * Whether a file starts with a Mach-O or fat archive magic.
 * @param path - Regular file.
 * @returns True for native macOS code that must be signed.
 */
export function isMachO(path: string): boolean {
  const head = readHead(path, 4)
  return head.length === 4 && MACH_O_MAGICS.has(head.toString('hex'))
}

/** CPU a Mach-O slice targets; `other` covers CPUs Next does not ship. */
export type MachOArchitecture = 'arm64' | 'x64' | 'other'

function cpuArchitecture(cputype: number): MachOArchitecture {
  return cputype === 0x0100000c ? 'arm64' : cputype === 0x01000007 ? 'x64' : 'other'
}

/**
 * Read the CPU types a Mach-O file carries, one per slice of a fat archive.
 * @param path - Regular file.
 * @returns CPU types in header order; empty for a file that is not Mach-O.
 */
export function machOArchitectures(path: string): readonly MachOArchitecture[] {
  const head = readHead(path, 4096)
  if (head.length < 8) return []
  const magic = head.subarray(0, 4).toString('hex')
  switch (magic) {
    case 'cffaedfe': case 'cefaedfe': return [cpuArchitecture(head.readUInt32LE(4))]
    case 'feedfacf': case 'feedface': return [cpuArchitecture(head.readUInt32BE(4))]
    case 'cafebabe': case 'cafebabf': {
      const stride = magic === 'cafebabe' ? 20 : 32
      const slices: MachOArchitecture[] = []
      for (let index = 0, offset = 8; index < head.readUInt32BE(4) && offset + 4 <= head.length; index++, offset += stride) {
        slices.push(cpuArchitecture(head.readUInt32BE(offset)))
      }
      return slices
    }
    default: return []
  }
}
