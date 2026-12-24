/** Headless artifact smoke for the Electron-backed dsh and pnpm command entries. */

import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import electronPath from 'electron'
import { installDesktopPnpmRuntime } from '../lib/desktop-runtime-environment.js'

const packageRoot = new URL('../', import.meta.url)
const desktopCli = fileURLToPath(new URL('lib/desktop-cli.js', packageRoot))
const dshAppBootPackage = fileURLToPath(new URL('node_modules/@deepseek-ai/dsh-app-boot/', packageRoot))
const dshAtomicWritePackage = fileURLToPath(new URL('node_modules/@deepseek-ai/dsh-atomic-write/', packageRoot))
const cordisPluginLoaderPackage = fileURLToPath(new URL('node_modules/@deepseek-ai/cordis-plugin-loader/', packageRoot))
const dshHomePathsPackage = fileURLToPath(new URL('node_modules/@deepseek-ai/dsh-home-paths/', packageRoot))
const dshPackage = fileURLToPath(new URL('node_modules/@deepseek-ai/dsh/', packageRoot))
const dshOfficialBundlesPackage = fileURLToPath(new URL('node_modules/@deepseek-ai/dsh-official-bundles/', packageRoot))
const semverPackage = fileURLToPath(new URL('node_modules/semver/', packageRoot))
const pnpmCli = fileURLToPath(new URL('node_modules/pnpm/bin/pnpm.mjs', packageRoot))
const dshVersion = JSON.parse(readFileSync(new URL('node_modules/@deepseek-ai/dsh/package.json', packageRoot), 'utf8')).version
const pnpmVersion = JSON.parse(readFileSync(new URL('node_modules/pnpm/package.json', packageRoot), 'utf8')).version
const electronVersion = JSON.parse(readFileSync(new URL('node_modules/electron/package.json', packageRoot), 'utf8')).version
const RUNNER_ENVIRONMENT_NAMES = new Set([
  'ELECTRON_RUN_AS_NODE',
  'NPM_CONFIG_RUNTIME',
  'NPM_CONFIG_TARGET',
  'NPM_CONFIG_DISTURL',
])

function cleanEnvironment() {
  const env = {}
  for (const [key, value] of Object.entries(process.env)) {
    const normalized = key.toUpperCase()
    if (!RUNNER_ENVIRONMENT_NAMES.has(normalized)) env[key] = value
  }
  return env
}

function assertNoRunnerEnvironment(label, env) {
  const leaked = Object.keys(env).filter((key) => {
    return RUNNER_ENVIRONMENT_NAMES.has(key.toUpperCase())
  })
  if (leaked.length > 0) {
    throw new Error(`${label} leaked runner-only environment variables: ${leaked.join(', ')}`)
  }
}

function verifyResult(label, result, expectedOutput) {
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) {
    // `--reporter=silent` moves failure details onto stdout, so surface both streams and say so
    // explicitly when the child wrote nothing at all: an empty pair is a dead end for the reader.
    const stdout = result.stdout.trim()
    const stderr = result.stderr.trim()
    const detail = stdout === '' && stderr === '' ? '(no stdout and no stderr)' : `stdout=${stdout} stderr=${stderr}`
    throw new Error(`${label} artifact smoke exited ${String(result.status)}: ${detail}`)
  }
  if (expectedOutput === undefined) return
  const output = result.stdout.trim()
  const matches = expectedOutput instanceof RegExp
    ? expectedOutput.test(output)
    : output === expectedOutput
  if (!matches) {
    throw new Error(`${label} artifact smoke returned ${JSON.stringify(output)} instead of matching ${String(expectedOutput)}`)
  }
}

function runElectronEntry(label, nodeArgs, entry, args, expectedOutput, extraEnvironment = {}) {
  const env = cleanEnvironment()
  Object.assign(env, extraEnvironment)
  env.ELECTRON_RUN_AS_NODE = '1'
  const result = spawnSync(electronPath, [...nodeArgs, entry, ...args], {
    encoding: 'utf8',
    env,
    shell: false,
  })
  verifyResult(label, result, expectedOutput)
}

function environmentValue(env, name) {
  const normalized = name.toUpperCase()
  return Object.entries(env).find(([key]) => key.toUpperCase() === normalized)?.[1]
}

function runPnpm(env, args, cwd) {
  return process.platform === 'win32'
    ? spawnSync(environmentValue(env, 'ComSpec') ?? 'cmd.exe', ['/d', '/s', '/c', `pnpm ${args.join(' ')}`], {
        cwd,
        encoding: 'utf8',
        env,
        shell: false,
      })
    : spawnSync('pnpm', args, {
        cwd,
        encoding: 'utf8',
        env,
        shell: false,
      })
}

function verifyLifecycleEnvironment(stateRoot, installation, env) {
  const project = join(stateRoot, 'lifecycle-project')
  const resultPath = join(project, 'result.json')
  mkdirSync(project)
  writeFileSync(join(project, 'package.json'), JSON.stringify({
    name: 'dsh-desktop-pnpm-lifecycle-smoke',
    version: '0.0.0',
    private: true,
    scripts: { install: 'node lifecycle.mjs' },
  }) + '\n')
  writeFileSync(join(project, 'lifecycle.mjs'), [
    "import { writeFileSync } from 'node:fs'",
    "writeFileSync(new URL('result.json', import.meta.url), JSON.stringify({",
    "  runAsNode: Object.keys(process.env).filter(name => name.toUpperCase() === 'ELECTRON_RUN_AS_NODE'),",
    '  node: process.env.NODE,',
    '  npmNodeExecPath: process.env.npm_node_execpath,',
    '  runtime: process.env.npm_config_runtime,',
    '  target: process.env.npm_config_target,',
    '  disturl: process.env.npm_config_disturl,',
    '}))',
    '',
  ].join('\n'))

  const result = runPnpm(env, ['install', '--offline', '--reporter=silent'], project)
  if (result.status !== 0) {
    // `--reporter=silent` keeps the cause inside pnpm, so the bare failure reads `exited 1` with two
    // empty streams. Replay with a reporter that prints it: a denied store or temp write, an
    // unusable SQLite store index, or a broken shim all need to name themselves here.
    const replay = runPnpm(env, ['install', '--offline', '--reporter=append-only'], project)
    const detail = `${replay.stdout}\n${replay.stderr}`.trim()
    // pnpm opens its SQLite store index before it reports anything else, so a denied write surfaces
    // as `unable to open database file`. Name the policies that cause it instead of leaving the
    // reader with a pnpm stack trace about a database they never asked for.
    const denied = detail === '' || /unable to open database file|EPERM|EACCES/iu.test(detail)
      ? ' — pnpm could not create or write its store index: confirm this Electron binary may write to its temp and store directories (an enterprise DLP/AV policy can deny an unsigned dev build while allowing the signed application).'
      : ''
    throw new Error(`pnpm lifecycle smoke exited ${String(result.status)} in ${project}: ${detail === '' ? '(both reporters were silent)' : detail}${denied}`)
  }
  verifyResult('pnpm lifecycle smoke', result, '')
  const actual = JSON.parse(readFileSync(resultPath, 'utf8'))
  const expected = {
    // A Windows batch shim cannot be handed to spawn(..., { env }): the only way to put an Electron-backed
    // Node first on PATH is a .cmd that sets the flag for every tenant, and clear-env.cjs stays a no-op there
    // because process.execPath remains the Electron binary. POSIX shims override execPath and clear the flag.
    runAsNode: process.platform === 'win32' ? ['ELECTRON_RUN_AS_NODE'] : [],
    node: installation.nodeShimPath,
    npmNodeExecPath: installation.nodeShimPath,
    runtime: 'electron',
    target: electronVersion,
    disturl: 'https://electronjs.org/headers',
  }
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`pnpm lifecycle smoke returned ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`)
  }
}

function runPackagedPnpmShim() {
  // Keep the smoke's state under the workspace, not the user temp directory: an
  // enterprise DLP/AV policy can deny an unsigned Electron dev build writes to
  // %TEMP% (plain Node and the signed application stay allowed), which surfaces
  // as a SQLite `unable to open database file` the moment pnpm opens its store
  // index. A `.tmp_*` directory inside the workspace is git-ignored at any depth
  // and writable on every supported runner; the store lives inside it so the run
  // stays hermetic and the `rmSync` in the finally clause reclaims everything.
  const stateRoot = mkdtempSync(join(fileURLToPath(packageRoot), '.tmp-pnpm-smoke-'))
  const env = cleanEnvironment()
  env.npm_config_store_dir = join(stateRoot, 'store')
  let installation
  try {
    installation = installDesktopPnpmRuntime({
      platform: process.platform,
      appExecutable: electronPath,
      pnpmBinPath: pnpmCli,
      electronVersion,
      stateDir: join(stateRoot, 'runtime'),
      environment: env,
    })
    assertNoRunnerEnvironment('pnpm Host PATH installation', env)
    // pnpm ≥ 11.28 refuses to run inside a project that pins another package manager, and it walks
    // up from the working directory, so the bare version probe gets a neutral project that pins pnpm.
    const probeDir = join(stateRoot, 'version-probe')
    mkdirSync(probeDir, { recursive: true })
    writeFileSync(join(probeDir, 'package.json'), `${JSON.stringify({
      name: 'dsh-desktop-pnpm-version-probe',
      version: '0.0.0',
      private: true,
      packageManager: `pnpm@${pnpmVersion}`,
    }, null, 2)}\n`)
    const result = runPnpm(env, ['--version'], probeDir)
    verifyResult('pnpm PATH shim', result, pnpmVersion)
    verifyLifecycleEnvironment(stateRoot, installation, env)
    assertNoRunnerEnvironment('pnpm Host PATH after child exit', env)
  } finally {
    try {
      installation?.dispose()
      assertNoRunnerEnvironment('pnpm Host PATH disposal', env)
    } finally {
      rmSync(stateRoot, { recursive: true, force: true })
    }
  }
}

function runFlatProfileDshEntry() {
  const root = mkdtempSync(join(tmpdir(), 'dsh-desktop-flat-cli-smoke-'))
  const desktopPackage = join(root, 'node_modules', 'dsh-plugin-desktop-beta')
  const linkedAppBootPackage = join(root, 'node_modules', '@deepseek-ai', 'dsh-app-boot')
  const linkedAtomicWritePackage = join(root, 'node_modules', '@deepseek-ai', 'dsh-atomic-write')
  const linkedCordisPluginLoaderPackage = join(root, 'node_modules', '@deepseek-ai', 'cordis-plugin-loader')
  const linkedDshHomePathsPackage = join(root, 'node_modules', '@deepseek-ai', 'dsh-home-paths')
  const linkedDshPackage = join(root, 'node_modules', '@deepseek-ai', 'dsh')
  const linkedOfficialBundlesPackage = join(root, 'node_modules', '@deepseek-ai', 'dsh-official-bundles')
  const linkedSemverPackage = join(root, 'node_modules', 'semver')
  try {
    mkdirSync(join(root, 'node_modules', '@deepseek-ai'), { recursive: true })
    cpSync(fileURLToPath(new URL('lib/', packageRoot)), join(desktopPackage, 'lib'), { recursive: true })
    cpSync(fileURLToPath(new URL('package.json', packageRoot)), join(desktopPackage, 'package.json'))
    symlinkSync(dshAppBootPackage, linkedAppBootPackage, process.platform === 'win32' ? 'junction' : 'dir')
    symlinkSync(dshAtomicWritePackage, linkedAtomicWritePackage, process.platform === 'win32' ? 'junction' : 'dir')
    symlinkSync(cordisPluginLoaderPackage, linkedCordisPluginLoaderPackage, process.platform === 'win32' ? 'junction' : 'dir')
    symlinkSync(dshHomePathsPackage, linkedDshHomePathsPackage, process.platform === 'win32' ? 'junction' : 'dir')
    symlinkSync(dshPackage, linkedDshPackage, process.platform === 'win32' ? 'junction' : 'dir')
    symlinkSync(dshOfficialBundlesPackage, linkedOfficialBundlesPackage, process.platform === 'win32' ? 'junction' : 'dir')
    symlinkSync(semverPackage, linkedSemverPackage, process.platform === 'win32' ? 'junction' : 'dir')
    // dsh 0.2.0-rc.2 only manages the reserved Desktop Profile after Desktop
    // has initialized it, so give the smoke a private, initialized home.
    const home = join(root, 'home')
    const profile = join(home, 'profiles', 'desktop')
    mkdirSync(profile, { recursive: true })
    writeFileSync(join(profile, 'package.json'), JSON.stringify({ name: 'dsh-profile-desktop', private: true }) + '\n')
    runElectronEntry(
      'flat profile dsh plugin help',
      ['--expose-internals'],
      join(desktopPackage, 'lib', 'desktop-cli.js'),
      ['plugin', '--help'],
      undefined,
      { DSH_DESKTOP_DEFAULT_PROFILE: 'desktop', DSH_HOME: home },
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

runElectronEntry('dsh', ['--expose-internals'], desktopCli, ['--version'], dshVersion)
runFlatProfileDshEntry()
runPackagedPnpmShim()
