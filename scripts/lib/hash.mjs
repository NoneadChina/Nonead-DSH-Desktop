import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

/** Canonical hex SHA-256 of in-memory bytes. */
export const sha256Bytes = bytes => createHash('sha256').update(bytes).digest('hex')

/** Canonical hex SHA-256 of a file read from disk. */
export const sha256File = path => sha256Bytes(readFileSync(path))
