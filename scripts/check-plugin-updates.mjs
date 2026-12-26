/**
 * Compare every bundled plugin against its npm dist-tag.
 * Reports only entries whose expected version differs from the one inside the archive.
 *
 * Most packages follow `latest`; the exceptions live in `plugin-pins.mjs`, which
 * `update-plugin-archives.mjs` imports too, so the reporter and the writer cannot disagree.
 * The registry lookup itself is shared through `lib/plugin-registry.mjs`.
 *
 * Usage: corepack yarn plugins:check-updates
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PINNED } from './plugin-pins.mjs'
import { packageMeta } from './lib/plugin-registry.mjs'

// Resolve against this file rather than the caller's cwd, so the check works from any
// directory the same way the writer does.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(readFileSync(join(root, 'plugin', 'manifest.json'), 'utf8'))
const rows = []

for (const plugin of manifest.plugins) {
  const pinned = PINNED[plugin.name]
  if (pinned !== undefined && plugin.version !== pinned) {
    // The pin is the source of truth for versions that must not follow `latest`; an archive that
    // drifted from it is a defect in plugin/, not an available update.
    rows.push({ name: plugin.name, current: plugin.version, latest: pinned, pinned: true, note: `local archive drifted from PINNED ${pinned}` })
    continue
  }
  try {
    const decoded = await packageMeta(plugin.name, pinned)
    rows.push({ name: plugin.name, current: plugin.version, latest: decoded.version, pinned: pinned !== undefined, note: undefined })
  } catch (error) {
    // A pinned version that npm never published (dsh-ppt-master 6.1.0) is expected: the
    // local archive is the source of truth, so report it as current rather than unknown.
    const localOnly = pinned !== undefined && error?.status === 404
    rows.push({ name: plugin.name, current: plugin.version, latest: localOnly ? plugin.version : undefined, pinned: pinned !== undefined, note: (error instanceof Error ? error.message : String(error)).slice(0, 60) })
  }
}

const outdated = rows.filter(row => row.latest !== undefined && row.latest !== row.current)
const unknown = rows.filter(row => row.latest === undefined)

console.log(`检查 ${rows.length} 个插件（其中 ${rows.filter(row => row.pinned).length} 个固定版本）`)
console.log(`有更新: ${outdated.length}`)
for (const row of outdated) console.log(`  ${row.name.padEnd(34)} ${row.current}  ->  ${row.latest}`)
if (unknown.length > 0) {
  console.log(`无法确认: ${unknown.length}`)
  for (const row of unknown) console.log(`  ${row.name.padEnd(34)} ${row.current}  (${row.note})`)
}
