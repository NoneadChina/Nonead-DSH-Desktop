/** Physical mirrors of modules that resolve inside an Electron archive. */
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * The unpacked mirror of a file resolved inside an archive.
 *
 * Packaging unpacks selected closure directories beside the archive, so their entries exist twice:
 * as stubs inside `app.asar` and as real files under `app.asar.unpacked`. A dependency closure may
 * also hold a second, byte-identical copy of such a package nested under another package; that
 * copy is archived at its own path, and its mirror - where packaging unpacked it - is the physical
 * location the same file has to be answered with.
 * @param archive - Real path of the archive.
 * @param path - Real path of a file inside the archive.
 * @returns Path of the mirrored file when it exists.
 */
export function unpackedCopy(archive: string, path: string): string | undefined {
  const mirrored = join(`${archive}.unpacked`, relative(archive, path))
  return existsSync(mirrored) ? mirrored : undefined
}
