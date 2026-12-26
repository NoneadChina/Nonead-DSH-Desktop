/** Explicit hidden Electron check; its parent owns cleanup after Chromium releases userData. */
import { spawn } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createTempDirectory } from './temp-directory.mjs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'win32' && !(process.platform === 'linux' && process.env.DISPLAY)) {
  throw new Error('Plugin frame checks require Windows or Linux under xvfb-run; check:stable never starts Electron.')
}
if (!existsSync(fileURLToPath(new URL('../lib/desktop-runtime.js', import.meta.url)))) {
  throw new Error('verify:plugin-frames needs lib/ — run `yarn build` first.')
}
const home = createTempDirectory('plugin-frames-')
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
try {
  const electron = createRequire(import.meta.url)('electron')
  const entry = fileURLToPath(new URL('verify-protocol.mjs', import.meta.url))
  // --no-sandbox matches check:electron's convention for the other native checks and avoids the Windows sandbox-token crash.
  const child = spawn(electron, [entry, '--plugin-frames', '--plugin-frames-home', home, '--no-sandbox'], { env, stdio: 'inherit', windowsHide: true })
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', code => resolve(code ?? 1))
  })
  process.exitCode = code
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
