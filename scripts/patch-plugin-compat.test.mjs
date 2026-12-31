import assert from 'node:assert/strict'
import test from 'node:test'
import { applyCompatPatch, includeRuntimes } from './patch-plugin-compat.mjs'

const HOST_IMPORT = "import { registerUpdates } from '@stardustlc/dsh-updates';\n"
const CALL = 'registerUpdates(ctx, { name: "dsh-ffmpeg" });'
const target = { file: 'dsh-ffmpeg-1.2.3.tgz', call: CALL }
const host = `${HOST_IMPORT}export function apply(ctx) {\n  ${CALL}\n}\n`
const client = `const root = host.root || host;\nroot.use(x);\n`

test('applyCompatPatch swaps the import, wraps the call and rewrites the client root read', () => {
  const result = applyCompatPatch(target, host, client)
  assert.equal(result.patched, true)
  assert.equal(result.host.includes(HOST_IMPORT), false, 'bare import replaced by helpers')
  assert.match(result.host, /__registerUpdatesCompat\(ctx, \{ name: "dsh-ffmpeg" \}\);/)
  assert.match(result.host, /Symbol\.for\('cordis\.root'\)/)
  assert.equal(result.client.includes('host.root || host'), false)
  assert.match(result.client, /host\[Symbol\.for\('cordis\.root'\)\] \|\| host/)
})

test('applyCompatPatch is idempotent on an already patched archive', () => {
  const first = applyCompatPatch(target, host, client)
  const second = applyCompatPatch(target, first.host, first.client)
  assert.equal(second.patched, false)
  assert.equal(second.host, first.host)
  assert.equal(second.client, first.client)
})

test('applyCompatPatch leaves a client that resolves the root symbol itself untouched', () => {
  const nativeClient = `const root = host[Symbol.for('cordis.root')] ?? ('root' in host ? host.root : null) ?? host;\nroot.use(x);\n`
  const first = applyCompatPatch(target, host, nativeClient)
  assert.equal(first.patched, true)
  assert.match(first.host, /__registerUpdatesCompat\(ctx, \{ name: "dsh-ffmpeg" \}\);/)
  assert.equal(first.client, nativeClient, 'native client passes through byte-identical')
  const second = applyCompatPatch(target, first.host, first.client)
  assert.equal(second.patched, false, 'host wrapper plus native client already carries the patch')
})

test('applyCompatPatch refuses to guess when the entry points are missing', () => {
  assert.throws(
    () => applyCompatPatch(target, `export function apply(ctx) {}\n`, client),
    /dsh-ffmpeg-1\.2\.3\.tgz: 找不到预期的 registerUpdates 入口/u,
  )
  assert.throws(
    () => applyCompatPatch(target, host, `const root = host;\n`),
    /dsh-ffmpeg-1\.2\.3\.tgz: 找不到预期的 host\.root 客户端读取/u,
  )
})

test('includeRuntimes appends each missing runtime once and keeps existing coverage', () => {
  assert.equal(includeRuntimes('>=0.1.0 <0.4.0-0'), '>=0.1.0 <0.4.0-0 || 0.4.0-alpha.1 || 0.4.0-rc.1 || 0.4.0-rc.2 || 0.4.1-alpha.1')
  assert.equal(includeRuntimes('0.4.0-alpha.1'), '0.4.0-alpha.1 || 0.4.0-rc.1 || 0.4.0-rc.2 || 0.4.1-alpha.1')
  assert.equal(includeRuntimes('>=0.1.0 || 0.4.0-alpha.1 || 0.4.0-rc.1'), '>=0.1.0 || 0.4.0-alpha.1 || 0.4.0-rc.1 || 0.4.0-rc.2 || 0.4.1-alpha.1')
  assert.equal(includeRuntimes('>=0.4.0-alpha.1 <=0.4.99'), '>=0.4.0-alpha.1 <=0.4.99 || 0.4.0-alpha.1 || 0.4.0-rc.1 || 0.4.0-rc.2 || 0.4.1-alpha.1')
  assert.throws(() => includeRuntimes(''), /需要扩展的版本范围为空/u)
  assert.throws(() => includeRuntimes(42), /需要扩展的版本范围为空/u)
})
