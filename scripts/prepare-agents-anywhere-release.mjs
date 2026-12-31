import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { AA_PACKAGE, AA_PEERS, AA_REPOSITORY, AA_WORKSPACES, aaConnectorResolution, assertPreparedAaRelease, runtimePeerRanges as readRuntimePeerRanges } from './agents-anywhere-release-policy.mjs'
import { sha256Bytes, sha256File } from './lib/hash.mjs'
import { prepareInstalledAaRuntime } from './prepare-agents-anywhere-runtime.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourceRepository = process.env.DSH_AA_SOURCE_REPOSITORY ?? AA_REPOSITORY
const vendorRoot = resolve(root, 'vendor/agents-anywhere')
const provenancePath = join(vendorRoot, 'provenance.json')
const currentProvenance = existsSync(provenancePath) ? JSON.parse(readFileSync(provenancePath, 'utf8')) : {}
// A pinned commit holds the release on the AA build the Desktop line ships with.
// AA 2.2.0 (commit aa12e7a2c181) is the release that targets DSH 0.2.2-rc.3, so the
// pin moves with the kernel instead of tracking AA main between releases.
const pinnedCommit = /^[0-9a-f]{40}$/iu.test(currentProvenance.pinnedCommit ?? '') ? currentProvenance.pinnedCommit.toLowerCase() : undefined
const sourceRef = process.env.DSH_AA_SOURCE_REF ?? pinnedCommit ?? 'main'
let desktopVersion
let artifactName
// The official AA source does not publish its local yarn.lock. Its devDependencies
// target one DSH release, but caret dependencies inside that release can float to
// a later rc and make ambient declarations from two releases conflict at build.
const transitiveBuildPackages = [
  'dsh-chunked-list', 'dsh-credentials', 'dsh-deque',
  'dsh-session-format', 'dsh-session-format-catalog',
  'dsh-session-format-v0-to-v1', 'dsh-session-format-v1-to-v2', 'dsh-session-format-v2-to-v3',
  'dsh-util-crypto',
]

function invocation(name, args) {
  if (name === 'corepack') {
    const yarnEntry = process.env.COREPACK_ROOT
      ? join(process.env.COREPACK_ROOT, 'dist', 'yarn.js')
      : /\.[cm]?js$/u.test(process.env.npm_execpath ?? '') ? process.env.npm_execpath : undefined
    if (!yarnEntry || !existsSync(yarnEntry) || args[0] !== 'yarn') {
      throw new Error('Run this script through corepack yarn aa:prepare-release')
    }
    return [process.execPath, [yarnEntry, ...args.slice(1)]]
  }
  return [name, args]
}

function run(name, args, cwd, extraEnvironment = {}) {
  const [binary, argv] = invocation(name, args)
  const result = spawnSync(binary, argv, { cwd, env: { ...process.env, ...extraEnvironment, GIT_TERMINAL_PROMPT: '0', ...(name === 'corepack' && args[1] === 'install' ? { YARN_ENABLE_IMMUTABLE_INSTALLS: 'false' } : {}) }, stdio: 'inherit', timeout: 600_000 })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) throw new Error(`${name} exited with ${String(result.status)}`)
}

function capture(name, args, cwd) {
  return execFileSync(name, args, { cwd, encoding: 'utf8', timeout: 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).trim()
}

export function versionForCommit(sourceVersion, commit, peerRanges = {}) {
  const match = /^(\d+\.\d+\.\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/u.exec(sourceVersion)
  if (!match || !/^[0-9a-f]{40}$/u.test(commit)) throw new Error('Invalid AA source version or commit')
  return `${match[1]}-${match[2] ? `${match[2]}.` : ''}desktop.c${commit.slice(0, 12)}.r${sha256Bytes(JSON.stringify(peerRanges)).slice(0, 8)}`
}

function copySourceTree(source, destination) {
  const ignored = new Set(['.git', '.yarn', 'node_modules', 'lib', 'coverage', '.venv', '__pycache__', '.pytest_cache', '.ruff_cache'])
  cpSync(source, destination, {
    recursive: true,
    filter: current => {
      const parts = relative(source, current).split(sep)
      const name = basename(current)
      return !parts.some(part => ignored.has(part)) && !name.endsWith('.pyc') && !name.endsWith('.tsbuildinfo')
    },
  })
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function runtimePeerRanges() {
  return readRuntimePeerRanges(root)
}

function patchManifest(packagePath, peerRanges, releaseVersion = desktopVersion) {
  const manifest = readJson(join(packagePath, 'package.json'))
  const sourceVersion = manifest.version
  manifest.version = releaseVersion
  // Build/typecheck explicitly above packaging; prepack's integration suite
  // requires Server/Web/Python fixtures that are not part of a release build.
  if (manifest.scripts) { delete manifest.scripts.prepack; delete manifest.scripts.postpack }
  manifest.peerDependencies = { ...manifest.peerDependencies, ...peerRanges }
  const dev = manifest.devDependencies ?? {}
  const buildVersion = dev['@deepseek-ai/dsh-session']
  if (!/^\d+\.\d+\.\d+-[\w.-]+$/u.test(buildVersion ?? '')) throw new Error('AA source must declare an exact DSH build version')
  const schemaVersion = dev['@deepseek-ai/schemastery']
  const cosmokitForSchema = { '3.18.2': '1.8.3', '3.18.4': '1.8.5', '3.18.5': '1.8.6', '3.19.0': '1.9.0', '3.20.0-alpha.1': '1.10.0-alpha.1', '3.20.0-alpha.2': '1.10.0-alpha.2', '3.20.0-alpha.3': '1.10.0-alpha.3' }
  const cosmokitVersion = cosmokitForSchema[schemaVersion]
  if (!cosmokitVersion) throw new Error(`Unsupported AA build schemastery version: ${String(schemaVersion)}`)
  const buildPackages = new Set([
    ...Object.keys(dev).filter(name => name.startsWith('@deepseek-ai/dsh-')),
    ...transitiveBuildPackages.map(name => `@deepseek-ai/${name}`),
  ])
  manifest.resolutions = {
    ...manifest.resolutions,
    ...Object.fromEntries([...buildPackages].map(name => [name, buildVersion])),
    '@deepseek-ai/schemastery': schemaVersion,
    // Keep cosmokit aligned with the source DSH line's schemastery/cordis.
    '@deepseek-ai/cosmokit': cosmokitVersion,
  }
  writeFileSync(join(packagePath, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  return { sourceVersion }
}

/**
 * TypeScript's default `types` loads every ancestor node_modules/@types, and
 * dsh-bridge-next's check:build relies on that default. A stray install above
 * the temp directory (for example ~/node_modules/@types/bun) therefore leaks
 * conflicting globals into the staged AA type check.
 */
function ancestorTypeRoots(directory) {
  const roots = []
  for (let current = resolve(directory); ; current = dirname(current)) {
    const candidate = join(current, 'node_modules', '@types')
    if (existsSync(candidate)) roots.push(candidate)
    if (dirname(current) === current) return roots
  }
}

function resolveCommit() {
  if (/^[0-9a-f]{40}$/iu.test(sourceRef)) return sourceRef.toLowerCase()
  const result = capture('git', ['ls-remote', '--exit-code', sourceRepository, `refs/heads/${sourceRef}`], root)
  const commit = result.split(/\s+/u)[0]
  if (!/^[0-9a-f]{40}$/u.test(commit)) throw new Error('AA branch did not resolve to one commit')
  return commit
}

function cloneSource(stagingRoot, commit) {
  const checkout = join(stagingRoot, 'source')
  // This host cannot transfer GitHub packs (the fetch stalls right after the ref
  // advertisement), so an operator may stage an already extracted tree of the same
  // commit instead. The resolved ref still names the commit recorded in provenance.
  const localSource = process.env.DSH_AA_SOURCE_DIR
  if (localSource !== undefined) {
    const source = resolve(localSource)
    // AA v3.0.1 moved the 2.x bridge line under `_deprecated/v2`; accept either layout.
    const layout = existsSync(join(source, 'dsh-bridge-next'))
      ? ['dsh-bridge-next/package.json', 'connector']
      : ['_deprecated/v2/dsh-bridge-next/package.json', '_deprecated/v2/connector']
    for (const required of layout) {
      if (!existsSync(join(source, required))) throw new Error(`DSH_AA_SOURCE_DIR is missing ${required}`)
    }
    copySourceTree(source, checkout)
    console.warn(`Using the AA source tree from DSH_AA_SOURCE_DIR=${source} for ${commit}`)
    return checkout
  }
  mkdirSync(checkout)
  run('git', ['init', '--quiet'], checkout)
  run('git', ['remote', 'add', 'origin', sourceRepository], checkout)
  run('git', ['fetch', '--depth=1', '--no-tags', 'origin', commit], checkout)
  run('git', ['checkout', '--detach', 'FETCH_HEAD'], checkout)
  if (capture('git', ['rev-parse', 'HEAD'], checkout) !== commit) throw new Error('AA checkout changed during preparation')
  return checkout
}

function prepare() {
  if (sourceRef === 'pinned') {
    throw new Error('DSH_AA_SOURCE_REF=pinned is no longer supported; pin a commit through provenance.pinnedCommit instead')
  }
  const verifyRelease = process.argv.includes('--verify-release')
  // A pinned commit is a deliberate, recorded channel choice: verification then
  // confirms that every Desktop workspace consumes that exact build, instead of
  // demanding the (currently incompatible) tip of AA main.
  if (verifyRelease && (sourceRepository !== AA_REPOSITORY || (sourceRef !== 'main' && sourceRef !== pinnedCommit))) {
    throw new Error('Release verification requires the official AA repository and main branch, or the commit pinned in provenance')
  }
  const commit = resolveCommit()
  console.log(`Selected AA ${sourceRef} at ${commit}`)
  if (verifyRelease || process.argv.includes('--check')) {
    assertPreparedAaRelease(root, commit)
    console.log(`AA release verified: all Desktop channels use ${commit}`)
    return
  }
  const packagePaths = AA_WORKSPACES.map(workspace => `${workspace}/package.json`)
  const peerRanges = runtimePeerRanges()
  if (currentProvenance.commit === commit && JSON.stringify(currentProvenance.runtimePeers) === JSON.stringify(peerRanges)
    && packagePaths.every(path => readJson(join(root, path)).dependencies?.['@agents-anywhere/dsh-bridge-next'] === `file:../vendor/agents-anywhere/${currentProvenance.artifact}`)
    && existsSync(join(vendorRoot, currentProvenance.artifact))
    && sha256File(join(vendorRoot, currentProvenance.artifact)) === currentProvenance.sha256) {
    assertPreparedAaRelease(root, commit, { installed: false })
    prepareInstalledAaRuntime(root)
    try {
      assertPreparedAaRelease(root, commit)
    } catch {
      console.log('Refreshing installed AA dependencies from the verified artifact')
      run('corepack', ['yarn', 'install', '--mode=skip-build'], root)
      prepareInstalledAaRuntime(root)
      assertPreparedAaRelease(root, commit)
    }
    console.log(`Reusing verified AA artifact ${currentProvenance.artifact}`)
    return
  }
  const snapshotPaths = ['package.json', ...packagePaths, 'yarn.lock', 'vendor/agents-anywhere/provenance.json']
  const snapshots = new Map(snapshotPaths.map(path => [path, readFileSync(join(root, path))]))
  let targetArtifact
  let published = false
  mkdirSync(vendorRoot, { recursive: true })
  const stagingRoot = mkdtempSync(join(tmpdir(), 'dsh-agents-anywhere-release-'))
  const leakingTypeRoots = ancestorTypeRoots(dirname(stagingRoot))
  const typeRootAdvice = `TypeScript also loads these ancestor type roots of the AA staging directory: ${leakingTypeRoots.join(', ')}. `
    + 'If the AA type check fails on foreign globals, point TEMP/TMP (TMPDIR on POSIX) at a directory without node_modules ancestors.'
  if (leakingTypeRoots.length > 0) console.warn(typeRootAdvice)
  try {
    const checkout = cloneSource(stagingRoot, commit)
    const buildRoot = join(stagingRoot, 'build')
  const packageRoot = join(buildRoot, 'dsh-bridge-next')
  const packRoot = join(stagingRoot, 'pack')
  mkdirSync(buildRoot)
  mkdirSync(packRoot)
  // The pinned AA v3.0.1 release keeps the 2.x bridge under `_deprecated/v2`; the
  // top-level directories only exist in older AA trees, so fall back to the snapshot.
  const bridgeSource = existsSync(join(checkout, 'dsh-bridge-next')) ? 'dsh-bridge-next' : join('_deprecated', 'v2', 'dsh-bridge-next')
  const connectorSource = existsSync(join(checkout, 'connector')) ? 'connector' : join('_deprecated', 'v2', 'connector')
  copySourceTree(join(checkout, bridgeSource), packageRoot)
  copySourceTree(join(checkout, connectorSource), join(buildRoot, 'connector'))

    desktopVersion = versionForCommit(readJson(join(packageRoot, 'package.json')).version, commit, peerRanges)
    artifactName = `agents-anywhere-dsh-bridge-next-${desktopVersion}.tgz`
    // Declare an independent Yarn project even when a parent temp directory has a manifest.
    if (!existsSync(join(packageRoot, 'yarn.lock'))) writeFileSync(join(packageRoot, 'yarn.lock'), '')
    const { sourceVersion } = patchManifest(packageRoot, peerRanges)
    // The isolated checkout cannot inherit Desktop's .yarnrc.yml. Use the same
    // publication-day policy there, preserving an explicit operator override.
    run('corepack', ['yarn', 'install', '--mode=skip-build'], packageRoot, {
      YARN_NPM_MINIMAL_AGE_GATE: process.env.YARN_NPM_MINIMAL_AGE_GATE ?? '0',
    })
    run('corepack', ['yarn', 'build'], packageRoot)
    run('corepack', ['yarn', 'typecheck'], packageRoot)
    run('corepack', ['yarn', 'check:build'], packageRoot)
    run('corepack', ['yarn', 'pack', '--out', join(packRoot, artifactName)], packageRoot)

    const packed = readdirSync(packRoot).filter(name => name.endsWith('.tgz'))
    if (packed.length !== 1) throw new Error(`Expected one AA package, found ${packed.length}`)
    const destination = join(vendorRoot, artifactName)
    if (existsSync(destination)) {
      if (sha256File(destination) !== sha256File(join(packRoot, packed[0]))) throw new Error(`Existing artifact differs: ${artifactName}; refusing to overwrite it`)
    } else {
      targetArtifact = destination
      cpSync(join(packRoot, packed[0]), destination)
    }
    const provenance = {
      repository: sourceRepository,
      branch: /^[0-9a-f]{40}$/iu.test(sourceRef) ? (process.env.DSH_AA_SOURCE_BRANCH ?? 'main') : sourceRef,
      commit,
      packageDirectory: bridgeSource.replaceAll('\\', '/'),
      sourceVersion,
      desktopVersion,
      artifact: artifactName,
      sha256: sha256File(destination),
      runtimePeers: peerRanges,
      manifestChanges: [
        `version set to ${desktopVersion}`,
        'release staging removes prepack/postpack hooks; build, typecheck and check:build run explicitly',
        'release staging pins the AA build-time DSH type graph to the source devDependencies',
        ...AA_PEERS.map(name => `${name} peer accepts ${peerRanges[name]}`),
      ],
      sourceChanges: [],
    }
    // Keep an existing pin across a deliberate re-prepare of the pinned commit so
    // the channel does not silently start tracking AA main again.
    if (pinnedCommit !== undefined) provenance.pinnedCommit = pinnedCommit
    if (typeof currentProvenance.pinReason === 'string') provenance.pinReason = currentProvenance.pinReason
    writeFileSync(provenancePath, `${JSON.stringify(provenance, null, 2)}\n`)
    for (const path of packagePaths) {
      const manifest = readJson(join(root, path))
      manifest.dependencies['@agents-anywhere/dsh-bridge-next'] = `file:../vendor/agents-anywhere/${artifactName}`
      writeFileSync(join(root, path), `${JSON.stringify(manifest, null, 2)}\n`)
    }
    const rootManifest = readJson(join(root, 'package.json'))
    rootManifest.resolutions[AA_PACKAGE] = aaConnectorResolution(artifactName)
    writeFileSync(join(root, 'package.json'), `${JSON.stringify(rootManifest, null, 2)}\n`)
    run('corepack', ['yarn', 'install', '--mode=skip-build'], root)
    prepareInstalledAaRuntime(root)
    assertPreparedAaRelease(root, commit)
    published = true
    console.log(`Agents Anywhere release package prepared from ${commit} (${destination})`)
  } catch (error) {
    for (const [path, contents] of snapshots) writeFileSync(join(root, path), contents)
    if (targetArtifact && !published) rmSync(targetArtifact, { force: true })
    console.error('AA preparation failed; manifests and lockfile restored. Run yarn install --immutable before retrying if installation started.')
    if (leakingTypeRoots.length > 0) console.error(typeRootAdvice)
    throw error
  } finally {
    // A locked file under the staging tree (Windows handles, antivirus) must not replace
    // the real failure: report the cleanup problem and let the original error propagate.
    try { rmSync(stagingRoot, { recursive: true, force: true }) } catch (cleanupError) {
      console.error(`AA staging cleanup left ${stagingRoot}: ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`)
    }
  }
}

if (process.argv[1] !== undefined && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    prepare()
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}

export { patchManifest, runtimePeerRanges }
