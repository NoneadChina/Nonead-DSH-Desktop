import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { updatePluginArchives } from './update-plugin-archives.mjs'

/**
 * Minimal ustar member builder. `readTarMember` only needs the name, size and typeflag
 * fields, so the fixture skips checksum validation and builds real gzipped tarballs
 * instead of mocking the filesystem.
 */
function tarMember(name, content) {
  const data = Buffer.from(content, 'utf8')
  const header = Buffer.alloc(512)
  header.write(name, 0)
  header.write('0000644\0', 100)
  header.write('0000000\0', 108)
  header.write('0000000\0', 116)
  header.write(data.length.toString(8).padStart(11, '0') + '\0', 124)
  header.write('0000000\0\0\0\0', 136)
  header.write('0', 156)
  header.write('ustar\0', 257)
  header.write('00', 263)
  return Buffer.concat([header, data, Buffer.alloc((512 - data.length % 512) % 512)])
}

function makeTgz(files) {
  return gzipSync(Buffer.concat([...files.map(([name, content]) => tarMember(name, content)), Buffer.alloc(1024)]))
}

const sha512 = bytes => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
const identity = version => JSON.stringify({ name: 'fixture-pkg', version })

function fixtureRoot(t) {
  const root = mkdtempSync(join(tmpdir(), 'dsh-plugin-update-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const pluginDir = join(root, 'plugin')
  mkdirSync(pluginDir)
  writeFileSync(join(pluginDir, 'manifest.json'), JSON.stringify({ plugins: [{ name: 'fixture-pkg', version: '0.9.0' }] }))
  return { root, pluginDir }
}

test('update command downloads, verifies and replaces the superseded archive', async t => {
  const { root, pluginDir } = fixtureRoot(t)
  writeFileSync(join(pluginDir, 'fixture-pkg-0.9.0.tgz'), makeTgz([['package/package.json', identity('0.9.0')]]))
  const fresh = makeTgz([['package/package.json', identity('1.0.0')]])
  const urls = []
  const result = await updatePluginArchives({
    directory: root, rebuildPlugins: false, log: () => {}, warn: () => {},
    fetcher: async url => {
      urls.push(String(url))
      if (String(url).endsWith('/latest')) {
        return new Response(JSON.stringify({ name: 'fixture-pkg', version: '1.0.0', dist: { tarball: 'https://example.invalid/fixture-pkg-1.0.0.tgz', integrity: sha512(fresh) } }))
      }
      return new Response(fresh)
    },
  })
  assert.equal(result.updated, 1)
  assert.equal(result.skipped, 0)
  assert.deepEqual(result.report[0], { name: 'fixture-pkg', from: '0.9.0', to: '1.0.0', action: 'updated', note: undefined })
  assert.equal(existsSync(join(pluginDir, 'fixture-pkg-1.0.0.tgz')), true)
  assert.equal(existsSync(join(pluginDir, 'fixture-pkg-0.9.0.tgz')), false, 'superseded archive deleted')
  const lock = JSON.parse(readFileSync(join(pluginDir, 'integrity.json'), 'utf8'))
  assert.equal(lock.archives['fixture-pkg-1.0.0.tgz'], sha512(fresh))
  assert.equal(Object.keys(lock.archives).length, 1, 'lock keeps exactly one entry')
  assert.deepEqual(urls, ['https://registry.npmjs.org/fixture-pkg/latest', 'https://example.invalid/fixture-pkg-1.0.0.tgz'])
})

test('second run reports present without re-downloading when bytes match the lock', async t => {
  const { root } = fixtureRoot(t)
  const fresh = makeTgz([['package/package.json', identity('1.0.0')]])
  let tarballCalls = 0
  const fetcher = async url => {
    if (String(url).endsWith('/latest')) {
      return new Response(JSON.stringify({ name: 'fixture-pkg', version: '1.0.0', dist: { tarball: 'https://example.invalid/fixture-pkg-1.0.0.tgz', integrity: sha512(fresh) } }))
    }
    tarballCalls += 1
    return new Response(fresh)
  }
  const options = { directory: root, rebuildPlugins: false, log: () => {}, warn: () => {}, fetcher }
  const first = await updatePluginArchives(options)
  assert.equal(first.report[0].action, 'updated')
  const second = await updatePluginArchives(options)
  assert.equal(second.report[0].action, 'present')
  assert.equal(second.updated, 0)
  assert.equal(tarballCalls, 1, 'verified bytes are not fetched twice')
})

test('corrupt sibling archive is kept and named instead of deleted', async t => {
  const { root, pluginDir } = fixtureRoot(t)
  writeFileSync(join(pluginDir, 'fixture-pkg-0.9.0.tgz'), Buffer.from('not a tarball'))
  const fresh = makeTgz([['package/package.json', identity('1.0.0')]])
  const warnings = []
  const result = await updatePluginArchives({
    directory: root, rebuildPlugins: false, log: () => {}, warn: message => warnings.push(String(message)),
    fetcher: async url => String(url).endsWith('/latest')
      ? new Response(JSON.stringify({ name: 'fixture-pkg', version: '1.0.0', dist: { tarball: 'https://example.invalid/fixture-pkg-1.0.0.tgz', integrity: sha512(fresh) } }))
      : new Response(fresh),
  })
  assert.equal(result.report[0].action, 'updated')
  assert.match(result.report[0].note, /fixture-pkg-0\.9\.0\.tgz/)
  assert.equal(warnings.length, 1)
  assert.equal(existsSync(join(pluginDir, 'fixture-pkg-0.9.0.tgz')), true, 'identity unknown, sibling survives')
})

test('empty manifest does not crash the report width', async t => {
  const { root, pluginDir } = fixtureRoot(t)
  writeFileSync(join(pluginDir, 'manifest.json'), JSON.stringify({ plugins: [] }))
  const lines = []
  const result = await updatePluginArchives({
    directory: root, rebuildPlugins: false, log: line => lines.push(line), warn: () => {},
    fetcher: async () => { throw new Error('unexpected fetch') },
  })
  assert.deepEqual(result.report, [])
  assert.equal(result.updated, 0)
  assert.equal(result.skipped, 0)
  assert.match(lines.join('\n'), /0 个插件/u)
})
