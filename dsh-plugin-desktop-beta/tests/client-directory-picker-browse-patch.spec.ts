import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Derived, not hand-written: the beta channel's pinned core is the single source of truth
// for the patch filename, so a core bump does not strand this spec on a deleted patch.
const runtimeVersion = String(JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).dependencies['@deepseek-ai/dsh'])
const patch = readFileSync(new URL(
  `../../patches/dsh-client-ui-directory-picker-browse@${runtimeVersion}.patch`,
  import.meta.url,
), 'utf8')

// The alpha client ships as one minified line, so the upstream text this patch
// anchors on carries no spaces between tokens; declarations stay formatted.
describe('0.4.0-alpha.1 browse directory-picker client patch', () => {
  it('publishes the Windows bridge through the compiled flow and declarations', () => {
    for (const marker of [
      '__DSH_DESKTOP_PICK_DIRECTORY__',
      '__DSH_DESKTOP_VALIDATE_DIRECTORY__',
      'pickNativeDirectory?: (() => Promise<string | null>) | undefined;',
      'validateDirectory?: ((path: string) => Promise<boolean>) | undefined;',
      'readonly nativePicker: string;',
      '"browser.nativePicker":`使用 Windows 选择文件夹`',
      '"browser.nativePicker":`Choose with Windows`',
      'icon:(0,react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconFolderOpenRegular,{size:14}),',
    ]) {
      expect(patch).toContain(marker)
    }
    // 0.1.7 dropped the size-suffixed icon family; an undefined element type crashes the dialog.
    expect(patch).not.toContain('IconFolderOpen16')
  })

  it('validates native and browser choices while keeping cancellation and busy work in the panel', () => {
    for (const marker of [
      'const parentInert=busy||folderDraft!==null||nativePicking||validatingDirectory;',
      'if(folderDraft===null&&!busy&&!nativePicking&&!validatingDirectory)onClose()',
      '"aria-busy":nativePicking||void 0,',
      'disabled:parentInert,',
      'if(path!==null)openDirectory(path)',
      'if(targetPath===null)return;openDirectory(targetPath)',
      'Promise.resolve().then(()=>validateDirectory(path)).then(allowed=>{',
      'if(allowed)onOpen(path)',
    ]) {
      expect(patch).toContain(marker)
    }
    expect(patch).not.toContain('if (path === null) onClose()')
  })
})
