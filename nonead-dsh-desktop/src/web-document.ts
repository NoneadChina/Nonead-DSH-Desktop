/** Local Web document and authenticated HTTP forwarding for the application window. */
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import type { OnBeforeSendHeadersListenerDetails, WebContents } from 'electron'
import { NATIVE_ACCESS_HEADER } from './desktop-contract.ts'

const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon',
}
/**
 * Pre-Cordis globals injected into the application index.
 *
 * `__DSH_FILE_UPLOAD__` is the file-upload plugin's documented page-owned carrier. Without it the
 * plugin posts Blob and stream bodies from a blob-URL dedicated Worker, and Electron never shows
 * Worker requests on a custom protocol to `webRequest` (verified on Electron 44.0.0): they cannot
 * carry the native renderer marker, and the protocol handler cannot tell an owned Worker from one
 * started by another window or a foreign frame. Every non-image attachment therefore received the
 * gate's 403. The page's own `fetch` runs in the owned main frame, which the gate already marks.
 * The carrier reports no byte progress; uploads go to the loopback Host, so the card only skips
 * its intermediate progress.
 */
export const APP_BOOT_SCRIPT = '<script>globalThis.__DSH_BOOT_READY__ = Promise.withResolvers();'
  + 'globalThis.__DSH_FILE_UPLOAD__ = { fetch: (input, init) => fetch(input, init) }</script>'
/**
 * Report an uncaught boot failure to the native shell.
 *
 * A module that fails while its graph is still being evaluated never reaches the official boot
 * screen, so the renderer stays on the last painted frame with no log line anywhere: Electron does
 * not forward uncaught exceptions to the main process. This listener is the earliest code in the
 * document, so every failure before the application mounts reaches the Desktop diagnostics.
 * Failures after the mount belong to the client's own watcher and are ignored here.
 */
export const BOOT_ERROR_SCRIPT = `<script>(() => {
  const mounted = () => {
    const root = document.getElementById('root')
    if (root === null) return false
    for (const child of root.children) if (!child.hasAttribute('data-dsh-boot')) return true
    return false
  }
  const report = (value) => {
    if (mounted()) return
    const message = String(value).slice(0, 4096)
    try { globalThis.dshDesktopBoot?.failed?.(message) } catch (error) { console.error('[dsh-boot] report failed', error) }
    try { console.error('[dsh-boot] ' + message) } catch {}
  }
  addEventListener('error', (event) => {
    if (event.error == null) return
    report(event.error.stack || event.error.message || event.message)
  })
  addEventListener('unhandledrejection', (event) => {
    if (event.reason == null) return
    report(event.reason.stack || event.reason.message || String(event.reason))
  })
})()</script>`
// Cover both the empty document and the official boot page; normal UI keeps its own palette.
// The splash is painted markup rather than a client component: it must exist before any module
// (including the client's own boot screen) has been evaluated.
const LOADING_STYLE = `<style id="nonead-dsh-desktop-loading-style">
html:has(#root:empty), html:has([data-dsh-boot]) { color-scheme: dark; background: #0f1115 !important; }
body:has(#root:empty), body:has([data-dsh-boot]) { background: #0f1115 !important; }
[data-dsh-boot] {
  background: #0f1115 !important;
  --dsw-alias-bg-base: #0f1115;
  --dsw-alias-label-primary: #f9fafb;
  --dsw-alias-label-secondary: #cfd3d6;
  --dsw-alias-label-tertiary: #adb2b8;
  --dsw-alias-border-l2: rgb(255 255 255 / 12%);
  --dsw-alias-brand-primary: #f9fafb;
}
#dsh-boot-splash {
  position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center;
  background: #0f1115; color: #f9fafb; pointer-events: none;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif;
  transition: opacity 160ms ease, visibility 160ms ease;
}
#dsh-boot-splash .dsh-boot-splash-card { display: grid; justify-items: center; gap: 16px; }
#dsh-boot-splash .dsh-boot-splash-wordmark { font-size: 12px; font-weight: 600; letter-spacing: .34em; color: #f9fafb; }
#dsh-boot-splash .dsh-boot-splash-wordmark span { font-weight: 400; color: #8a919c; }
#dsh-boot-splash .dsh-boot-splash-status { font-size: 13px; color: #adb2b8; letter-spacing: .04em; }
#dsh-boot-splash .dsh-boot-splash-track { width: 148px; height: 3px; border-radius: 999px; overflow: hidden; background: #1c2029; }
#dsh-boot-splash .dsh-boot-splash-track span {
  display: block; width: 34%; height: 100%; border-radius: inherit;
  background: linear-gradient(90deg, #4d6bfe, #8aa4ff); animation: dsh-boot-sweep 1.15s ease-in-out infinite;
}
@keyframes dsh-boot-sweep { 0% { transform: translateX(-120%); } 100% { transform: translateX(320%); } }
html:has(#root > *) #dsh-boot-splash, html:has([data-dsh-boot]) #dsh-boot-splash { opacity: 0; visibility: hidden; }
@media (prefers-reduced-motion: reduce) { #dsh-boot-splash .dsh-boot-splash-track span { animation: none; width: 46%; } }
</style>`
/** Comment sentinels around the pre-paint splash, so packaging checks can strip it. */
export const SPLASH_SENTINEL_OPEN = '<!--nonead-dsh-desktop-splash-->'
export const SPLASH_SENTINEL_CLOSE = '<!--/nonead-dsh-desktop-splash-->'

/**
 * First paint while no client module has run; removed from view by the selectors above.
 *
 * The Host can take many seconds to start, and the window paints this frame long before any
 * script runs, so the copy follows the interface language instead of assuming Chinese.
 * @param locale - Interface locale tag; Chinese locales get Chinese copy.
 * @returns A self-contained splash element wrapped in strip sentinels.
 */
export function bootSplash(locale: string): string {
  const hint = locale.toLowerCase().startsWith('zh') ? '正在启动…' : 'Starting…'
  return SPLASH_SENTINEL_OPEN
    + '<div id="dsh-boot-splash" aria-hidden="true"><div class="dsh-boot-splash-card">'
    + '<div class="dsh-boot-splash-wordmark">NONEAD <span>DEEPSEEK HARNESS</span></div>'
    + `<div class="dsh-boot-splash-status">${hint}</div>`
    + '<div class="dsh-boot-splash-track"><span></span></div>'
    + '</div></div>'
    + SPLASH_SENTINEL_CLOSE
}

/**
 * The document served when the application index cannot be read.
 *
 * A missing or unreadable `index.html` otherwise reaches the window as a bare 404, which Electron
 * paints as the platform's white page. This dark document names the failure, so a damaged payload
 * never looks like an empty application.
 * @param locale - Interface locale tag; Chinese locales get Chinese copy.
 * @returns A self-contained failure document.
 */
export function bootFailureDocument(locale: string): string {
  const chinese = locale.toLowerCase().startsWith('zh')
  const hint = chinese
    ? '界面资源加载失败，应用无法启动。请完全退出应用，然后重新安装最新版本。'
    : 'The interface could not be loaded, so the application cannot start. Quit the app completely, then reinstall the latest version.'
  return '<!doctype html><html lang="' + (chinese ? 'zh-CN' : 'en') + '"><head>'
    + '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<title>Nonead DSH Desktop</title>'
    + '<style>html,body{margin:0;height:100%;background:#0f1115;color:#f9fafb;'
    + 'font:500 13px/1.6 "Segoe UI",system-ui,-apple-system,sans-serif}'
    + '#dsh-boot-failure{position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center}'
    + '.dsh-boot-failure-mark{font-size:12px;font-weight:600;letter-spacing:.34em}'
    + '.dsh-boot-failure-hint{margin-top:12px;max-width:520px;color:#adb2b8;font-size:12px}</style></head><body>'
    + '<div id="dsh-boot-failure" role="alert"><div>'
    + '<div class="dsh-boot-failure-mark">NONEAD DEEPSEEK HARNESS</div>'
    + `<div class="dsh-boot-failure-hint">${hint}</div>`
    + '</div></div></body></html>'
}

/** Mark live same-origin frames in the owned window; strip the marker from other targets and redirects. */
export function appRequestHeaders(
  request: Pick<OnBeforeSendHeadersListenerDetails, 'url' | 'webContentsId' | 'webContents' | 'frame' | 'resourceType' | 'requestHeaders'>,
  owner: Pick<WebContents, 'id' | 'mainFrame'> | undefined,
  nativeToken: string | undefined,
): Record<string, string> {
  const headers = Object.fromEntries(Object.entries(request.requestHeaders)
    .filter(([name]) => name.toLowerCase() !== NATIVE_ACCESS_HEADER))
  const target = new URL(request.url)
  if (target.protocol === 'dsh-app:' && target.host === 'app' && !target.username && !target.password && owner && nativeToken
    && request.webContentsId === owner.id && (!request.webContents || request.webContents.id === owner.id)
    && request.resourceType !== 'mainFrame' && request.frame
    && !request.frame.detached && request.frame.origin === 'dsh-app://app') headers[NATIVE_ACCESS_HEADER] = nativeToken
  return headers
}

// The upstream inspector launcher is a floating bug button pinned to the bottom-right corner.
// Desktop keeps Node's inspector available in diagnostics, but the always-visible launcher covers
// desktop content and looks like part of the shell. Its hashed CSS-module class always ends in
// `_launcher`; pair that with the menu trigger so the rule follows upstream rebuilds.
const DESKTOP_CHROME_STYLE = `<style id="nonead-dsh-desktop-chrome-style">
button[aria-haspopup="menu"][class$="_launcher"] { display: none !important; }
</style>`

/** Markers injected into the application index, in the order the renderer must see them. */
const INDEX_MARKERS = LOADING_STYLE + DESKTOP_CHROME_STYLE + BOOT_ERROR_SCRIPT + APP_BOOT_SCRIPT

/**
 * Insert the boot markers where the document can actually see them. The previous version replaced
 * the literal `<head>` string, so an index that spells the tag differently, or ships without one,
 * silently lost both the loading surface and the boot carrier — the failure mode that looks like a
 * white window with no error anywhere. Fall back to the `<html>` open tag, then to the very front.
 */
export function injectIndexMarkers(html: string, locale = 'zh-CN'): string {
  return injectSplash(injectHeadMarkers(html), locale)
}

function injectHeadMarkers(html: string): string {
  const head = /<head(?:\s[^>]*)?>/iu.exec(html)
  if (head !== null) {
    const at = head.index + head[0].length
    return html.slice(0, at) + INDEX_MARKERS + html.slice(at)
  }
  const root = /<html(?:\s[^>]*)?>/iu.exec(html)
  if (root !== null) {
    const at = root.index + root[0].length
    return html.slice(0, at) + INDEX_MARKERS + html.slice(at)
  }
  return INDEX_MARKERS + html
}

/**
 * Put the pre-paint splash at the top of `<body>`. It has to be parsed markup, not a client
 * component, because the frame it covers is painted before any module evaluates. An index without
 * a body tag still receives it: the trailing fallback keeps the same guarantee.
 */
function injectSplash(html: string, locale = 'zh-CN'): string {
  const splash = bootSplash(locale)
  const body = /<body(?:\s[^>]*)?>/iu.exec(html)
  if (body !== null) {
    const at = body.index + body[0].length
    return html.slice(0, at) + splash + html.slice(at)
  }
  const end = /<\/body>/iu.exec(html)
  if (end !== null) return html.slice(0, end.index) + splash + html.slice(end.index)
  return html + splash
}

/**
 * Read an application-owned static asset; the index waits for asynchronous Host injections.
 * @param request - Local application request.
 * @param root - Packaged Web dist directory.
 * @param locale - Interface locale tag used by the pre-script splash.
 * @returns Static response, or a missing/invalid path response.
 */
export async function serveWebDocument(request: Request, root: string, waitForHost = true, locale = 'zh-CN'): Promise<Response> {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
  const url = new URL(request.url)
  let pathname: string
  try { pathname = decodeURIComponent(url.pathname) } catch { return new Response(null, { status: 400 }) }
  const target = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname))
  const directory = resolve(root)
  if (!target.startsWith(directory + sep)) return new Response(null, { status: 403 })
  let body: Buffer
  try { body = await readFile(target) } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      // A missing index is the one failure a 404 paints as a blank white window.
      if (waitForHost && (pathname === '/' || pathname === '/index.html')) {
        return new Response(bootFailureDocument(locale), { headers: { 'content-type': 'text/html; charset=utf-8' } })
      }
      return new Response(null, { status: 404 })
    }
    throw error
  }
  const content = waitForHost && (pathname === '/' || pathname === '/index.html')
    ? injectIndexMarkers(body.toString(), locale) : new Uint8Array(body)
  return new Response(request.method === 'HEAD' ? null : content, {
    headers: {
      'content-type': MIME[extname(target)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    },
  })
}

/**
 * Response headers not relayed to the renderer. `set-cookie` would hand the
 * Host's authentication cookie to the page's cookie jar, which the shell owns
 * instead; the rest describe the Node `fetch` connection (its encoding, length,
 * and hop-by-hop transport), which Chromium never sees.
 */
const WITHHELD_RESPONSE_HEADERS = [
  'set-cookie',
  'content-encoding', 'content-length',
  'transfer-encoding', 'connection', 'keep-alive', 'te', 'trailer', 'upgrade', 'proxy-authenticate', 'proxy-authorization',
]

/** Host routes whose responses carry immutable cache headers keyed by a per-process revision. */
const PLUGIN_BUNDLE_PATH = /^\/plugins\//u

/**
 * Forward local application requests to its authenticated Host, preserving streaming and cancellation.
 * Plugin bundle responses lose their `cache-control` for `no-store`: the Host marks them immutable
 * under a revision that changes every launch, so Chromium's disk cache would only accumulate bundles
 * no later launch can reuse.
 * @param request - Request from the application origin.
 * @param host - Owned Host URL.
 * @param cookie - Host-issued authentication cookie.
 * @returns Host response without connection-level headers.
 */
export async function forwardWebRequest(request: Request, host: string, cookie: string, nativeToken: string): Promise<Response> {
  const source = new URL(request.url)
  const origin = request.headers.get('origin')
  // Custom-protocol fetches can omit Origin. The native session marks only
  // requests from live same-origin frames in our owned window; an HTTP header or referrer alone is
  // insufficient. Keep this compatible with the upstream's Electron 44.0 ABI.
  if (source.protocol !== 'dsh-app:' || source.host !== 'app' || source.username || source.password
    || !nativeToken || request.headers.get(NATIVE_ACCESS_HEADER) !== nativeToken) return new Response(null, { status: 403 })
  if (origin !== null && origin !== 'dsh-app://app') return new Response(null, { status: 403 })
  // The official connect.js accepts an explicit ws query. Its same-origin
  // fallback would otherwise derive ws://app from this custom-protocol iframe.
  // Keep the frontend local, and use the authenticated Host's public CDP proxy
  // (not the Inspector Worker's private port). Its CSP already permits loopback.
  if (source.pathname === '/inspector/devtools/devtools_app.html' && ['GET', 'HEAD'].includes(request.method)) {
    const endpoint = new URL(host)
    if (endpoint.protocol !== 'http:' || endpoint.hostname !== '127.0.0.1' || endpoint.username || endpoint.password) {
      return new Response(null, { status: 503 })
    }
    endpoint.pathname = '/inspector/devtools/cdp'
    endpoint.search = ''
    endpoint.hash = ''
    for (const id of source.searchParams.getAll('clientSourceId')) endpoint.searchParams.append('clientSourceId', id)
    const connection = endpoint.host + endpoint.pathname + endpoint.search
    if (source.searchParams.getAll('ws').length !== 1 || source.searchParams.get('ws') !== connection || source.searchParams.has('wss')) {
      source.searchParams.delete('wss')
      source.searchParams.set('ws', connection)
      return new Response(null, { status: 302, headers: { location: source.href, 'cache-control': 'no-store' } })
    }
  }
  const target = new URL(host)
  target.pathname = source.pathname
  target.search = source.search
  const headers = new Headers(request.headers)
  for (const name of ['host', 'origin', 'cookie', 'sec-fetch-site', NATIVE_ACCESS_HEADER]) headers.delete(name)
  headers.set('cookie', cookie)
  headers.set(NATIVE_ACCESS_HEADER, nativeToken)
  // Preserve same-origin semantics for every owned plugin route, including
  // /dsh-market/*. Translate only after validating the native frame marker and
  // source origin; the HTTP client supplies Host from this owned target URL.
  headers.set('origin', target.origin)
  headers.set('sec-fetch-site', 'same-origin')
  const init = { method: request.method, headers, body: request.body, signal: request.signal, duplex: 'half', redirect: 'manual' as const }
  const response = await fetch(target, init)
  const outgoing = new Headers(response.headers)
  for (const name of WITHHELD_RESPONSE_HEADERS) outgoing.delete(name)
  if (PLUGIN_BUNDLE_PATH.test(source.pathname)) outgoing.set('cache-control', 'no-store')
  return new Response(response.body, { status: response.status, headers: outgoing })
}
