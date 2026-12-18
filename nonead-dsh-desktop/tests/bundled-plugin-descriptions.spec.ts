import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DESKTOP_LOCALES } from '../src/desktop-i18n.ts'
import {
  BUNDLED_PLUGIN_DESCRIPTIONS,
  bundledPluginDescription,
} from '../src/native-ui/bundled-plugin-descriptions.ts'

const manifest = JSON.parse(
  readFileSync(new URL('../../plugin/manifest.json', import.meta.url), 'utf8'),
) as { plugins: { name: string; description?: string; descriptionEn?: string }[] }

describe('bundled plugin descriptions', () => {
  it('covers every plugin shipped in plugin/manifest.json', () => {
    const names = manifest.plugins.map(plugin => plugin.name)
    expect(names.length).toBe(25)
    expect(Object.keys(BUNDLED_PLUGIN_DESCRIPTIONS).sort()).toEqual([...names].sort())
  })

  it('serves a non-empty description in every desktop language', () => {
    for (const plugin of manifest.plugins) {
      for (const locale of DESKTOP_LOCALES) {
        const text = bundledPluginDescription(plugin.name, locale, plugin.description, plugin.descriptionEn)
        expect(text?.trim(), `${plugin.name} [${locale}]`).toBeTruthy()
      }
    }
  })

  it('keeps the Chinese and English copies distinct from each other', () => {
    for (const plugin of manifest.plugins) {
      const descriptions = BUNDLED_PLUGIN_DESCRIPTIONS[plugin.name]!
      expect(descriptions.zh).not.toBe(descriptions.en)
    }
  })

  it('falls back to the manifest text for plugins that are not in the catalogue', () => {
    expect(bundledPluginDescription('@example/unknown', 'zh', '中文说明', 'English text')).toBe('中文说明')
    expect(bundledPluginDescription('@example/unknown', 'ja', '中文说明', 'English text')).toBe('English text')
    expect(bundledPluginDescription('@example/unknown', 'de', undefined, 'English text')).toBe('English text')
    expect(bundledPluginDescription('@example/unknown', 'de', undefined, undefined)).toBeUndefined()
  })
})
