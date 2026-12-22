import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import {
  NEXT_DESKTOP_SETTINGS_CSS,
  installNextDesktopSettingsStyles,
} from '../src/client/settings-styles.ts'

/**
 * The appearance sheet is deliberately scoped to Next Desktop's wrapper. The
 * same shared form is still rendered by the legacy client, so a selector that
 * escapes this root would silently restyle that product too.
 */
function selectorsIn(css: string): string[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const found: string[] = []
  const visit = (text: string): void => {
    let start = 0
    for (let index = 0; index < text.length; index += 1) {
      if (text[index] === '{') {
        const prelude = text.slice(start, index).trim()
        let depth = 1
        let end = index + 1
        while (end < text.length && depth > 0) {
          if (text[end] === '{') depth += 1
          else if (text[end] === '}') depth -= 1
          end += 1
        }
        const body = text.slice(index + 1, end - 1)
        if (prelude.startsWith('@media')) visit(body)
        else if (!prelude.startsWith('@')) found.push(...prelude.split(',').map(selector => selector.trim()))
        index = end - 1
        start = end
      } else if (text[index] === ';') {
        start = index + 1
      }
    }
  }
  visit(source)
  return found
}

describe('Next Desktop settings appearance', () => {
  const selectors = selectorsIn(NEXT_DESKTOP_SETTINGS_CSS)

  it('scopes every selector to the Next Desktop settings root', () => {
    expect(selectors.length).toBeGreaterThan(30)
    expect(selectors.filter(selector => !selector.startsWith('[data-next-desktop-settings]'))).toEqual([])
  })

  it('keeps intentional interaction and accessibility states in the sheet', () => {
    const css = NEXT_DESKTOP_SETTINGS_CSS
    expect(selectors).toContain('[data-next-desktop-settings] .dshDesktopSettingsChoice[data-selected="true"]')
    expect(selectors).toContain('[data-next-desktop-settings] .dshDesktopSettingsChoice:focus-visible')
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
    expect(css).toContain('@media (max-width: 720px)')
    expect(css).not.toContain('!important')
  })

  it('mounts one plugin-owned style and removes only its own node', () => {
    class FakeStyle {
      id = ''
      textContent = ''
      dataset: Record<string, string> = {}
      remove = vi.fn(() => { mounted.delete(this.id) })
    }
    const created: FakeStyle[] = []
    const mounted = new Map<string, FakeStyle>()
    vi.stubGlobal('document', {
      getElementById: (id: string) => mounted.get(id) ?? null,
      createElement: () => {
        const style = new FakeStyle()
        created.push(style)
        return style
      },
      head: { appendChild: (style: FakeStyle) => { mounted.set(style.id, style) } },
    })
    try {
      const dispose = installNextDesktopSettingsStyles()
      expect(created).toHaveLength(1)
      const style = created[0]
      if (style === undefined) throw new Error('appearance style was not created')
      expect(style.id).toBe('dsh-next-desktop-settings-styles')
      expect(style.textContent).toBe(NEXT_DESKTOP_SETTINGS_CSS)
      expect(style.dataset).toMatchObject({
        plugin: 'nonead-dsh-desktop',
        pluginCss: 'nonead-dsh-desktop/next-desktop-settings',
      })
      // A second boot while the sheet is present reuses it instead of duplicating CSS.
      installNextDesktopSettingsStyles()()
      expect(created).toHaveLength(1)
      expect(mounted.size).toBe(1)
      dispose()
      expect(mounted.size).toBe(0)
      expect(style.remove).toHaveBeenCalledOnce()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('tolerates a headless boot without a document', () => {
    vi.stubGlobal('document', undefined)
    try {
      expect(() => installNextDesktopSettingsStyles()).not.toThrow()
      expect(() => installNextDesktopSettingsStyles()()).not.toThrow()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('registers Desktop at the largest safe navigation order', () => {
    const source = readFileSync(new URL('../src/client/index.ts', import.meta.url), 'utf8')
    const registration = source.match(/name: 'settings\.section', id: 'desktop',[^}]*order: Number\.MAX_SAFE_INTEGER/s)
    expect(registration).not.toBeNull()
    // The shared settings shell sorts ascending. No finite third-party order can
    // sort after MAX_SAFE_INTEGER, so Desktop stays the final navigation entry.
    expect(Number.MAX_SAFE_INTEGER).toBeGreaterThan(100)
  })
})
