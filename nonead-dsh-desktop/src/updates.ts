/** Main-process update ownership survives a stopped or broken Profile Host. */
// Drift-review baseline @ 262ba07b: intentionally diverged from the dsh-plugin-desktop-beta counterpart at the same repo path; review both copies before editing one.
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { checkForDesktopUpdate, type UpdateCheckResult, type UpdateRequest } from '../../dsh-plugin-desktop-beta/src/update-checker.ts'
import { desktopUpdateFilename, downloadDesktopUpdate, type UpdateArtifactRequest } from '../../dsh-plugin-desktop-beta/src/update-download.ts'
import { getOrCreateDesktopInstallationId } from '../../dsh-plugin-desktop-beta/src/desktop-installation-id.ts'
import { privateDirectory } from './private-files.ts'
import { canSkipUpdate } from './update-state.ts'
import { clearSkippedVersion, readSkippedVersion, writeSkippedVersion } from './update-skip.ts'
import type { NextUpdateState } from './update-state.ts'

export interface NextUpdateOptions {
  version: string
  platform: string
  packaged: boolean
  userData: string
  /** Fetch adapter for the version check. */
  request: UpdateRequest
  /** Installer transport; it owns redirect following and its per-hop HTTPS check. */
  artifactRequest: UpdateArtifactRequest
  changed(): void
  log(error: unknown): void
  prepare(path: string, version: string, directory: string, signal: AbortSignal): Promise<void>
  install(): Promise<void>
}

/**
 * Whether a shutdown must keep the prepared installer directory.
 *
 * The caller's flag (`main.ts` arms it before the native stage and during the launch handoff) is the
 * primary reason, but it is not the only one: a running install keeps the directory for Squirrel's
 * feed, and a retryable install failure keeps it for the in-process retry.
 * @param phase - update phase when the process is shutting down.
 * @param retryInstall - the kept-package retry state exposed by the update card.
 * @param keepInstaller - the caller's explicit request to survive this process.
 * @returns true when the prepared directory must not be removed.
 */
export function keepsPreparedInstaller(
  phase: NextUpdateState['phase'],
  retryInstall: boolean | undefined,
  keepInstaller: boolean,
): boolean {
  return keepInstaller || retryInstall === true || phase === 'installing'
}

/**
 * The first line of what the installer launch reported, for the settings card.
 *
 * The launch goes through PowerShell, so a cancelled elevation prompt and an image the shell refuses
 * both arrive as a rejected `execFile` whose `stderr` carries the reason. Anything else (a timeout, a
 * thrown Error) still has a message worth showing. Bounded to one 200-character line so a chatty
 * native error cannot bloat the state that is copied on every render.
 */
export function describeInstallFailure(error: unknown): string | undefined {
  const stderr = (error as { stderr?: unknown } | null | undefined)?.stderr
  const text = typeof stderr === 'string' && stderr.trim() ? stderr : error instanceof Error ? error.message : String(error ?? '')
  const line = text.split(/\r?\n/u).map(part => part.trim()).find(part => part.length > 0)
  return line ? line.slice(0, 200) : undefined
}

export class NextUpdates {
  private state: NextUpdateState
  private result?: UpdateCheckResult
  private operation?: Promise<void>
  private controller?: AbortController
  private timer?: ReturnType<typeof setTimeout>
  private directory?: string
  private cacheReady?: Promise<void>
  /** Release the user dismissed; it stays hidden until a newer version is published. */
  private skipped?: string
  /**
   * A check that ended by offering an installable release still owes it the silent download.
   * `run` settles the offer through `download` before its own promise resolves, so the settings
   * card moves from "update available" to "downloaded" without a click and only the installation
   * waits for the user's button.
   */
  private autoDownload = false
  private disposed = false
  constructor(private readonly options: NextUpdateOptions) {
    this.state = { phase: 'idle', installable: options.packaged && ['darwin', 'win32'].includes(options.platform) }
  }
  snapshot(): NextUpdateState { return { ...this.state } }
  private initializeCache(): Promise<void> {
    return this.cacheReady ??= (async () => {
      const cache = join(this.options.userData, 'next-updates')
      privateDirectory(cache)
      // The skip decision is read once per process, before the first check can offer that release.
      this.skipped = readSkippedVersion(this.options.userData, this.options.log)
      // One primary process owns this userData tree. Clean our previous process's
      // completed installers/partial files; never delete arbitrary files in userData.
      for (const entry of await readdir(cache, { withFileTypes: true })) {
        if (entry.isDirectory() && /^download-[A-Za-z0-9]+$/.test(entry.name)) {
          await rm(join(cache, entry.name), { recursive: true, force: true }).catch(this.options.log)
        }
      }
    })()
  }
  private set(patch: Partial<NextUpdateState>): void {
    if (this.disposed) return
    // `retryInstall` and `installError` describe one failed-install state; every later transition
    // clears them so a stale reason cannot outlive the attempt that produced it.
    this.state = { ...this.state, error: undefined, retryInstall: undefined, installError: undefined, ...patch }
    // The armed silent download belongs to exactly one offer; any other phase retires it.
    if (patch.phase !== undefined && patch.phase !== 'available') this.autoDownload = false
    this.options.changed()
  }
  start(): void {
    if (!this.options.packaged || this.timer || this.disposed) return
    void this.initializeCache().catch(this.options.log)
    const poll = (): void => {
      if (this.disposed) return
      // A retryable install failure is waiting for the user; a background recheck would replace the
      // kept retry state with a fresh download offer. A skipped release keeps polling so a newer
      // version still surfaces without user action.
      if (['idle', 'current', 'error', 'skipped'].includes(this.state.phase) && !this.state.retryInstall) void this.check()
      this.timer = setTimeout(poll, 6 * 60 * 60_000); this.timer.unref()
    }
    this.timer = setTimeout(poll, 30_000); this.timer.unref()
  }
  private run(task: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (this.disposed) return Promise.resolve()
    if (this.operation) return this.operation
    this.controller = new AbortController()
    const signal = this.controller.signal
    this.operation = (async () => {
      try { await this.initializeCache(); signal.throwIfAborted(); await task(signal) }
      catch (error) { if (!signal.aborted) { this.options.log(error); this.set({ phase: 'error', error: 'download' }) } }
    })().finally(async () => {
      this.operation = undefined; this.controller = undefined
      // Settle the armed silent download inside the same chain: the waiting caller then sees one
      // coherent operation whose result already reflects the downloaded release.
      if (this.autoDownload && this.state.phase === 'available' && this.state.installable) {
        this.autoDownload = false
        await this.download()
      }
    })
    return this.operation
  }
  private async query(signal: AbortSignal): Promise<UpdateCheckResult | null> {
    let installationId
    if (this.options.packaged) {
      try { installationId = await getOrCreateDesktopInstallationId(this.options.userData) } catch (error) { this.options.log(error) }
    }
    // The application follows the `stable` release channel: its artifact prefix
    // (`Nonead-DSH-Desktop-*`), the plain-SemVer version and the `:stable` root
    // scripts all name the same release stream.
    return checkForDesktopUpdate({ currentVersion: this.options.version, channel: 'stable', installationId,
      request: this.options.request, signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) })
  }
  /** Record what one successful service answer means for this user, honoring a skipped release. */
  private offer(result: UpdateCheckResult): void {
    // Release notes describe exactly the release being offered. A newer answer without them clears
    // the previous summary instead of leaving it under a different version.
    if (result.status !== 'update-available') {
      this.set({ phase: 'current', version: result.latestVersion, notes: undefined, notesUrl: undefined }); return
    }
    // A newer release supersedes the skip, so the stale record is dropped instead of hiding it later.
    if (this.skipped && this.skipped !== result.latestVersion) {
      try { clearSkippedVersion(this.options.userData) } catch (error) { this.options.log(error) }
      this.skipped = undefined
    }
    this.set(this.skipped === result.latestVersion
      ? { phase: 'skipped', version: result.latestVersion, notes: result.notes, notesUrl: result.notesUrl }
      : { phase: 'available', version: result.latestVersion, notes: result.notes, notesUrl: result.notesUrl })
    // The card promises a silent pre-download: an offered, installable release starts downloading
    // by itself. A skipped release keeps the old behaviour and only waits for the user.
    if (this.state.phase === 'available' && this.state.installable) this.autoDownload = true
  }
  check(): Promise<void> {
    if (this.state.phase === 'ready' || this.state.phase === 'installing') return Promise.resolve()
    return this.run(async signal => {
      // A new answer is pending, so notes from the previous one must not stay on the card.
      this.set({ phase: 'checking', notes: undefined, notesUrl: undefined })
      try {
        this.result = await this.query(signal) ?? undefined
        if (!this.result) { this.set({ phase: 'error', error: 'service', version: undefined }); return }
        this.offer(this.result)
      } catch (error) { this.options.log(error); this.set({ phase: 'error', error: 'service' }) }
    })
  }
  download(): Promise<void> {
    if (!this.state.installable) {
      this.set({ phase: 'error', error: this.options.packaged ? 'unsupported' : 'development' }); return Promise.resolve()
    }
    if (this.state.phase === 'ready' || this.state.phase === 'installing') return Promise.resolve()
    return this.run(async signal => {
      let preparing = false
      try {
        // Recheck before a counted download; the service also pins targetVersion across races.
        this.set({ phase: 'checking', notes: undefined, notesUrl: undefined })
        const result = await this.query(signal)
        if (!result) { this.set({ phase: 'error', error: 'service' }); return }
        this.result = result
        // A skipped release is never downloaded, even if an action was armed before the skip.
        if (result.status !== 'update-available' || this.skipped === result.latestVersion) { this.offer(result); return }
        const platform = this.options.platform as 'darwin' | 'win32'
        // A counted download is only trusted when the version service names the exact bytes.
        // The shared downloader treats the digest as optional for shape-only callers; both
        // product update paths must refuse a release that omits it.
        const expectedSha256 = result.installerSha256?.[platform]
        if (expectedSha256 === undefined) {
          throw new Error(`the stable release publishes no installer digest for ${platform}; refusing to download it`)
        }
        const cache = join(this.options.userData, 'next-updates'); privateDirectory(cache)
        // The partial file carries the release identity: a superseded version's leftover is
        // retired here, while the current release's partial survives a restart so the silent
        // download continues from the byte where it stopped.
        const filename = desktopUpdateFilename(platform, result.latestVersion, 'stable')
        const partialPath = join(cache, `${filename}.partial`)
        for (const entry of await readdir(cache)) {
          if (entry.endsWith('.partial') && join(cache, entry) !== partialPath) {
            await rm(join(cache, entry), { force: true }).catch(this.options.log)
          }
        }
        let resumed = 0
        try { resumed = (await stat(partialPath)).size } catch { /* a fresh download starts at zero */ }
        if (this.directory) await rm(this.directory, { recursive: true, force: true })
        const directory = this.directory = await mkdtemp(join(cache, 'download-'))
        this.set({ phase: 'downloading', version: result.latestVersion, received: resumed, total: undefined,
          notes: result.notes, notesUrl: result.notesUrl })
        let lastProgress = 0
        const path = await downloadDesktopUpdate({ platform, version: result.latestVersion, channel: 'stable',
          destinationPath: join(directory, filename),
          resumePartialPath: partialPath,
          request: this.options.artifactRequest, expectedSha256,
          signal: AbortSignal.any([signal, AbortSignal.timeout(60 * 60_000)]), onProgress: (received, total) => {
            if (Date.now() - lastProgress < 250 && received !== total) return
            lastProgress = Date.now(); this.set({ received, total })
          } })
        signal.throwIfAborted()
        preparing = true; this.set({ phase: 'preparing' })
        await this.options.prepare(path, result.latestVersion, directory, signal)
        signal.throwIfAborted()
        this.set({ phase: 'ready' })
      } catch (error) {
        // An aborted download is a user decision (skip, shutdown), not a failure to report.
        if (signal.aborted) return
        this.options.log(error)
        this.set({ phase: 'error', error: preparing ? 'prepare' : 'download' })
      }
    })
  }
  /**
   * Dismiss the offered release until a newer one is published; the decision survives
   * restarts. The silent pre-download makes "available" a passing state, so every phase
   * that still carries an offered version can be skipped — a download in flight is
   * aborted and its partial file stays on disk for a later, newer release's own download.
   */
  skip(): void {
    if (this.disposed || !canSkipUpdate(this.state)) return
    const version = this.state.version
    if (version === undefined) return
    this.controller?.abort()
    try { writeSkippedVersion(this.options.userData, version) } catch (error) { this.options.log(error); return }
    this.skipped = version
    this.set({ phase: 'skipped', version })
  }
  /** Undo a skip, so the still-current release is offered again right away. */
  async clearSkip(): Promise<void> {
    if (this.disposed) return
    try { clearSkippedVersion(this.options.userData) } catch (error) { this.options.log(error); return }
    this.skipped = undefined
    if (this.state.phase === 'skipped') await this.check()
  }
  async install(): Promise<void> {
    if (this.disposed || this.state.phase !== 'ready') return
    await this.startInstall()
  }
  /** Retry a failed install from the package it kept instead of downloading the update again. */
  async retryInstall(): Promise<void> {
    if (this.disposed || this.state.phase !== 'error' || this.state.error !== 'install' || !this.state.retryInstall) return
    await this.startInstall()
  }
  private async startInstall(): Promise<void> {
    // The attempt counter is what tells the user a retry actually ran and still failed, instead of
    // leaving them to guess whether the button did anything at all.
    const installAttempt = (this.state.installAttempt ?? 0) + 1
    this.set({ phase: 'installing', installAttempt, installError: undefined })
    try { await this.options.install() }
    catch (error) {
      this.options.log(error)
      // Keep the prepared directory: the retry action reuses this verified package, and `dispose`
      // preserves it until the next process start cleans the cache.
      this.set({ phase: 'error', error: 'install', retryInstall: true, installError: describeInstallFailure(error) })
    }
  }
  async dispose(keepInstaller = false): Promise<void> {
    this.disposed = true
    clearTimeout(this.timer)
    this.controller?.abort()
    await this.operation
    // A running install keeps its package for the native updater's feed, a retryable install failure
    // keeps it for the in-process retry action, and a new process removes the whole cache in
    // `initializeCache`. `keepsPreparedInstaller` states those reasons independently of the caller.
    if (this.directory && !keepsPreparedInstaller(this.state.phase, this.state.retryInstall, keepInstaller)) {
      await rm(this.directory, { recursive: true, force: true }).catch(this.options.log)
    }
  }
}
