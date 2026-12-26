/** Shared scratch-directory naming contract for the nonead-dsh-desktop verify and packaging scripts. */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Every scratch directory is a unique mkdtemp child of os.tmpdir() under this one prefix. */
export const TEMP_DIRECTORY_PREFIX = 'nonead-dsh-desktop-'

/**
 * Create a unique scratch directory named TEMP_DIRECTORY_PREFIX + suffix under os.tmpdir().
 * @param suffix - Descriptive tail (e.g. 'host-'); the contract prepends TEMP_DIRECTORY_PREFIX.
 * @returns The new directory path.
 */
export function createTempDirectory(suffix) {
  return mkdtempSync(join(tmpdir(), TEMP_DIRECTORY_PREFIX + suffix))
}
