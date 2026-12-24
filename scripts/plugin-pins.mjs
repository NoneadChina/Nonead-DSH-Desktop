/**
 * Packages that must not follow the npm `latest` dist-tag.
 *
 * Both `check-plugin-updates.mjs` (read-only drift report) and
 * `update-plugin-archives.mjs` (the human-driven archive refresh) import this table, so a pin
 * can never disagree between the reporter and the writer.
 *
 * - `dsh-ppt-master` 6.1.0 is the locally maintained 6.x line. The npm package with the same
 *   name is a different product whose only published line is 1.0.x, so `latest` must never
 *   replace it.
 * - `dsh-better-sidebar` used to be pinned to the alpha line built against the old
 *   0.2.3-alpha.4 runtime. Since 0.34.0 it publishes stable releases for DSH 0.3.0, so its
 *   `latest` tag now follows the bundled runtime and no longer needs a pin.
 */
export const PINNED = {
  'dsh-ppt-master': '6.1.0',
}
