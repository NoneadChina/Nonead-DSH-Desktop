import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The desktop app ships patched kernel client bundles (`patches/*.patch`). When a
// patch is rebased onto a new kernel version, an edited reference can silently
// lose part of a bundler-generated module alias (e.g.
// `_deepseek_ai_dsh_client_ui_primitives_client` -> `_deepseek_ai_dsh_client_ui_primitives`).
// The bundle still loads, but the slot entry crashes at runtime with
// `ReferenceError` and the affected surface renders blank. Every `_deepseek*`
// alias referenced as `alias.member` must therefore be declared in the bundle.
const DEEPSEEK_NAMESPACES = [
  fileURLToPath(new URL('../node_modules/@deepseek-ai', import.meta.url)),
  fileURLToPath(new URL('../../dsh-plugin-desktop-beta/node_modules/@deepseek-ai', import.meta.url)),
]

function undeclaredModuleAliases(source: string): string[] {
  const used = new Set<string>()
  for (const match of source.matchAll(/(?<![\w$])(_[A-Za-z0-9_]+)\./gu)) {
    const alias = match[1]!
    if (alias.startsWith('_deepseek')) used.add(alias)
  }
  const missing: string[] = []
  for (const alias of used) {
    if (!new RegExp(`(?:var|let|const|function|class)\\s+${alias}\\b`, 'u').test(source)) missing.push(alias)
  }
  return missing
}

describe('patched kernel client bundles', () => {
  it('only reference module aliases each bundle declares', () => {
    const bundles = DEEPSEEK_NAMESPACES.flatMap((namespace) => {
      if (!existsSync(namespace)) return []
      return readdirSync(namespace, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => join(namespace, entry.name, 'lib', 'client.js'))
        .filter(path => existsSync(path))
    })
    expect(bundles.length).toBeGreaterThan(0)
    const broken = bundles.flatMap(path => undeclaredModuleAliases(readFileSync(path, 'utf8'))
      .map(alias => `${path} -> ${alias}`))
    expect(broken).toEqual([])
  })
})
