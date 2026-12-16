import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { expect, it } from 'vitest'
import { verifyBundledSkills } from '../src/packaged-filesystem-smoke.ts'

it('discovers and reads shipped Cordis skills through fs-local in a plain app directory', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-packaged-skills-'))
  try {
    const app = join(root, 'resources', 'app')
    const preset = join(app, 'node_modules', '@deepseek-ai', 'dsh-agent-preset')
    mkdirSync(preset, { recursive: true })
    const require = createRequire(import.meta.url)
    cpSync(join(dirname(require.resolve('@deepseek-ai/dsh-agent-preset/package.json')), 'skills'),
      join(preset, 'skills'), { recursive: true })
    await expect(verifyBundledSkills(app)).resolves.toBeUndefined()
    // The preset ships more than one bundled skill, so every entry has to go
    // before discovery is expected to report an empty snapshot.
    for (const entry of readdirSync(join(preset, 'skills'))) {
      rmSync(join(preset, 'skills', entry), { recursive: true, force: true })
    }
    await expect(verifyBundledSkills(app)).rejects.toThrow('packaged skill discovery returned no skills')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
