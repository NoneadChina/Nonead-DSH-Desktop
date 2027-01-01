/** Native installer handoff. No application files are replaced by our own code. */
import { execFile } from 'node:child_process'
import { lstat, mkdir, readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { autoUpdater } from 'electron'
import { serveMacUpdate } from './mac-update-feed.ts'

const execute = promisify(execFile)
export const NEXT_APP_ID = 'ai.deepseek.dsh.desktop'

/** Check both bundle identity and embedded SemVer, before Squirrel validates the signature. */
export function assertNextMacBundle(identifier: string, manifest: unknown, version: string): void {
  if (identifier.trim() !== NEXT_APP_ID || !manifest || typeof manifest !== 'object'
    || (manifest as { name?: unknown }).name !== 'nonead-dsh-desktop' || (manifest as { version?: unknown }).version !== version) {
    throw new Error('The downloaded application does not match this Next release')
  }
}

/**
 * Compare against the text a human would read, not against the raw resource bytes.
 *
 * electron-builder writes exact VersionInfo strings, so trimming is a no-op for the NSIS packages we
 * ship now. It stays because the Inno Setup fallback route pads every field to a fixed width (and
 * some writers leave a BOM or NUL in place), and an exact comparison against that output rejected
 * every genuine installer as "更新未完成，请重试".
 */
function versionText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\u0000\uFEFF]/g, '').trim() : ''
}

/**
 * Drop the builder's trailing zero file-version segment: the installed 4.0.3 executable and some
 * installer resources report `ProductVersion` as `4.0.3.0`, and the exact comparison against the
 * feed's bare `4.0.3` rejected the genuine installer as "更新未完成，请重试".
 */
function releaseVersion(value: unknown): string {
  return versionText(value).replace(/(\.0)+$/u, '')
}

export function assertNextWindowsInstaller(info: { ProductName?: unknown; ProductVersion?: unknown }, version: string): void {
  if (versionText(info.ProductName) !== 'Nonead DSH Desktop' || releaseVersion(info.ProductVersion) !== releaseVersion(version)) {
    throw new Error('The installer does not match this Next release')
  }
}

/** Authenticode evidence collected for the downloaded installer and the running application. */
export interface WindowsSignatureEvidence {
  InstallerStatus?: unknown
  InstallerSubject?: unknown
  InstalledStatus?: unknown
  InstalledSubject?: unknown
  InstallerSha256?: unknown
}

/**
 * Require the downloaded installer to carry the same trusted Authenticode publisher as the
 * installed application. Matching the subject (not a leaf thumbprint) keeps certificate renewal
 * working; comparing against the installed executable avoids shipping a separate publisher
 * allowlist in source.
 *
 * Windows releases ship unsigned NSIS builds — `scripts/package-inno.ts` passes
 * `win.signExecutable=false`, and the CI job names them "unsigned NSIS/portable builds" — so a
 * production install reports `NotSigned` on both sides. When the installed application carries no
 * signature there is no publisher baseline to compare against: the feed-pinned SHA-256 gate
 * already established the installer's identity, so accept whatever it carries (an unsigned
 * installer upgrades like-for-like; a future signed one upgrades the unsigned install). Every
 * other installed status still has to be a trusted signature, exactly as before.
 */
export function assertNextWindowsSignature(evidence: WindowsSignatureEvidence): void {
  const usable = (status: unknown, subject: unknown): subject is string =>
    status === 'Valid' && typeof subject === 'string' && subject.trim().length > 0
  if (evidence.InstalledStatus === 'NotSigned') return
  if (!usable(evidence.InstalledStatus, evidence.InstalledSubject)) {
    throw new Error('The installed application does not have a trusted Authenticode signature')
  }
  if (!usable(evidence.InstallerStatus, evidence.InstallerSubject)) {
    throw new Error('The downloaded installer does not have a trusted Authenticode signature')
  }
  if (evidence.InstallerSubject.trim().toUpperCase() !== evidence.InstalledSubject.trim().toUpperCase()) {
    throw new Error('The installer Authenticode publisher does not match the installed application')
  }
}

/**
 * Arguments for the downloaded installer.
 *
 * `/S` silences the whole run, which looked like "nothing started" and gave the user no way to see
 * progress or a failure; the assisted installer is launched visibly instead. Windows artifacts are
 * electron-builder NSIS only, so `--updated` marks the run as an in-place upgrade: it keeps the
 * existing install location instead of walking the user through a fresh-install wizard. The app has
 * already been asked to quit, so `--force-run` is not passed and the installer does not relaunch it.
 */
export function nextInstallerArguments(platform: string): readonly string[] {
  return platform === 'win32' ? ['--updated'] : []
}

export class NextUpdateInstaller {
  private prepared?: { path: string; version: string; sha256?: string; archive?: string }
  private nativeReady = false
  /** Shared by the Install action and the shutdown handoff so the installer starts exactly once. */
  private launchTask?: Promise<void>
  // Keep EventEmitter errors handled even if a timed-out native operation finishes later.
  constructor(private readonly options: { platform: string; executable: string; log(error: unknown): void }) {
    if (options.platform === 'darwin') autoUpdater.on('error', options.log)
  }
  async prepare(path: string, version: string, directory: string, signal: AbortSignal): Promise<void> {
    this.prepared = undefined; this.nativeReady = false; this.launchTask = undefined
    if (this.options.platform === 'win32') {
      // Hold the file with read-only sharing while its hash, version resource and Authenticode
      // evidence are all collected. The path cannot be replaced between those observations.
      const script = '$ErrorActionPreference="Stop"; $stream=[System.IO.File]::Open($env:DSH_UPDATE_INSTALLER,[System.IO.FileMode]::Open,[System.IO.FileAccess]::Read,[System.IO.FileShare]::Read); try { $sha=[System.Security.Cryptography.SHA256]::Create(); try { $hash=([BitConverter]::ToString($sha.ComputeHash($stream))).Replace("-","").ToLowerInvariant() } finally { $sha.Dispose() }; $i=Get-AuthenticodeSignature -LiteralPath $env:DSH_UPDATE_INSTALLER; $a=Get-AuthenticodeSignature -LiteralPath $env:DSH_INSTALLED_EXE; [pscustomobject]@{ VersionInfo=((Get-Item -LiteralPath $env:DSH_UPDATE_INSTALLER).VersionInfo | Select-Object ProductName,ProductVersion); InstallerStatus=[string]$i.Status; InstallerSubject=[string]$i.SignerCertificate.Subject; InstalledStatus=[string]$a.Status; InstalledSubject=[string]$a.SignerCertificate.Subject; InstallerSha256=$hash } | ConvertTo-Json -Compress -Depth 4 } finally { $stream.Dispose() }'
      const info = await execute(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'),
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
        { signal, timeout: 30_000, windowsHide: true, env: { ...process.env, DSH_UPDATE_INSTALLER: path, DSH_INSTALLED_EXE: this.options.executable }, maxBuffer: 16_384 })
      const evidence = JSON.parse(info.stdout.replace(/^\uFEFF/, '')) as WindowsSignatureEvidence & { VersionInfo?: { ProductName?: unknown; ProductVersion?: unknown } }
      assertNextWindowsInstaller(evidence.VersionInfo ?? {}, version)
      assertNextWindowsSignature(evidence)
      if (typeof evidence.InstallerSha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(evidence.InstallerSha256)) {
        throw new Error('The downloaded installer did not provide a SHA-256 digest')
      }
      this.prepared = { path, version, sha256: evidence.InstallerSha256.toLowerCase() }; return
    }
    if (this.options.platform !== 'darwin') throw new Error('Unsupported update platform')
    const mount = join(directory, 'volume'); await mkdir(mount, { mode: 0o700 })
    const archive = join(directory, 'update.zip')
    const run = (file: string, args: string[]) => execute(file, args, { signal, timeout: 10 * 60_000, maxBuffer: 1024 * 1024 })
    // Updating an unsigned dev/ad-hoc build is not supported by Squirrel.Mac.
    const installed = dirname(dirname(dirname(this.options.executable)))
    await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', installed])
    let attached = false
    try {
      await run('/usr/bin/hdiutil', ['attach', '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', mount, path]); attached = true
      const entries = await readdir(mount, { withFileTypes: true })
      const apps = entries.filter(entry => entry.isDirectory() && entry.name.endsWith('.app'))
      if (apps.length !== 1) throw new Error('Expected one application in the Next disk image')
      const bundle = join(mount, apps[0]!.name)
      const info = await run('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleIdentifier', join(bundle, 'Contents', 'Info.plist')])
      // Releases through 2.0.17-next shipped the application unpacked, and every shipped updater reads the manifest
      // at that location. Archived releases keep a byte-for-byte copy of the archived manifest there as an extra
      // resource (`build.mac.extraResources`, checked by scripts/packaged-payload.ts) so that they all accept them.
      const manifestPath = join(bundle, 'Contents', 'Resources', 'app', 'package.json')
      const meta = await lstat(manifestPath)
      if (!meta.isFile() || meta.isSymbolicLink() || meta.size > 128 * 1024) throw new Error('Invalid Next application manifest')
      assertNextMacBundle(info.stdout, JSON.parse(await readFile(manifestPath, 'utf8')), version)
      await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle])
      const installedSignature = await run('/usr/bin/codesign', ['-dv', '--verbose=4', installed])
      const candidateSignature = await run('/usr/bin/codesign', ['-dv', '--verbose=4', bundle])
      const team = /^TeamIdentifier=([A-Z0-9]+)$/m.exec(installedSignature.stderr)?.[1]
      if (!team || !candidateSignature.stderr.split('\n').includes(`TeamIdentifier=${team}`)) throw new Error('Next update signing team does not match the installed application')
      await run('/usr/bin/ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', bundle, archive])
      this.prepared = { path, version, archive }
    } finally {
      // Do not use the aborted operation signal for unmounting a disk image.
      await execute('/usr/bin/hdiutil', ['detach', mount], { timeout: 30_000 }).catch(async () => {
        try { await execute('/usr/bin/hdiutil', ['detach', '-force', mount], { timeout: 30_000 }) }
        catch (error) { if (attached) throw error }
      })
    }
  }
  /** Only the explicit Install action arms Squirrel's apply-on-next-launch behavior. */
  async stage(): Promise<void> {
    const prepared = this.prepared
    if (!prepared) throw new Error('No prepared Next update')
    if (this.options.platform === 'win32') return
    if (this.nativeReady) return
    const feed = await serveMacUpdate(prepared.archive!, prepared.version)
    try {
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => { clearTimeout(timer); autoUpdater.off('error', fail); autoUpdater.off('update-downloaded', done); autoUpdater.off('update-not-available', unavailable) }
        const done = () => { cleanup(); this.nativeReady = true; resolve() }
        const fail = (error: Error) => { cleanup(); reject(error) }
        const unavailable = () => fail(new Error('Native updater did not accept the prepared release'))
        const timer = setTimeout(() => fail(new Error('Native updater timed out')), 10 * 60_000)
        autoUpdater.once('error', fail); autoUpdater.once('update-downloaded', done); autoUpdater.once('update-not-available', unavailable)
        try { autoUpdater.setFeedURL({ url: feed.url }); autoUpdater.checkForUpdates() } catch (error) { fail(error as Error) }
      })
    } finally { await feed.close() }
  }
  /**
   * Called after the Host and windows have finished shutting down, and again from the Install action
   * before it asks the app to quit. Launching early matters because the shutdown grace can expire
   * while the Host is still tearing down, and a timed-out quit exits without ever reaching the
   * post-shutdown handoff. The first call owns the single launch attempt: concurrent calls join it,
   * and a failed attempt stays retryable so pressing Install again can recover.
   */
  async launch(): Promise<void> {
    this.launchTask ??= this.startInstaller().catch((error: unknown) => {
      this.launchTask = undefined
      throw error
    })
    return this.launchTask
  }
  private async startInstaller(): Promise<void> {
    if (this.options.platform === 'darwin' && this.nativeReady) { autoUpdater.quitAndInstall(); return }
    const prepared = this.prepared
    if (this.options.platform !== 'win32' || !prepared) throw new Error('No prepared update installer')
    // `spawn` uses CreateProcess, which cannot raise the UAC prompt for an image that declares
    // requireAdministrator: Windows answers ERROR_ELEVATION_REQUIRED (740) and the installer never
    // starts, which reads to the user as "nothing happened". Start-Process hands the launch to
    // ShellExecute, and ShellExecute reads the installer manifest by itself: a requireAdministrator
    // manifest raises the consent prompt and runs elevated, an asInvoker manifest keeps the current
    // user's rights. Deliberately no `-Verb RunAs` here, because that verb elevates unconditionally,
    // which would break the perMachine:false (asInvoker) installer for users without admin rights.
    // A prepared path alone is not authority to elevate: another process with the same user
    // could swap the file while the Install button waits. Keep a read-only-shared handle open,
    // re-check the exact digest and both signatures on that pinned file, then hand that same
    // path to the shell before releasing it. Sharing only reads prevents rename, replacement or
    // in-place writes during the launch. The command returns once Windows has started the
    // process; the installer itself keeps running.
    const script = '$ErrorActionPreference="Stop"; $path=$env:DSH_UPDATE_INSTALLER; $stream=[System.IO.File]::Open($path,[System.IO.FileMode]::Open,[System.IO.FileAccess]::Read,[System.IO.FileShare]::Read); try { $sha=[System.Security.Cryptography.SHA256]::Create(); try { $hash=([BitConverter]::ToString($sha.ComputeHash($stream))).Replace("-","").ToLowerInvariant() } finally { $sha.Dispose() }; if ($hash -ne $env:DSH_UPDATE_SHA256) { throw "The installer changed after verification." }; $info=(Get-Item -LiteralPath $path).VersionInfo; $product=(([string]$info.ProductName) -replace "[\\u0000\\uFEFF]","").Trim(); $release=(([string]$info.ProductVersion) -replace "[\\u0000\\uFEFF]","").Trim(); $release=$release -replace "(\\.0)+$",""; if ($product -ne "Nonead DSH Desktop" -or $release -ne $env:DSH_UPDATE_VERSION) { throw "The installer no longer matches the prepared release." }; $i=Get-AuthenticodeSignature -LiteralPath $path; $a=Get-AuthenticodeSignature -LiteralPath $env:DSH_INSTALLED_EXE; if ([string]$a.Status -ne "NotSigned") { if ([string]$i.Status -ne "Valid" -or [string]$a.Status -ne "Valid" -or -not $i.SignerCertificate -or -not $a.SignerCertificate) { throw "The installer or installed application no longer has a trusted signature." }; if (([string]$i.SignerCertificate.Subject).Trim().ToUpperInvariant() -ne ([string]$a.SignerCertificate.Subject).Trim().ToUpperInvariant()) { throw "The installer publisher no longer matches the installed application." } }; Start-Process -FilePath $env:DSH_UPDATE_INSTALLER -ArgumentList $env:DSH_UPDATE_ARGS } finally { $stream.Dispose() }'
    await execute(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
      { timeout: 5 * 60_000, windowsHide: true, env: { ...process.env, DSH_UPDATE_INSTALLER: prepared.path, DSH_UPDATE_ARGS: nextInstallerArguments('win32').join(' '), DSH_UPDATE_SHA256: prepared.sha256, DSH_UPDATE_VERSION: prepared.version }, maxBuffer: 16_384 })
  }
}
