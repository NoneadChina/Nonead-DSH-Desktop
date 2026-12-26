/**
 * Update feed wiring: the installer pair and the six update commands.
 *
 * `main.ts` constructs the updater once at module scope and reaches it through the returned
 * {@link UpdateWiring}: `updates.start()` at the end of startup, `updates.dispose()` during the
 * quit owner, and `installer.launch()` for the staged handoff. The command bodies keep the
 * original silent busy/quit guard, which the command dispatcher applies via `silentWhenBusy`.
 */

import { app, dialog, net } from 'electron'
import { NextUpdates } from './updates.ts'
import { NextUpdateInstaller } from './update-installer.ts'
import { createArtifactRequest } from './update-transport.ts'
import { updateLabel } from './update-state.ts'
import type { CommandSource, DesktopContext } from './desktop-context.ts'
import type { WindowManager } from './window-manager.ts'

/** The update-family command names. */
export type UpdateCommand = 'check-updates' | 'download-update' | 'install-update' | 'retry-install-update' | 'skip-update' | 'clear-skipped-update'

export interface UpdateWiring {
  /** The live updater. */
  readonly updates: NextUpdates
  /** The staged-installer handoff; the quit owner launches it when an update is armed. */
  readonly installer: NextUpdateInstaller
  /**
   * Run one update command. The caller owns the shared busy/quit guard: while the app is
   * quitting or the runtime is busy every update command silently no-ops.
   */
  handle(type: UpdateCommand, source: CommandSource): Promise<void>
}

export function createUpdateWiring(ctx: DesktopContext, deps: { readonly windows: WindowManager }): UpdateWiring {
  const updateInstaller = new NextUpdateInstaller({ platform: process.platform, executable: process.execPath,
    log: error => ctx.runtime.diagnostics.append(String(error), 'warn') })
  const updates = new NextUpdates({ version: ctx.version, platform: process.platform, packaged: app.isPackaged, userData: ctx.electronData,
    request: (url, init) => net.fetch(url, { ...init, credentials: 'omit' }),
    artifactRequest: createArtifactRequest(),
    changed: () => { if (app.isReady() && !ctx.quitting) ctx.native.refresh() },
    log: error => ctx.runtime.diagnostics.append(String(error), 'warn'),
    prepare: (path, nextVersion, directory, signal) => updateInstaller.prepare(path, nextVersion, directory, signal),
    install: async () => {
      ctx.runtime.busy = true; ctx.native.refresh()
      // Arm the handoff before the native stage, not only before the launch: on macOS `stage()` serves
      // the prepared archive to Squirrel, and a quit that overtakes it must make `updates.dispose` keep
      // that directory instead of deleting the package while the feed is still reading it. A failure
      // before the quit starts still resets the flag, exactly like a failed launch.
      ctx.installingUpdate = true
      try {
        try {
          await updateInstaller.stage()
          // Start the native installer before asking the app to quit. Shutdown can overrun its grace
          // while the Host is still tearing down, and a timed-out quit exits before the post-shutdown
          // handoff, which left the window closed with no installer ever running.
          await updateInstaller.launch()
        } catch (error) {
          // Before the quit starts, hand the failure back to the update state, which keeps the
          // package and exposes the retry action. During a quit, stay armed: the handoff owns the
          // documented relaunch-after-failure path.
          if (!ctx.quitting) ctx.installingUpdate = false
          throw error
        }
        if (!ctx.quitting) app.quit()
      } finally { ctx.runtime.busy = false; if (!ctx.quitting) ctx.native.refresh() }
    },
  })

  async function handle(type: UpdateCommand, source: CommandSource): Promise<void> {
    if (type === 'skip-update') { updates.skip(); ctx.native.refresh(); return }
    if (type === 'clear-skipped-update') { void updates.clearSkip().catch(error => ctx.runtime.diagnostics.append(String(error), 'warn')); return }
    if (type === 'check-updates') {
      void updates.check().then(async () => {
        if (source !== 'native' || ctx.quitting) return
        const snapshot = updates.snapshot()
        if (snapshot.phase === 'available' && snapshot.installable) {
          // The prompt must belong to a window (see raiseDialogOwner): an unowned message box can be
          // buried behind the application on Windows, which would swallow the answer to a tray-initiated
          // check as well as the download request that follows it.
          const owner = deps.windows.raiseDialogOwner()
          const options = { type: 'info' as const, title: 'Nonead DSH Desktop',
            message: updateLabel(snapshot, ctx.windowsLanguage), buttons: [ctx.t('下载更新', 'Download update'), ctx.t('稍后', 'Later')], defaultId: 0, cancelId: 1,
            detail: ctx.t('下载完成后可一键安装并重启。', 'When the download finishes, choose Install and restart.') }
          const choice = await (owner === undefined ? dialog.showMessageBox(options) : dialog.showMessageBox(owner, options))
          if (choice.response === 0 && !ctx.quitting) void updates.download()
        } else await deps.windows.showShellMessage(updateLabel(snapshot, ctx.windowsLanguage))
      }).catch(error => ctx.runtime.diagnostics.append(String(error), 'warn'))
      return
    }
    if (type === 'download-update') { void updates.download(); return }
    if (type === 'retry-install-update') { void updates.retryInstall(); return }
    if (updates.snapshot().phase !== 'ready') return
    void updates.install()
  }

  return { updates, installer: updateInstaller, handle }
}