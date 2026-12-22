import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { INSTALLER_LANGUAGE_FILE, NativeLocaleStore, readInstallerLocale } from '../src/native-locale.ts'

const homes: string[] = []
function fixture() {
  const home = mkdtempSync(join(tmpdir(), 'next-locale-')); homes.push(home)
  const profile = join(home, 'profiles', 'work'); mkdirSync(profile, { recursive: true })
  return { home, patch: join(profile, 'cordis.patch.yml'), store: new NativeLocaleStore(home) }
}
afterEach(() => { for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true }) })

it('retains the resolved UI language across restart even when profile YAML prevents Host startup', () => {
  const { home, patch, store } = fixture()
  store.remember('work', 'zh-CN')
  writeFileSync(patch, '[]\nbroken: [\n')
  expect(new NativeLocaleStore(home).resolve('work', 'en-US')).toBe('zh')
  expect(readFileSync(patch, 'utf8')).toBe('[]\nbroken: [\n')
  expect(new NativeLocaleStore(home).resolve('other', 'en-US')).toBe('en')
})

it('reads an explicit locale without booting plugins or evaluating YAML expressions', () => {
  const { patch, store } = fixture()
  store.remember('work', 'en')
  writeFileSync(patch, '- id: locale\n  config: { preference: zh }\n- id: other\n  disabled: !!js "throw new Error(\'never execute\')"\n')
  expect(store.resolve('work', 'en')).toBe('zh')
  writeFileSync(patch, '- id: locale\n  config: { preference: en }\n')
  expect(store.resolve('work', 'zh')).toBe('en')
})

it('uses system Chinese on the first failed boot and tolerates damaged cache files', () => {
  const { home, patch, store } = fixture()
  writeFileSync(patch, 'invalid: [')
  writeFileSync(join(home, 'desktop-locale.json'), '{bad json')
  expect(store.resolve('work', 'zh-Hans-CN')).toBe('zh')
  store.remember('work', 'zh-CN')
  expect(store.resolve('work', 'en')).toBe('zh')
  store.remember('work', 'not a language')
  expect(store.resolve('work', 'en')).toBe('zh')
})

it('opens a fresh install in the language chosen by Setup until the user chooses another', () => {
  const { home, patch } = fixture()
  const installed = new NativeLocaleStore(home, 'ja')
  writeFileSync(patch, 'invalid: [')
  expect(installed.resolve('work', 'zh-Hans-CN')).toBe('ja')
  expect(new NativeLocaleStore(home).resolve('work', 'en')).toBe('en')

  installed.remember('work', 'en')
  expect(installed.resolve('work', 'ja')).toBe('en')

  writeFileSync(patch, '- id: locale\n  config: { preference: de }\n')
  expect(installed.resolve('work', 'en')).toBe('de')
})

it('accepts only a well-formed supported installer language marker', () => {
  const { home } = fixture()
  const marker = join(home, INSTALLER_LANGUAGE_FILE)
  writeFileSync(marker, 'zh-CN\r\n')
  expect(readInstallerLocale(marker)).toBe('zh')
  writeFileSync(marker, 'ja\n')
  expect(readInstallerLocale(marker)).toBe('ja')
  writeFileSync(marker, 'klingon\n')
  expect(readInstallerLocale(marker)).toBeUndefined()
  expect(readInstallerLocale(join(home, 'missing.txt'))).toBeUndefined()
})
