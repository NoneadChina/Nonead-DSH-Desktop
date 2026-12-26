// Gates the parallel check chains (root check vs check:ci; beta check vs
// check:ci). Each level differs by exactly one token, so a new verifier added
// to one chain without the other fails here instead of drifting CI silently.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

const root = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const beta = JSON.parse(readFileSync(new URL('../dsh-plugin-desktop-beta/package.json', import.meta.url), 'utf8'))
const chain = (scripts, key) => scripts[key].split(' && ').map((token) => token.trim())
const onlyIn = (a, b) => a.filter((token) => !b.includes(token))

test('root check:ci differs from check by exactly the beta workspace invocation', () => {
  const plain = chain(root.scripts, 'check')
  const ci = chain(root.scripts, 'check:ci')
  assert.deepEqual(onlyIn(plain, ci), ['yarn workspace dsh-plugin-desktop-beta check'])
  assert.deepEqual(onlyIn(ci, plain), ['yarn workspace dsh-plugin-desktop-beta check:ci'])
})

test('beta check:ci differs from check by exactly verify:aa', () => {
  const plain = chain(beta.scripts, 'check')
  const ci = chain(beta.scripts, 'check:ci')
  assert.deepEqual(onlyIn(plain, ci), ['yarn run verify:aa'])
  assert.deepEqual(onlyIn(ci, plain), [])
})

test('CI runs check:ci and carries no runtime manifest rewrite', () => {
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
  assert.match(ci, /run: yarn check:ci/)
  assert.doesNotMatch(ci, /manifest\.scripts\.check/)
})
