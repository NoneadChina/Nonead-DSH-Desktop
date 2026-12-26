/** Electron Node-mode child lifecycle for the shared Web application. */
// Drift-review baseline @ 262ba07b: intentionally diverged from the dsh-plugin-desktop-beta counterpart at the same repo path; review both copies before editing one.

import type { LogInput } from './log-record.ts'
import { spawn, type ChildProcess } from 'node:child_process'
import { join } from 'node:path'
import { desktopNodeEnvironment } from './node-environment.ts'
import type { DesktopNotification } from './desktop-contract.ts'
import { isDesktopNotification } from './notifications.ts'
import { DesktopParentAuthentication } from './parent-authentication.ts'

/** The Host announced startup and waits for the private credential before serving. */
interface StartingEvent {
  readonly type: 'starting'
  readonly runId?: string | undefined
}

interface ReadyEvent {
  readonly type: 'ready'
  readonly url: string
  readonly browserUrl?: string | undefined
  readonly injections?: readonly unknown[] | undefined
}

interface FatalEvent {
  readonly type: 'fatal'
  readonly message: string
  /** The Host's complete inspected error: stack, enumerable properties, cause chain. */
  readonly diagnostic?: string
}

/**
 * Host-only credentials for an embedded Platform document, mirroring
 * `PlatformSession` in dsh 0.1.7's `@deepseek-ai/dsh-deepseek-account`
 * (`packages/credentials/deepseek-account/src/index.ts:13-20`). Declared here
 * rather than imported: Next does not depend on that package, and this shape is
 * only ever reached by structural validation of a child IPC payload.
 */
export interface PlatformSession {
  readonly origin: string
  readonly token: string
  /** Optional dist query value selecting the embedded frontend deployment. */
  readonly embeddedPageDist?: string
  /** Private deployment headers for native requests; excluded from renderer bootstrap. */
  readonly requestHeaders?: Readonly<Record<string, string>>
}

interface PlatformSessionEvent {
  readonly type: 'platform-session'
  readonly session: PlatformSession | null
}

/** Platform sign-in hand-off from the Host's account watcher (src/host/platform-login.ts). */
export type DesktopPlatformLoginRequest = { readonly action: 'open'; readonly url: string } | { readonly action: 'close'; readonly focus: boolean }

type PlatformLoginEvent = { readonly type: 'platform-login' } & DesktopPlatformLoginRequest

/** Same destination rule as upstream Desktop's account backend: HTTPS, or loopback HTTP for development. */
function isPlatformLoginDestination(value: unknown): boolean {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return !url.username && !url.password
      && (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
  } catch { return false }
}

interface InjectionsEvent {
  readonly type: 'injections'
  readonly requestId: number
  readonly injections?: readonly unknown[] | undefined
  readonly error?: string
}

type DesktopHostEvent = StartingEvent | ReadyEvent | FatalEvent | PlatformSessionEvent | PlatformLoginEvent | InjectionsEvent | { type: 'logging-config'; requestId: number; error?: string } | { type: 'browser-access'; requestId: number; error?: string } | { type: 'notification'; notification: DesktopNotification } | { readonly type: 'shutdown-complete' } | { readonly type: 'desktop-action'; readonly action: 'restart' | 'terminal' } | {
  readonly type: 'update-tasks'
  readonly requestId: number
  readonly active: boolean
  readonly error?: string
}

const MAX_HOST_DIAGNOSTIC_CHARS = 64 * 1024

/**
 * Whether a value is a bare loopback URL the Desktop may own.
 * @param value - candidate from a child IPC payload.
 * @returns true only for `http(s)://127.0.0.1/`, with no credentials, query or fragment.
 */
function isOwnedHostUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && url.hostname === '127.0.0.1' && url.username === '' && url.password === ''
      && url.pathname === '/' && url.search === '' && url.hash === ''
  } catch (_invalidUrl) {
    return false
  }
}

/**
 * Whether a value is a browser login address for the owned Host.
 *
 * The kernel's token provider mints `?token=` URLs on the same loopback origin; the Desktop only
 * forwards them to the renderer and never redeems them itself, so the shape is pinned here.
 * @param value - candidate from a child IPC payload.
 * @returns true only for `http(s)://127.0.0.1/?token=<one value>`.
 */
function isOwnedBrowserUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && url.hostname === '127.0.0.1' && url.username === '' && url.password === ''
      && url.pathname === '/' && url.hash === ''
      && url.searchParams.getAll('token').length === 1 && (url.searchParams.get('token') ?? '') !== ''
      && [...url.searchParams.keys()].every(name => name === 'token')
  } catch (_invalidUrl) {
    return false
  }
}

function isDesktopHostEvent(message: unknown): message is DesktopHostEvent {
  if (typeof message !== 'object' || message === null || !('type' in message)) return false
  const candidate = message as Record<string, unknown>
  switch (candidate.type) {
    case 'starting':
      return candidate.runId === undefined || typeof candidate.runId === 'string'
    case 'shutdown-complete':
      return true
    case 'ready':
      return isOwnedHostUrl(candidate.url)
        && (candidate.browserUrl === undefined || isOwnedBrowserUrl(candidate.browserUrl))
    case 'platform-session': {
      const session = candidate.session
      if (session === null) return true
      if (typeof session !== 'object' || !('origin' in session) || !('token' in session)
        || typeof session.origin !== 'string' || typeof session.token !== 'string' || session.token.length === 0) return false
      if ('embeddedPageDist' in session && typeof session.embeddedPageDist !== 'string') return false
      if ('requestHeaders' in session && (typeof session.requestHeaders !== 'object' || session.requestHeaders === null
        || Array.isArray(session.requestHeaders)
        || Object.entries(session.requestHeaders).some(([name, value]) => typeof value !== 'string'
          || name !== name.toLowerCase() || /[\r\n]/.test(value)
          || ['authorization', 'x-dsh-auth-token', 'host', 'content-length', 'transfer-encoding', 'connection', 'content-type'].includes(name)))) return false
      try {
        const url = new URL(session.origin)
        return url.origin === session.origin && !url.username && !url.password
          && (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
      } catch { return false }
    }
    case 'platform-login':
      return (candidate.action === 'close' && typeof candidate.focus === 'boolean') || (candidate.action === 'open' && isPlatformLoginDestination(candidate.url))
    case 'fatal':
      return typeof candidate.message === 'string' && (candidate.diagnostic === undefined || typeof candidate.diagnostic === 'string')
    case 'notification':
      return isDesktopNotification(candidate.notification)
    case 'desktop-action':
      return candidate.action === 'restart' || candidate.action === 'terminal'
    case 'update-tasks':
      return Number.isSafeInteger(candidate.requestId) && typeof candidate.active === 'boolean'
        && (candidate.error === undefined || typeof candidate.error === 'string')
    case 'logging-config':
    case 'browser-access':
      return Number.isSafeInteger(candidate.requestId) && (candidate.error === undefined || typeof candidate.error === 'string')
    case 'injections':
      return Number.isSafeInteger(candidate.requestId) && (candidate.error === undefined || typeof candidate.error === 'string')
        && (candidate.injections === undefined || Array.isArray(candidate.injections))
    default:
      return false
  }
}

async function exitsWithin(exit: Promise<void>, milliseconds: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => { resolve(false) }, milliseconds)
    timer.unref()
  })
  try {
    return await Promise.race([exit.then(() => true), timeout])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/** Host readiness plus the parent-owned credential used only by the main process. */
export interface DesktopHostReady {
  readonly url: string
  /** Loopback login address carrying the kernel-issued browser token, when the profile mints one. */
  readonly browserUrl?: string | undefined
  readonly injections?: readonly unknown[] | undefined
  /** Cookie header for the owned Host; synthesized locally and never received from the renderer. */
  readonly authenticationCookie: string
}

/** The child has exited, but task teardown did not finish successfully. */
export class DesktopHostUncleanExitError extends Error {}

/**
 * A Host failure reported over IPC before the process exited. `message` is what
 * the Host chose to show; `diagnostic` is its complete inspected error, kept
 * separately so a crash report can print it verbatim instead of a string escaped
 * inside another error's properties.
 */
export class DesktopHostFatalError extends Error {
  readonly #diagnostic: string | undefined

  /**
   * @param message - The Host's failure message.
   * @param diagnostic - The Host's inspected error, when the Host supplied one.
   */
  constructor(message: string, diagnostic: string | undefined) {
    super(message)
    this.#diagnostic = diagnostic
  }

  /** The Host's inspected error; a getter so `util.inspect` of this error does not repeat it as an escaped property. */
  get diagnostic(): string | undefined { return this.#diagnostic }
}

/** Callbacks the Desktop shell receives from a running Host child process. */
export interface DesktopHostProcessCallbacks {
  /** Receives the first unexpected child failure, including after readiness. */
  readonly onFailure?: (error: Error) => void
  /** The Host announced a restart request (`desktop-action` `restart`). */
  readonly onRestart?: () => void
  /** A Host notification reached the shell for display. */
  readonly onNotification?: (notification: DesktopNotification) => void
  /** Raw stdout/stderr chunk with its stream name and the child pid. */
  readonly onLog?: (chunk: string, stream?: string, pid?: number) => void
  /** The Host announced a terminal request (`desktop-action` `terminal`). */
  readonly onTerminal?: () => void
  /** Private credential updates for embedded Platform views; `null` clears the session. */
  readonly onPlatformSession?: (session: PlatformSession | null) => void
  /** Opens a sign-in attempt's authorization page, or settles an ended attempt. */
  readonly onPlatformLogin?: (request: DesktopPlatformLoginRequest) => void
  /** Every Host log record, for the diagnostics stream. */
  readonly onDiagnostic?: (input: LogInput) => void
}

/**
 * Options-object form of {@link DesktopHostProcess}'s constructor. New callers should prefer it:
 * every field is named, and skipped ones need no positional `undefined` placeholders. The
 * positional constructor form is kept for existing callers; its parameters mirror these fields
 * one to one.
 */
export interface DesktopHostProcessOptions {
  /** Absolute Electron executable in Node mode. */
  readonly node: string
  /** Immutable packages carried by the current application. */
  readonly runtimeDir: string
  /** Desktop plugin profile and child working directory. */
  readonly projectDir: string
  /** Optional loopback inspector port for workspace development. */
  readonly inspectPort?: number
  /** Environment inherited by the Host and its plugin subprocesses; defaults to `process.env`. */
  readonly environment?: NodeJS.ProcessEnv
  /** Optional bundled dependency payload; when supplied, missing sibling `office-skills` resources fail Host startup. */
  readonly primaryRuntime?: string
  /** Bundled pnpm entry and Node launcher directory, scoped to package operations. */
  readonly packageManager?: { readonly pnpm: string; readonly nodeBin: string }
  /** Alternate Host entry; defaults to the `dsh-desktop-host` package inside `runtimeDir`. */
  readonly hostEntry?: string
  /** Lifecycle callbacks, matched by name instead of position. */
  readonly callbacks?: DesktopHostProcessCallbacks
  /**
   * Renderer credential handed to the child as one line on its private stdin pipe.
   * It deliberately does not travel in `environment`: a same-user process can read a
   * child's environment and then impersonate the renderer.
   */
  readonly credential?: string
}

/** One Web backend running under the Electron executable in Node mode. */
export class DesktopHostProcess {
  readonly #authentication = new DesktopParentAuthentication()
  private runId: string | undefined
  private child: ChildProcess | undefined
  private readyResolve!: (ready: DesktopHostReady) => void
  private readyReject!: (error: Error) => void
  private readonly readyPromise = new Promise<DesktopHostReady>((resolve, reject) => {
    this.readyResolve = resolve
    this.readyReject = reject
  })
  private exitPromise: Promise<void> | undefined
  private stderr = ''
  private failureReported = false
  private stopping = false
  private shutdownCompleted = false
  /**
   * Epoch milliseconds of the last sign of life from the child. A start is not judged by how long
   * it has been running but by whether it is still talking (see `awaitHostStart`).
   */
  private activityAt = Date.now()
  private nextControlId = 1
  private readonly taskQueries = new Map<number, { resolve: (active: boolean) => void; reject: (error: Error) => void }>()
  private readonly accessRequests = new Map<number, { resolve: () => void; reject: (error: Error) => void }>()
  private readonly loggingRequests = new Map<number, { resolve: () => void; reject: (error: Error) => void }>()
  private readonly injectionRequests = new Map<number, { resolve: (injections: readonly unknown[]) => void; reject: (error: Error) => void }>()

  /** Normalized constructor inputs; every field is documented on {@link DesktopHostProcessOptions}. */
  private readonly node: string
  private readonly runtimeDir: string
  private readonly projectDir: string
  private readonly inspectPort: number | undefined
  private readonly environment: NodeJS.ProcessEnv
  private readonly onFailure: ((error: Error) => void) | undefined
  private readonly primaryRuntime: string | undefined
  private readonly packageManager: { readonly pnpm: string; readonly nodeBin: string } | undefined
  private readonly hostEntry: string | undefined
  private readonly onRestart: (() => void) | undefined
  private readonly onNotification: ((notification: DesktopNotification) => void) | undefined
  private readonly onLog: ((chunk: string, stream?: string, pid?: number) => void) | undefined
  private readonly onTerminal: (() => void) | undefined
  private readonly onPlatformSession: ((session: PlatformSession | null) => void) | undefined
  private readonly onPlatformLogin: ((request: DesktopPlatformLoginRequest) => void) | undefined
  private readonly onDiagnostic: ((input: LogInput) => void) | undefined
  private readonly rendererCredential: string | undefined

  /** Options-object form; see {@link DesktopHostProcessOptions} for the field documentation. */
  constructor(options: DesktopHostProcessOptions)
  /**
   * Positional form kept for existing callers. Its parameters mirror
   * {@link DesktopHostProcessOptions} one to one, in the order `node`, `runtimeDir`,
   * `projectDir`, `inspectPort`, `environment`, `onFailure`, `primaryRuntime`,
   * `packageManager`, `hostEntry`, `onRestart`, `onNotification`, `onLog`, `onTerminal`,
   * `onPlatformSession`, `onPlatformLogin`, `onDiagnostic`, `credential`.
   */
  constructor(
    node: string,
    runtimeDir: string,
    projectDir: string,
    inspectPort?: number,
    environment?: NodeJS.ProcessEnv,
    onFailure?: (error: Error) => void,
    primaryRuntime?: string,
    packageManager?: { readonly pnpm: string; readonly nodeBin: string },
    hostEntry?: string,
    onRestart?: () => void,
    onNotification?: (notification: DesktopNotification) => void,
    onLog?: (chunk: string, stream?: string, pid?: number) => void,
    onTerminal?: () => void,
    onPlatformSession?: (session: PlatformSession | null) => void,
    onPlatformLogin?: (request: DesktopPlatformLoginRequest) => void,
    onDiagnostic?: (input: LogInput) => void,
    rendererCredential?: string,
  )
  constructor(
    first: DesktopHostProcessOptions | string,
    runtimeDir?: string,
    projectDir?: string,
    inspectPort?: number,
    environment?: NodeJS.ProcessEnv,
    onFailure?: (error: Error) => void,
    primaryRuntime?: string,
    packageManager?: { readonly pnpm: string; readonly nodeBin: string },
    hostEntry?: string,
    onRestart?: () => void,
    onNotification?: (notification: DesktopNotification) => void,
    onLog?: (chunk: string, stream?: string, pid?: number) => void,
    onTerminal?: () => void,
    onPlatformSession?: (session: PlatformSession | null) => void,
    onPlatformLogin?: (request: DesktopPlatformLoginRequest) => void,
    onDiagnostic?: (input: LogInput) => void,
    credential?: string,
  ) {
    const options: DesktopHostProcessOptions = typeof first === 'string'
      ? { node: first, runtimeDir: runtimeDir ?? '', projectDir: projectDir ?? '', inspectPort, environment,
          primaryRuntime, packageManager, hostEntry, credential,
          callbacks: { onFailure, onRestart, onNotification, onLog, onTerminal, onPlatformSession, onPlatformLogin, onDiagnostic } }
      : first
    this.node = options.node
    this.runtimeDir = options.runtimeDir
    this.projectDir = options.projectDir
    this.inspectPort = options.inspectPort
    this.environment = options.environment ?? process.env
    this.onFailure = options.callbacks?.onFailure
    this.primaryRuntime = options.primaryRuntime
    this.packageManager = options.packageManager
    this.hostEntry = options.hostEntry
    this.onRestart = options.callbacks?.onRestart
    this.onNotification = options.callbacks?.onNotification
    this.onLog = options.callbacks?.onLog
    this.onTerminal = options.callbacks?.onTerminal
    this.onPlatformSession = options.callbacks?.onPlatformSession
    this.onPlatformLogin = options.callbacks?.onPlatformLogin
    this.onDiagnostic = options.callbacks?.onDiagnostic
    this.rendererCredential = options.credential
  }

  /**
   * Start this child once and await its Web application URL.
   * @returns Ready facts supplied by the child after application startup.
   */
  async start(): Promise<DesktopHostReady> {
    if (this.child !== undefined) return this.readyPromise
    const entry = this.hostEntry ?? join(this.runtimeDir, 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'index.js')
    const child = spawn(this.node, [
      '--expose-internals',
      ...(this.inspectPort === undefined ? [] : [`--inspect=127.0.0.1:${String(this.inspectPort)}`]),
      entry,
      this.runtimeDir,
      this.projectDir,
      this.primaryRuntime ?? join(this.runtimeDir, '..', 'runtime', 'primary-runtime'),
      ...this.packageManager === undefined ? [] : [this.packageManager.pnpm, this.packageManager.nodeBin],
    ], {
      cwd: this.projectDir,
      env: desktopNodeEnvironment(this.node, undefined, this.environment),
      // stdin is the private credential pipe; it stays closed when there is nothing to hand over.
      stdio: [this.rendererCredential === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe', 'ipc'],
    })
    this.child = child
    this.handOverCredential(child)
    this.activityAt = Date.now()
    this.diagnostic({ source: 'host.process', event: 'spawn', pid: child.pid })
    child.stderr?.setEncoding('utf8')
    child.stderr?.on('data', (chunk: string) => {
      this.activityAt = Date.now()
      this.stderr = (this.stderr + chunk).slice(-MAX_HOST_DIAGNOSTIC_CHARS)
      this.onLog?.(chunk, 'stderr', child.pid)
    })
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => { this.activityAt = Date.now(); this.onLog?.(chunk, 'stdout', child.pid) })
    child.stdout?.pipe(process.stdout)
    child.on('message', (message: unknown) => {
      this.activityAt = Date.now()
      if (!isDesktopHostEvent(message)) {
        this.fail(new Error('dsh desktop host sent an invalid IPC event'))
        child.kill('SIGTERM')
        return
      }
      this.diagnostic({ source: 'host.ipc', event: 'received', developer: true, pid: child.pid, fields: { type: message.type, ...('requestId' in message ? { requestId: message.requestId } : {}) } })
      if (message.type === 'starting') {
        // The Host waits for this private credential before it publishes readiness.
        if (this.runId === undefined && !this.failureReported && !this.stopping) {
          this.runId = message.runId
          void this.#authentication.deliver(child).catch((error: unknown) => {
            this.fail(error instanceof Error ? error : new Error(String(error)))
            child.kill('SIGTERM')
          })
        }
      }
      else if (message.type === 'ready') {
        void this.#authentication.readyCookie().then((authenticationCookie) => {
          if (this.failureReported || this.stopping) return
          this.readyResolve({ url: message.url, browserUrl: message.browserUrl, injections: message.injections, authenticationCookie })
        }, (error: unknown) => {
          this.fail(error instanceof Error ? error : new Error(String(error)))
          child.kill('SIGTERM')
        })
      }
      else if (message.type === 'platform-session') this.onPlatformSession?.(message.session)
      else if (message.type === 'platform-login') {
        if (!this.stopping && !this.failureReported) {
          this.onPlatformLogin?.(message.action === 'open' ? { action: 'open', url: message.url } : { action: 'close', focus: message.focus })
        }
      }
      else if (message.type === 'shutdown-complete') {
        if (this.stopping) this.shutdownCompleted = true
        else this.fail(new Error('dsh desktop host acknowledged an unrequested shutdown'))
      }
      else if (message.type === 'fatal') this.fail(new DesktopHostFatalError(message.message, message.diagnostic))
      else if (message.type === 'notification') {
        if (!this.stopping && !this.failureReported) this.onNotification?.(message.notification)
      }
      else if (message.type === 'desktop-action') {
        if (!this.stopping && !this.failureReported) {
          if (message.action === 'restart') this.onRestart?.()
          else this.onTerminal?.()
        }
      }
      else if (message.type === 'logging-config') {
        const request = this.loggingRequests.get(message.requestId)
        if (message.error === undefined) request?.resolve()
        else request?.reject(new Error(message.error))
      }
      else if (message.type === 'browser-access') {
        const request = this.accessRequests.get(message.requestId)
        if (message.error === undefined) request?.resolve()
        else request?.reject(new Error(message.error))
      }
      else if (message.type === 'injections') {
        const request = this.injectionRequests.get(message.requestId)
        if (message.error === undefined && message.injections !== undefined) request?.resolve(message.injections)
        else request?.reject(new Error(message.error ?? 'Next Host omitted Web boot injections'))
      }
      else {
        const query = this.taskQueries.get(message.requestId)
        if (message.error === undefined) query?.resolve(message.active)
        else query?.reject(new Error(message.error))
      }
    })
    child.once('error', (error) => { this.fail(error) })
    this.exitPromise = new Promise<void>((resolve) => {
      child.once('close', (code, signal) => {
        this.diagnostic({ source: 'host.process', event: 'exit', pid: child.pid, level: this.stopping && code === 0 ? 'info' : 'error', fields: { exitCode: code, signal, expected: this.stopping, acknowledged: this.shutdownCompleted } })
        const suffix = this.stderr.trim() === '' ? '' : `: ${this.stderr.trim()}`
        if (code !== 0 && code !== null) this.fail(new Error(`dsh desktop host exited with ${String(code)}${suffix}`))
        else this.fail(new Error(`dsh desktop host stopped${suffix}`))
        resolve()
      })
    })
    return this.readyPromise
  }

  /**
   * Last sign of life from the child, in epoch milliseconds: spawn, an IPC message, or a line on
   * either stream. A starting child reports progress continuously, so this distinguishes a slow
   * Profile mount from a wedged one without guessing from elapsed time.
   */
  lastActivity(): number { return this.activityAt }

  private diagnostic(input: LogInput): void { try { this.onDiagnostic?.(input) } catch { /* Observational only. */ } }

  /**
   * Write the renderer credential to the child's private stdin pipe and close it.
   *
   * The pipe is not readable by other processes and never appears in the child's
   * environment, so the credential cannot be lifted from `/proc/<pid>/environ`, a crash
   * dump or the Windows PEB. The 43-byte line fits the pipe buffer, so `end` never blocks
   * on the child's boot progress; a child that already exited reports EPIPE, which is
   * ignored because the exit path reports the real failure.
   */
  private handOverCredential(child: ChildProcess): void {
    const credential = this.rendererCredential
    if (credential === undefined) return
    const stdin = child.stdin
    if (stdin === null) { this.fail(new Error('Next Host credential pipe is unavailable')); return }
    stdin.on('error', () => { /* A child that exited early is reported by the exit path. */ })
    stdin.end(`${credential}\n`)
  }

  private controlOperation(type: string, requestId: number): (error?: unknown) => void {
    const started = Date.now()
    const pid = this.child?.pid
    const operationId = `host-${pid ?? 0}-control-${requestId}`
    this.diagnostic({ source: 'host.ipc', event: 'control.start', operationId, pid, developer: true, fields: { type, requestId } })
    let finished = false
    return error => {
      if (finished) return
      finished = true
      this.diagnostic({ source: 'host.ipc', event: error === undefined ? 'control.complete' : 'control.failed', operationId, pid,
        developer: error === undefined, level: error === undefined ? 'info' : 'error', error, fields: { type, requestId, durationMs: Date.now() - started } })
    }
  }

  async setLogging(value: { developerLogging: boolean; logLevel: string }): Promise<void> {
    const child = this.child
    if (!child?.connected || this.stopping || this.failureReported) throw new Error('Next Host is unavailable')
    const requestId = this.nextControlId++
    const end = this.controlOperation('logging-config', requestId)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await new Promise<void>((resolve, reject) => {
        this.loggingRequests.set(requestId, { resolve, reject })
        timer = setTimeout(() => reject(new Error('Host logging configuration timed out')), 10_000)
        child.send({ type: 'logging-config', requestId, ...value }, error => { if (error) reject(error) })
      }).catch(error => { end(error); throw error })
    } finally { end(); clearTimeout(timer); this.loggingRequests.delete(requestId) }
  }

  /** Acknowledge the live request gate before publishing browser access as enabled. */
  async setBrowserAccess(enabled: boolean): Promise<void> {
    const child = this.child
    if (!child?.connected || this.stopping || this.failureReported) throw new Error('Next Host is unavailable')
    const requestId = this.nextControlId++
    const end = this.controlOperation('browser-access', requestId)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await new Promise<void>((resolve, reject) => {
        this.accessRequests.set(requestId, { resolve, reject })
        timer = setTimeout(() => reject(new Error('Browser access change timed out')), 5_000)
        child.send({ type: 'browser-access', requestId, enabled }, error => { if (error) reject(error) })
      }).catch(error => { end(error); throw error })
    } finally { end(); clearTimeout(timer); this.accessRequests.delete(requestId) }
  }

  /**
   * Re-read the Web boot table from the running application.
   * @returns The injection rows the Web server publishes right now. dsh 0.1.7 addresses the boot
   * graph by bundle revision, and registering a plugin republishes it, so a document that reloads
   * has to boot from the current table rather than the one captured at startup.
   */
  async collectInjections(): Promise<readonly unknown[]> {
    const child = this.child
    if (!child?.connected || this.stopping || this.failureReported) throw new Error('Next Host is unavailable')
    const requestId = this.nextControlId++
    const end = this.controlOperation('injections', requestId)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await new Promise<readonly unknown[]>((resolve, reject) => {
        this.injectionRequests.set(requestId, { resolve, reject })
        timer = setTimeout(() => { reject(new Error('Web boot injection collection timed out')) }, 10_000)
        child.send({ type: 'injections', requestId }, error => { if (error !== null) reject(error) })
      }).catch(error => { end(error); throw error })
    } finally { end(); clearTimeout(timer); this.injectionRequests.delete(requestId) }
  }

  /**
   * Inspect active work or lock request admission for update handoff.
   * @param action - Read-only inspection, admission lock, or recovery unlock.
   * @returns Whether live tasks would be affected. Locking drains admitted API requests before inspecting tasks;
   * an unanswered drain fails at the control-request deadline without authorizing installation.
   */
  async updateTasks(action: 'inspect' | 'lock' | 'unlock'): Promise<boolean> {
    const child = this.child
    if (child === undefined || !child.connected || this.failureReported || this.stopping) {
      throw new Error('desktop update: Host is unavailable')
    }
    const requestId = this.nextControlId++
    const end = this.controlOperation('update-tasks', requestId)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await new Promise<boolean>((resolve, reject) => {
        this.taskQueries.set(requestId, { resolve, reject })
        timer = setTimeout(() => { reject(new Error('desktop update: task inspection timed out')) }, 10_000)
        child.send({ type: 'update-tasks', requestId, action }, (error) => { if (error !== null) reject(error) })
      }).catch(error => { end(error); throw error })
    } finally { end();
      clearTimeout(timer)
      this.taskQueries.delete(requestId)
    }
  }

  /**
   * Request teardown and await child exit, escalating termination when needed.
   * @param requireGraceful - Reject update handoff after forced termination or unsuccessful child exit.
   * @returns Completion of owned process teardown. DesktopHostUncleanExitError confirms exit but refuses installation;
   * other failures do not confirm exit.
   */
  async stop(requireGraceful = false): Promise<void> {
    const child = this.child
    if (child === undefined) return
    this.stopping = true
    this.diagnostic({ source: 'host.process', event: 'shutdown.request', pid: child.pid })
    this.onPlatformSession?.(null)
    if (child.connected) child.send({ type: 'shutdown' }, (error) => { if (error !== null) this.fail(error) })
    const exited = this.exitPromise ?? Promise.resolve()
    const graceful = await exitsWithin(exited, 10_000)
    if (!graceful) { this.diagnostic({ source: 'host.process', event: 'shutdown.escalate', level: 'warn', pid: child.pid, fields: { signal: 'SIGTERM' } }); child.kill('SIGTERM') }
    if (!await exitsWithin(exited, 5_000)) {
      this.diagnostic({ source: 'host.process', event: 'shutdown.escalate', level: 'warn', pid: child.pid, fields: { signal: 'SIGKILL' } })
      // On Windows child.kill() terminates only the Host root; its plugin/tool subprocesses keep
      // running and can retain Profile files or ports. taskkill /T /F owns the whole tree.
      if (process.platform === 'win32' && child.pid !== undefined) {
        await new Promise<void>(resolve => {
          let done = false
          const finish = (): void => { if (!done) { done = true; resolve() } }
          const killer = spawn('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' })
          killer.once('error', () => { try { child.kill('SIGKILL') } catch { /* It already exited. */ } finish() })
          killer.once('exit', finish)
        })
      } else child.kill('SIGKILL')
      if (!await exitsWithin(exited, 5_000)) {
        throw new Error('dsh desktop host did not exit after SIGKILL')
      }
    }
    this.child = undefined
    if (requireGraceful && (!graceful || child.exitCode !== 0 || !this.shutdownCompleted)) {
      // This diagnostic reaches expandable UI; arbitrary plugin stderr can contain credentials.
      throw new DesktopHostUncleanExitError(`desktop update: Host did not complete graceful task teardown (exit ${String(child.exitCode)}, signal ${String(child.signalCode)}, shutdown acknowledged ${String(this.shutdownCompleted)}, graceful deadline exceeded ${String(!graceful)})`)
    }
  }

  private fail(error: Error): void {
    this.onPlatformSession?.(null)
    this.readyReject(error)
    for (const query of this.taskQueries.values()) query.reject(error)
    this.taskQueries.clear()
    for (const request of this.accessRequests.values()) request.reject(error)
    this.accessRequests.clear()
    for (const request of this.loggingRequests.values()) request.reject(error)
    this.loggingRequests.clear()
    for (const request of this.injectionRequests.values()) request.reject(error)
    this.injectionRequests.clear()
    if (!this.failureReported && !this.stopping) {
      this.failureReported = true
      try { this.onFailure?.(error) } catch (listenerError) {
        console.error('desktop host failure listener failed', listenerError)
      }
    }
  }
}
