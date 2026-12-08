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
 * - `dsh-better-sidebar` 0.34.0-alpha.4 is the alpha line built against the bundled
 *   DSH 0.2.3-alpha.4 runtime (its peer range is `^0.2.3-alpha.4`, engines `>=0.2.3-alpha.4`).
 *   npm `latest` is still 0.33.0, so without the pin the next archive refresh would downgrade it.
 */
export const PINNED = {
  'dsh-ppt-master': '6.1.0',
  'dsh-better-sidebar': '0.34.0-alpha.4',
}
