/**
 * The shared desktop context: the bootstrap paths, the mutable window/session state that used to
 * be module-level `let` declarations in main.ts, and the service handles assigned right after each
 * construction. The extracted modules (window-manager, update-wiring, commands) receive one
 * context instead of reaching into main.ts's scope.
 */

import type { BrowserWindow } from 'electron'
import type { installDesktopShortcuts } from './keyboard.ts'
import type { createPackageRunner } from './extensions.ts'
import type { NextDesktopRuntime } from './desktop-runtime.ts'
import type { NativeDesktop } from './native-desktop.ts'
import type { DesktopDeepLink } from './deep-link.ts'
import type { DesktopSettingsPage, DesktopState } from './desktop-contract.ts'
import type { InstalledBundledPlugins } from './preinstall-plugins.ts'
import { desktopTemplate, desktopText } from './desktop-i18n.ts'

/** Where a command came from: the renderer, the shell window, or the native menu/tray. */
export type CommandSource = 'app' | 'shell' | 'native'

/** One in-flight bundled-plugin installation, abortable by the onboarding wizard. */
export interface BundledPluginInstall {
  readonly profile: string
  readonly controller: AbortController
  done: Promise<InstalledBundledPlugins | undefined>
}

/** Immutable bootstrap facts; `main.ts` computes them before the context exists. */
export interface DesktopContextBootstrap {
  /** The repository root (development) or the application root (packaged). */
  readonly root: string
  /** The selected data directory. */
  readonly home: string
  /** The default data directory; a custom home is compared against it. */
  readonly defaultHome: string
  /** Where the data-directory location preference is written. */
  readonly locationFile: string
  /** Chromium's user-data directory for this session (Safe Mode uses its own). */
  readonly electronData: string
  /** The application version. */
  readonly version: string
  /** Plugins shipped beside the application. */
  readonly bundledPluginsDir: string
  /** The startup failure that forced recovery mode before the context existed, if any. */
  readonly earlyStartupFailure: unknown
}

export interface DesktopContext extends DesktopContextBootstrap {
  // -- Mutable window and session state -------------------------------------
  mainWindow: BrowserWindow | undefined
  shellWindow: BrowserWindow | undefined
  desktopShortcuts: ReturnType<typeof installDesktopShortcuts> | undefined
  /** True while `openControls('recovery')` destroys and replaces the main window. */
  replacingWindow: boolean
  /** The last exported diagnostics file, which the recovery surface can reveal. */
  diagnosticsFile: string | undefined
  /** The banner the recovery surface shows after a successful action. */
  recoveryNotice: NonNullable<DesktopState['recovery']>['notice']
  /** The startup failure that forced recovery mode, if any. */
  startupFailure: unknown
  /** The in-flight Host stop behind a recovery or mode change. */
  recoveryStopping: Promise<void> | undefined
  /** The in-flight package runner behind a recovery plugin operation. */
  recoveryRunner: ReturnType<typeof createPackageRunner> | undefined
  /** The shared in-flight recovery-lifetime command request. */
  recoveryRequest: Promise<unknown> | undefined
  /** The settings page a command asked to open before the main window exists. */
  pendingSettings: DesktopSettingsPage | undefined
  quitting: boolean
  onboarding: boolean
  onboardingSurfaceActive: boolean
  /** The in-flight bundled-plugin installation the wizard can abort. */
  bundledPluginInstall: BundledPluginInstall | undefined
  /** Relaunch arguments armed by a command; the quit owner consumes them. */
  relaunch: string[] | undefined
  /** Link waiting for the application or the page to become ready; one request at a time. */
  pendingDeepLink: DesktopDeepLink | undefined
  /** True from the update install handoff until the next boot or a failed launch. */
  installingUpdate: boolean
  /** The application language; `t` reads it and the locale commands write it. */
  windowsLanguage: string

  // -- Service handles; `main.ts` assigns each right after its construction --
  runtime: NextDesktopRuntime
  native: NativeDesktop

  /** Render one application string in the current Windows language. */
  t(zh: string, en: string, values?: Readonly<Record<string, string>>): string
}

export function createContext(bootstrap: DesktopContextBootstrap): DesktopContext {
  const context: DesktopContext = {
    ...bootstrap,
    mainWindow: undefined,
    shellWindow: undefined,
    desktopShortcuts: undefined,
    replacingWindow: false,
    diagnosticsFile: undefined,
    recoveryNotice: undefined,
    startupFailure: bootstrap.earlyStartupFailure,
    recoveryStopping: undefined,
    recoveryRunner: undefined,
    recoveryRequest: undefined,
    pendingSettings: undefined,
    quitting: false,
    onboarding: false,
    onboardingSurfaceActive: false,
    bundledPluginInstall: undefined,
    relaunch: undefined,
    pendingDeepLink: undefined,
    installingUpdate: false,
    windowsLanguage: 'en',
    // Assigned by `main.ts` immediately after the matching construction; every reader runs after
    // module evaluation, so the placeholders are never observed.
    runtime: undefined as unknown as NextDesktopRuntime,
    native: undefined as unknown as NativeDesktop,
    t: (zh, en, values) => values === undefined
      ? desktopText(context.windowsLanguage, zh, en)
      : desktopTemplate(context.windowsLanguage, zh, en, values),
  }
  return context
}