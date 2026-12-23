import assert from 'node:assert/strict'
import test from 'node:test'
import {
  parsePluginIntegrityLock,
  pluginIntegrity,
  renderPluginIntegrityLock,
  verifyPluginIntegrity,
} from './plugin-integrity.mjs'

test('accepts a matching sha512 SRI value and rejects absent or mismatched digests', () => {
  const bytes = Buffer.from('reviewed plugin archive')
  const integrity = pluginIntegrity(bytes)
  assert.doesNotThrow(() => verifyPluginIntegrity(bytes, integrity))
  assert.throws(() => verifyPluginIntegrity(Buffer.from('tampered'), integrity), /does not match/)
  assert.throws(() => verifyPluginIntegrity(bytes, undefined), /no dist\.integrity/)
  assert.throws(() => verifyPluginIntegrity(bytes, 'sha1-AAAA'), /no sha512 integrity/)
  assert.throws(() => verifyPluginIntegrity(bytes, 'sha512-not-base64'), /does not match/)
})

test('locks archive digests deterministically and rejects unpinned or unsafe entries', () => {
  const archives = { 'b-plugin-2.0.0.tgz': pluginIntegrity(Buffer.from('b')), 'a-plugin-1.0.0.tgz': pluginIntegrity(Buffer.from('a')) }
  const rendered = renderPluginIntegrityLock(archives)
  assert.ok(rendered.indexOf('a-plugin-1.0.0.tgz') < rendered.indexOf('b-plugin-2.0.0.tgz'))
  const parsed = parsePluginIntegrityLock(rendered)
  assert.deepEqual(parsed.archives, {
    'a-plugin-1.0.0.tgz': archives['a-plugin-1.0.0.tgz'],
    'b-plugin-2.0.0.tgz': archives['b-plugin-2.0.0.tgz'],
  })
  assert.equal(renderPluginIntegrityLock(parsed.archives), rendered)
  assert.throws(() => parsePluginIntegrityLock('{"schema":"nonead-dsh-desktop/plugin-integrity/v1","archives":{"../escape.tgz":"sha512-AAAA"}}'), /unsafe archive name/)
  assert.throws(() => parsePluginIntegrityLock('{"schema":"nonead-dsh-desktop/plugin-integrity/v1","archives":{"plugin.tgz":"sha1-AAAA"}}'), /canonical sha512/)
  assert.throws(() => parsePluginIntegrityLock('{"schema":"future","archives":{}}'), /unsupported schema/)
  assert.throws(() => parsePluginIntegrityLock('{"schema":"nonead-dsh-desktop/plugin-integrity/v1","archives":[]}'), /no archives map/)
})
