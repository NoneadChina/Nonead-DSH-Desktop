/** Serializable update progress shared by settings, recovery and the tray. */
import { desktopTemplate, desktopText } from './desktop-i18n.ts'

/**
 * Direct download pages, used as the documented fallback when an in-app install cannot start at all
 * (for example an installer that needs an elevation the shell refuses to grant). They serve the
 * newest signed build for each platform, not the release currently being offered.
 */
export const MANUAL_UPDATE_DOWNLOADS = {
  darwin: 'https://www.nonead.com/software/ndsh-desktop/downloads/mac',
  win32: 'https://www.nonead.com/software/ndsh-desktop/downloads/windows',
} as const
export interface NextUpdateState {
  phase: 'idle' | 'checking' | 'current' | 'available' | 'skipped' | 'downloading' | 'preparing' | 'ready' | 'installing' | 'error'
  version?: string
  received?: number
  total?: number
  error?: 'service' | 'download' | 'prepare' | 'install' | 'development' | 'unsupported'
  /**
   * A failed install kept its prepared package on disk, so the Install action can retry it without
   * downloading the update again. Only meaningful while `phase === 'error' && error === 'install'`.
   */
  retryInstall?: boolean
  /**
   * First line of what the installer itself reported when the launch failed. The state layer keeps it
   * verbatim so the settings card can show the reason instead of a generic "installation failed":
   * an elevation cancellation and a corrupted package otherwise look identical to the user.
   */
  installError?: string
  /** Install attempts made by this process, so a card can say the retry changed nothing. */
  installAttempt?: number
  /**
   * Plain-text release summary published with the offered release. Absent when the service has no
   * usable summary; an older service that only returns `version` therefore renders no notes.
   */
  notes?: string
  /** Absolute `https` page with the complete release notes for the offered release. */
  notesUrl?: string
  installable: boolean
}

export function updateLabel(state: NextUpdateState, language: string): string {
  const t = (zh: string, en: string, values?: Readonly<Record<string, string>>): string =>
    values === undefined ? desktopText(language, zh, en) : desktopTemplate(language, zh, en, values)
  switch (state.phase) {
    case 'checking': return t('正在检查更新…', 'Checking for updates…')
    case 'current': return t('已是最新版本', 'Up to date')
    case 'available': return t('发现新版本 {version}', 'Update available: {version}', { version: String(state.version) })
    // The user dismissed this exact release; a newer one is offered again.
    case 'skipped': return t('已跳过版本 {version}', 'Version {version} skipped', { version: String(state.version) })
    case 'downloading': {
      const progress = state.total ? `${Math.min(100, Math.floor((state.received ?? 0) / state.total * 100))}%` : `${Math.floor((state.received ?? 0) / 1048576)} MB`
      return t('正在下载更新 {progress}', 'Downloading update {progress}', { progress })
    }
    case 'preparing': return t('正在准备安装…', 'Preparing update…')
    case 'ready': return t('{version} 已下载，安装并重启', '{version} downloaded — Install and restart', { version: String(state.version) })
    case 'installing': return t('正在安装并重启…', 'Installing and restarting…')
    case 'error':
      if (state.error === 'development') return t('开发环境可检查更新，请使用安装版进行更新。', 'Updates can be checked in development. Install a packaged build to update.')
      if (state.error === 'unsupported') return t('当前平台暂不支持应用内更新。', 'In-app updates are unavailable on this platform.')
      if (state.error === 'service') return t('暂时无法获取 Nonead-DSH-Desktop 更新，请稍后重试。', 'Nonead-DSH-Desktop updates are temporarily unavailable. Try again later.')
      // The verified package survived the failure, so the next attempt must not download it again.
      if (state.error === 'install' && state.retryInstall) return t('安装未完成，已保留安装包，可直接重试。', 'Installation failed. The installer is kept, so you can retry without downloading again.')
      return t('更新未完成，请重试。', 'The update could not be completed. Please retry.')
    default: return t('检查更新', 'Check for updates')
  }
}

export function updateAction(state: NextUpdateState): 'check-updates' | 'download-update' | 'install-update' | 'retry-install-update' | undefined {
  if (state.phase === 'ready') return 'install-update'
  // Retry an install that kept its package in place instead of replacing it with a new download.
  if (state.phase === 'error' && state.error === 'install' && state.retryInstall) return 'retry-install-update'
  if (state.phase === 'available' || state.phase === 'error' && state.version && state.error !== 'service') return 'download-update'
  // A skipped release still offers a manual check, which re-reads the service for a newer one.
  if (['idle', 'current', 'error', 'skipped'].includes(state.phase)) return 'check-updates'
  return undefined
}

/**
 * Whether the card may offer "skip this version" for the state's recorded release.
 *
 * The silent pre-download makes "available" a passing state, so every phase that still
 * carries an offered version can be skipped — including a download in flight (which the
 * skip aborts) and a failed one the user does not want retried. Phases without a version
 * (idle, checking, current) and the already-dismissed or installing states cannot.
 */
export function canSkipUpdate(state: NextUpdateState): boolean {
  if (state.version === undefined) return false
  if (['idle', 'checking', 'current', 'skipped', 'installing'].includes(state.phase)) return false
  if (state.phase === 'error') {
    return state.error !== 'service' && state.error !== 'development' && state.error !== 'unsupported'
  }
  return true
}
