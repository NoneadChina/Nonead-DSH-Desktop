/**
 * Packages that must not follow the npm `latest` dist-tag.
 *
 * Both `check-plugin-updates.mjs` (read-only drift report) and
 * `update-plugin-archives.mjs` (the human-driven archive refresh) import this table, so a pin
 * can never disagree between the reporter and the writer.
 *
 * - `@deepseek-ai/dsh-tool-subagent` ships in lockstep with the bundled dsh runtime, and its
 *   `latest` tag still points at the ancient 0.0.1-rc.1. Its peerDependencies pin the exact
 *   runtime version, so this entry moves only when `vendor/dsh-runtime` moves.
 * - `dsh-ppt-master` 6.1.0 is the locally maintained 6.x line. The npm package with the same
 *   name is a different product whose only published line is 1.0.x, so `latest` must never
 *   replace it.
 */
export const PINNED = {
  '@deepseek-ai/dsh-tool-subagent': '0.2.3-alpha.3',
  'dsh-ppt-master': '6.1.0',
}
