/** Recovery must not depend on a running Host to recover the UI language. */
import { join } from 'node:path'
import { parseDocument } from 'yaml'
import { atomicJson, readPrivateFile } from './private-files.ts'
import { preferredDesktopLocale } from './menu-locale.ts'
import { normalizeDesktopLocale, type DesktopLocale } from './desktop-i18n.ts'

type Locale = DesktopLocale
export const INSTALLER_LANGUAGE_FILE = 'installer-language.txt'

function supported(value: unknown): Locale | undefined {
  return typeof value === 'string' ? normalizeDesktopLocale(value) : undefined
}

/**
 * Read the language chosen by the fresh-install NSIS package.
 * The marker is written beside `resources`; malformed or linked files are ignored.
 */
export function readInstallerLocale(file: string): Locale | undefined {
  try {
    return supported(readPrivateFile(file, 64)?.trim())
  } catch {
    return undefined
  }
}

export class NativeLocaleStore {
  constructor(private readonly home: string, private readonly installerLocale?: Locale) {}
  private get file(): string { return join(this.home, 'desktop-locale.json') }
  private read(): Record<string, Locale> {
    try {
      const value: unknown = JSON.parse(readPrivateFile(this.file, 64 * 1024) ?? '{}')
      if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
      return Object.fromEntries(Object.entries(value).filter(([, locale]) => supported(locale) !== undefined))
    } catch { return {} }
  }
  resolve(profile: string, fallback: string): Locale {
    // Only read literal locale overrides; never load a bundle or evaluate !!js.
    try {
      const text = readPrivateFile(join(this.home, 'profiles', profile, 'cordis.patch.yml'))
      const document = parseDocument(text ?? '[]', { logLevel: 'silent' })
      if (document.errors.length === 0) {
        const rows: unknown = document.toJS({ maxAliasCount: 100 })
        if (Array.isArray(rows)) {
          let preference: Locale | undefined
          for (const row of rows) {
            if (row?.id === 'locale' && row.disabled !== true && row.config && Object.hasOwn(row.config, 'preference')) {
              preference = supported(row.config.preference)
            }
          }
          if (preference) return preference
        }
      }
    } catch { /* Broken configuration must not prevent recovery from opening. */ }
    return supported(this.read()[profile]) ?? this.installerLocale ?? preferredDesktopLocale([fallback])
  }
  remember(profile: string, language: string): void {
    const locale = supported(language)
    if (!locale) return
    const saved = this.read()
    if (saved[profile] === locale) return
    atomicJson(this.file, { ...saved, [profile]: locale })
  }
}
