/**
 * Bound a Host start by progress instead of by one wall-clock deadline.
 *
 * A start mounts the whole Profile: dependency resolution, every bundled and installed plugin,
 * the Web server, the office surface and the authentication hand-off. None of that work is
 * bounded by anything the shell controls, and the machine under it varies by an order of
 * magnitude - one user's own log has starts from 2.4s to 44.7s on the same Profile. A single
 * deadline therefore reads a slow boot as a broken one, tears down a Host that was seconds from
 * readiness, and hands a window that would have worked to the recovery assistant.
 *
 * What actually separates a broken boot from a slow one is silence. The child reports progress
 * over IPC and stdio continuously up to `ready`, so a start that stops talking for longer than
 * `stallMs` is the one worth failing, and one that keeps talking is allowed to finish. The
 * ceiling stays as a backstop for a boot that dribbles output forever.
 */

/** Thresholds for {@link awaitHostStart}; every field is a hook so a regression test can shrink it. */
export interface HostStartTiming {
  /** Elapsed time after which a start is reported as slow. It is still allowed to finish. */
  slowMs: number
  /** Silence tolerated from the child once a start is already slow. Progress resets it. */
  stallMs: number
  /** Absolute ceiling: a start that never finishes still has to end. */
  ceilingMs: number
  /** How often the deadline is re-evaluated. */
  pollIntervalMs: number
}

/**
 * Default thresholds. The slow mark is the old deadline: crossing it is now a diagnosis, not a
 * verdict, so a start that used to fail at 60s continues and leaves one `host.start.slow` record.
 */
export const hostStartTiming: HostStartTiming = {
  slowMs: 60_000,
  stallMs: 90_000,
  ceilingMs: 300_000,
  pollIntervalMs: 5_000,
}

/** Everything the watchdog needs to tell a slow start from a wedged one. */
export interface HostStartWatch {
  /** Epoch milliseconds of the last sign of life from the child. */
  lastActivity: () => number
  /** Called once when the slow mark is crossed; the start continues either way. */
  onSlow?: (elapsedMs: number) => void
  /** Timing override, for tests. */
  timing?: HostStartTiming
  /** Clock override, for tests. */
  now?: () => number
}

const seconds = (milliseconds: number): number => Math.round(milliseconds / 1000)

/** Let the watchdog keep the event loop alive only while a start is actually pending. */
const unrefTimer = (timer: ReturnType<typeof setInterval>): void => {
  const unref = (timer as unknown as { unref?: () => void }).unref
  if (typeof unref === 'function') unref.call(timer)
}

/**
 * Await a Host start, failing only on a real signal: the child's own rejection (exit, fatal IPC,
 * invalid message), silence after the start is already slow, or the absolute ceiling.
 * @param ready - The child's readiness promise.
 * @param watch - Activity source and timing.
 * @returns The same value `ready` resolves with.
 */
export function awaitHostStart<T>(ready: Promise<T>, watch: HostStartWatch): Promise<T> {
  const timing = watch.timing ?? hostStartTiming
  const now = watch.now ?? Date.now
  const startedAt = now()
  return new Promise<T>((resolve, reject) => {
    let settled = false
    let slowReported = false
    let poll: ReturnType<typeof setInterval> | undefined
    const stopPolling = (): void => {
      if (poll === undefined) return
      clearInterval(poll)
      poll = undefined
    }
    const check = (): void => {
      if (settled) return
      const elapsed = now() - startedAt
      if (!slowReported && elapsed >= timing.slowMs) {
        slowReported = true
        // Observational: a throwing reporter must not decide the start.
        try { watch.onSlow?.(elapsed) } catch { /* Reporting cannot prevent a start. */ }
      }
      if (elapsed >= timing.ceilingMs) {
        settled = true
        stopPolling()
        reject(new Error(`Host startup exceeded ${String(seconds(timing.ceilingMs))}s`))
        return
      }
      const idle = now() - watch.lastActivity()
      // Only a start that is already slow can be called wedged: a fast child may legitimately say
      // nothing between spawn and its first plugin line.
      if (elapsed >= timing.slowMs && idle >= timing.stallMs) {
        settled = true
        stopPolling()
        reject(new Error(`Host startup stalled for ${String(seconds(idle))}s without progress`))
      }
    }
    poll = setInterval(check, timing.pollIntervalMs)
    unrefTimer(poll)
    ready.then(value => {
      if (settled) return
      settled = true
      stopPolling()
      resolve(value)
    }, (error: unknown) => {
      if (settled) return
      settled = true
      stopPolling()
      reject(error instanceof Error ? error : new Error(String(error)))
    })
  })
}
