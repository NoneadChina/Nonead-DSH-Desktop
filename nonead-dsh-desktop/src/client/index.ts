/** Compose Next capabilities into the official frontend. */
import { createElement, useEffect, useState } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { installDesktopSettingsStyles } from '../../../dsh-plugin-desktop-beta/src/client/desktop-settings-styles.ts'
import { installSidebarFooterStyles } from '../../../dsh-plugin-desktop-beta/src/client/sidebar-footer-styles.ts'
import { NextSettingsAdapter } from './settings-adapter.ts'
import { NextDesktopSettings, NextDesktopActions } from './settings.tsx'
import { installWindowStyles } from './styles.ts'
import { registerDesktopOnboarding } from '../../../dsh-plugin-desktop-beta/src/client/onboarding.tsx'
import { Onboarding } from '../native-ui/onboarding.tsx'
import '../../../dsh-plugin-desktop-beta/src/client/onboarding.css'
import { installPermissionStyles } from './permission-styles.ts'
import { DesktopSettingsLauncher } from './settings-launcher.tsx'
import { installSettingsLauncherStyles } from './settings-launcher-styles.ts'
import { desktopDirectoryPicker, registerDesktopDirectoryPicker } from './directory-picker.ts'
import { SettingsRequests } from './settings-requests.tsx'
import type { DesktopSettingsLocaleKey } from '../../../dsh-plugin-desktop-beta/src/client/desktop-settings-locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'desktop.settings': DesktopSettingsLocaleKey
    'nonead-dsh-desktop': 'settings' | 'settingsTrigger' | 'language' | 'safeMode' | 'safeModeDetail' | 'recovery' | 'dismiss'
  }
}

export const inject = ['slots', 'layout', 'locale']

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register('nonead-dsh-desktop', {
    zh: { settings: '桌面设置', settingsTrigger: '设置', language: 'zh', safeMode: '安全模式', safeModeDetail: '当前使用临时环境。退出安全模式并重启后返回原 Profile，临时数据不会保留。', dismiss: '关闭提示', recovery: '打开恢复助手' },
    en: { settings: 'Desktop settings', settingsTrigger: 'Settings', language: 'en', safeMode: 'Safe mode', safeModeDetail: 'You are using a temporary environment. Exiting Safe Mode and restarting returns to the original Profile and removes the temporary data.', dismiss: 'Dismiss notice', recovery: 'Open recovery assistant' },
    ja: { settings: 'デスクトップ設定', settingsTrigger: '設定', language: 'ja', safeMode: 'セーフモード', safeModeDetail: '現在は一時環境を使用しています。セーフモードを終了して再起動すると元のプロファイルに戻り、一時データは削除されます。', dismiss: '通知を閉じる', recovery: '復旧アシスタントを開く' },
    es: { settings: 'Configuración del escritorio', settingsTrigger: 'Configuración', language: 'es', safeMode: 'Modo de seguridad', safeModeDetail: 'Estás usando un entorno temporal. Salir del modo de seguridad y reiniciar vuelve al Perfil original y elimina los datos temporales.', dismiss: 'Descartar aviso', recovery: 'Abrir el asistente de recuperación' },
    fr: { settings: 'Paramètres du bureau', settingsTrigger: 'Paramètres', language: 'fr', safeMode: 'Mode sans échec', safeModeDetail: 'Vous utilisez un environnement temporaire. Quitter le mode sans échec et redémarrer revient au Profil d’origine et supprime les données temporaires.', dismiss: 'Fermer l’avis', recovery: 'Ouvrir l’assistant de récupération' },
    de: { settings: 'Desktop-Einstellungen', settingsTrigger: 'Einstellungen', language: 'de', safeMode: 'Abgesicherter Modus', safeModeDetail: 'Sie verwenden eine temporäre Umgebung. Wenn Sie den abgesicherten Modus beenden und neu starten, kehren Sie zum ursprünglichen Profil zurück; temporäre Daten werden entfernt.', dismiss: 'Hinweis schließen', recovery: 'Wiederherstellungsassistent öffnen' },
    ru: { settings: 'Настройки рабочего стола', settingsTrigger: 'Настройки', language: 'ru', safeMode: 'Безопасный режим', safeModeDetail: 'Вы используете временную среду. При выходе из безопасного режима и перезапуске приложение вернётся к исходному профилю, а временные данные будут удалены.', dismiss: 'Закрыть уведомление', recovery: 'Открыть помощник восстановления' },
    pt: { settings: 'Configurações da área de trabalho', settingsTrigger: 'Configurações', language: 'pt', safeMode: 'Modo de segurança', safeModeDetail: 'Você está usando um ambiente temporário. Sair do Modo de segurança e reiniciar retorna ao Perfil original e remove os dados temporários.', dismiss: 'Dispensar aviso', recovery: 'Abrir o assistente de recuperação' },
  }), 'Next settings and recovery labels')
  ctx.effect(() => installDesktopSettingsStyles('nonead-dsh-desktop'), 'Shared Desktop settings styles')
  ctx.effect(installPermissionStyles, 'Permission dialog styles')
  // The Desktop window adds workspaces through the system folder dialog like upstream
  // Desktop, whatever directory flow the Host mounted; ordinary browsers have no bridge.
  const directoryPicker = desktopDirectoryPicker()
  if (directoryPicker) registerDesktopDirectoryPicker(ctx, directoryPicker)
  registerDesktopOnboarding(ctx, (snapshot, locale, finish, renderNavigation) => createElement(Onboarding, {
    embedded: true,
    renderNavigation,
    locale,
    state: {
      selected: snapshot.profile,
      features: {
        remoteControl: snapshot.input.aaEnabled ?? false,
      },
      // Pass the stored flag through unchanged: `undefined` means the Profile never
      // recorded one, and the wizard's own documented default then keeps Computer Use
      // on instead of this hand-off turning it off behind the user's back.
      onboardingComputerUse: snapshot.computerUse,
    },
    bridge: {
      command: async command => {
        if (command.type === 'onboarding-skip') return finish(snapshot.profile)
        if (command.type !== 'onboarding-complete') throw new Error('Unexpected onboarding command')
        const { appVersion: _version, profileName: _profile, platform: _platform, ...selection } = snapshot.input
        await finish(snapshot.profile, {
          ...selection,
          aaEnabled: command.features.remoteControl,
          computerUse: command.computerUse,
        })
      },
    },
  }))
  if (window.desktopNext) {
    const permissions = window.desktopNext.permissions
    if (permissions) ctx.effect(() => {
      const dispose = ctx.reflect.provide('desktopPermissions', permissions)
      return () => { void dispose() }
    }, 'Native Desktop permissions')
    ctx.effect(installSidebarFooterStyles, 'Shared Desktop sidebar footer layout')
    ctx.effect(installSettingsLauncherStyles, 'Direct settings trigger styles')
    // Upstream's account launcher turns the sidebar settings seat into a menu whose first item is
    // Settings. This product keeps one click as one Settings entry, so the single-cardinality seat
    // is shadowed at a lower priority; the account section registers separately and stays.
    ctx.slots.inject('settings.launcher', () => ctx.slots.register({
      name: 'settings.launcher', priority: -1, locale: 'nonead-dsh-desktop',
    }, DesktopSettingsLauncher))
    const adapter = new NextSettingsAdapter(window.desktopNext)
    const t = ctx.locale.bind('nonead-dsh-desktop')
    // The shared settings shell maps the legacy section ID to our display icon.
    ctx.slots.inject('settings.section', () => ctx.slots.register({
      name: 'settings.section', id: 'desktop', order: 100, locale: 'nonead-dsh-desktop', label: () => t('settings'),
      inject: () => ({ adapter }),
    }, DesktopSettings))
    ctx.slots.inject('settings.action', () => ctx.slots.register({
      name: 'settings.action', id: 'desktop-native-actions', order: 1, locale: 'nonead-dsh-desktop', inject: () => ({ adapter }),
    }, SettingsActions))
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay', id: 'nonead-dsh-desktop-settings-requests', order: 90, locale: 'nonead-dsh-desktop',
    }, SettingsRequests))
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay', id: 'nonead-dsh-desktop-safe-mode', order: 100, locale: 'nonead-dsh-desktop',
    }, SafeModeNotice))
  }
  ctx.effect(installWindowStyles, 'Next native materials and header interactions')
}

function SafeModeNotice({ t }: PropsLocale<'nonead-dsh-desktop'>) {
  const [safe, setSafe] = useState(false)
  useEffect(() => {
    let disposed = false
    void window.desktopNext?.state().then(state => { if (!disposed) setSafe(state.safeMode) }).catch(() => {})
    return () => { disposed = true }
  }, [])
  return safe ? createElement('aside', { className: 'dshNextSafeModeNotice', 'aria-label': t('safeMode') },
    createElement('button', { type: 'button', className: 'dshNextSafeModeDismiss', 'aria-label': t('dismiss'), onClick: () => setSafe(false) }, '×'),
    createElement('strong', null, t('safeMode')), createElement('p', null, t('safeModeDetail')),
    createElement('button', { type: 'button', onClick: () => { void window.desktopNext?.command({ type: 'controls', page: 'recovery' }).catch(() => {}) } }, t('recovery')),
  ) : null
}

function DesktopSettings({ t, adapter }: PropsLocale<'nonead-dsh-desktop'> & PropsRuntime<'settings.section'> & { adapter: NextSettingsAdapter }) {
  return createElement(NextDesktopSettings, { adapter, language: t('language') })
}

function SettingsActions({ t, adapter }: PropsLocale<'nonead-dsh-desktop'> & { adapter: NextSettingsAdapter }) {
  return createElement(NextDesktopActions, { adapter, language: t('language') })
}
