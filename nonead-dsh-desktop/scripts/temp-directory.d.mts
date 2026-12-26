/** Type declarations for the shared scratch-directory naming contract. */
export declare const TEMP_DIRECTORY_PREFIX: string

/**
 * Create a unique scratch directory named TEMP_DIRECTORY_PREFIX + suffix under os.tmpdir().
 * @param suffix - Descriptive tail (e.g. 'host-'); the contract prepends TEMP_DIRECTORY_PREFIX.
 * @returns The new directory path.
 */
export declare function createTempDirectory(suffix: string): string