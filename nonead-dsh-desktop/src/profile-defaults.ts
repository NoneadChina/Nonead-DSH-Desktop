/** Profile defaults recorded silently when the onboarding wizard completes. */
import { isMap, isSeq, parseDocument } from 'yaml'

/** The Computer Use row mounted by the Web composition, and the module it names. */
export const COMPUTER_USE_ROW = 'ui-cua'
export const COMPUTER_USE_MODULE = '@deepseek-ai/dsh-cua'
// Same comment-preserving dialect as the official profile manager; !!js is never evaluated here.
const YAML_OPTIONS = { customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: (value: string) => value }] }

/**
 * Switch Computer Use on in the Profile's user patch layer, which is where the
 * official configuration form records it: a row override carrying only the
 * `enabled` config field, because the Web composition inserts the row itself.
 * The official manager renders the switch from this saved value, so a fresh
 * Profile otherwise shows it off even though the runtime defaults it to true.
 * Existing overrides keep their comments and other fields.
 * Throws when the patch is malformed or not a YAML sequence, leaving it for
 * recovery rather than rewriting it here. Returns undefined without touching a
 * matching override whose `config` is neither absent nor a mapping.
 */
export function computerUseEnabledPatch(text: string): string | undefined {
  const document = parseDocument(text, YAML_OPTIONS)
  if (document.errors[0]) throw document.errors[0]
  if (!isSeq(document.contents)) throw new Error('Profile patch must be a YAML sequence')
  const rows = document.contents
  const index = rows.items.findLastIndex((item, candidate) => isMap(item)
    && !item.has('insert')
    && document.getIn([candidate, 'id']) === COMPUTER_USE_ROW
    && (!item.has('name') || document.getIn([candidate, 'name']) === COMPUTER_USE_MODULE))
  if (index < 0) {
    // `[]` parses as a flow sequence; append in block style like the manager's own writes.
    rows.flow = false
    document.addIn([], { id: COMPUTER_USE_ROW, name: COMPUTER_USE_MODULE, config: { enabled: true } })
  } else {
    const config = document.getIn([index, 'config'], true)
    if (isMap(config)) config.set('enabled', true)
    else if (config === undefined) document.setIn([index, 'config'], document.createNode({ enabled: true }))
    else return undefined
  }
  return String(document)
}
