/** Build an unsigned Windows artifact on a native Windows host. */

import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { prepareFsExtForElectron } from './prepare-fs-ext.ts'
import { electronBuilderEnvironment } from './electron-builder-environment.ts'
import { prepareDesktopInterpreters, verifyPreparedDesktopRuntime } from './prepare-runtime.ts'
import { ensureNsisStubFix } from './nsis-stub-fix.ts'

/**
 * Resolve the electron-builder CLI installed for one desktop package.
 *
 * `electron-builder/cli.js` loads `app-builder-lib` relative to its own location, so the runner
 * has to patch the copy that belongs to the package it starts the CLI from. Returns `undefined`
 * when that package has no electron-builder of its own; the caller then keeps its fallback.
 */
function resolveBuilderCli(desktopRoot: string): string | undefined {
  try {
    return createRequire(import.meta.url).resolve('electron-builder/cli.js', { paths: [desktopRoot] })
  } catch {
    return undefined
  }
}

const WINDOWS_SIGNING_KEYS = [
  'CSC_IDENTITY_AUTO_DISCOVERY',
  'CSC_KEY_PASSWORD',
  'CSC_LINK',
  'CSC_NAME',
  'WIN_CSC_KEY_PASSWORD',
  'WIN_CSC_LINK',
] as const

const WINDOWS_COMPRESSION_LEVELS = new Set(['store', 'normal', 'maximum'])

/**
 * Read an optional electron-builder compression override for unsigned CI
 * artifacts. Compression dominates the Windows job while the smoke artifacts
 * are never published, so CI may select `store`; release builds leave the
 * variable unset and keep `build.win.compression`.
 * @param environment - Environment of the packaging process.
 * @returns The override, or `undefined` to keep the package configuration.
 */
export function windowsCompressionOverride(
  environment: NodeJS.ProcessEnv,
): string | undefined {
  const value = environment.DSH_WINDOWS_PACKAGE_COMPRESSION
  if (value === undefined || value === '') return undefined
  if (!WINDOWS_COMPRESSION_LEVELS.has(value)) {
    throw new Error(
      `DSH_WINDOWS_PACKAGE_COMPRESSION must be store, normal, or maximum; received ${JSON.stringify(value)}`,
    )
  }
  return value
}

/** Windows CPUs this packaging path can emit. */
export const WINDOWS_TARGET_ARCHES = ['x64', 'arm64'] as const

/** A Windows CPU electron-builder can package from an x64 host. */
export type WindowsTargetArch = (typeof WINDOWS_TARGET_ARCHES)[number]

/**
 * Read the Windows target CPU from `--x64`/`--arm64` or `DSH_PACKAGE_ARCH`.
 *
 * The build host must stay x64: the packaging chain executes the packaged binaries to verify them,
 * and an x64 host cannot run arm64 code. `arm64` therefore produces an artifact this host can only
 * inspect, never run (see `scripts/verify-fuses.ts`).
 * @param env - environment of the packaging process.
 * @param argv - command-line arguments; an explicit CPU flag wins over the environment.
 * @returns the requested CPU, `x64` when unset.
 * @throws When the value is not a supported Windows CPU.
 */
export function windowsTargetArch(
  env: NodeJS.ProcessEnv,
  argv: readonly string[] = process.argv.slice(2),
): WindowsTargetArch {
  const flag = argv.find(argument => argument === '--x64' || argument === '--arm64')
  const requested = flag === undefined ? env.DSH_PACKAGE_ARCH ?? 'x64' : flag.slice(2)
  if (!(WINDOWS_TARGET_ARCHES as readonly string[]).includes(requested)) {
    throw new Error(`DSH_PACKAGE_ARCH must be one of ${WINDOWS_TARGET_ARCHES.join(', ')}; received ${requested}`)
  }
  return requested as WindowsTargetArch
}

/** Injectable native Windows packaging boundary used by focused tests. */
export interface WindowsPackageOptions {
  /** Environment inherited by the packaging command. */
  readonly env: NodeJS.ProcessEnv
  /** Platform executing the package build. */
  readonly platform: NodeJS.Platform
  /** Node architecture executing the package build. */
  readonly arch: string
  /** Windows CPU the artifact is built for; a cross-arch artifact cannot be executed here. */
  readonly targetArch: WindowsTargetArch
  /** Node version executing the package build. */
  readonly nodeVersion: string
  /** Repository root containing the Yarn workspace. */
  readonly workspaceRoot: string
  /** Desktop package root containing electron-builder configuration. */
  readonly desktopRoot: string
  /** Yarn workspace whose Windows package gate must pass before electron-builder runs. */
  readonly workspacePackage?: string
  /** Absolute native Windows command interpreter. */
  readonly commandShell: string
  /** Absolute electron-builder CLI module. */
  readonly builderCli: string
  /** Prepare platform-specific native runtime dependencies before packaging. */
  readonly prepareRuntime: () => void
  /** Absolute packaged-installer verification script. */
  readonly verifier: string
  /** Node executable used to run package-local scripts. */
  readonly nodeExecutable: string
  /** Execute one packaging command. */
  readonly run: (
    command: string,
    args: readonly string[],
    cwd: string,
    env: NodeJS.ProcessEnv,
  ) => void
  /** Report non-secret packaging progress. */
  readonly log: (message: string) => void
}

/**
 * Remove all certificate discovery and secret variables from an unsigned build.
 * @param environment - Environment that may contain Windows signing configuration.
 * @returns A copy suitable for checks and unsigned packaging.
 */
export function withoutWindowsSigningSecrets(
  environment: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  const sanitized = { ...environment }
  const signingKeys = new Set<string>(WINDOWS_SIGNING_KEYS)
  for (const key of Object.keys(sanitized)) {
    if (signingKeys.has(key.toUpperCase())) delete sanitized[key]
  }
  return sanitized
}

function run(
  command: string,
  args: readonly string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): void {
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${String(result.status)}`)
  }
}

/** Create the native packaging options for a verifier entry point. */
export function createWindowsPackageOptions(verifier = './verify-win-installer.ts'): WindowsPackageOptions {
  const desktopRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const workspaceRoot = resolve(desktopRoot, '..')
  const require = createRequire(import.meta.url)
  const windowsRoot = process.env.SystemRoot ?? process.env.WINDIR
  const targetArch = windowsTargetArch(process.env)
  return {
    env: process.env,
    platform: process.platform,
    arch: process.arch,
    targetArch,
    nodeVersion: process.versions.node,
    workspaceRoot,
    desktopRoot,
    commandShell: windowsRoot === undefined || windowsRoot.length === 0
      ? 'cmd.exe'
      : join(windowsRoot, 'System32', 'cmd.exe'),
    builderCli: require.resolve('electron-builder/cli.js'),
    prepareRuntime: () => {
      // fs-ext is a no-op on Windows, but the call still records the artifact CPU.
      prepareFsExtForElectron({ platform: 'win32', arch: targetArch, desktopRoot })
      verifyPreparedDesktopRuntime(desktopRoot, 'win32')
    },
    verifier: fileURLToPath(new URL(verifier, import.meta.url)),
    nodeExecutable: process.execPath,
    run,
    log: message => console.log(message),
  }
}

/** Run the shared host and Node release gates before packaging. */
function assertWindowsPackageHost(options: WindowsPackageOptions, artifact: string): void {
  if (options.platform !== 'win32') {
    throw new Error(`Windows ${artifact} must be built on a native Windows host`)
  }
  if (options.arch !== 'x64') {
    throw new Error(`Windows ${artifact} requires x64 Node; received ${options.arch}`)
  }
  const versionMatch = /^(\d+)\.(\d+)\./u.exec(options.nodeVersion)
  const major = Number(versionMatch?.[1])
  const minor = Number(versionMatch?.[2])
  if (!((major === 22 && minor >= 19) || major === 24)) {
    throw new Error(
      `Windows ${artifact} requires Node 22.19+ or Node 24.x with bundled Corepack; received ${options.nodeVersion}. ` +
        'The packaging host gate deliberately tracks the Corepack-bundled lines instead of the engines range ' +
        '(^24.22.3 || >=26.13.1): packaging is only proven on the CI-pinned 24.22.3 until a Node 26 run says otherwise.',
    )
  }
}

/** Run the gates and package one unsigned x64 Windows artifact. */
export function packageWindowsArtifact(
  options: WindowsPackageOptions,
  target: 'nsis' | 'zip',
  artifact: 'installer' | 'portable archive',
): void {
  assertWindowsPackageHost(options, artifact)
  const compression = windowsCompressionOverride(options.env)

  const cleanEnvironment = withoutWindowsSigningSecrets(options.env)
  options.log(`Building an unsigned Windows ${options.targetArch} ${artifact}; Authenticode is a separate release step.`)
  if (options.targetArch !== 'x64') {
    options.log(`Cross-arch build: this ${options.arch} host cannot execute the packaged ${options.targetArch} binaries, so the runtime smokes are skipped.`)
  }
  if (compression !== undefined) {
    options.log(`Packaging the ${artifact} with ${compression} compression.`)
  }
  if (options.env.DSH_PACKAGE_CHECK_ALREADY_RAN !== '1') {
    options.run(
      options.commandShell,
      [
        '/d',
        '/s',
        '/c',
        `corepack yarn workspace ${options.workspacePackage ?? 'dsh-plugin-desktop-beta'} check:win-package`,
      ],
      options.workspaceRoot,
      cleanEnvironment,
    )
  } else {
    options.log('Skipping the Windows package preflight; the package gate already passed.')
  }
  options.prepareRuntime()
  // electron-builder builds the NSIS uninstaller by running a stub it just compiled. On a native
  // Windows host that stub has to be launched from a copy and awaited by artifact instead of exit
  // code, so make sure the installed app-builder-lib carries that fix before it runs.
  // electron-builder resolves app-builder-lib relative to the CLI it is started with, and this
  // runner always starts it with `desktopRoot` as the cwd. Resolve the CLI from that package so the
  // uninstaller-stub fix lands on the copy the build actually loads; a workspace-level
  // app-builder-lib copy is not the one electron-builder uses here.
  const builderCli = resolveBuilderCli(options.desktopRoot) ?? options.builderCli
  if (target === 'nsis') ensureNsisStubFix(builderCli, message => options.log(message))
  // A running installation keeps the previous `resources/app.asar` mapped, and electron-builder
  // cannot unlink that file while it is mapped. `DSH_PACKAGE_OUTPUT_DIR` lets a local build write
  // to a fresh directory instead; the verifier reads electron-builder's own `outDir`, so it follows
  // the override without further configuration.
  const outputDirectory = options.env.DSH_PACKAGE_OUTPUT_DIR
  if (outputDirectory) options.log(`Packaging into ${outputDirectory} instead of the default output directory.`)
  // Offline hosts cannot fetch the Electron zip or its checksums from GitHub. Point electron-builder
  // at an already unpacked engine instead; the field is optional so online builds keep the default.
  const electronDist = options.env.DSH_ELECTRON_DIST
  if (electronDist) options.log(`Packaging with the local Electron distribution at ${electronDist}.`)
  options.run(
    options.nodeExecutable,
    [
      builderCli,
      '--win',
      target,
      `--${options.targetArch}`,
      '--publish',
      'never',
      '--config.win.signExecutable=false',
      '--config.npmRebuild=false',
      ...(compression === undefined ? [] : [`--config.win.compression=${compression}`]),
      ...(outputDirectory === undefined ? [] : [`--config.directories.output=${outputDirectory}`]),
      ...(electronDist === undefined ? [] : [`--config.electronDist=${electronDist}`]),
    ],
    options.desktopRoot,
    // electron-builder runs the hooks in its own process, so the CPU it packages must travel in the
    // environment: a hook that resolves the target from `process.argv` sees electron-builder's
    // arguments, and one that reads `process.arch` sees the host. Both would pick x64 for an arm64
    // build and then look for the x64 engine inside an arm64 payload.
    electronBuilderEnvironment({
      ...cleanEnvironment,
      DSH_PACKAGE_ARCH: options.targetArch,
      CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    }),
  )
  // A cross-arch build names its artifact after `--arm64`, but the verifier only sees the
  // environment, so hand it the CPU the build actually produced.
  options.run(
    options.nodeExecutable,
    [options.verifier],
    options.desktopRoot,
    { ...cleanEnvironment, DSH_PACKAGE_ARCH: options.targetArch },
  )
}

/** Run the headless release gates and package one unsigned x64 NSIS installer. */
export function packageWindowsInstaller(
  options: WindowsPackageOptions = createWindowsPackageOptions(),
): void {
  packageWindowsArtifact(options, 'nsis', 'installer')
}

const invokedPath = process.argv[1]
if (invokedPath !== undefined && resolve(invokedPath) === fileURLToPath(import.meta.url)) {
  try {
    // The interpreter payload is downloaded and assembled before the long package gate; the flow re-checks it right before electron-builder.
    await prepareDesktopInterpreters({ desktopRoot: resolve(dirname(fileURLToPath(import.meta.url)), '..') })
    packageWindowsInstaller()
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
