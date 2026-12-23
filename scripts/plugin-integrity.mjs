import { createHash, timingSafeEqual } from 'node:crypto'

const LOCK_SCHEMA = 'nonead-dsh-desktop/plugin-integrity/v1'
const ARCHIVE = /^[A-Za-z0-9@._+-]+\.(?:tgz|tar\.gz)$/u
const SHA512_SRI = /^sha512-[A-Za-z0-9+/]{86}==$/u

/** @param {Uint8Array} bytes archive bytes @returns {string} canonical sha512 SRI */
export function pluginIntegrity(bytes) {
  return `sha512-${createHash('sha512').update(bytes).digest('base64')}`
}

/**
 * Verify a downloaded npm tarball against the registry's Subresource Integrity value.
 * Only SHA-512 is accepted: npm publishes it, and accepting a missing or malformed digest would
 * make archive replacement depend on transport alone.
 *
 * @param {Uint8Array} bytes downloaded archive bytes
 * @param {unknown} integrity npm `dist.integrity` string
 */
export function verifyPluginIntegrity(bytes, integrity) {
  if (typeof integrity !== 'string') throw new Error('registry metadata has no dist.integrity or sha512 integrity')
  const candidates = integrity.trim().split(/\s+/u).filter(token => token.startsWith('sha512-'))
  if (candidates.length === 0) throw new Error('registry metadata has no sha512 integrity')
  const actual = createHash('sha512').update(bytes).digest()
  for (const token of candidates) {
    const expected = Buffer.from(token.slice('sha512-'.length), 'base64')
    if (expected.byteLength === actual.byteLength && timingSafeEqual(actual, expected)) return
  }
  throw new Error('downloaded archive does not match the registry sha512 integrity')
}

/**
 * Parse the reviewed archive digests kept beside the bundled tarballs.
 * The lock is deliberately strict: an unknown schema, a path-like file name, or an unpinned
 * archive must fail the build rather than silently trusting whatever bytes are on disk.
 *
 * @param {string} text `plugin/integrity.json` contents
 * @returns {{ schema: string, archives: Record<string, string> }}
 */
export function parsePluginIntegrityLock(text) {
  const decoded = JSON.parse(text)
  if (typeof decoded !== 'object' || decoded === null || Array.isArray(decoded)) {
    throw new Error('plugin integrity lock must be an object')
  }
  if (decoded.schema !== LOCK_SCHEMA) throw new Error(`plugin integrity lock has unsupported schema: ${String(decoded.schema)}`)
  const archives = decoded.archives
  if (typeof archives !== 'object' || archives === null || Array.isArray(archives)) {
    throw new Error('plugin integrity lock has no archives map')
  }
  for (const [file, digest] of Object.entries(archives)) {
    if (!ARCHIVE.test(file)) throw new Error(`plugin integrity lock has unsafe archive name: ${file}`)
    if (typeof digest !== 'string' || !SHA512_SRI.test(digest)) {
      throw new Error(`plugin integrity lock has no canonical sha512 digest for ${file}`)
    }
  }
  return { schema: LOCK_SCHEMA, archives }
}

/**
 * Render the integrity lock deterministically, so adding an archive yields a reviewable diff.
 *
 * @param {Record<string, string>} archives archive file name → sha512 SRI
 */
export function renderPluginIntegrityLock(archives) {
  const sorted = Object.fromEntries(Object.entries(archives).sort(([left], [right]) => left.localeCompare(right)))
  return `${JSON.stringify({ schema: LOCK_SCHEMA, archives: sorted }, null, 2)}\n`
}
