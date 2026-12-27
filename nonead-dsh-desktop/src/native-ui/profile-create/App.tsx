import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Alert, AlertDescription } from '../../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/alert.tsx'
import { Button } from '../../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/button.tsx'
import { Input } from '../../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/input.tsx'
import { Label } from '../../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/label.tsx'
import { DesktopFrame } from '../../../../dsh-plugin-desktop-beta/src/native-ui/shared/DesktopFrame.tsx'
import { desktopText } from '../../desktop-i18n.ts'

const SCHEME = 'dsh-profile-create:'

function submit(name: string): void {
  const url = new URL(`${SCHEME}//submit`)
  url.searchParams.set('name', name)
  window.location.assign(url.href)
}

/**
 * Isolated Profile creator rendered inside the native window. It matches the
 * shared beta page but resolves its copy in the requested shell locale.
 */
export function ProfileCreateApp({ onCreate, onCancel, locale }: { readonly onCreate?: (name: string) => Promise<void>; readonly onCancel?: () => void; readonly locale: string }): JSX.Element {
  const copy = {
    heading: desktopText(locale, '新建 Profile', 'Create a Profile'),
    description: desktopText(locale, '创建一个与桌面版兼容的 Profile，并设为下次启动时使用。', 'Create a Desktop-compatible Profile and select it for the next start.'),
    label: desktopText(locale, 'Profile 名称', 'Profile name'),
    placeholder: desktopText(locale, '例如：work', 'For example: work'),
    submit: desktopText(locale, '创建 Profile', 'Create Profile'),
    cancel: desktopText(locale, '取消', 'Cancel'),
    empty: desktopText(locale, '请输入 Profile 名称。', 'Enter a Profile name.'),
    failed: desktopText(locale, '无法创建 Profile，请检查名称后重试。', 'The Profile could not be created. Check the name and try again.'),
  }
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const reportError = (event: Event): void => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== 'string') return
      setError(event.detail)
      document.getElementById('profile-name')?.focus()
    }
    window.addEventListener('dsh-profile-create-error', reportError)
    return () => { window.removeEventListener('dsh-profile-create-error', reportError) }
  }, [])
  const onSubmit = (): void => {
    const trimmed = name.trim()
    if (trimmed.length === 0) {
      setError(copy.empty)
      return
    }
    if (!onCreate) { submit(trimmed); return }
    if (busy) return
    setBusy(true)
    void onCreate(trimmed).catch(() => { setError(copy.failed) }).finally(() => { setBusy(false) })
  }
  return <><DesktopFrame /><main className="dshNativeContent h-screen overflow-hidden p-6"><section className="mx-auto flex h-full w-full max-w-md flex-col">
    <header className="mb-5"><h1 className="text-lg leading-none font-semibold tracking-tight">{copy.heading}</h1><p className="mt-2 text-sm text-muted-foreground">{copy.description}</p></header>
    <div className="space-y-2">
      <Label htmlFor="profile-name">{copy.label}</Label>
      <Input disabled={busy} autoFocus id="profile-name" maxLength={255} onChange={event => { setName(event.target.value); setError('') }} onKeyDown={event => { if (event.key === 'Enter') onSubmit() }} placeholder={copy.placeholder} value={name} />
      {error.length > 0 ? <Alert aria-live="polite" variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
    </div>
    <footer className="mt-auto flex justify-end gap-2 pt-5">
      <Button disabled={busy} onClick={() => { if (onCancel) onCancel(); else window.location.assign(`${SCHEME}//cancel`) }} type="button" variant="outline"><X />{copy.cancel}</Button>
      <Button disabled={busy} onClick={onSubmit} type="button"><Plus />{copy.submit}</Button>
    </footer>
  </section></main></>
}
