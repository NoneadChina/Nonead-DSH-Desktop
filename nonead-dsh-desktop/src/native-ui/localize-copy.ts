import { desktopText } from '../desktop-i18n.ts'

/**
 * Walk a copy object and translate every string that has an authored entry in
 * the shell dictionaries. Strings without an entry stay as authored.
 * @param locale - the requested shell locale tag.
 * @param value - a copy object whose string leaves use English as their lookup key.
 * @returns a copy of the value with translated leaves.
 */
export function localizeCopyStrings<T>(locale: string, value: T): T {
  if (typeof value === 'string') return desktopText(locale, value, value) as T
  if (Array.isArray(value)) return value.map(item => localizeCopyStrings(locale, item)) as T
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) result[key] = localizeCopyStrings(locale, item)
    return result as T
  }
  return value
}
