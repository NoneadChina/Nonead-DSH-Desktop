/**
 * Refresh every bundled plugin archive in `plugin/` to the npm `latest` dist-tag.
 *
 * `check-plugin-updates.mjs` only reports drift; this command is the explicit, human-driven
 * counterpart that actually moves the archives, mirroring how `market:prepare` is the only
 * thing allowed to move the bundled `dshmarket` pin.
 *
 * For every package listed in `plugin/manifest.json` it resolves the `latest` tag, downloads
 * that tarball when the bundled archive is missing or older, verifies the archive's own
 * `package/package.json` before replacing anything, and deletes the superseded archive so the
 * directory keeps exactly one version per package. `plugin/manifest.json` is rebuilt afterwards.
 *
 * Usage: corepack yarn plugins:update
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { PINNED } from './plugin-pins.mjs'
import { archiveName, archivePath, validatedRegistryVersion } from './plugin-archive-path.mjs'
import {
  parsePluginIntegrityLock,
  pluginIntegrity,
  renderPluginIntegrityLock,
  verifyPluginIntegrity,
} from './plugin-integrity.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const registry = 'https://registry.npmjs.org'
const ARCHIVE = /\.(?:tgz|tar\.gz)$/u

/** Minimal ustar reader, matching build-plugin-manifest.mjs (Windows bsdtar mishandles -O). */
function readTarMember(archive, target) {
  const buffer = gunzipSync(readFileSync(archive))
  let offset = 0
  while (offset + 512 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 512)
    if (header.every(byte => byte === 0)) break
    const name = header.subarray(0, 100).toString('utf8').replace(/\0[\s\S]*$/u, '')
    const size = Number.parseInt(header.subarray(124, 136).toString('utf8').replace(/\0[\s\S]*$/u, '').trim(), 8) || 0
    const type = header[156]
    if ((type === 0 || type === 0x30) && name === target) {
      return buffer.subarray(offset + 512, offset + 512 + size).toString('utf8')
    }
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return undefined
}

/**
 * Read an archive's `package/package.json` identity.
 *
 * Returns `undefined` when the archive carries no manifest member at all. A member that exists
 * but cannot be extracted or parsed throws: the caller must be able to tell "no identity here"
 * (expected for a partial download) from "this archive is corrupt", which the directory
 * invariant — exactly one version per package — depends on.
 */
function archivedIdentity(pluginDir, file) {
  const raw = readTarMember(join(pluginDir, file), 'package/package.json')
  if (raw === undefined) return undefined
  const decoded = JSON.parse(raw)
  return { name: decoded.name, version: decoded.version }
}

/** Corrupt target archives are treated as missing so the verified download can replace them. */
function readableIdentity(pluginDir, file) {
  try {
    return archivedIdentity(pluginDir, file)
  } catch {
    return undefined
  }
}

async function packageMeta(name, pinned, fetcher) {
  const path = name.replace('/', '%2F')
  const url = pinned === undefined ? `${registry}/${path}/latest` : `${registry}/${path}/${pinned}`
  const response = await fetcher(url, {
    headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const meta = await response.json()
  if (pinned !== undefined && meta.version !== pinned) {
    throw new Error(`pinned ${pinned} resolved to ${meta.version}`)
  }
  return meta
}

export async function updatePluginArchives({ directory = root, fetcher = fetch, rebuildPlugins = true, log = console.log, warn = console.warn } = {}) {
const pluginDir = join(directory, 'plugin')
const manifest = JSON.parse(readFileSync(join(pluginDir, 'manifest.json'), 'utf8'))
const lockPath = join(pluginDir, 'integrity.json')
let pinnedArchives
try {
  pinnedArchives = parsePluginIntegrityLock(readFileSync(lockPath, 'utf8')).archives
} catch (error) {
  if (error?.code !== 'ENOENT') throw error
  pinnedArchives = {}
}
/** Whether the bytes currently on disk match the digest committed for review. */
function matchesLock(file) {
  const pinned = pinnedArchives[file]
  if (pinned === undefined) return false
  try {
    verifyPluginIntegrity(readFileSync(join(pluginDir, file)), pinned)
    return true
  } catch {
    return false
  }
}
const report = []

for (const plugin of manifest.plugins) {
  const entry = { name: plugin.name, from: plugin.version, to: undefined, action: 'unchanged', note: undefined }
  try {
    const pinned = PINNED[plugin.name]
    if (pinned !== undefined) {
      const pinnedFile = archiveName(plugin.name, pinned)
      const existingPinned = existsSync(join(pluginDir, pinnedFile)) ? readableIdentity(pluginDir, pinnedFile) : undefined
      if (existingPinned && existingPinned.name === plugin.name && existingPinned.version === pinned && matchesLock(pinnedFile)) {
        entry.to = pinned
        entry.action = 'pinned'
        report.push(entry)
        continue
      }
    }
    const meta = await packageMeta(plugin.name, pinned, fetcher)
    const version = validatedRegistryVersion(plugin.name, meta)
    entry.to = version
    const { file: targetFile, path: targetPath } = archivePath(pluginDir, plugin.name, version)
    const existing = existsSync(targetPath) ? readableIdentity(pluginDir, targetFile) : undefined
    const existingBytesMatch = existing && matchesLock(targetFile)
    if (existing && existing.name === plugin.name && existing.version === version && existingBytesMatch) {
      entry.action = 'present'
      report.push(entry)
      continue
    }
    const url = meta.dist?.tarball
    if (typeof url !== 'string') throw new Error('latest has no dist.tarball')
    const response = await fetcher(url, { signal: AbortSignal.timeout(300_000) })
    if (!response.ok) throw new Error(`tarball HTTP ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    // Verify before writing anything into plugin/, so a mismatched or unsigned download cannot
    // leave a candidate archive behind for the manifest builder to pick up.
    verifyPluginIntegrity(bytes, meta.dist?.integrity)
    const temporary = `${targetPath}.download`
    writeFileSync(temporary, bytes)
    const identity = archivedIdentity(pluginDir, `${targetFile}.download`)
    if (!identity || identity.name !== plugin.name || identity.version !== version) {
      unlinkSync(temporary)
      throw new Error(`downloaded archive identity mismatch (${JSON.stringify(identity)})`)
    }
    // The downloaded bytes already matched registry SRI. Replacing a same-name corrupt archive
    // is intentional: without removing it first, rename cannot repair the on-disk copy.
    if (existsSync(targetPath)) unlinkSync(targetPath)
    renameSync(temporary, targetPath)
    pinnedArchives[targetFile] = pluginIntegrity(bytes)
    const unreadable = []
    for (const file of readdirSync(pluginDir).filter(name => ARCHIVE.test(name) && name !== targetFile)) {
      let other
      try {
        other = archivedIdentity(pluginDir, file)
      } catch (cause) {
        // Keep a corrupt sibling instead of deleting a file whose identity is unknown, and name it
        // so the directory invariant can be repaired by hand.
        unreadable.push(`${file} (${cause instanceof Error ? cause.message : String(cause)})`)
        continue
      }
      if (other && other.name === plugin.name) {
        unlinkSync(join(pluginDir, file))
        delete pinnedArchives[file]
      }
    }
    entry.action = entry.from === version ? 'refreshed' : 'updated'
    if (existing && !existingBytesMatch) entry.note = '磁盘归档与审核摘要不符，已从 npm 按 SRI 重新下载'
    if (unreadable.length > 0) {
      entry.note = `${unreadable.length} 个同目录归档无法识别身份，未删除：${unreadable.join('; ')}`
      warn(`警告：${plugin.name} ${entry.note}`)
    }
    report.push(entry)
  } catch (error) {
    entry.action = 'skipped'
    entry.note = error instanceof Error ? error.message : String(error)
    report.push(entry)
  }
}

const renderedLock = renderPluginIntegrityLock(pinnedArchives)
const lockTemporary = `${lockPath}.tmp`
writeFileSync(lockTemporary, renderedLock)
renameSync(lockTemporary, lockPath)

const width = Math.max(...report.map(row => row.name.length))
for (const row of report) {
  const state = row.action === 'skipped' ? `SKIP ${row.note}`
    : row.action === 'pinned' ? `pinned ${row.to}`
      : row.action === 'present' || row.action === 'unchanged' ? 'unchanged'
        : `${row.action} ${row.from} -> ${row.to}`
  log(`${row.name.padEnd(width)}  ${state}`)
}
const updated = report.filter(row => row.action === 'updated' || row.action === 'refreshed').length
log(`\n${report.length} 个插件：${updated} 个更新，${report.length - updated - report.filter(r => r.action === 'skipped').length} 个已是最新，${report.filter(r => r.action === 'skipped').length} 个跳过`)

let rebuildStatus = 0
if (rebuildPlugins) {
const rebuilt = spawnSync(process.execPath, [join(root, 'scripts', 'build-plugin-manifest.mjs')], { cwd: root, stdio: 'inherit' })
if (rebuilt.status !== 0) rebuildStatus = rebuilt.status ?? 1
else {
  const compat = spawnSync(process.execPath, [join(root, 'scripts', 'patch-plugin-compat.mjs')], { cwd: root, stdio: 'inherit' })
  if (compat.status !== 0) rebuildStatus = compat.status ?? 1
}
}
// A skipped plugin means plugin/ did not reach the requested state; a zero exit would report the
// refresh as complete to `yarn plugins:update` and to anyone scripting around it.
const skipped = report.filter(row => row.action === 'skipped').length
return { report, updated, skipped, rebuildStatus }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const result = await updatePluginArchives()
  // A skipped plugin means plugin/ did not reach the requested state; a zero exit would report
  // the refresh as complete to `yarn plugins:update` and to anyone scripting around it.
  process.exitCode = result.rebuildStatus || (result.skipped > 0 ? 1 : 0)
}
