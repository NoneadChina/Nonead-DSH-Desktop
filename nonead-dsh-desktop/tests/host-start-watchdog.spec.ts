import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { awaitHostStart, HostStartTimeoutError, type HostStartTiming } from '../src/host-start-watchdog.ts'

const START = 1_700_000_000_000

function timing(overrides: Partial<HostStartTiming> = {}): HostStartTiming {
  return { slowMs: 60_000, stallMs: 90_000, ceilingMs: 300_000, pollMs: 1_000, ...overrides }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('awaitHostStart', () => {
  it('accepts a slow start that keeps reporting progress and reports slowness once', async () => {
    const state = { at: START }
    let resolveStart!: (value: 'ready') => void
    const start = new Promise<'ready'>(resolve => { resolveStart = resolve })
    const onSlow = vi.fn()
    const pending = awaitHostStart(start, { timing: timing(), startedAt: START, lastActivity: () => state.at, onSlow })

    for (let elapsed = 20_000; elapsed <= 120_000; elapsed += 20_000) {
      await vi.advanceTimersByTimeAsync(20_000)
      state.at = START + elapsed
    }

    expect(onSlow).toHaveBeenCalledTimes(1)
    expect(onSlow.mock.calls[0]?.[0]).toMatchObject({ elapsedMs: 60_000 })
    resolveStart('ready')
    await expect(pending).resolves.toBe('ready')
  })

  it('fails a start that goes silent after the slow mark', async () => {
    const state = { at: START }
    const settled = awaitHostStart(new Promise<void>(() => {}),
      { timing: timing(), startedAt: START, lastActivity: () => state.at })
      .then(() => undefined, (reason: unknown) => reason)

    await vi.advanceTimersByTimeAsync(150_000)
    const error = await settled
    expect(error).toBeInstanceOf(HostStartTimeoutError)
    expect(error).toMatchObject({ code: 'HOST_START_STALLED' })
    expect((error as Error).message).toBe('Host startup stalled for 90s without progress')
  })

  it('fails a start that never becomes ready after the ceiling even while alive', async () => {
    const settled = awaitHostStart(new Promise<void>(() => {}),
      { timing: timing(), startedAt: START, lastActivity: () => Date.now() })
      .then(() => undefined, (reason: unknown) => reason)

    await vi.advanceTimersByTimeAsync(300_000)
    const error = await settled
    expect(error).toMatchObject({ code: 'HOST_START_CEILING' })
    expect((error as Error).message).toBe('Host startup exceeded 300s without reaching ready')
  })

  it('passes a Host failure through instead of waiting for a timeout', async () => {
    const failure = new Error('dsh desktop host exited with 1')
    const pending = awaitHostStart(Promise.reject(failure), { timing: timing(), startedAt: START, lastActivity: () => START })

    await expect(pending).rejects.toBe(failure)
    await vi.advanceTimersByTimeAsync(400_000)
  })

  it('keeps a late Host rejection from becoming an unhandled rejection', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown): void => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)
    try {
      let rejectStart!: (error: Error) => void
      const start = new Promise<void>((_resolve, reject) => { rejectStart = reject })
      const pending = awaitHostStart(start, { timing: timing(), startedAt: START, lastActivity: () => START })
      const settled = pending.then(() => undefined, (reason: unknown) => reason)

      await vi.advanceTimersByTimeAsync(90_000)
      expect(await settled).toMatchObject({ code: 'HOST_START_STALLED' })
      rejectStart(new Error('dsh desktop host exited with 1'))
      await vi.advanceTimersByTimeAsync(0)
      await new Promise(resolve => { process.nextTick(resolve) })
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('accepts readiness observed at the slow boundary', async () => {
    const state = { at: START }
    let resolveStart!: (value: 'ready') => void
    const start = new Promise<'ready'>(resolve => { resolveStart = resolve })
    const onSlow = vi.fn()
    const pending = awaitHostStart(start,
      { timing: timing({ pollMs: 5_000 }), startedAt: START, lastActivity: () => state.at, onSlow })

    await vi.advanceTimersByTimeAsync(60_000)
    state.at = START + 60_000
    resolveStart('ready')
    await expect(pending).resolves.toBe('ready')
    expect(onSlow).toHaveBeenCalledTimes(1)
  })
})
