import { gunzipSync } from 'node:zlib'

/**
 * Minimal ustar reader: returns the UTF-8 contents of one member of a gzipped tar
 * archive, or undefined when the member is absent. Takes the archive bytes (not a
 * path) so callers that already hold the buffer — integrity verification, for
 * example — do not read the same file twice. The member is decoded in-process
 * rather than through `tar`: Windows ships bsdtar, which parses `-O` after the
 * member name as another member name instead of stdout.
 */
export function readTarMember(archive, target) {
  const buffer = gunzipSync(archive)
  let offset = 0
  while (offset + 512 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 512)
    // Two zero blocks end the archive; a zero name alone marks an unused block.
    if (header.every(byte => byte === 0)) break
    const name = header.subarray(0, 100).toString('utf8').replace(/\0[\s\S]*$/u, '')
    const sizeField = header.subarray(124, 136).toString('utf8').replace(/\0[\s\S]*$/u, '').trim()
    const size = Number.parseInt(sizeField, 8) || 0
    const type = header[156]
    const regular = type === 0 || type === 0x30
    if (regular && name === target) return buffer.subarray(offset + 512, offset + 512 + size).toString('utf8')
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return undefined
}
