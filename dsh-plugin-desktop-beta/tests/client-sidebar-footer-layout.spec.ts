import { createElement } from 'react'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

function renderFooterContract(wide: boolean) {
  return renderToStaticMarkup(
    createElement('div', { className: 'footArea' },
      createElement('div', { className: 'footerActions' },
        createElement('div', { 'data-slot': 'sidebar.footer.action', style: { display: 'contents' } },
          ['market', 'plugins', 'updates'].map(id => createElement('button', {
            key: id,
            type: 'button',
            'data-entry': id,
            'data-wide': String(wide),
          }, wide ? `Footer ${id}` : id.slice(0, 1).toUpperCase())),
        ),
      ),
      createElement('div', { className: 'settingsArea' },
        createElement('div', { 'data-slot': 'sidebar.settings', style: { display: 'contents' } },
          createElement('button', {
            type: 'button',
            'data-seat': 'settings',
            'data-wide': String(wide),
          }, wide ? 'Settings' : 'S'),
        ),
      ),
    ),
  )
}

describe('desktop sidebar footer reproduction', () => {
  it('mirrors the current upstream footer slot contract with multiple wide entries', () => {
    const markup = renderFooterContract(true)
    expect(markup).toContain('class="footerActions"')
    expect(markup).toContain('data-slot="sidebar.footer.action"')
    expect(markup).toContain('style="display:contents"')
    expect(Array.from(markup.matchAll(/data-entry="([^"]+)"/g), match => match[1])).toEqual(['market', 'plugins', 'updates'])
    expect(markup).toContain('Footer market')
    expect(markup).toContain('Footer plugins')
    expect(markup).toContain('Footer updates')
    expect(markup).toContain('data-seat="settings"')
    expect(markup).toContain('>Settings<')
  })

  it('keeps the same three deterministic entries in the collapsed rail contract', () => {
    const markup = renderFooterContract(false)
    expect(Array.from(markup.matchAll(/data-entry="([^"]+)"/g), match => match[1])).toEqual(['market', 'plugins', 'updates'])
    expect(Array.from(markup.matchAll(/data-wide="false"/g))).toHaveLength(4)
    expect(markup).toContain('>M<')
    expect(markup).toContain('>P<')
    expect(markup).toContain('>U<')
    expect(markup).toContain('>S<')
  })

  it('keeps the stacked slot anchor from wrapping into sideways columns', () => {
    // dsh-session-manager adds `flex-wrap: wrap` to the slot anchor through a `:has()` selector
    // that outranks the stacking sheet; on the sheet's vertical column that turns the stack into
    // wrapped columns and grows a horizontal scrollbar again. The sheet must pin nowrap.
    const source = readFileSync(new URL('../src/client/sidebar-footer-styles.ts', import.meta.url), 'utf8')
    const rule = /body \[data-slot="sidebar\.footer\.action"\] \{([^}]*)\}/u.exec(source)
    expect(rule).not.toBeNull()
    expect(rule?.[1]).toContain('flex-wrap: nowrap')
  })

  it('wraps the expanded footer action row instead of overflowing it horizontally', () => {
    // The footer action slot carries every bottom entry (cost, session/workspace pairing,
    // archived, MCP connectors, market, settings); on a narrow sidebar the row must wrap
    // onto further lines rather than spill into a horizontal scrollbar.
    const bundle = readFileSync(createRequire(import.meta.url).resolve('@deepseek-ai/dsh-client-ui-sidebar/client'), 'utf8')
    const rules = [...bundle.matchAll(/[.\w-]*footerActions\{[^}]*\}/gu)].map(match => match[0])
    const expanded = rules.filter(rule => !rule.includes('collapsed'))
    expect(expanded.length).toBeGreaterThan(0)
    // The combined sizing rule and the dedicated display rule both describe the expanded
    // row; wrapping must be declared on the row's own rule.
    expect(expanded.join(';')).toContain('flex-wrap')
  })
})
