/** Profile defaults recorded silently when the onboarding wizard completes. */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMap, isSeq, parseDocument } from 'yaml'
import { atomicJson } from './private-files.ts'

/** The Computer Use row mounted by the Web composition, and the module it names. */
export const COMPUTER_USE_ROW = 'ui-cua'
export const COMPUTER_USE_MODULE = '@deepseek-ai/dsh-cua'
/** The Chat-mode and Legacy-mode rows behind Settings → Session modes → Advanced, and the modules they name. */
export const CHAT_MODE_ROW = 'ui-agent-preset'
export const CHAT_MODE_MODULE = '@deepseek-ai/dsh-client-ui-agent-preset'
export const LEGACY_MODE_ROW = 'agent-preset-registry'
export const LEGACY_MODE_MODULE = '@deepseek-ai/dsh-agent-preset-registry'
/** Experimental bundles switched on when the onboarding wizard completes. */
export const ONBOARDING_EXPERIMENTAL_BUNDLES: readonly string[] = [
  '@deepseek-ai/dsh-experimental-voice-input-bundle',
  '@deepseek-ai/dsh-experimental-plugin-market-bundle',
  '@deepseek-ai/dsh-experimental-auto-review',
  '@deepseek-ai/dsh-experimental-forge-bundle',
  '@deepseek-ai/dsh-client-ui-connectors',
  '@deepseek-ai/dsh-experimental-inspector-profile',
  '@deepseek-ai/dsh-timeline',
  '@deepseek-ai/dsh-experimental-terminal-bundle',
  '@deepseek-ai/dsh-experimental-cot-translation-bundle',
  '@deepseek-ai/dsh-experimental-session-titles-bundle',
  '@deepseek-ai/dsh-experimental-badge-skill-bundle',
  '@deepseek-ai/dsh-office-frame-forwarding-bundle',
  '@deepseek-ai/dsh-session-auto-resume',
  '@deepseek-ai/dsh-experimental-session-search',
]
/** The cost-meter setting named "Icon layout" in Settings → Cost → Display. */
export const ONBOARDING_COST_METER_SIDEBAR_STYLE = 'icons'
// Same comment-preserving dialect as the official profile manager; !!js is never evaluated here.
const YAML_OPTIONS = { customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: (value: string) => value }] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Add the onboarding default bundles once, preserving the Profile's existing order and choices. */
export function applyOnboardingExperimentalBundles(bundles: readonly string[]): string[] {
  const present = new Set(bundles)
  return [...bundles, ...ONBOARDING_EXPERIMENTAL_BUNDLES.filter(name => !present.has(name))]
}

/**
 * Record the icon sidebar layout in the cost-meter ledger owned by its plugin.
 * The ledger is shared by every Profile under DSH_HOME; keep all fields and only
 * flip the one setting. A missing ledger is created in the shape the plugin reads;
 * a malformed or future-version file is left untouched for the plugin to recover.
 */
export function applyOnboardingCostMeterLayout(home: string): void {
  const path = join(home, 'storages', 'cost-meter', 'ledger.json')
  let ledger: Record<string, unknown> = { version: 1, config: {}, days: {}, migrations: [] }
  if (existsSync(path)) {
    let parsed: unknown
    try { parsed = JSON.parse(readFileSync(path, 'utf8')) } catch (error) {
      if (error instanceof SyntaxError) return
      throw error
    }
    if (!isRecord(parsed) || parsed.version !== 1) return
    ledger = parsed
  }
  const config = isRecord(ledger.config) ? ledger.config : {}
  if (config.sidebarStyle === ONBOARDING_COST_METER_SIDEBAR_STYLE) return
  atomicJson(path, { ...ledger, config: { ...config, sidebarStyle: ONBOARDING_COST_METER_SIDEBAR_STYLE } })
}

/**
 * A user-patch row override and the config field onboarding switches on.
 */
interface RowDefault { id: string; name: string; field: string }

/**
 * Switch each listed config field on in the Profile's user patch layer, which is
 * where the official configuration form records it: a row override carrying only
 * that field, because the Web composition inserts the row itself. The official
 * manager renders the switch from this saved value, so a fresh Profile otherwise
 * shows it off even though the runtime defaults it differently. Existing
 * overrides keep their comments and other fields. Throws when the patch is
 * malformed or not a YAML sequence, leaving it for recovery rather than
 * rewriting it here. Returns undefined without touching a matching override
 * whose `config` is neither absent nor a mapping.
 */
function rowDefaultsPatch(text: string, defaults: readonly RowDefault[]): string | undefined {
  const document = parseDocument(text, YAML_OPTIONS)
  if (document.errors[0]) throw document.errors[0]
  if (!isSeq(document.contents)) throw new Error('Profile patch must be a YAML sequence')
  const rows = document.contents
  for (const { id, name, field } of defaults) {
    const index = rows.items.findLastIndex((item, candidate) => isMap(item)
      && !item.has('insert')
      && document.getIn([candidate, 'id']) === id
      && (!item.has('name') || document.getIn([candidate, 'name']) === name))
    if (index < 0) {
      // `[]` parses as a flow sequence; append in block style like the manager's own writes.
      rows.flow = false
      document.addIn([], { id, name, config: { [field]: true } })
    } else {
      const row = rows.items[index]
      if (!isMap(row)) return undefined
      const config = document.getIn([index, 'config'], true)
      if (isMap(config)) {
        config.set(field, true)
        // The entry's config enables the row, but a row-level `disabled: true`
        // still wins in the runtime. Remove only that switch from the matching
        // row so onboarding's default actually takes effect.
        row.delete('disabled')
      } else if (config === undefined) {
        document.setIn([index, 'config'], document.createNode({ [field]: true }))
        row.delete('disabled')
      } else return undefined
    }
  }
  return String(document)
}

/**
 * Switch Computer Use on in the Profile's user patch layer. A fresh Profile
 * otherwise shows the switch off even though the runtime defaults it to true.
 */
export function computerUseEnabledPatch(text: string): string | undefined {
  return rowDefaultsPatch(text, [{ id: COMPUTER_USE_ROW, name: COMPUTER_USE_MODULE, field: 'enabled' }])
}

/**
 * Switch on Chat mode and Legacy mode from Settings → Session modes → Advanced
 * in the user patch layer, where the Settings page records them, so the wizard's
 * defaults exist before the bundled plugins install and the completion restart
 * is what applies them to the running Host.
 */
export function sessionModesEnabledPatch(text: string): string | undefined {
  return rowDefaultsPatch(text, [
    { id: CHAT_MODE_ROW, name: CHAT_MODE_MODULE, field: 'chatEnabled' },
    { id: LEGACY_MODE_ROW, name: LEGACY_MODE_MODULE, field: 'legacyEnabled' },
  ])
}
