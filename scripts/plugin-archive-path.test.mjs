import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { archiveName, archivePath, validatedRegistryVersion } from './plugin-archive-path.mjs'
import { updatePluginArchives } from './update-plugin-archives.mjs'

test('archive paths accept scoped packages and reject unsafe identities', () => {
  assert.equal(archiveName('@scope/pkg', '1.2.3-beta.1+build.5'), 'scope-pkg-1.2.3-beta.1+build.5.tgz')
  const directory = resolve('fixture-plugin-directory')
  const archive = archivePath(directory, 'plain-pkg', '1.2.3')
  assert.equal(archive.file, 'plain-pkg-1.2.3.tgz')
  assert.equal(dirname(archive.path), directory)
  assert.throws(() => archiveName('..\\..\\escape', '1.0.0'), /invalid npm package name/)
  assert.throws(() => archiveName('../escape', '1.0.0'), /invalid npm package name/)
  for (const version of ['../1.0.0', '..\\1.0.0', '1.0.0\0x', '1.0', 'v1.0.0']) {
    assert.throws(() => archiveName('plain-pkg', version), /invalid npm package version/)
  }
  assert.throws(() => validatedRegistryVersion('plain-pkg', { name: 'other-pkg', version: '1.0.0' }), /name mismatch/)
  assert.equal(validatedRegistryVersion('plain-pkg', { name: 'plain-pkg', version: '1.0.0' }), '1.0.0')
})

test('update command rejects untrusted registry names and versions before downloading or writing', async t => {
  for (const [label, meta] of [
    ['backslash name', { name: '..\\..\\escape-fixture', version: '1.0.0' }],
    ['mismatched name', { name: 'other-package', version: '1.0.0' }],
    ['traversal version', { name: 'fixture-pkg', version: '../escape' }],
    ['backslash version', { name: 'fixture-pkg', version: '..\\escape' }],
    ['NUL version', { name: 'fixture-pkg', version: '1.0.0\0x' }],
  ]) {
    await t.test(label, async () => {
      const root = mkdtempSync(join(tmpdir(), 'dsh-plugin-archive-'))
      t.after(() => rmSync(root, { recursive: true, force: true }))
      const pluginDir = join(root, 'plugin')
      mkdirSync(pluginDir)
      writeFileSync(join(pluginDir, 'manifest.json'), JSON.stringify({ plugins: [{ name: 'fixture-pkg', version: '0.9.0' }] }))
      const outside = resolve(root, '..', `escape-fixture-1.0.0.tgz`)
      const calls = []
      const result = await updatePluginArchives({
        directory: root,
        rebuildPlugins: false,
        log: () => {}, warn: () => {},
        fetcher: async url => {
          calls.push(String(url))
          return new Response(JSON.stringify({ ...meta, dist: { tarball: 'https://example.invalid/archive.tgz' } }))
        },
      })
      assert.equal(result.skipped, 1)
      assert.equal(calls.length, 1)
      assert.match(calls[0], /\/fixture-pkg\/latest$/)
      assert.equal(result.report[0].action, 'skipped')
      assert.deepEqual(readdirSync(pluginDir).sort(), ['integrity.json', 'manifest.json'])
      assert.equal(existsSync(outside), false, `no archive escaped for ${basename(root)}`)
    })
  }
})
