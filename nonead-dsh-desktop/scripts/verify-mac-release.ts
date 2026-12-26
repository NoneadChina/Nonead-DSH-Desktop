/** Reuse the signed universal DMG verifier with Next's application identity. */
// Drift-review baseline @ 262ba07b: intentionally diverged from the dsh-plugin-desktop-beta counterpart at the same repo path; review both copies before editing one.
import { spawnSync } from 'node:child_process'
import { readdirSync, rmdirSync, statSync } from 'node:fs'
import { createTempDirectory } from './temp-directory.mjs'
import { join, resolve } from 'node:path'
import { verifyMacRelease } from '../../dsh-plugin-desktop-beta/scripts/verify-mac-release.ts'
import { NEXT_MAC_NATIVE_ENTRIES } from './mac-runtime.ts'
import { verifyMacEntitlements } from '../../dsh-plugin-desktop-beta/scripts/verify-mac-entitlements.ts'
import { verifyNextMacRuntime } from './verify-mac-runtime.ts'

export function verifyNextMac(signed: boolean): void {
  verifyMacRelease({ distDir: resolve(process.argv[2] ?? `dist/${signed ? 'mac-release' : 'mac-smoke'}`), productName: 'Nonead DSH Desktop', nativeEntries: NEXT_MAC_NATIVE_ENTRIES,
    // Next archives its application; native files live beside the archive.
    unpackedRoot: appPath => join(appPath, 'Contents', 'Resources', 'app.asar.unpacked'),
    listDmgs: path => readdirSync(path).filter(name => name.endsWith('.dmg')).map(name => join(path, name)).filter(path => statSync(path).isFile()),
    makeMountPoint: () => createTempDirectory('release-'), removeMountPoint: path => rmdirSync(path),
    // The interpreter payloads beside the archive: both CPUs present, the host's CPU executed, release signatures checked.
    verifyRuntime: appPath => verifyNextMacRuntime(appPath, signed),
    run: (command, args) => {
      if (!signed && ['codesign', 'spctl', 'xcrun'].includes(command)) return
      const result = spawnSync(command, args, { stdio: 'inherit' })
      if (result.error || result.status !== 0) throw result.error ?? new Error(`Artifact verification failed: ${command}`)
      if (signed && command === 'codesign' && args.includes('--verify')) {
        const target = args.at(-1)
        if (target !== undefined) verifyMacEntitlements(target, 'Nonead DSH Desktop')
      }
    } })
}
if (process.argv[1]?.endsWith('/verify-mac-release.ts')) verifyNextMac(true)
