import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DESKTOP_INSTALLER_QUIT_FLAG } from '../src/desktop-installer-quit.ts'

// LCIDs of the 8 installer languages (Windows locale ids, also what NSIS
// language files use - e.g. SimpChinese.nlf says LanguageID 2052). es_ES maps to
// SpanishInternational (3082) and pt_BR to PortugueseBR (1046), which is why the gate below
// compares LCIDs instead of language names.
const EIGHT_LANG_LCIDS = [1033, 2052, 1041, 3082, 1036, 1031, 1049, 1046]

// Both failure notices are split into title + hint, exactly like the Inno line's
// CannotCloseApp* / CannotCloseApp*Hint pair.
const CLOSE_APP_KEYS = [
  'dshCannotCloseAppInstall',
  'dshCannotCloseAppInstallHint',
  'dshCannotCloseAppUninstall',
  'dshCannotCloseAppUninstallHint',
]

function readInstallerScript(): string {
  return readFileSync(join(process.cwd(), 'build', 'installer.nsh'), 'utf8')
}

describe('Windows NSIS running-app handoff', () => {
  it('runs the close-app hook from customInit, before any page is shown', () => {
    const script = readInstallerScript()
    const closeMacro = script.indexOf('!macro dshInstallerCloseRunningApp')
    const initHook = script.indexOf('!macro customInit')

    expect(script).toContain('!ifndef BUILD_UNINSTALLER')
    expect(closeMacro).toBeGreaterThanOrEqual(0)
    // The hook must be defined before electron-builder reaches installer.nsi:80, and the
    // macro body must be the close-app routine, not a prompt.
    expect(initHook).toBeGreaterThan(closeMacro)
    expect(script.slice(initHook)).toContain('!insertmacro dshInstallerCloseRunningApp')
    expect(script).toContain('!insertmacro dshInstallerFindApp')
    expect(script).toContain(DESKTOP_INSTALLER_QUIT_FLAG)
    expect(script).toContain('$INSTDIR\\${APP_EXECUTABLE_FILENAME}')
  })

  it('closes the previous version instead of offering to skip it', () => {
    const script = readInstallerScript()

    // Bounded orderly window, then a forced-close loop with both soft and hard attempts.
    // $R1 rather than a declared Var: the throwaway stub would leave a Var "never set".
    expect(script).toContain('$R1 < 20')
    expect(script).toContain('Sleep 500')
    expect(script).toContain('$R1 < 6')
    expect(script).toContain('!insertmacro dshInstallerKillApp 0')
    expect(script).toContain('!insertmacro dshInstallerKillApp 1')
    expect(script).toContain('Stop-Process -Force')
    expect(script).toContain('taskkill /IM "${APP_EXECUTABLE_FILENAME}" /F')
    // The taskkill fallback must not carry an unexpanded %USERNAME% filter: nsExec
    // starts taskkill without cmd, so the literal filter matches no process at all.
    expect(script).not.toContain('USERNAME eq %USERNAME%')
    // 32-bit NSIS gets SysWOW64 PowerShell, where .Path of a 64-bit Electron process is
    // null. Detection and kill must match by process name instead of reading .Path.
    expect(script).toContain("($$_.ProcessName + '.exe') -ieq '${APP_EXECUTABLE_FILENAME}'")
    expect(script).not.toContain('$$_.Path')
    // Detection must not depend on PowerShell alone: tasklist covers hosts where Get-Process
    // cannot see the process at all.
    expect(script).toContain('tasklist /FI "IMAGENAME eq ${APP_EXECUTABLE_FILENAME}"')

    // Nothing may let the install continue while the previous version still runs.
    const initHook = script.indexOf('!macro customInit')
    const initBody = script.slice(initHook, script.indexOf('!macroend', initHook))
    expect(initBody).not.toContain('MessageBox')
    expect(script).not.toContain('MB_RETRYCANCEL')
    expect(script).toContain('MessageBox MB_ICONSTOP')
    expect(script).toContain('SetErrorLevel 2')
    expect(script).toContain('Quit')

    // The stock customCheckAppRunning prompt implementation must not be compiled in.
    const checkHook = script.indexOf('!macro customCheckAppRunning')
    expect(checkHook).toBeGreaterThan(0)
    const checkBody = script.slice(checkHook + '!macro customCheckAppRunning'.length)
    expect(checkBody.slice(0, checkBody.indexOf('!macroend'))).not.toContain('MessageBox')
  })

  it('keeps the throwaway uninstaller stub buildable on a machine running the app', () => {
    const script = readInstallerScript()

    // Everything except the (deliberately empty) customCheckAppRunning hook is compiled only
    // for the real installer; the release machine runs this app while the stub is built.
    expect(script).toContain('!ifndef BUILD_UNINSTALLER')
    expect(script).not.toContain('nsProcess::KillProcess')
    expect(script).not.toContain('getProcessInfo.nsh')
  })

  it('uninstall closes a running instance directly and reports in the UI language on failure', () => {
    const script = readInstallerScript()
    const uninstallHook = script.indexOf('!macro customUnInstall')

    expect(uninstallHook).toBeGreaterThan(0)
    const body = script.slice(uninstallHook, script.indexOf('!macroend', uninstallHook))

    // A silent uninstall must never delete files out from under a live instance: the close
    // attempt lives inside the "is running" branch. The real uninstaller executable is named
    // Un.exe, so the removed $EXEFILE "Uninstall" guard must not come back.
    expect(body).toContain('${if} $R0 == 0')
    expect(body).not.toContain('$EXEFILE')
    expect(body).not.toContain('MB_OKCANCEL')
    // Failure reports through the localized uninstall strings, not a hardcoded Chinese one.
    expect(body).toContain('`dshCannotCloseAppUninstall`')
    expect(body).toContain('`dshCannotCloseAppUninstallHint`')
    expect(script).not.toContain('还在运行中')

    // The refusal path inside the close macro takes the title/hint ids as arguments and
    // joins them with one line break, the shape Inno produces with #13#10.
    const closeHook = script.indexOf('!macro dshInstallerCloseRunningApp')
    expect(closeHook).toBeGreaterThan(0)
    const closeBody = script.slice(closeHook, script.indexOf('!macroend', closeHook))
    expect(closeBody).toContain('!macro dshInstallerCloseRunningApp _FAILTITLE _FAILHINT')
    expect(closeBody).toContain('$(${_FAILTITLE})$\\r$\\n$(${_FAILHINT})')
    // A silent install/uninstall must not hang on the notice; it still exits with code 2.
    expect(closeBody).toContain('/SD IDOK')
  })

  it('carries the close-app notices in all 8 installer languages', () => {
    const script = readInstallerScript()

    for (const key of CLOSE_APP_KEYS) {
      // Every language gets an explicit LangString line; English (1033) doubles as the
      // fallback for locales outside the 8.
      for (const lcid of EIGHT_LANG_LCIDS) {
        expect(script).toMatch(new RegExp(`^LangString ${key} +${lcid} `, 'm'))
      }
    }

    // Any CJK/Cyrillic content must live inside LangString lines - nowhere else may the
    // script hardcode a non-English UI string (the old uninstall prompt did).
    const lines = script.split(/\r?\n/)
    for (const line of lines) {
      if (/[\u4e00-\u9fff\u3040-\u30ff\u0400-\u04ff]/.test(line)) {
        expect(line.trim().startsWith('LangString')).toBe(true)
      }
    }

    // Texts reference the product by define, so a rename never strands stale wording.
    expect(script).toContain('Cannot close the running ${PRODUCT_NAME}."')
    // Title and hint stay separate keys, mirroring [CustomMessages] in the Inno line.
    expect(script).toContain('Quit it manually, then run this installer again."')
  })

  it('follows the Windows display language and only prompts when it is not among the 8', () => {
    const script = readInstallerScript()

    // The selector must NOT be the unconditional displayLanguageSelector behavior (that
    // would define DISPLAY_LANG_SELECTOR and prompt on every run). Our gate is a hook that
    // runs before installer.nsi's DISPLAY_LANG_SELECTOR branch - and it must carry the name
    // electron-builder actually inserts, `preInit` (installer.nsi:56). A differently named
    // macro compiles without ever running.
    expect(script).not.toContain('!define DISPLAY_LANG_SELECTOR')
    expect(script).not.toContain('customPreInit')
    const preInitHook = script.indexOf('!macro preInit')
    expect(preInitHook).toBeGreaterThan(0)
    const preInitBody = script.slice(preInitHook, script.indexOf('!macroend', preInitHook))

    // Windows reports a full LCID; map its primary language so regional variants
    // (en-GB, es-MX, fr-CA, pt-PT, ...) follow the display language too.
    expect(preInitBody).toContain('ReadEnvStr $0 "DSH_INSTALLER_LANGUAGE"')
    expect(preInitBody).toContain('!insertmacro dshInstallerSelectBundledLanguage')
    const languageHook = script.indexOf('!macro dshInstallerSelectBundledLanguage')
    expect(languageHook).toBeGreaterThan(0)
    const languageBody = script.slice(languageHook, script.indexOf('!macroend', languageHook))
    expect(languageBody).not.toContain('$R0 ==')
    expect(languageBody).toContain("System::Call 'kernel32::GetUserDefaultUILanguage() i .r0'")
    expect(languageBody).toContain('IntOp $0 $0 & 0x3FF')
    const mapHook = script.indexOf('!macro dshInstallerMapPrimaryLanguage')
    expect(mapHook).toBeGreaterThan(0)
    const mapBody = script.slice(mapHook, script.indexOf('!macroend', mapHook))
    expect(mapBody).not.toContain('$R0 ==')
    for (const lcid of EIGHT_LANG_LCIDS) {
      expect(mapBody).toContain(`StrCpy $LANGUAGE ${lcid}`)
    }
    for (const primary of ['4', '9', '17', '10', '12', '7', '25', '22']) {
      expect(mapBody).toContain(`\${_PRIMARY} == ${primary}`)
    }
    // The env var can only carry one of the 8 known LCIDs.
    const validationHook = script.indexOf('!macro dshInstallerValidateBundledLanguage')
    expect(validationHook).toBeGreaterThan(0)
    const validationBody = script.slice(validationHook, script.indexOf('!macroend', validationHook))
    for (const lcid of EIGHT_LANG_LCIDS) {
      expect(validationBody).toContain(`${lcid}`)
    }

    const selectorAt = preInitBody.indexOf('!insertmacro MUI_LANGDLL_DISPLAY')
    expect(selectorAt).toBeGreaterThan(0)
    // The selector sits in the unknown-language fallback, which the elevated inner instance
    // never enters (so one run never asks twice).
    const unknownAt = preInitBody.indexOf('${elseIf} ${UAC_IsInnerInstance}')
    expect(unknownAt).toBeGreaterThan(0)
    expect(selectorAt).toBeGreaterThan(unknownAt)
    expect(preInitBody).toContain('${if} ${Silent}')
    // The selected language is exported for the UAC-elevated child and the inner instance
    // reuses it instead of prompting or falling back to the first compiled language.
    expect(preInitBody).toContain("SetEnvironmentVariable(t \"DSH_INSTALLER_LANGUAGE\"")

    // The uninstaller has no selector; it also follows the display language with English fallback.
    const unInitHook = script.indexOf('!macro customUnInit')
    expect(unInitHook).toBeGreaterThan(0)
    const unInitBody = script.slice(unInitHook, script.indexOf('!macroend', unInitHook))
    expect(unInitBody).toContain('!insertmacro dshInstallerSelectBundledLanguage')
    expect(unInitBody).toContain('StrCpy $LANGUAGE 1033')

    // The stub build must stay dialog-free; preInit is install-side only.
    const guard = script.indexOf('!ifndef BUILD_UNINSTALLER')
    expect(guard).toBeGreaterThan(0)
    expect(preInitHook).toBeGreaterThan(guard)
  })

  it('records the language used by Setup beside resources for the first-launch wizard', () => {
    const script = readInstallerScript()
    const installHook = script.indexOf('!macro customInstall')
    expect(installHook).toBeGreaterThan(0)
    const installBody = script.slice(installHook, script.indexOf('!macroend', installHook))
    expect(installBody).toContain('!insertmacro dshInstallerLocaleCode')
    expect(installBody).toContain('FileOpen $R8 "$INSTDIR\\installer-language.txt" w')
    expect(installBody).toContain('FileWrite $R8 "$dshInstallerLocale$\\r$\\n"')
    expect(installBody).toContain('FileClose $R8')

    const codeHook = script.indexOf('!macro dshInstallerLocaleCode')
    expect(codeHook).toBeGreaterThan(0)
    const codeBody = script.slice(codeHook, script.indexOf('!macroend', codeHook))
    for (const [lcid, locale] of [[2052, 'zh'], [1033, 'en'], [1041, 'ja'], [3082, 'es'], [1036, 'fr'], [1031, 'de'], [1049, 'ru'], [1046, 'pt']] as const) {
      expect(codeBody).toContain(`$LANGUAGE == ${lcid}`)
      expect(codeBody).toContain(`StrCpy $dshInstallerLocale "${locale}"`)
    }
    expect(codeBody).toMatch(/\$\{else\}\s+StrCpy \$dshInstallerLocale "en"/)
  })
})
