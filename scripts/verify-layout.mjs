import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const readJson = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const run = (command, args, cwd = root) => execFileSync(command, args, {
  cwd,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
}).trim()
// One message style for the whole gate: `fail()` prints and marks the exit code, and the
// sentinel aborts module evaluation so a failed check cannot cascade into TypeErrors on
// values that were never assigned. The uncaught handler also gives unexpected throws the
// same prefix instead of a bare stack trace.
const ABORT = Symbol('verify-layout: aborted')
process.on('uncaughtException', error => {
  if (error === ABORT) return
  console.error(`verify-layout: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode ??= 1
})
const fail = message => { console.error(`verify-layout: ${message}`); process.exitCode = 1; throw ABORT }

const workspace = readJson('package.json')
const upstream = readJson('upstream.json')
const betaPlugin = readJson('dsh-plugin-desktop-beta/package.json')
const nextDesktop = readJson('nonead-dsh-desktop/package.json')
const nextReference = readJson('nonead-dsh-desktop/upstream-reference.json')
const fabric = readJson('dsh-community-fabric/package.json')
const market = readJson('dsh-community-market/package.json')
// Both shells ship one product from one release, so their versions move together and the newest
// CHANGELOG entry is the version that was actually built. This runs before the upstream checkout is
// read: releasing must not depend on the submodule being initialized.
const released = /^## (\d+\.\d+\.\d+) — \d{4}-\d{2}-\d{2}$/mu.exec(
  readFileSync(resolve(root, 'CHANGELOG.md'), 'utf8'),
)?.[1]
if (released === undefined) fail('CHANGELOG.md must lead with a "## <version> — <date>" release heading')
for (const [name, manifest] of [
  ['dsh-plugin-desktop-beta', betaPlugin],
  ['nonead-dsh-desktop', nextDesktop],
]) {
  if (manifest.version !== released) fail(`${name} must ship the newest CHANGELOG.md release ${released}, not ${manifest.version}`)
}
// The upstream source checkout is optional. README promises a clean clone leaves
// `deepseek-harness/` empty and `check:layout` still passes, so the upstream-only checks run
// when its `package.json` is present and are skipped otherwise (the vendored runtime keeps its
// own gate in `check:vendored-runtime`).
const upstreamDir = resolve(root, 'deepseek-harness')
const upstreamCheckout = existsSync(join(upstreamDir, 'package.json'))
const upstreamPackage = upstreamCheckout ? readJson('deepseek-harness/package.json') : undefined

if (betaPlugin.name !== 'dsh-plugin-desktop-beta') fail('the Beta Desktop workspace must publish as dsh-plugin-desktop-beta')
if (!['stable', 'beta'].includes(upstream.activeChannel)) fail('the pinned upstream checkout must follow a declared release channel')
const activeUpstream = upstream.channels?.[upstream.activeChannel]
if (activeUpstream === undefined) fail('the active upstream channel is missing')

if (workspace.packageManager !== 'yarn@4.18.0') {
  fail('the product workspace must pin yarn@4.18.0')
}
// The former Stable Desktop workspace (dsh-plugin-desktop) was removed; Beta,
// Next, Fabric and the Market are the Desktop workspaces that remain.
if (JSON.stringify(workspace.workspaces) !== JSON.stringify([
  'dsh-plugin-desktop-beta',
  'nonead-dsh-desktop',
  'dsh-community-fabric',
  'dsh-community-market',
])) {
  fail('the root Yarn workspace must contain the beta desktop, community-fabric, and community-market packages')
}
for (const [name, manifest] of [
  ['dsh-plugin-desktop-beta', betaPlugin],
  ['nonead-dsh-desktop', nextDesktop],
  ['dsh-community-fabric', fabric],
  ['dsh-community-market', market],
]) {
  if (manifest.packageManager !== undefined) fail(`${name} must inherit the root Yarn release`)
}
if (fabric.name !== 'dsh-community-fabric') fail('the Fabric workspace must own dsh-community-fabric')
if (market.name !== 'dsh-community-market') fail('the market workspace must own dsh-community-market')
for (const legacyFile of [
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'dsh-plugin-desktop-beta/pnpm-lock.yaml',
  'dsh-plugin-desktop-beta/pnpm-workspace.yaml',
  'nonead-dsh-desktop/pnpm-lock.yaml',
  'nonead-dsh-desktop/pnpm-workspace.yaml',
  'dsh-community-fabric/pnpm-lock.yaml',
  'dsh-community-fabric/pnpm-workspace.yaml',
  'dsh-community-market/pnpm-lock.yaml',
  'dsh-community-market/pnpm-workspace.yaml',
]) {
  if (existsSync(resolve(root, legacyFile))) fail(`${legacyFile} must not exist`)
}
// A repository that still records the upstream as a submodule must point it at the recorded URL
// and pin the recorded commit. A checkout without a `.gitmodules` entry carries the upstream as a
// plain directory (what a clean clone has), so those index assertions do not apply.
if (existsSync(resolve(root, '.gitmodules'))) {
  if (run('git', ['config', '-f', '.gitmodules', '--get', 'submodule.deepseek-harness.path']) !== 'deepseek-harness') {
    fail('the upstream submodule path must be deepseek-harness')
  }
  if (run('git', ['config', '-f', '.gitmodules', '--get', 'submodule.deepseek-harness.url']) !== upstream.repository) {
    fail('the upstream submodule URL differs from upstream.json')
  }
  const [mode, object] = run('git', ['ls-files', '--stage', '--', 'deepseek-harness']).split(/\s+/u)
  if (mode !== '160000') fail('deepseek-harness must be tracked as a Git submodule')
  if (object !== activeUpstream.commit) fail(`submodule index is ${object}, expected ${activeUpstream.commit}`)
}

for (const [owner, manifest] of [
  ['root', workspace],
  ['beta desktop', betaPlugin],
  ['next desktop', nextDesktop],
  ['fabric', fabric],
  ['market', market],
]) {
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'resolutions']) {
    for (const [name, range] of Object.entries(manifest[field] ?? {})) {
      if (typeof range !== 'string') continue
      // portal: is exempt for the client skin only: its lock descriptor carries no content hash,
      // while file: hashes the directory through platform mode bits (3b4442 on Windows versus
      // 9e282f on a Linux checkout), so one lockfile cannot stay valid on every OS.
      if (/^(?:workspace|link):/u.test(range)
        || (range.startsWith('portal:') && !range.includes('dsh-nonead-client-skin'))
        || (range.startsWith('file:') && range.includes('deepseek-harness'))) {
        fail(`${owner} ${field}.${name} bypasses the published DSH package boundary`)
      }
    }
  }
}

if (upstreamCheckout) {
  if (typeof upstreamPackage.packageManager !== 'string' || !upstreamPackage.packageManager.startsWith('pnpm@')) {
    fail('the upstream checkout must retain its pnpm package manager')
  }
  // A snapshot that is not its own Git work tree (for example an exported source drop, or a
  // directory whose enclosing repository is this one) must not be measured through the enclosing
  // repository: `git rev-parse` there reports the product repository's HEAD, so the commit, status
  // and remote assertions would describe the wrong tree. Commit identity is still pinned by
  // upstream.json, the vendored runtime manifests and `nonead-dsh-desktop/upstream-reference.json`.
  let upstreamWorkTree = false
  try {
    upstreamWorkTree = resolve(run('git', ['rev-parse', '--show-toplevel'], upstreamDir)).toLowerCase() === upstreamDir.toLowerCase()
  } catch {
    upstreamWorkTree = false
  }
  if (upstreamWorkTree) {
    if (run('git', ['rev-parse', 'HEAD'], upstreamDir) !== activeUpstream.commit) {
      fail('checked-out upstream commit differs from upstream.json')
    }
    if (run('git', ['status', '--porcelain'], upstreamDir) !== '') {
      fail('deepseek-harness contains local changes')
    }
    if (run('git', ['remote', 'get-url', 'origin'], upstreamDir) !== upstream.repository) {
      fail('deepseek-harness origin differs from upstream.json')
    }
  }
  if (upstreamPackage.version !== activeUpstream.sourceVersion) {
    fail('deepseek-harness package version differs from upstream.json')
  }
}
// Every declared upstream channel that still has a Desktop workspace on disk
// must load that channel's recorded DSH runtime family. A channel whose
// workspace was removed keeps its vendored runtime, which
// `corepack yarn check:vendored-runtime` verifies on its own.
for (const [channel, metadata] of Object.entries(upstream.channels ?? {})) {
  if (typeof metadata?.package !== 'string') fail(`upstream metadata for ${channel} does not name a Desktop package`)
  if (!existsSync(resolve(root, metadata.package, 'package.json'))) continue
  const plugin = readJson(`${metadata.package}/package.json`)
  if (plugin.name !== metadata.package) fail(`${channel} upstream metadata points at the wrong package`)
  for (const name of Object.keys(plugin.dependencies ?? {}).filter(name => name === '@deepseek-ai/dsh' || name.startsWith('@deepseek-ai/dsh-'))) {
    if (plugin.dependencies[name] !== metadata.runtimePackageVersion) {
      fail(`${plugin.name} ${name} must use the recorded ${channel} DSH runtime package family`)
    }
  }
}

// The vendored Agents Anywhere archives must survive a clean clone: every on-disk `*.tgz` is
// either tracked by Git or whitelisted with a `.gitignore` negation against the
// `vendor/agents-anywhere/*.tgz` rule. A file that is neither is invisible to `git add .` and
// silently disappears for the next reader.
const gitSucceeds = args => {
  try {
    run('git', args)
    return true
  } catch {
    return false
  }
}
const aaVendorDir = join(root, 'vendor', 'agents-anywhere')
if (existsSync(aaVendorDir)) {
  const violations = []
  for (const name of readdirSync(aaVendorDir).filter(entry => entry.endsWith('.tgz')).sort()) {
    const relativePath = `vendor/agents-anywhere/${name}`
    const tracked = gitSucceeds(['ls-files', '--error-unmatch', '--', relativePath])
    const ignored = gitSucceeds(['check-ignore', '--', relativePath])
    if (!tracked && ignored) violations.push(relativePath)
  }
  if (violations.length > 0) fail(`these vendored runtime archives are neither tracked by Git nor negated in .gitignore; the vendor/agents-anywhere/*.tgz rule would hide them from a clean clone: ${violations.join(', ')}`)
}

if (nextDesktop.name !== 'nonead-dsh-desktop' || nextDesktop.private !== true) fail('Next must remain a private experimental package')
for (const [name, version] of Object.entries(nextDesktop.dependencies)) {
  if ((name === '@deepseek-ai/dsh' || name.startsWith('@deepseek-ai/dsh-')) && version !== nextReference.version) fail(`Next ${name} must match the pinned upstream family`)
}
// Next's shipped src, tests and scripts import the Beta workspace's sources through relative
// paths, so the workspace edge must be declared and pinned at the sibling's version, exactly
// like the dsh-community-market dependency. The version-sync guard above moves both manifests
// together; a stale pin makes `yarn install` fail loudly because the workspace is the only
// resolution source until Beta is published to npm.
if (nextDesktop.dependencies['dsh-plugin-desktop-beta'] !== betaPlugin.version) {
  fail(`Next must declare the dsh-plugin-desktop-beta workspace edge pinned at ${betaPlugin.version}, found ${nextDesktop.dependencies['dsh-plugin-desktop-beta'] ?? 'nothing'}`)
}

process.stdout.write(`verify-layout: Desktop workspaces including Next and upstream ${activeUpstream.commit.slice(0, 10)} are consistent\n`)
