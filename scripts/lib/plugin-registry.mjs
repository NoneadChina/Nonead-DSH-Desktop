/** npm registry endpoint shared by the plugin update reporter and writer. */
export const REGISTRY = 'https://registry.npmjs.org'

/**
 * Resolve one package's `latest` (or pinned) dist-tag metadata through an injectable
 * fetcher, so tests and the CLI share one URL shape, one timeout, and one pinned-version
 * guard. A non-ok response throws an Error carrying `status`, letting callers tell
 * "never published" (404) from a transport failure.
 *
 * @param {string} name npm package name
 * @param {string | undefined} pinned explicit version, or undefined for `latest`
 * @param {(url: string, init?: unknown) => Promise<{ ok: boolean, status?: number, json: () => Promise<unknown> }>} fetcher
 */
export async function packageMeta(name, pinned, fetcher = fetch) {
  const path = name.replace('/', '%2F')
  const url = pinned === undefined ? `${REGISTRY}/${path}/latest` : `${REGISTRY}/${path}/${pinned}`
  const response = await fetcher(url, {
    headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  const meta = await response.json()
  if (pinned !== undefined && meta.version !== pinned) {
    throw new Error(`pinned ${pinned} resolved to ${meta.version}`)
  }
  return meta
}
