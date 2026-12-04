import { afterEach, expect, it, vi } from 'vitest'
import { awaitHostStart, type HostStartTiming } from '../src/host-start-watchdog.ts'

/**
 * The old code rejected a Host start at 60s flat. Mounting a Profile has no upper bound - one
 * user's log has the same Profile starting in 2.4s and in 44.7s - so these cases pin the rule that
 * replaced it: a start is failed for going silent, not for being slow.
 */

const timing = (overrides: Partial<HostStartTiming> = {}): HostStartTiming =>
  ({ slowMs: 1_000, stallMs: 500, ceilingMs: 10_000, pollIntervalMs: 100, ...overrides })

afterEach(() => { vi.useRealTimers() })

it('lets a slow start finish while the child keeps reporting progress', async () => {
  vi.useFakeTimers()
  let activity = Date.now()
  const progress = setInterval(() => { activity = Date.now() }, 200)
  const ready = new Promise<string>(resolve => { setTimeout(() => resolve('http://127.0.0.1:3968'), 3_000) })
  const onSlow = vi.fn()
  const start = awaitHostStart(ready, { lastActivity: () => activity, onSlow, timing: timing() })
  await vi.advanceTimersByTimeAsync(3_000)
  await expect(start).resolves.toBe('http://127.0.0.1:3968')
  // Past the slow mark it is a diagnosis only: recorded once, and the start still completed.
  expect(onSlow).toHaveBeenCalledTimes(1)
  expect(onSlow.mock.calls[0]?.[0] ?? 0).toBeGreaterThanOrEqual(1_000)
  clearInterval(progress)
})

it('fails a start that goes silent once it is already slow', async () => {
  vi.useFakeTimers()
  const activity = Date.now()
  const start = awaitHostStart(new Promise<string>(() => {}), { lastActivity: () => activity, timing: timing() })
  const rejected = expect(start).rejects.toThrow('Host startup stalled for 1s without progress')
  await vi.advanceTimersByTimeAsync(2_000)
  await rejected
})

it('fails a start that never ends even while it keeps talking', async () => {
  vi.useFakeTimers()
  let activity = Date.now()
  const progress = setInterval(() => { activity = Date.now() }, 100)
  const start = awaitHostStart(new Promise<string>(() => {}),
    { lastActivity: () => activity, timing: timing({ ceilingMs: 2_000, stallMs: 10_000 }) })
  const rejected = expect(start).rejects.toThrow('Host startup exceeded 2s')
  await vi.advanceTimersByTimeAsync(2_100)
  await rejected
  clearInterval(progress)
})

it('reports the child failure immediately instead of waiting for a deadline', async () => {
  const start = awaitHostStart(Promise.reject(new Error('dsh desktop host exited with 1')),
    { lastActivity: () => Date.now(), timing: timing() })
  await expect(start).rejects.toThrow('dsh desktop host exited with 1')
})

it('resolves without the slow record when the child is ready before the mark', async () => {
  const onSlow = vi.fn()
  const start = awaitHostStart(Promise.resolve('http://127.0.0.1:3968'),
    { lastActivity: () => Date.now(), onSlow, timing: timing() })
  await expect(start).resolves.toBe('http://127.0.0.1:3968')
  expect(onSlow).not.toHaveBeenCalled()
})
