/** Generation-scoped ownership for update polling, prompts, downloads, and disposal. */

import { open } from 'node:fs/promises'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import type {
  DesktopLocale,
  DesktopNotification,
  DesktopTrayItem,
  DesktopTrayItemRegistration,
  DesktopUpdateAdapter,
  DesktopUpdateDownloadOutcome,
} from './runtime.ts'
import { desktopTrayLabel, desktopTrayUpdateLabel } from './tray-locale.ts'
import { releaseNoteSummary } from './release-notes.ts'
import {
  checkForDesktopUpdate,
  parseSemVer,
  type DesktopReleaseChannel,
  type UpdateCheckResult,
  type UpdateReleaseNotes,
} from './update-checker.ts'

const MAX_STATE_BYTES = 4 * 1024

/** Validated scheduling and request policy for one update lifecycle. */
export interface DesktopUpdatePolicy {
  readonly enabled: boolean
  readonly initialDelayMs: number
  readonly intervalMs: number
  readonly requestTimeoutMs: number
}

/** Native capabilities supplied when one Host generation mounts update handling. */
export interface DesktopUpdateLifecycleOptions {
  readonly adapter: DesktopUpdateAdapter
  readonly policy: DesktopUpdatePolicy
  readonly locale: () => DesktopLocale
  readonly registerTrayItem: (item: DesktopTrayItem) => DesktopTrayItemRegistration
}

/** Lifecycle handle for one generation's update operations. */
export interface DesktopUpdateLifecycle {
  /** Run the same interactive update flow exposed by the native tray. */
  checkNow(): Promise<void>
  dispose(): Promise<void>
}

interface UpdateStateV3 {
  readonly version: 3
  readonly lastNotifiedVersion?: string
}

interface ParsedUpdateState {
  readonly state: UpdateStateV3
  readonly migrated: boolean
}

const EMPTY_STATE: UpdateStateV3 = { version: 3 }

/** Start one update lifecycle whose mutable state and work are released together. */
export function startDesktopUpdateLifecycle(
  options: DesktopUpdateLifecycleOptions,
): DesktopUpdateLifecycle {
  return new DesktopUpdateLifecycleOwner(options)
}

class DesktopUpdateLifecycleOwner implements DesktopUpdateLifecycle {
  private disposed = false
  private disposeTask: Promise<void> | undefined
  private checking = false
  private availableVersion: string | undefined
  /** Release notes belonging to `availableVersion`; undefined whenever no version is offered. */
  private availableNotes: UpdateReleaseNotes | undefined
  private downloadingVersion: string | undefined
  private state: UpdateStateV3 = EMPTY_STATE
  private pollTimer: ReturnType<typeof setTimeout> | undefined
  private requestTimer: ReturnType<typeof setTimeout> | undefined
  private requestController: AbortController | undefined
  private downloadController: AbortController | undefined
  private checkTask: Promise<UpdateCheckResult | null> | undefined
  private checkChannel: DesktopReleaseChannel | undefined
  private manualCheckTask: Promise<void> | undefined
  private installStableTask: Promise<void> | undefined
  private readonly downloadTasks = new Map<string, Promise<void>>()
  private downloadTail: Promise<void> = Promise.resolve()
  private installerStarted = false
  private readonly stateReady: Promise<void>
  private readonly registration: DesktopTrayItemRegistration
  private readonly stableRegistration: DesktopTrayItemRegistration | undefined

  constructor(private readonly options: DesktopUpdateLifecycleOptions) {
    this.stateReady = this.loadState()
    this.registration = options.registerTrayItem({
      id: 'check-for-updates',
      group: 'status',
      order: 10,
      label: () => this.trayLabel(),
      invoke: () => this.checkNow(),
    })
    this.stableRegistration = options.adapter.releaseChannel === 'beta'
      ? options.registerTrayItem({
          group: 'status',
          order: 11,
          label: () => desktopTrayLabel(options.locale(), 'installStable'),
          invoke: () => this.installStable(),
        })
      : undefined
    if (options.adapter.isPackaged && options.policy.enabled) {
      this.scheduleBackgroundCheck(options.policy.initialDelayMs)
    }
  }

  dispose(): Promise<void> {
    if (this.disposeTask !== undefined) return this.disposeTask
    this.disposed = true
    if (this.pollTimer !== undefined) clearTimeout(this.pollTimer)
    if (this.requestTimer !== undefined) clearTimeout(this.requestTimer)
    this.requestController?.abort()
    this.downloadController?.abort()
    this.registration.dispose()
    this.stableRegistration?.dispose()
    // Native dialogs are not cancellable. Await only file state and the abortable version request.
    const pending: Promise<unknown>[] = [this.stateReady]
    if (this.checkTask !== undefined) pending.push(this.checkTask)
    this.disposeTask = Promise.allSettled(pending).then(() => {})
    return this.disposeTask
  }

  checkNow(): Promise<void> {
    return this.runManualCheck()
  }

  private installStable(): Promise<void> {
    if (this.options.adapter.releaseChannel !== 'beta') return Promise.resolve()
    this.installStableTask ??= this.runInstallStable().catch(() => undefined).finally(() => {
      this.installStableTask = undefined
    })
    return this.installStableTask
  }

  private async runInstallStable(): Promise<void> {
    const result = await this.startCheck('stable', true)
    if (this.disposed) return
    if (result?.status === 'update-available') {
      await this.startDownload(result.latestVersion, 'stable', true, releaseNotesOf(result))
      return
    }
    await this.options.adapter.showManualCheckResult(result)
  }

  private async loadState(): Promise<void> {
    try {
      const parsed = parseState(await readState(this.options.adapter.statePath))
      this.state = parsed.state
      if (parsed.migrated && !this.disposed) await this.persistState()
    } catch (cause) {
      if (isEnoent(cause)) return
      this.state = EMPTY_STATE
      if (!this.disposed) await this.persistState()
    }
  }

  private async persistState(): Promise<void> {
    try {
      await writeFileAtomic(this.options.adapter.statePath, renderState(this.state), {
        mode: 0o600,
        dirMode: 0o700,
      })
    } catch {
      // Update state is optional; failures must not affect application startup or user activity.
    }
  }

  private async announceBackgroundUpdate(version: string, summary: string | undefined): Promise<void> {
    await this.stateReady
    if (this.disposed || this.state.lastNotifiedVersion === version) return
    this.state = { version: 3, lastNotifiedVersion: version }
    await this.persistState()
    if (!this.disposed) {
      this.options.adapter.notify(updateAvailableNotification(this.options.locale(), version, summary))
    }
  }

  private startCheck(
    channel: DesktopReleaseChannel = this.options.adapter.releaseChannel ?? 'stable',
    allowDowngrade: boolean = false,
  ): Promise<UpdateCheckResult | null> {
    if (this.disposed) return Promise.resolve(null)
    if (this.checkTask !== undefined) {
      if (this.checkChannel === channel) return this.checkTask
      // The queued continuation has to re-check disposal: the running check resets checkTask in
      // its own finally, so a teardown between here and the continuation would otherwise let it
      // start a fresh request and leave a new timer behind after dispose() resolved.
      return this.checkTask.then(() => this.disposed ? null : this.startCheck(channel, allowDowngrade))
    }
    this.checking = true
    this.checkChannel = channel
    this.registration.refresh()
    const controller = new AbortController()
    this.requestController = controller

    const task = (async () => {
      this.requestTimer = setTimeout(() => {
        controller.abort()
      }, this.options.policy.requestTimeoutMs)
      try {
        return await checkForDesktopUpdate({
          currentVersion: this.options.adapter.currentVersion,
          channel,
          currentChannel: this.options.adapter.releaseChannel ?? 'stable',
          allowDowngrade,
          ...(this.options.adapter.installationId === undefined
            ? {}
            : { installationId: this.options.adapter.installationId }),
          signal: controller.signal,
          request: this.options.adapter.request,
        })
      } catch {
        return null
      }
    })().finally(() => {
      if (this.requestTimer !== undefined) clearTimeout(this.requestTimer)
      this.requestTimer = undefined
      if (this.requestController === controller) this.requestController = undefined
      this.checkTask = undefined
      this.checkChannel = undefined
      this.checking = false
      this.registration.refresh()
    })
    this.checkTask = task
    return task
  }

  private observeResult(result: UpdateCheckResult | null): string | undefined {
    if (this.disposed || result === null) return undefined
    this.availableVersion = result.status === 'update-available' && this.options.adapter.canDownload
      ? result.latestVersion
      : undefined
    // Notes describe one exact version, so they are replaced together with it: a response without
    // notes must not leave the previous version's notes attached to the new one.
    this.availableNotes = this.availableVersion === undefined ? undefined : releaseNotesOf(result)
    this.registration.refresh()
    return this.availableVersion
  }

  private startDownload(
    version: string,
    channel: DesktopReleaseChannel = this.options.adapter.releaseChannel ?? 'stable',
    allowDowngrade: boolean = false,
    notes: UpdateReleaseNotes | undefined = this.releaseNotesFor(version),
  ): Promise<void> {
    const key = `${channel}:${version}`
    const existing = this.downloadTasks.get(key)
    if (existing !== undefined) return existing
    const previous = this.downloadTail
    const task = previous.then(async () => {
      // Installer handoffs and download dialogs are exclusive per generation. A later request
      // waits for the earlier one, and a launched Windows installer is terminal for updates.
      if (this.disposed || this.installerStarted) return
      await this.runDownload(version, channel, allowDowngrade, notes)
    }).catch(() => undefined).finally(() => {
      if (this.downloadTasks.get(key) === task) this.downloadTasks.delete(key)
    })
    this.downloadTasks.set(key, task)
    this.downloadTail = task
    return task
  }

  private async runDownload(
    version: string,
    channel: DesktopReleaseChannel,
    allowDowngrade: boolean,
    notes: UpdateReleaseNotes | undefined,
  ): Promise<void> {
    let confirmed: boolean
    try {
      confirmed = await this.confirmDownload(version, channel, notes)
    } catch {
      return
    }
    if (!confirmed || this.disposed) return

    const confirmedResult = await this.startCheck(channel, allowDowngrade)
    const confirmedVersion = confirmedResult?.status === 'update-available'
      ? confirmedResult.latestVersion
      : undefined
    const confirmedDigests = confirmedResult?.installerSha256
    if (channel === (this.options.adapter.releaseChannel ?? 'stable')) this.observeResult(confirmedResult)
    if (confirmedVersion !== version || this.disposed) return

    const controller = new AbortController()
    this.downloadController = controller
    this.downloadingVersion = version
    this.registration.refresh()
    try {
      // An omitted digest must not surface as a trailing undefined argument:
      // the beta variant's spec pins the exact call shape.
      const digestArguments = confirmedDigests === undefined ? [] : [confirmedDigests] as const
      let outcome: DesktopUpdateDownloadOutcome | void
      if (this.options.adapter.releaseChannel === undefined && channel === 'stable') {
        outcome = await this.options.adapter.downloadAndOpen(version, controller.signal, undefined, ...digestArguments)
      } else {
        outcome = await this.options.adapter.downloadAndOpen(version, controller.signal, channel, ...digestArguments)
      }
      if (outcome === 'installer-started') this.installerStarted = true
    } catch (error) {
      // The UI stays silent on network, filesystem, and installer-opening failures. A refusal
      // such as a digest mismatch or a rejected redirect is indistinguishable from those, so
      // report it on the host's stderr, which the desktop shell keeps in its log.
      const code = error instanceof Error && 'code' in error ? ` (${String(error.code)})` : ''
      process.stderr.write(`dsh-plugin-desktop: update download failed${code}: ${error instanceof Error ? error.message : String(error)}\n`)
    } finally {
      if (this.downloadController === controller) {
        this.downloadController = undefined
        this.downloadingVersion = undefined
      }
      this.registration.refresh()
    }
  }

  /** Notes of the version the tray currently offers, never notes for another version. */
  private releaseNotesFor(version: string): UpdateReleaseNotes | undefined {
    return this.availableVersion === version ? this.availableNotes : undefined
  }

  /**
   * Ask the native adapter to confirm one download.
   *
   * Without notes the historical call shape is kept exactly — a legacy stable adapter gets one
   * argument, a channel-aware adapter gets two, and the beta variant's spec pins both forms — so
   * the third argument appears only when there are notes to show.
   */
  private async confirmDownload(
    version: string,
    channel: DesktopReleaseChannel,
    notes: UpdateReleaseNotes | undefined,
  ): Promise<boolean> {
    const legacy = this.options.adapter.releaseChannel === undefined && channel === 'stable'
    if (notes === undefined) {
      return legacy
        ? await this.options.adapter.confirmDownload(version)
        : await this.options.adapter.confirmDownload(version, channel)
    }
    return legacy
      ? await this.options.adapter.confirmDownload(version, undefined, notes)
      : await this.options.adapter.confirmDownload(version, channel, notes)
  }

  private async offerDownload(version: string): Promise<void> {
    if (this.disposed || !this.options.adapter.canDownload) return
    await this.startDownload(version)
  }

  private runManualCheck(): Promise<void> {
    this.manualCheckTask ??= this.runManualCheckTask().catch(() => undefined).finally(() => {
      this.manualCheckTask = undefined
    })
    return this.manualCheckTask
  }

  private async runManualCheckTask(): Promise<void> {
    if (this.availableVersion !== undefined) {
      await this.offerDownload(this.availableVersion)
      return
    }
    const result = await this.startCheck()
    if (this.disposed) return
    const version = this.observeResult(result)
    if (version !== undefined) {
      await this.offerDownload(version)
      return
    }
    await this.options.adapter.showManualCheckResult(result)
  }

  private async runBackgroundCheck(): Promise<void> {
    if (this.checkTask !== undefined || this.disposed) return
    try {
      const version = this.observeResult(await this.startCheck())
      if (version !== undefined) {
        await this.announceBackgroundUpdate(version, releaseNoteSummary(this.availableNotes?.notes))
      }
    } catch {
      // Scheduled checks never surface failures to the user or the application log.
    }
  }

  private scheduleBackgroundCheck(delayMs: number): void {
    this.pollTimer = setTimeout(() => {
      this.pollTimer = undefined
      void this.runBackgroundCheck().finally(() => {
        if (!this.disposed) this.scheduleBackgroundCheck(this.options.policy.intervalMs)
      })
    }, delayMs)
  }

  private trayLabel(): string {
    if (this.downloadingVersion !== undefined) {
      return desktopTrayLabel(this.options.locale(), 'downloadingUpdate', this.downloadingVersion)
    }
    if (this.availableVersion !== undefined) {
      return desktopTrayUpdateLabel(
        this.options.locale(),
        this.availableVersion,
        releaseNoteSummary(this.availableNotes?.notes),
      )
    }
    return desktopTrayLabel(this.options.locale(), this.checking ? 'checkingForUpdates' : 'checkForUpdates')
  }
}

function parseState(text: string): ParsedUpdateState {
  const value: unknown = JSON.parse(text)
  if (!isRecord(value)) throw new Error('invalid update state')
  if (value.version === 3
    && (value.lastNotifiedVersion === undefined || isSupportedVersion(value.lastNotifiedVersion))
    && Object.keys(value).every(key => ['version', 'lastNotifiedVersion'].includes(key))) {
    return {
      state: value.lastNotifiedVersion === undefined
        ? EMPTY_STATE
        : { version: 3, lastNotifiedVersion: value.lastNotifiedVersion },
      migrated: false,
    }
  }
  if (value.version === 2
    && (value.lastPromptedVersion === undefined || isSupportedVersion(value.lastPromptedVersion))
    && Object.keys(value).every(key => ['version', 'lastPromptedVersion'].includes(key))) {
    return {
      state: value.lastPromptedVersion === undefined
        ? EMPTY_STATE
        : { version: 3, lastNotifiedVersion: value.lastPromptedVersion },
      migrated: true,
    }
  }
  throw new Error('invalid update state')
}

function updateAvailableNotification(
  locale: DesktopLocale,
  version: string,
  summary: string | undefined,
): DesktopNotification {
  const notification = locale === 'zh'
    ? { title: 'DSH Desktop 有可用更新', body: `版本 ${version} 已可下载。打开 DSH Desktop 即可继续。` }
    : { title: 'DSH Desktop Update Available', body: `Version ${version} is ready to download. Open DSH Desktop to continue.` }
  // The headline gets its own line so the version sentence stays readable; without it the body is
  // exactly the historical text, byte for byte.
  return summary === undefined
    ? notification
    : { ...notification, body: `${notification.body}\n${summary}` }
}

/**
 * Keep the release notes of exactly the version a response reports as available.
 *
 * A response without notes must not inherit text from an earlier one, so the object is rebuilt
 * from the two fields instead of being spread from the whole result.
 */
function releaseNotesOf(result: UpdateCheckResult | null): UpdateReleaseNotes | undefined {
  if (result?.status !== 'update-available') return undefined
  if (result.notes === undefined && result.notesUrl === undefined) return undefined
  return {
    ...(result.notes === undefined ? {} : { notes: result.notes }),
    ...(result.notesUrl === undefined ? {} : { notesUrl: result.notesUrl }),
  }
}

async function readState(filename: string): Promise<string> {
  const handle = await open(filename, 'r')
  try {
    const buffer = Buffer.alloc(MAX_STATE_BYTES + 1)
    const { bytesRead } = await handle.read(buffer, 0, buffer.byteLength, 0)
    if (bytesRead > MAX_STATE_BYTES) throw new Error(`update state exceeds ${MAX_STATE_BYTES} bytes`)
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, bytesRead))
  } finally {
    await handle.close()
  }
}

function renderState(state: UpdateStateV3): string {
  return `${JSON.stringify(state, null, 2)}\n`
}

function isSupportedVersion(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const parsed = parseSemVer(value)
  const supportedPrerelease = parsed?.prerelease.length === 0
    || (parsed?.prerelease.length === 2
      && parsed.prerelease[0] === 'beta'
      && /^[0-9]+$/u.test(parsed.prerelease[1]!))
  return parsed !== null && supportedPrerelease && parsed.version === value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isEnoent(value: unknown): boolean {
  return isRecord(value) && value.code === 'ENOENT'
}
