/** Progress-aware waiting for one desktop Host start. */

export interface HostStartTiming {
  /** Elapsed time after which a slow start is reported once, without failing it. */
  readonly slowMs: number
  /** Elapsed time since the last Host activity, after the slow mark, that fails the start. */
  readonly stallMs: number
  /** Absolute upper bound for a start that keeps reporting progress but never becomes ready. */
  readonly ceilingMs: number
  /** Interval between watchdog samples. */
  readonly pollMs: number
}

/**
 * Default Host start budget.
 *
 * The Host resolves and mounts every bundled plugin from the Profile's
 * `node_modules`; a cold cache or an antivirus scan stretches that work from a
 * few seconds to almost a minute on the same machine. Judging the start by one
 * fixed wall clock therefore turns a live start into a failure. The thresholds
 * below separate "slow" (reported, still accepted) from "stalled" (failed) and
 * keep one absolute ceiling for a start that reports activity forever.
 */
export const hostStartTiming: HostStartTiming = {
  slowMs: 60_000,
  stallMs: 90_000,
  ceilingMs: 300_000,
  pollMs: 5_000,
}

export type HostStartTimeoutCode = 'HOST_START_STALLED' | 'HOST_START_CEILING'

/** A Host start that stopped making progress, or ran past the ceiling, in time. */
export class HostStartTimeoutError extends Error {
  constructor(readonly code: HostStartTimeoutCode, message: string) {
    super(message)
    this.name = 'HostStartTimeoutError'
  }
}

export interface HostStartWatchdogOptions {
  /** Override for tests; production uses {@link hostStartTiming}. */
  readonly timing?: HostStartTiming
  /** When the caller asked the Host to start; elapsed time is measured from here. */
  readonly startedAt: number
  /** Last observed Host activity: spawn, any IPC message, or either output stream. */
  readonly lastActivity: () => number
  /** Called once when the slow mark passes; the start keeps running. */
  readonly onSlow?: (info: { readonly elapsedMs: number; readonly lastActivityAgeMs: number }) => void
}

/**
 * Await a Host start and fail it only after it stops making progress.
 *
 * The losing side of the race stays observed: the watchdog may reject while the
 * Host still fails later, and that late rejection must not surface as an
 * unhandled rejection in the Electron main process.
 */
export async function awaitHostStart<T>(start: Promise<T>, options: HostStartWatchdogOptions): Promise<T> {
  void start.catch(() => {})
  const timing = options.timing ?? hostStartTiming
  let lastActivityAt = Math.max(options.startedAt, options.lastActivity())
  let slowReported = false
  let timer: ReturnType<typeof setInterval> | undefined
  try {
    return await Promise.race<T>([start, new Promise<never>((_resolve, reject) => {
      timer = setInterval(() => {
        const now = Date.now()
        const activity = Math.max(options.lastActivity(), options.startedAt)
        if (activity > lastActivityAt) lastActivityAt = activity
        const elapsed = now - options.startedAt
        const idleMs = now - lastActivityAt
        if (elapsed >= timing.ceilingMs) {
          reject(new HostStartTimeoutError('HOST_START_CEILING',
            `Host startup exceeded ${Math.round(timing.ceilingMs / 1000)}s without reaching ready`))
          return
        }
        if (!slowReported && elapsed >= timing.slowMs) {
          slowReported = true
          options.onSlow?.({ elapsedMs: elapsed, lastActivityAgeMs: idleMs })
        }
        // A start that is still mounting plugins keeps producing output; only
        // sustained silence after the slow mark means the Host is no longer
        // making progress. A fixed first-event deadline is how a live start used
        // to be killed, so the stall check owns the decision instead.
        if (elapsed >= timing.slowMs && idleMs >= timing.stallMs) {
          reject(new HostStartTimeoutError('HOST_START_STALLED',
            `Host startup stalled for ${Math.round(idleMs / 1000)}s without progress`))
        }
      }, timing.pollMs)
      timer.unref?.()
    })])
  } finally {
    clearInterval(timer)
  }
}
