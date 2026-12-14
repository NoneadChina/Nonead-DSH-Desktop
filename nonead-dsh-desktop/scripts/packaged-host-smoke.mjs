/** Boot the real Host from one packaged Next archive and stop it; no window, no user data. */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const BADGE_BUNDLE = '@deepseek-ai/dsh-experimental-badge-skill-bundle'
const root = process.argv[2]
if (!root) throw new Error('packaged-host-smoke: expected the packaged application root')
const { NextDesktopRuntime } = await import(pathToFileURL(join(root, 'lib', 'desktop-runtime.js')).href)
// Electron's packaged Node runtime rejects mkdtempSync on Windows
// (EPERM: operation not permitted), so allocate the scratch home explicitly.
// The caller hands over a writable base when the OS temporary directory refuses the packaged
// process, and the OS temporary directory is the base everywhere else.
const scratchBase = process.env.DSH_PACKAGED_SMOKE_SCRATCH ?? tmpdir()
const home = join(scratchBase, `nonead-dsh-desktop-packaged-smoke-${String(process.pid)}-${randomBytes(6).toString('hex')}`)
mkdirSync(home, { recursive: true })
let failures = 0
// The payload of this CPU sits beside the archive, where the packaged shell selects it.
const runtime = new NextDesktopRuntime({ root, home, primaryRuntime: join(dirname(root), 'runtime', process.arch, 'primary-runtime'), executable: process.execPath, addresses: () => [],
  certificate: async () => { throw new Error('The packaged smoke must not request system key storage or expose a LAN listener') },
  onFailure: () => { failures += 1 }, onChange() {}, onRestart() {}, onTerminal() {}, onNotification() {},
})
try {
  runtime.initialize()
  runtime.profiles.ensure('desktop')
  // The Community Market bundle loads from the archive; remote control stays off because the
  // bridge shares its state directory with the user's other editions. Computer Use is not enabled
  // here: its kernel optional bundle is a profile dependency this smoke does not install, and the
  // selection itself is covered by the Profile tests.
  runtime.profiles.finishOnboarding('desktop', { features: { market: true, remoteControl: false }, computerUse: false })
  if (runtime.profiles.computerUseEnabled('desktop')) throw new Error('The smoke profile must not enable Computer Use')
  // The badge skill bundle is off by default; enabled, the Host loads its provider from the unpacked copy through the resolver.
  const manifestPath = join(runtime.profiles.directory('desktop'), 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (!manifest.dsh.profile.bundles.includes(BADGE_BUNDLE)) manifest.dsh.profile.bundles.push(BADGE_BUNDLE)
  writeFileSync(manifestPath, `${JSON.stringify(manifest, undefined, 2)}\n`)
  await runtime.start()
  const state = runtime.state()
  if (state.phase !== 'ready' || failures !== 0) throw new Error(`Packaged Host did not reach ready: phase=${state.phase} failure=${state.failure}`)
  const auth = runtime.auth
  if (!auth) throw new Error('Packaged Host reported ready without native credentials')
  // Only the native capability passes the request gate; a bare loopback browser request is refused.
  const response = await fetch(new URL(auth.url).origin)
  if (response.status !== 403) throw new Error(`Packaged Host exposed the application to ordinary browsers: HTTP ${String(response.status)}`)
  await response.body?.cancel()
  // Diagnostics export runs a worker thread from the archive.
  const report = join(home, 'diagnostics.json')
  await runtime.diagnostics.exportTo(report, { ...state, platform: process.platform, version: 'smoke', updates: null, trayAvailable: false, notificationsAvailable: false, onboarding: false })
  if (!existsSync(report)) throw new Error('Packaged diagnostics export produced no file')
  // The loader reports optional plugins it could not activate on stderr, which the shell records.
  const inactive = runtime.diagnostics.snapshot().split('\n').filter(line => line.includes('did not activate'))
  if (inactive.length > 0) throw new Error(`Packaged Host left plugins inactive:\n${inactive.join('\n')}`)
  console.log(`Packaged Next Host booted from ${root}: profile ${state.selected}, loopback ${new URL(auth.url).origin}, diagnostics export ok`)
} finally {
  await runtime.close()
  rmSync(home, { recursive: true, force: true })
}
