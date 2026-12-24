import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DesktopTrayItem, DesktopUpdateDownloadOutcome } from '../src/runtime.ts'
import {
  DESKTOP_RELEASE_CHANNEL_HEADER,
  type DesktopReleaseChannel,
  type UpdateRequest,
} from '../src/update-checker.ts'
import { startDesktopUpdateLifecycle, type DesktopUpdateLifecycle } from '../src/update-lifecycle.ts'

interface Deferred<T> {
  readonly promise: Promise<T>
  readonly resolve: (value: T) => void
  readonly reject: (reason: unknown) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

interface PendingCheck {
  readonly channel: DesktopReleaseChannel
  readonly result: Deferred<Response>
}

interface PendingConfirm {
  readonly version: string
  readonly channel: DesktopReleaseChannel | undefined
  readonly answer: Deferred<boolean>
}

interface PendingDownload {
  readonly version: string
  readonly channel: DesktopReleaseChannel | undefined
  readonly result: Deferred<DesktopUpdateDownloadOutcome | void>
}

interface Harness {
  readonly lifecycle: DesktopUpdateLifecycle
  readonly checkItem: DesktopTrayItem
  readonly installStableItem: DesktopTrayItem
  readonly pendingChecks: PendingCheck[]
  readonly requestChannels: DesktopReleaseChannel[]
  readonly confirmCalls: { readonly version: string; readonly channel: DesktopReleaseChannel | undefined }[]
  readonly pendingConfirms: PendingConfirm[]
  readonly downloadCalls: { readonly version: string; readonly channel: DesktopReleaseChannel | undefined }[]
  readonly downloadSignals: AbortSignal[]
  readonly pendingDownloads: PendingDownload[]
  readonly activeDownloads: { value: number; max: number }
}

const cleanups: (() => Promise<void>)[] = []

afterEach(async () => {
  while (cleanups.length > 0) await cleanups.pop()!()
})

async function createHarness(): Promise<Harness> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-update-lifecycle-'))
  cleanups.push(() => rm(root, { recursive: true, force: true }))

  const pendingChecks: PendingCheck[] = []
  const requestChannels: DesktopReleaseChannel[] = []
  const confirmCalls: { version: string; channel: DesktopReleaseChannel | undefined }[] = []
  const pendingConfirms: PendingConfirm[] = []
  const downloadCalls: { version: string; channel: DesktopReleaseChannel | undefined }[] = []
  const downloadSignals: AbortSignal[] = []
  const pendingDownloads: PendingDownload[] = []
  const activeDownloads = { value: 0, max: 0 }
  const items: DesktopTrayItem[] = []

  const request: UpdateRequest = (_url, init) => {
    const channel = new Headers(init.headers).get(DESKTOP_RELEASE_CHANNEL_HEADER)
    if (channel !== 'stable' && channel !== 'beta' && channel !== 'next') {
      throw new Error(`missing release channel: ${String(channel)}`)
    }
    requestChannels.push(channel)
    const result = deferred<Response>()
    pendingChecks.push({ channel, result })
    const signal = init.signal
    const abort = (): void => {
      result.reject(new DOMException('The update check was aborted', 'AbortError'))
    }
    if (signal?.aborted) abort()
    else signal?.addEventListener('abort', abort, { once: true })
    return result.promise
  }

  const lifecycle = startDesktopUpdateLifecycle({
    adapter: {
      isPackaged: false,
      canDownload: true,
      currentVersion: '2.0.1-beta.1',
      releaseChannel: 'beta',
      statePath: join(root, 'update-state.json'),
      request,
      confirmDownload: (version, channel) => {
        confirmCalls.push({ version, channel })
        const answer = deferred<boolean>()
        pendingConfirms.push({ version, channel, answer })
        return answer.promise
      },
      showManualCheckResult: async () => {},
      downloadAndOpen: async (version, signal, channel) => {
        downloadCalls.push({ version, channel })
        downloadSignals.push(signal)
        activeDownloads.value += 1
        activeDownloads.max = Math.max(activeDownloads.max, activeDownloads.value)
        const result = deferred<DesktopUpdateDownloadOutcome | void>()
        const abort = (): void => {
          result.reject(new DOMException('The update download was aborted', 'AbortError'))
        }
        if (signal.aborted) abort()
        else signal.addEventListener('abort', abort, { once: true })
        pendingDownloads.push({ version, channel, result })
        try {
          return await result.promise
        } finally {
          activeDownloads.value -= 1
        }
      },
      notify: () => {},
    },
    policy: { enabled: false, initialDelayMs: 60_000, intervalMs: 60_000, requestTimeoutMs: 5_000 },
    locale: () => 'en',
    registerTrayItem: item => {
      items.push(item)
      return { refresh: () => {}, dispose: () => {} }
    },
  })
  cleanups.push(() => lifecycle.dispose())

  const checkItem = items.find(item => item.id === 'check-for-updates')
  const installStableItem = items.find(item => item.id === undefined)
  if (checkItem === undefined || installStableItem === undefined) {
    throw new Error('update lifecycle did not register both tray actions')
  }
  return {
    lifecycle,
    checkItem,
    installStableItem,
    pendingChecks,
    requestChannels,
    confirmCalls,
    pendingConfirms,
    downloadCalls,
    downloadSignals,
    pendingDownloads,
    activeDownloads,
  }
}

async function until(condition: () => boolean): Promise<void> {
  await vi.waitFor(() => {
    expect(condition()).toBe(true)
  }, { timeout: 2_000, interval: 1 })
}

async function flush(): Promise<void> {
  await new Promise<void>(resolve => setImmediate(resolve))
}

async function resolveCheck(h: Harness, channel: DesktopReleaseChannel, version: string): Promise<void> {
  await until(() => h.pendingChecks.some(check => check.channel === channel))
  const index = h.pendingChecks.findIndex(check => check.channel === channel)
  const [check] = h.pendingChecks.splice(index, 1)
  if (check === undefined) throw new Error(`missing ${channel} check`)
  check.result.resolve(Response.json({ version, channel }))
}

async function answerConfirm(h: Harness, version: string, answer: boolean): Promise<void> {
  await until(() => h.pendingConfirms.some(confirm => confirm.version === version))
  const index = h.pendingConfirms.findIndex(confirm => confirm.version === version)
  const [confirm] = h.pendingConfirms.splice(index, 1)
  if (confirm === undefined) throw new Error(`missing confirmation for ${version}`)
  confirm.answer.resolve(answer)
}

async function answerDownload(
  h: Harness,
  version: string,
  outcome: DesktopUpdateDownloadOutcome | void = undefined,
): Promise<void> {
  await until(() => h.pendingDownloads.some(download => download.version === version))
  const index = h.pendingDownloads.findIndex(download => download.version === version)
  const [download] = h.pendingDownloads.splice(index, 1)
  if (download === undefined) throw new Error(`missing download for ${version}`)
  download.result.resolve(outcome)
}

/** Start a manual Beta check and leave its confirmed download held open. */
async function beginHeldBetaDownload(h: Harness, version = '2.0.2-beta.1'): Promise<{ manual: Promise<void> }> {
  const manual = h.lifecycle.checkNow()
  await resolveCheck(h, 'beta', version)
  await answerConfirm(h, version, true)
  await resolveCheck(h, 'beta', version)
  await until(() => h.pendingDownloads.some(download => download.version === version))
  return { manual }
}

describe('desktop update lifecycle task ownership', () => {
  it('keeps install-stable independent from an in-flight Beta check and deduplicates each action', async () => {
    const h = await createHarness()
    const manual = h.lifecycle.checkNow()
    await until(() => h.pendingChecks.some(check => check.channel === 'beta'))

    // Both the public method and the native tray action share their own operation's task.
    expect(h.lifecycle.checkNow()).toBe(manual)
    expect(h.checkItem.invoke()).toBe(manual)
    const install = h.installStableItem.invoke()
    expect(install).toBeInstanceOf(Promise)
    expect(install).not.toBe(manual)
    expect(h.installStableItem.invoke()).toBe(install)
    expect(h.requestChannels).toEqual(['beta'])

    // The Beta check answers and waits in its download confirmation, while the stable switch
    // must still perform its independent check instead of being joined to or dropped by it.
    await resolveCheck(h, 'beta', '2.0.2-beta.1')
    await until(() => h.pendingChecks.some(check => check.channel === 'stable'))
    expect(h.pendingConfirms.map(confirm => confirm.version)).toEqual(['2.0.2-beta.1'])
    await resolveCheck(h, 'stable', '2.0.2')
    await flush()

    // Downloads stay exclusive per lifecycle: the stable prompt waits for the active Beta one.
    expect(h.confirmCalls).toEqual([{ version: '2.0.2-beta.1', channel: 'beta' }])
    await answerConfirm(h, '2.0.2-beta.1', false)
    await until(() => h.pendingConfirms.some(confirm => confirm.version === '2.0.2'))
    expect(h.confirmCalls).toEqual([
      { version: '2.0.2-beta.1', channel: 'beta' },
      { version: '2.0.2', channel: 'stable' },
    ])

    await answerConfirm(h, '2.0.2', true)
    await until(() => h.pendingChecks.some(check => check.channel === 'stable'))
    await resolveCheck(h, 'stable', '2.0.2')
    await answerDownload(h, '2.0.2')
    await Promise.all([manual, install])
    expect(h.downloadCalls).toEqual([{ version: '2.0.2', channel: 'stable' }])
    expect(h.activeDownloads).toEqual({ value: 0, max: 1 })
  })

  it('queues different confirmed downloads instead of sharing the active download task', async () => {
    const h = await createHarness()
    const { manual } = await beginHeldBetaDownload(h)
    expect(h.activeDownloads).toEqual({ value: 1, max: 1 })

    const install = h.installStableItem.invoke()
    await until(() => h.pendingChecks.some(check => check.channel === 'stable'))
    await resolveCheck(h, 'stable', '2.0.2')
    await flush()

    // Neither a second confirmation nor a second installer starts while the Beta download holds.
    expect(h.confirmCalls).toEqual([{ version: '2.0.2-beta.1', channel: 'beta' }])
    expect(h.downloadCalls).toEqual([{ version: '2.0.2-beta.1', channel: 'beta' }])
    expect(h.activeDownloads).toEqual({ value: 1, max: 1 })

    await answerDownload(h, '2.0.2-beta.1')
    await until(() => h.pendingConfirms.some(confirm => confirm.version === '2.0.2'))
    expect(h.confirmCalls).toEqual([
      { version: '2.0.2-beta.1', channel: 'beta' },
      { version: '2.0.2', channel: 'stable' },
    ])
    expect(h.activeDownloads).toEqual({ value: 0, max: 1 })

    await answerConfirm(h, '2.0.2', true)
    await until(() => h.pendingChecks.some(check => check.channel === 'stable'))
    await resolveCheck(h, 'stable', '2.0.2')
    await until(() => h.pendingDownloads.some(download => download.version === '2.0.2'))
    expect(h.downloadCalls).toEqual([
      { version: '2.0.2-beta.1', channel: 'beta' },
      { version: '2.0.2', channel: 'stable' },
    ])
    expect(h.activeDownloads).toEqual({ value: 1, max: 1 })

    await answerDownload(h, '2.0.2')
    await Promise.all([manual, install])
    expect(h.activeDownloads).toEqual({ value: 0, max: 1 })
  })

  it('does not start a queued installer after the active download transfers to the Windows installer', async () => {
    const h = await createHarness()
    const { manual } = await beginHeldBetaDownload(h)

    const install = h.installStableItem.invoke()
    await until(() => h.pendingChecks.some(check => check.channel === 'stable'))
    await resolveCheck(h, 'stable', '2.0.2')
    await flush()
    await answerDownload(h, '2.0.2-beta.1', 'installer-started')
    await Promise.all([manual, install])

    expect(h.confirmCalls).toEqual([{ version: '2.0.2-beta.1', channel: 'beta' }])
    expect(h.downloadCalls).toEqual([{ version: '2.0.2-beta.1', channel: 'beta' }])
    expect(h.activeDownloads).toEqual({ value: 0, max: 1 })
    expect(h.requestChannels).toEqual(['beta', 'beta', 'stable'])

    // A later manual check also cannot start another download in this generation.
    await h.lifecycle.checkNow()
    expect(h.confirmCalls).toHaveLength(1)
    expect(h.downloadCalls).toHaveLength(1)
  })

  it('aborts the active download and discards queued work on dispose without stale downloading state', async () => {
    const h = await createHarness()
    const { manual } = await beginHeldBetaDownload(h)
    const install = h.installStableItem.invoke()
    await until(() => h.pendingChecks.some(check => check.channel === 'stable'))
    await resolveCheck(h, 'stable', '2.0.2')
    await flush()
    expect(h.downloadSignals[0]?.aborted).toBe(false)
    expect(h.checkItem.label()).toContain('2.0.2-beta.1')
    expect(h.checkItem.label()).toContain('Downloading')

    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
    try {
      await h.lifecycle.dispose()
      await Promise.all([manual, install])
    } finally {
      stderr.mockRestore()
    }

    expect(h.downloadSignals[0]?.aborted).toBe(true)
    expect(h.confirmCalls).toEqual([{ version: '2.0.2-beta.1', channel: 'beta' }])
    expect(h.downloadCalls).toEqual([{ version: '2.0.2-beta.1', channel: 'beta' }])
    expect(h.activeDownloads).toEqual({ value: 0, max: 1 })
    expect(h.checkItem.label()).not.toContain('Downloading')
    expect(h.requestChannels).toEqual(['beta', 'beta', 'stable'])
  })
})
