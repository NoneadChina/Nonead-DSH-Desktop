import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react'
import { Alert, AlertDescription } from '../../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/alert.tsx'
import { ScrollArea } from '../../../../dsh-plugin-desktop-beta/src/native-ui/components/ui/scroll-area.tsx'
import { cn } from '../../../../dsh-plugin-desktop-beta/src/native-ui/lib/utils.ts'
import { DesktopFrame } from '../../../../dsh-plugin-desktop-beta/src/native-ui/shared/DesktopFrame.tsx'
import { DesktopProfileSelector, type DesktopProfileSelectorItem } from '../../../../dsh-plugin-desktop-beta/src/native-ui/shared/ProfileSelector.tsx'
import {
  RecoveryActionFooter,
  RecoveryActionLink,
  RecoveryNoticeSurface,
  type RecoveryNotice,
} from '../../../../dsh-plugin-desktop-beta/src/native-ui/shared/RecoveryWindowPrimitives.tsx'
import { desktopRecoveryCopy } from '../../../../dsh-plugin-desktop-beta/src/recovery-copy.ts'
import { localizeCopyStrings } from '../localize-copy.ts'

const SCHEME = 'dsh-profile-selector:'

function decodeLocale(): string {
  return new URLSearchParams(window.location.search).get('locale') ?? 'en'
}

/**
 * Profile switcher for the native window. It keeps the shared page's protocol
 * and markup but localizes its copy in the requested shell locale.
 */
export function ProfileSelectorApp({ state: providedState, locale: providedLocale }: { readonly state?: { readonly locale: 'en' | 'zh'; readonly profiles: readonly DesktopProfileSelectorItem[]; readonly busy: boolean; readonly restartReady: boolean; readonly notice?: RecoveryNotice }; readonly locale?: string } = {}): JSX.Element {
  const state = providedState
  const locale = providedLocale ?? decodeLocale()
  const copy = localizeCopyStrings(locale, desktopRecoveryCopy(locale.startsWith('zh') ? 'zh' : 'en'))
  if (state === undefined) return <><DesktopFrame /><main className="dshNativeContent flex h-screen items-center justify-center p-6"><Alert variant="destructive"><AlertTriangle /><AlertDescription>{copy.profilesUnavailable}</AlertDescription></Alert></main></>

  return <><DesktopFrame /><main className={cn('dshNativeContent h-screen overflow-hidden p-5 sm:p-6', state.busy && 'pointer-events-none opacity-70')}>
    <section className="mx-auto flex h-full w-full max-w-2xl flex-col gap-4">
      <h1 className="sr-only">{copy.tabs.profiles}</h1>
      <ScrollArea className="min-h-0 flex-1 pr-3">
        <div className="pb-1">
          <DesktopProfileSelector
            profiles={state.profiles}
            labels={{
              title: copy.profiles,
              description: copy.profilesBody,
              current: copy.currentProfile,
              select: copy.switchProfile,
              empty: copy.profilesEmpty,
              create: copy.addProfile,
            }}
            selectHref={name => href('switch', name)}
            createHref={href('create')}
          />
        </div>
      </ScrollArea>
      <RecoveryActionFooter leading={<RecoveryActionLink href={href('cancel')} icon={<ArrowLeft />}>{copy.back}</RecoveryActionLink>}>
        <RecoveryActionLink href={href('restart')} icon={<RotateCcw />} variant={state.restartReady ? 'default' : 'outline'}>{copy.restart}</RecoveryActionLink>
      </RecoveryActionFooter>
    </section>
  </main><RecoveryNoticeSurface notice={state.notice} /></>
}

function href(action: 'cancel' | 'create' | 'restart' | 'switch', name?: string): string {
  const url = new URL(`${SCHEME}//${action}`)
  if (name !== undefined) url.searchParams.set('name', name)
  return url.href
}
