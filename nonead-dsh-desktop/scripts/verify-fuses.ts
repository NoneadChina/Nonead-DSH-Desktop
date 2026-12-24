/** Verify every final Next executable: fuses, the sealed archive, a RunAsNode import smoke and a real Host boot. */
import { closeSync, existsSync, mkdirSync, openSync, readSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifyElectronExecutableFuses } from '../../dsh-plugin-desktop-beta/scripts/verify-electron-fuses.ts'
import { withoutMacReleaseSecrets } from '../../dsh-plugin-desktop-beta/scripts/release-preflight.ts'
import { withoutWindowsSigningSecrets } from '../../dsh-plugin-desktop-beta/scripts/package-win.ts'
import { archivedPayload, nextPackagingTarget, packagingTargetArch, PAYLOAD_DIR, universalMergeRewrite, verifyNextRuntime, verifyUpdaterManifestShim } from './packaged-payload.ts'
import { expectedNextVersion, verifyNextRuntimeTree } from './prepare-runtime.ts'
import { machOArchitectures } from './primary-runtime.ts'

const desktopRoot = fileURLToPath(new URL('..', import.meta.url))

/** COFF machine identifiers of the CPUs the Windows payload can target. */
const PE_MACHINES = { x64: 0x8664, arm64: 0xaa64 } as const

/** ELF `e_machine` identifiers of the CPUs the Linux payload can target. */
const ELF_MACHINES = { x64: 62, arm64: 183 } as const

/**
 * Read the ELF `e_machine` of one Linux executable without loading it.
 * @param path - Packaged Linux executable.
 * @returns The CPU identifier its header declares.
 */
function elfMachine(path: string): number {
  const descriptor = openSync(path, 'r')
  const header = Buffer.alloc(20)
  try {
    if (readSync(descriptor, header, 0, header.byteLength, 0) !== header.byteLength
      || !header.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) {
      throw new Error(`No Linux ELF header in ${path}`)
    }
    return header[5] === 2 ? header.readUInt16BE(18) : header.readUInt16LE(18)
  } finally {
    closeSync(descriptor)
  }
}

/**
 * Report whether this host cannot execute one packaged application, whichever platform built it.
 * A cross-arch artifact (an arm64 installer built on this x64 host) is inspected but never run.
 * @param path - Packaged executable.
 * @returns True when the binary targets another CPU than the host.
 */
export function isForeignArchitecture(path: string, hostArch: string = process.arch): boolean {
  const host = hostArch === 'arm64' ? 'arm64' : 'x64'
  if (path.endsWith('.exe')) return peMachine(path) !== PE_MACHINES[host]
  // macOS apps have extensionless executables inside .app/Contents/MacOS. Reading the
  // header is more reliable than the path: a universal binary is native on both hosts,
  // while a thin binary of the other CPU is inspected only, like a cross-arch PE/ELF.
  const machSlices = machOArchitectures(path)
  if (machSlices.length > 0) return !machSlices.includes(host)
  return elfMachine(path) !== ELF_MACHINES[host]
}

function runPackagedNode(path: string, args: readonly string[], timeout: number, failure: string): void {
  const env: NodeJS.ProcessEnv = { ...withoutWindowsSigningSecrets(withoutMacReleaseSecrets(process.env)), ELECTRON_RUN_AS_NODE: '1' }
  // Electron's packaged Node rejects `mkdtemp` and `mkdir` under the OS temporary directory on this
  // host with EPERM, and libraries that allocate a scratch directory read it from TEMP/TMP rather
  // than from the smoke's own variable. Point both at the caller's writable scratch root.
  const scratch = process.env.DSH_PACKAGED_SMOKE_SCRATCH
  if (scratch !== undefined) {
    const temporary = join(scratch, 'tmp')
    mkdirSync(temporary, { recursive: true })
    env.TEMP = temporary
    env.TMP = temporary
    env.TMPDIR = temporary
  }
  const result = spawnSync(path, args, {
    env,
    timeout, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  })
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.error || result.status !== 0) {
    throw result.error ?? new Error(`${failure}: exit ${String(result.status)} signal ${String(result.signal)}\n${result.stderr}`)
  }
}

/** Read the COFF machine type of one Windows executable without loading it. */
function peMachine(path: string): number {
  const descriptor = openSync(path, 'r')
  try {
    const dos = Buffer.alloc(64)
    if (readSync(descriptor, dos, 0, dos.byteLength, 0) !== dos.byteLength || dos.subarray(0, 2).toString('ascii') !== 'MZ') {
      throw new Error(`No Windows PE header in ${path}`)
    }
    const offset = dos.readUInt32LE(0x3c)
    const coff = Buffer.alloc(6)
    if (readSync(descriptor, coff, 0, coff.byteLength, offset) !== coff.byteLength
      || !coff.subarray(0, 4).equals(Buffer.from([0x50, 0x45, 0x00, 0x00]))) {
      throw new Error(`No Windows PE signature in ${path}`)
    }
    return coff.readUInt16LE(4)
  } finally {
    closeSync(descriptor)
  }
}

/** CPU an unpacked tree was built for, read from the Electron Builder output directory name. */
function packagedArch(path: string): 'arm64' | 'x64' | undefined {
  // Electron Builder names the cross-arch directory after the CPU: `win-arm64-unpacked`,
  // `linux-arm64-unpacked`. The host directory carries no suffix (`win-unpacked`, `linux-unpacked`).
  if (path.includes('-arm64-unpacked')) return 'arm64'
  if (path.includes('-unpacked')) return 'x64'
  return undefined
}

/** Verify one packaged executable end to end. */
async function verifyExecutable(path: string, expectedVersion: string): Promise<void> {
  // The stable shell ships an archive: assert the hardened fuse table, including the archive
  // fuse that keeps Electron from loading a replaced physical `app/` tree beside `app.asar`.
  await verifyElectronExecutableFuses(path, undefined, true)
  const darwin = path.includes('.app/')
  const resources = darwin ? join(dirname(path), '../Resources') : join(dirname(path), 'resources')
  const root = join(resources, 'app.asar')
  // electron-builder signs unpacked Mach-O files and nested bundles after afterPack cross-checked
  // the archive, so the final tree is checked against the descriptor it carries with code-signing
  // tolerance; verify-mac-release.ts validates the signatures themselves.
  const platform = darwin ? 'darwin' : path.endsWith('.exe') ? 'win32' : 'linux'
  // A directory that already exists in `outDir` can belong to another CPU than the one this run
  // packages: an arm64 build finds the x64 `win-unpacked` of an earlier build beside its own tree
  // and would then compare that x64 descriptor against an arm64 target. Name the CPU the tree was
  // built for; the environment only answers for runs whose directory carries no CPU suffix.
  const target = nextPackagingTarget(platform, process.arch, packagedArch(path) ?? packagingTargetArch() ?? process.arch)
  const merge = universalMergeRewrite(join(desktopRoot, ...PAYLOAD_DIR.split('/')))
  const descriptor = verifyNextRuntime(resources, expectedVersion, target, { afterCodeSigning: true, acceptRewrite: merge.accept })
  console.log(`Verified ${root} against its sealed descriptor: ${String(descriptor.files.length)} files, dsh ${descriptor.release.dshVersion}`
    + (merge.accepted.length === 0 ? '' : `; the universal merge rewrote ${merge.accepted.join(', ')}`))
  // The manifest copy for the updaters of earlier releases must have come through signing and the merge unchanged.
  const archived = archivedPayload(resources)
  try { verifyUpdaterManifestShim(resources, archived, target.platform, expectedVersion) } finally { archived.close() }
  // The interpreter payloads are pre-signed resources; code signing must have left them as prepared.
  const runtimes = verifyNextRuntimeTree(join(resources, 'runtime'), target.platform, expectedVersion,
    target.platform === 'win32' ? (packagedArch(path) ?? packagingTargetArch() ?? 'x64') : undefined)
  if (runtimes.length > 0) console.log(`Verified the bundled primary runtimes: ${runtimes.map(runtime => runtime.arch).join(', ')}`)
  // A cross-arch artifact (an arm64 installer built on this x64 host) is inspected but never run:
  // this host cannot execute it, and the failure would say nothing about the payload itself.
  if (isForeignArchitecture(path)) {
    console.log(`Skipped the packaged runtime smokes for ${path}: it does not run on this ${process.arch} host`)
    return
  }
  // Electron's Node mode reads the archive like a directory, as the Host and CLI will.
  runPackagedNode(path, ['--input-type=module', '-e', `
      import { createRequire } from 'node:module';
      import { pathToFileURL } from 'node:url';
      const root = process.argv[1];
      const require = createRequire(root + '/package.json');
      if (require('./package.json').name !== 'nonead-dsh-desktop') throw new Error('Wrong packaged application');
      await import(pathToFileURL(root + '/lib/profiles.js'));
      await import(pathToFileURL(root + '/lib/desktop-runtime.js'));
      require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html');
    `, root], 30_000, 'Packaged Next runtime failed')
  // The badge skill announces its asset directory to the model; the Host's resolver must make it physical.
  runPackagedNode(path, [join(desktopRoot, 'scripts', 'packaged-skill-badge-smoke.mjs'), root], 120_000, 'Packaged badge skill smoke failed')
  // The same Electron, in Node mode, starts the real Host from the archive with a private home.
  runPackagedNode(path, ['--expose-internals', join(desktopRoot, 'scripts', 'packaged-host-smoke.mjs'), root], 300_000, 'Packaged Next Host smoke failed')
}

export default async function afterAllArtifactBuild(result: { outDir: string }): Promise<string[]> {
  const paths = ['mac/Nonead DSH Desktop.app/Contents/MacOS/Nonead DSH Desktop', 'mac-arm64/Nonead DSH Desktop.app/Contents/MacOS/Nonead DSH Desktop',
    'mac-universal/Nonead DSH Desktop.app/Contents/MacOS/Nonead DSH Desktop', 'win-unpacked/Nonead DSH Desktop.exe',
    'win-arm64-unpacked/Nonead DSH Desktop.exe', 'linux-unpacked/nonead-dsh-desktop', 'linux-arm64-unpacked/nonead-dsh-desktop']
  const executables = paths.map(path => join(result.outDir, path)).filter(existsSync)
  if (!executables.length) throw new Error('No packaged Next executable to verify')
  const expectedVersion = expectedNextVersion(desktopRoot)
  // Electron's packaged Node cannot create directories under %TEMP% on this host: `mkdtemp` and
  // `mkdir` both fail with EPERM from inside the Electron process while plain Node succeeds.
  // Hand the packaged Host smoke a workspace scratch root instead of weakening the check.
  const scratch = join(desktopRoot, `.tmp-packaged-smoke-${String(process.pid)}-${String(Date.now())}`)
  mkdirSync(scratch, { recursive: true })
  process.env.DSH_PACKAGED_SMOKE_SCRATCH = scratch
  try {
    for (const path of executables) await verifyExecutable(path, expectedVersion)
  } finally {
    delete process.env.DSH_PACKAGED_SMOKE_SCRATCH
    rmSync(scratch, { recursive: true, force: true })
  }
  return []
}
