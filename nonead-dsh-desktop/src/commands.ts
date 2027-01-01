/**
 * The command surface: envelope validation, the shared recovery-request lifetime, the busy gate
 * and one handler per `DesktopCommand` type.
 *
 * The former 234-line `performCommand` if-chain in main.ts is a {@link CommandHandler} table
 * keyed by command type. Handlers marked `phase: 'busy'` run inside the shared busy gate (with
 * the original error routing and `finally` reset); the update family additionally sets
 * `silentWhenBusy`, which no-ops instead of throwing while the app is quitting or busy. The
 * recovery lifecycle, the bundled-plugin install and the recovery surface actions moved here
 * with the commands that drive them.
 */

import { spawn } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join } from 'node:path'
import { app, clipboard, dialog, shell } from 'electron'
import { bundledPnpmEntry, createPackageRunner } from './extensions.ts'
import { NEXT_PACKAGE, profileName } from './profiles.ts'
import { DEFAULT_PROFILE, type DesktopState } from './desktop-contract.ts'
import { parsePreferences, portsChanged } from './desktop-preferences.ts'
import { applyWindowMaterial } from './native-desktop.ts'
import { desktopTerminalStateDirectory, openDesktopTerminal } from './desktop-terminal.ts'
import { atomicJson, privateDirectory } from './private-files.ts'
import { maskSecrets } from './mask-secrets.ts'
import { installBundledPlugins, readBundledPlugins, type InstalledBundledPlugins } from './preinstall-plugins.ts'
import { relaunchArguments } from './relaunch.ts'
import { validateDataDirectory } from './data-directory.ts'
import { writeOpenAtLogin } from './login-item.ts'
import type { BundledPluginInstall, CommandSource, DesktopContext } from './desktop-context.ts'
import type { ControlsPage, WindowManager } from './window-manager.ts'
import type { UpdateCommand, UpdateWiring } from './update-wiring.ts'

export interface CommandRunnerDeps {
  readonly windows: WindowManager
  readonly updateWiring: UpdateWiring
  /** Builds the desktop state snapshot; the `diagnostics` export needs it and only `main.ts` owns it. */
  readonly state: () => DesktopState
}

export interface CommandRunner {
  /** Validate one command envelope, share recovery lifetimes and dispatch the handler table. */
  run(value: unknown, source?: CommandSource): Promise<unknown>
}

interface CommandHandler {
  /** Handlers marked `'busy'` run inside the shared busy gate; unmarked handlers run before it. */
  readonly phase?: 'busy'
  /** Pre-gate validation for busy handlers; onboarding-complete/skip abort in-flight bundled installs first. */
  readonly beforeGate?: (input: Record<string, unknown>) => Promise<void>
  /** Pre handlers that silently no-op while the app is quitting or the runtime is busy (the update family). */
  readonly silentWhenBusy?: boolean
  readonly run: (input: Record<string, unknown>, source: CommandSource) => Promise<unknown> | unknown
}

export function createCommandRunner(ctx: DesktopContext, deps: CommandRunnerDeps): CommandRunner {
  const assertOnboardingAvailable = (input: Record<string, unknown>): void => {
    if (!ctx.onboarding || ctx.runtime.safeMode || ctx.runtime.recoveryMode || input.profile !== ctx.runtime.selected) throw new Error('Onboarding is unavailable for this Profile')
  }

  /**
   * Install the plugins shipped with this application into the selected Profile. The setup
   * wizard is finished at this point and a plugin problem must not block the first launch.
   */
  async function installBundledProfilePlugins(signal?: AbortSignal): Promise<InstalledBundledPlugins | undefined> {
    const manifest = readBundledPlugins(join(ctx.bundledPluginsDir, 'manifest.json'))
    if (manifest.count === 0) {
      ctx.runtime.diagnostics.append(`bundled plugins: ${manifest.issue ?? 'none shipped'}`, 'warn')
      return undefined
    }
    ctx.runtime.bundledPluginProgress = undefined
    try {
      const report = await installBundledPlugins({
        pluginDir: ctx.bundledPluginsDir,
        manifest,
        profileName: ctx.runtime.selected,
        profileDir: ctx.runtime.profiles.directory(ctx.runtime.selected),
        homeDir: ctx.home,
        cwd: ctx.root,
        ...(signal === undefined ? {} : { signal }),
        onProgress: (message, progress) => {
          ctx.runtime.diagnostics.append(`bundled plugin: ${message}`, 'debug')
          if (progress !== undefined) ctx.runtime.bundledPluginProgress = progress
        },
      })
      ctx.runtime.diagnostics.append(`bundled plugins installed: ${String(report.installed.length)}/${String(manifest.count)}`)
      for (const failure of report.failed) {
        ctx.runtime.diagnostics.append(`bundled plugin not installed: ${failure.name}: ${failure.error}`, 'warn')
      }
      return report
    } catch (error) {
      ctx.runtime.diagnostics.append(`bundled plugin installation ${signal?.aborted === true ? 'cancelled' : 'failed'}: ${error instanceof Error ? error.message : String(error)}`, 'warn')
      return undefined
    } finally {
      ctx.runtime.bundledPluginProgress = undefined
    }
  }

  async function restoreCheckpoint(id?: string): Promise<void> {
    await ctx.runtime.recovery.restore(ctx.runtime.selected, id)
    // A checkpoint holds configuration only, so the restored manifest deliberately disagrees with the
    // lockfile until this install reconciles them. pnpm refuses that reconciliation whenever it treats
    // the environment as CI, which would make recovery fail exactly where it is needed.
    try { await runRecoveryPlugin(['install', '--no-frozen-lockfile']) } catch (error) {
      throw new Error(ctx.t('配置已恢复，但插件依赖安装失败。请检查以下错误并重试恢复：', 'Configuration was restored, but plugin dependencies could not be installed. Check the error and retry recovery:') + '\n' + String(error))
    }
    ctx.recoveryNotice = { tone: 'success', title: ctx.t('检查点已恢复', 'Checkpoint restored'),
      body: ctx.runtime.safeMode
        ? ctx.t('配置和所需插件依赖已恢复。请点击“退出安全模式并重启”使恢复生效。', 'Configuration and required plugin dependencies have been restored. Choose “Exit Safe Mode and Restart” to apply them.')
        : ctx.t('配置和所需插件依赖已恢复。请点击“退出并重启”使恢复生效。', 'Configuration and required plugin dependencies have been restored. Choose “Quit and restart” to apply them.') }
    ctx.runtime.diagnostics.append(`Recovered checkpoint ${id} for ${ctx.runtime.selected}`)
  }

  /** Reconcile dependencies through the same official CLI for recovery install and removal. */
  async function runRecoveryPlugin(args: readonly string[]): Promise<void> {
    const directory = ctx.runtime.profiles.directory(ctx.runtime.selected)
    const runner = ctx.recoveryRunner = createPackageRunner({ command: process.execPath, args: [], env: { ELECTRON_RUN_AS_NODE: '1' } }, directory)
    let output = ''
    try {
      const operation = runner.runPlugin(args, directory, AbortSignal.timeout(120_000))
      const append = (chunk: unknown): void => {
        output = (output + String(chunk)).slice(-16_384)
        ctx.runtime.diagnostics.hostChunk(String(chunk))
      }
      operation.stdout.on('data', append)
      operation.stderr.on('data', append)
      const result = await operation.done
      if (result.exitCode !== 0) throw new Error(maskSecrets(`Plugin ${args[0]} failed (exit ${result.exitCode}): ${output}`))
    } finally { await runner.dispose(); if (ctx.recoveryRunner === runner) ctx.recoveryRunner = undefined }
  }

  async function recoveryAction(input: Record<string, unknown>): Promise<void> {
    if (!ctx.runtime.recoveryMode && !ctx.runtime.safeMode) throw new Error('Open recovery before changing its configuration')
    const action = input.action
    ctx.recoveryNotice = undefined
    if (action === 'restart') {
      if (!await deps.windows.confirmed(ctx.runtime.safeMode ? ctx.t('退出安全模式并重启？', 'Exit Safe Mode and restart?') : ctx.t('现在重启 Nonead DSH Desktop？', 'Restart Nonead DSH Desktop now?'),
        ctx.runtime.safeMode
          ? ctx.t('应用将返回原 Profile，并移除临时环境。临时数据不会保留，正在运行的任务会中断。', 'The app will return to the original Profile and remove the temporary environment. Temporary data will not be kept, and running tasks will be interrupted.')
          : ctx.t('应用将退出恢复助手，重新启动原 Profile。', 'The app will leave the recovery assistant and restart the original Profile.'))) return
      ctx.relaunch = relaunchArguments(process.argv.slice(1), false, false)
      app.quit()
      return
    }
    const directory = ctx.runtime.profiles.directory(ctx.runtime.selected)
    const files: Record<string, string> = {
      'open-settings-document': join(ctx.home, 'settings.yaml'),
      'open-profile-patch': join(directory, 'cordis.patch.yml'),
      'open-profile-manifest': join(directory, 'package.json'),
    }
    if (typeof action !== 'string') throw new Error('Invalid recovery action')
    if (Object.hasOwn(files, action)) { await deps.windows.openPath(files[action]!); return }
    if (action === 'show-diagnostics') {
      if (!ctx.diagnosticsFile) throw new Error('No exported diagnostics')
      shell.showItemInFolder(ctx.diagnosticsFile); return
    }
    if (action === 'open-checkpoint' || action === 'preview-checkpoint') {
      const checkpoint = ctx.runtime.recovery.find(ctx.runtime.selected, String(input.id))
      if (!checkpoint) throw new Error('Recovery checkpoint is no longer available')
      if (action === 'open-checkpoint') { await deps.windows.openPath(checkpoint.directory); return }
      if (!await deps.windows.confirmed(ctx.t('还原所选配置备份？', 'Restore the selected configuration backup?'),
        ctx.t('备份时间：{saved}。当前配置会先备份，然后恢复配置并安装所需插件依赖。共享数据不会回滚。', 'Saved: {saved}. Current configuration will be backed up, then the saved configuration and required plugin dependencies will be restored. Shared data is not rolled back.', { saved: checkpoint.created }))) return
      await ctx.recoveryStopping
      if (!ctx.runtime.safeMode) await ctx.runtime.backend.stop()
      await restoreCheckpoint(checkpoint.id)
      return
    }
    if (action === 'preview-disable' || action === 'preview-enable') {
      const enable = action === 'preview-enable'
      const bundle = ctx.runtime.recovery.bundles(ctx.runtime.selected).find(item => item.bundleId === input.id)
      if (!bundle || bundle.toggle !== (enable ? 'enable' : 'disable')
        || !/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u.test(bundle.packageName)) throw new Error('This plugin cannot be changed')
      if (!await deps.windows.confirmed(
        enable ? ctx.t('启用插件「{name}」？', 'Enable “{name}”?', { name: bundle.packageName })
          : ctx.t('禁用插件「{name}」？', 'Disable “{name}”?', { name: bundle.packageName }),
        enable ? ctx.t('下次启动时会重新加载此插件。', 'The plugin will load again on the next start.')
          : ctx.t('不会删除任何内容：插件、版本声明和配置都会保留，只是下次启动时不再加载。随时可以重新启用。',
            'Nothing is deleted: the plugin, its version declaration and its configuration all stay. It simply will not load on the next start, and you can enable it again at any time.'))) return
      await ctx.recoveryStopping
      if (!ctx.runtime.safeMode) await ctx.runtime.backend.stop()
      await ctx.runtime.recovery.setBundleSelected(ctx.runtime.selected, bundle.packageName, enable)
      ctx.recoveryNotice = { tone: 'success', title: bundle.packageName, body: enable
        ? ctx.t('插件已重新启用。请点击“退出并重启”使其生效。', 'The plugin is enabled again. Choose “Quit and restart” to apply it.')
        : ctx.t('插件已禁用，安装内容仍然保留。请点击“退出并重启”使其生效。', 'The plugin is disabled and still installed. Choose “Quit and restart” to apply it.') }
      ctx.runtime.diagnostics.append(`${enable ? 'Enabled' : 'Disabled'} bundle for ${ctx.runtime.selected}`)
      return
    }
    if (action === 'preview-uninstall') {
      const bundle = ctx.runtime.recovery.bundles(ctx.runtime.selected).find(item => item.bundleId === input.id)
      if (!bundle || bundle.action !== 'uninstall' || !/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u.test(bundle.packageName)) throw new Error('This bundle cannot be uninstalled')
      if (!await deps.windows.confirmed(ctx.t('卸载插件「{name}」？', 'Uninstall “{name}”?', { name: bundle.packageName }),
        ctx.t('先备份当前 Profile 配置，然后卸载所选插件。', 'Back up the Profile configuration, then uninstall the selected plugin.'))) return
      await ctx.recoveryStopping
      if (!ctx.runtime.safeMode) await ctx.runtime.backend.stop()
      ctx.runtime.recovery.backup(ctx.runtime.selected, 'before-plugin-uninstall')
      await runRecoveryPlugin(['remove', bundle.packageName])
      return
    }
    if (action === 'begin-change-data-directory' || action === 'restore-default-data-directory') {
      const owner = action === 'begin-change-data-directory' ? deps.windows.raiseDialogOwner() : undefined
      const choice = action !== 'begin-change-data-directory' ? undefined
        : await (owner === undefined
          ? dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
          : dialog.showOpenDialog(owner, { properties: ['openDirectory', 'createDirectory'] }))
      if (choice?.canceled) return
      const target = action === 'restore-default-data-directory' ? ctx.defaultHome : choice?.filePaths[0]
      if (!target || !isAbsolute(target)) return
      const destination = validateDataDirectory(target, ctx.home, ctx.defaultHome)
      if (destination === ctx.home) return
      if (!await deps.windows.confirmed(ctx.t('切换数据目录并重启？', 'Change data directory and restart?'),
        ctx.t('新目录：{directory}。原目录的数据会保留，不会自动迁移。', 'New directory: {directory}. Existing data remains in its original directory and is not moved.', { directory: destination }))) return
      atomicJson(ctx.locationFile, { home: destination })
      ctx.relaunch = relaunchArguments(process.argv.slice(1), false, false)
      app.quit(); return
    }
    if (action === 'factory-reset') {
      if (!await deps.windows.confirmed(ctx.t('重置当前数据目录并重启？', 'Reset the current data directory and restart?'),
        ctx.t('Profile、会话、设置和凭据将移入 recovery 备份目录，应用将重新初始化。', 'Profiles, sessions, settings and credentials will move to a recovery backup. The app will initialize again.'))) return
      await ctx.recoveryStopping
      await ctx.runtime.backend.stop()
      ctx.runtime.diagnostics.flush()
      ctx.runtime.recovery.factoryReset()
      ctx.relaunch = relaunchArguments(process.argv.slice(1), false, false)
      app.quit(); return
    }
    throw new Error('Unknown recovery action')
  }

  /** Abort every in-flight bundled install before the onboarding wizard finishes or skips. */
  const abortBundledInstalls: NonNullable<CommandHandler['beforeGate']> = async input => {
    assertOnboardingAvailable(input)
    let install = ctx.bundledPluginInstall
    while (install !== undefined) {
      install.controller.abort()
      await install.done.catch(() => {})
      install = ctx.bundledPluginInstall
    }
  }

  const updateCommand = (type: UpdateCommand): CommandHandler =>
    ({ silentWhenBusy: true, run: (_input, source) => deps.updateWiring.handle(type, source) })

  async function restartForRecovery(type: 'restart-app' | 'restart-recovery'): Promise<void> {
    if (!await deps.windows.confirmed(type === 'restart-recovery'
      ? ctx.t('重启应用并进入恢复模式？', 'Restart the application in recovery mode?')
      : ctx.t('现在重启 Nonead DSH Desktop？', 'Restart Nonead DSH Desktop now?'), type === 'restart-recovery'
      ? ctx.t('应用将先打开恢复助手，暂不加载当前 Profile 和插件。正在运行的任务会中断。', 'The recovery assistant will open before loading the current Profile and plugins. Running tasks will be interrupted.')
      : undefined)) return
    ctx.relaunch = relaunchArguments(process.argv.slice(1), type === 'restart-recovery', ctx.runtime.safeMode)
    app.quit()
  }

  async function exportArtifact(type: 'export-ca' | 'diagnostics'): Promise<void> {
    const certificate = ctx.runtime.lan?.caCertificate
    if (type === 'export-ca' && !certificate) throw new Error('LAN certificate is unavailable')
    const owner = deps.windows.raiseDialogOwner()
    const options = { title: type === 'export-ca' ? ctx.t('导出局域网 CA 证书', 'Export LAN CA certificate') : ctx.t('导出诊断（分享前请检查内容）', 'Export diagnostics (review before sharing)'),
      defaultPath: type === 'export-ca' ? 'nonead-dsh-desktop-ca.crt' : `nonead-dsh-desktop-diagnostics-${Date.now()}.json`,
      filters: [{ name: type === 'export-ca' ? 'CA certificate' : 'Diagnostics', extensions: [type === 'export-ca' ? 'crt' : 'json'] }] }
    const result = await (owner === undefined ? dialog.showSaveDialog(options) : dialog.showSaveDialog(owner, options))
    if (!result.canceled && result.filePath && !ctx.quitting) {
      if (type === 'export-ca') await writeFile(result.filePath, certificate!, { mode: 0o600 })
      else await ctx.runtime.diagnostics.exportTo(result.filePath, deps.state())
      if (type === 'diagnostics') ctx.diagnosticsFile = result.filePath
    }
  }

  /** The seven profile/environment commands share one confirmation and relaunch tail. */
  async function restartEnvironment(type: 'switch' | 'restart' | 'recover' | 'safe-mode' | 'normal-mode' | 'rollback' | 'repair-global', input: Record<string, unknown>): Promise<void> {
    const next = type === 'switch' ? profileName(input.name) : ctx.runtime.selected
    if (type === 'switch' && next === ctx.runtime.selected && !ctx.runtime.safeMode && !ctx.runtime.recoveryMode && ctx.runtime.backend.state.phase === 'ready') return
    if (type === 'switch' && !ctx.runtime.profiles.selectable(next)) throw new Error('Profile is unavailable for Desktop Next')
    if (type === 'rollback' && !ctx.runtime.recovery.latest(next)) throw new Error(ctx.t('尚无成功启动的配置备份。', 'No successful-start configuration is available.'))
    const messages: Record<string, string> = {
      switch: ctx.t('切换到 Profile「{next}」并重启应用？', 'Switch to Profile “{next}” and restart the application?', { next }),
      recover: ctx.t('备份并修复当前 Profile？将禁用第三方插件。', 'Back up and repair this Profile? Third-party plugins will be disabled.'),
      'repair-global': ctx.t('备份并停用全局补丁？这会影响所有 Next Profile。', 'Back up and disable the global patch? This affects every Next Profile.'),
      rollback: ctx.t('恢复最近成功启动的 Profile 配置？当前配置会先备份。', 'Restore the last successful-start Profile configuration? The current configuration will be backed up first.'),
      'safe-mode': ctx.t('在独立的临时环境中进入安全模式？原有数据和配置会保留。', 'Enter safe mode in a separate temporary environment? Existing data and configuration are preserved.'),
      'normal-mode': ctx.t('退出安全模式并重启原 Profile？', 'Exit Safe Mode and restart the original Profile?'),
    }
    if (!await deps.windows.confirmed(messages[type] ?? ctx.t('重启工作环境以应用更改？', 'Restart the environment to apply this change?'))) return
    if (type === 'switch') {
      ctx.runtime.profiles.select(next)
      ctx.relaunch = relaunchArguments(process.argv.slice(1), false, false)
      app.quit()
      return
    }
    if (type === 'safe-mode' || type === 'normal-mode') {
      // Like Beta, mode changes cross an application relaunch boundary. The
      // existing quit owner hides windows and confirms Host exit before relaunch.
      if (type === 'safe-mode' && ctx.runtime.safeMode) return
      await ctx.recoveryStopping
      await ctx.runtime.backend.stop()
      ctx.relaunch = relaunchArguments(process.argv.slice(1), false, type === 'safe-mode')
      app.quit()
      return
    }
    // Recovery actions can always bypass first-run setup to repair or inspect a Profile.
    ctx.onboarding = false
    await ctx.recoveryStopping
    const change = async (): Promise<void> => {
      if (type === 'recover') await ctx.runtime.profiles.recover(next)
      if (type === 'rollback') await restoreCheckpoint()
      if (type === 'repair-global') ctx.runtime.recovery.repairGlobalPatch()
    }
    if (ctx.runtime.safeMode) {
      await ctx.runtime.backend.stop()
      await change()
      ctx.relaunch = relaunchArguments(process.argv.slice(1), false, type === 'restart')
      app.quit()
      return
    }
    await ctx.runtime.restart(change)
    await deps.windows.reloadMain()
    if (!ctx.runtime.safeMode && ctx.mainWindow) ctx.shellWindow?.close()
  }

  const profileCommand = (type: 'switch' | 'restart' | 'recover' | 'safe-mode' | 'normal-mode' | 'rollback' | 'repair-global'): CommandHandler =>
    ({ phase: 'busy', run: input => restartEnvironment(type, input) })

  const handlers: Record<string, CommandHandler> = {
    controls: { run: input => {
      if (input.page !== undefined && (typeof input.page !== 'string' || !['general', 'profiles', 'create-profile', 'tools', 'recovery'].includes(input.page))) throw new Error('Invalid controls page')
      deps.windows.openControls(input.page as ControlsPage)
    } },
    'close-controls': { run: () => { ctx.shellWindow?.close() } },
    'set-open-at-login': { run: input => {
      if (typeof input.enabled !== 'boolean') throw new Error('Invalid open-at-login request')
      if (ctx.runtime.safeMode) throw new Error(ctx.t('安全模式使用固定的桌面设置。', 'Safe Mode uses fixed desktop settings.'))
      // The OS entry is the source of truth: the renderer re-reads state after this command.
      writeOpenAtLogin(app, input.enabled)
    } },
    quit: { run: () => { app.quit() } },

    'check-updates': updateCommand('check-updates'),
    'download-update': updateCommand('download-update'),
    'install-update': updateCommand('install-update'),
    'retry-install-update': updateCommand('retry-install-update'),
    'skip-update': updateCommand('skip-update'),
    'clear-skipped-update': updateCommand('clear-skipped-update'),

    'onboarding-skip-bundled': { run: async input => {
      assertOnboardingAvailable(input)
      const install = ctx.bundledPluginInstall
      if (install !== undefined) {
        install.controller.abort()
        await install.done.catch(() => {})
      }
    } },
    'onboarding-install-bundled': { run: async input => {
      if (ctx.runtime.busy || ctx.quitting) throw new Error(ctx.t('另一项操作正在进行，请稍候。', 'Another operation is in progress.'))
      assertOnboardingAvailable(input)
      if (ctx.bundledPluginInstall !== undefined) throw new Error(ctx.t('另一项操作正在进行，请稍候。', 'Another operation is in progress.'))
      // The Session modes defaults are recorded before the wizard runs the
      // bundled install; the completion restart is what applies them to the Host.
      ctx.runtime.profiles.applyOnboardingSessionModes(ctx.runtime.selected)
      const controller = new AbortController()
      const install: BundledPluginInstall = { profile: ctx.runtime.selected, controller, done: Promise.resolve(undefined) }
      ctx.bundledPluginInstall = install
      ctx.runtime.busy = true; ctx.native.refresh()
      install.done = (async () => {
        try {
          return await installBundledProfilePlugins(controller.signal)
        } finally {
          if (ctx.bundledPluginInstall === install) ctx.bundledPluginInstall = undefined
          ctx.runtime.busy = false; ctx.native.refresh()
        }
      })()
      return install.done
    } },
    'onboarding-complete': { phase: 'busy', beforeGate: abortBundledInstalls, run: async input => {
      assertOnboardingAvailable(input)
      await ctx.runtime.restart(async () => {
        ctx.runtime.profiles.finishOnboarding(ctx.runtime.selected, true)
        ctx.onboarding = false
      })
      await deps.windows.reloadMain()
    } },
    'onboarding-skip': { phase: 'busy', beforeGate: abortBundledInstalls, run: async input => {
      assertOnboardingAvailable(input)
      await ctx.runtime.restart(async () => {
        ctx.runtime.profiles.finishOnboarding(ctx.runtime.selected, false)
        ctx.onboarding = false
      })
      await deps.windows.reloadMain()
    } },

    'restart-onboarding': { phase: 'busy', run: async () => {
      if (ctx.onboarding) { deps.windows.openMain(); return }
      if (ctx.runtime.safeMode || ctx.runtime.recoveryMode) throw new Error('Onboarding is unavailable in safe or recovery mode')
      if (!await deps.windows.confirmed(ctx.t('重新打开设置向导？', 'Reopen the setup wizard?'),
        ctx.t('应用将重启，并带入当前 Profile 的设置。正在运行的任务会中断。', 'The app will restart with your current Profile settings selected. Running tasks will be interrupted.'))) return
      ctx.relaunch = relaunchArguments(process.argv.slice(1), false, false, true)
      app.quit()
    } },
    'restart-app': { phase: 'busy', run: () => restartForRecovery('restart-app') },
    'restart-recovery': { phase: 'busy', run: () => restartForRecovery('restart-recovery') },

    create: { phase: 'busy', run: input => { ctx.runtime.profiles.create(profileName(input.name)) } },
    delete: { phase: 'busy', run: async input => {
      const name = profileName(input.name)
      if (name === ctx.runtime.selected || name === DEFAULT_PROFILE) throw new Error(ctx.t('不能移除当前或默认 Profile。', 'Cannot remove the active or default Profile.'))
      if (await deps.windows.confirmed(ctx.t('移除 Profile「{name}」？', 'Remove Profile “{name}”?', { name }), ctx.t('其文件将移入恢复备份目录。共享的会话和设置会保留。', 'Its files move to recovery backups. Shared sessions and settings are retained.'))) ctx.runtime.recovery.removeProfile(name, ctx.runtime.selected)
    } },
    reload: { phase: 'busy', run: async () => {
      if (ctx.runtime.recoveryMode) { deps.windows.openMain(); return }
      await deps.windows.reloadMain()
    } },
    devtools: { phase: 'busy', run: () => {
      deps.windows.openMain(); (ctx.runtime.recoveryMode ? ctx.shellWindow : ctx.mainWindow)!.webContents.toggleDevTools()
    } },
    'recovery-action': { phase: 'busy', run: input => recoveryAction(input) },
    terminal: { phase: 'busy', run: (_input, source) => {
      const target = ctx.runtime.terminalTarget(source === 'shell')
      openDesktopTerminal({ platform: process.platform, appExecutable: process.execPath, dshBootstrapPath: join(ctx.root, 'lib', 'desktop-cli.js'),
        pnpmBinPath: bundledPnpmEntry(NEXT_PACKAGE), electronVersion: process.versions.electron, ...target, language: ctx.windowsLanguage,
        productVersion: ctx.version, stateDir: desktopTerminalStateDirectory(join(target.homeDir, 'electron-user-data'), target.profileName),
        spawn, onLaunchError: error => ctx.runtime.report(error) })
    } },

    'open-home': { phase: 'busy', run: () => deps.windows.openPath(ctx.home) },
    'open-profile': { phase: 'busy', run: () => deps.windows.openPath(ctx.runtime.profiles.directory(ctx.runtime.selected)) },
    'open-logs': { phase: 'busy', run: async () => { ctx.runtime.diagnostics.flush(); await deps.windows.openPath(dirname(ctx.runtime.diagnostics.file)) } },
    'open-backups': { phase: 'busy', run: async () => { privateDirectory(ctx.runtime.recovery.directory); await deps.windows.openPath(ctx.runtime.recovery.directory) } },
    'open-browser': { phase: 'busy', run: () => shell.openExternal(ctx.runtime.browserLink(false)) },
    'open-lan': { phase: 'busy', run: () => shell.openExternal(ctx.runtime.browserLink(true)) },
    'copy-browser': { phase: 'busy', run: () => { clipboard.writeText(ctx.runtime.browserLink(false)) } },
    'copy-lan': { phase: 'busy', run: () => { clipboard.writeText(ctx.runtime.browserLink(true)) } },
    'open-browser-url': { phase: 'busy', run: async input => { await shell.openExternal(ctx.runtime.resolveBrowserLink(input.url)) } },
    'copy-browser-url': { phase: 'busy', run: input => { clipboard.writeText(ctx.runtime.resolveBrowserLink(input.url)) } },
    'export-ca': { phase: 'busy', run: () => exportArtifact('export-ca') },
    diagnostics: { phase: 'busy', run: () => exportArtifact('diagnostics') },

    preferences: { phase: 'busy', run: async input => {
      if (ctx.runtime.safeMode) throw new Error(ctx.t('安全模式使用固定的桌面设置。', 'Safe Mode uses fixed desktop settings.'))
      const preferences = parsePreferences(input.preferences)
      if (portsChanged(ctx.runtime.preferences, preferences)) {
        if (!await deps.windows.confirmed(ctx.t('应用访问设置并重启 Host？', 'Apply access settings and restart the Host?'), preferences.browserAccess && preferences.networkExposure === 'lan'
          ? ctx.t('开启后，同一网络中的设备可通过 HTTPS 访问。登录链接可授予访问权限，请仅与可信设备共享。正在运行的任务会被中断。', 'Devices on your network can connect over HTTPS. Login links grant access; share only with trusted devices. Running tasks will be interrupted.')
          : undefined)) return
        await ctx.runtime.restart(() => ctx.runtime.writePreferences(preferences))
        if (ctx.mainWindow) await deps.windows.loadMainDocument(ctx.mainWindow)
      } else {
        if (preferences.browserAccess && preferences.networkExposure === 'lan'
          && (!ctx.runtime.preferences.browserAccess || ctx.runtime.preferences.networkExposure !== 'lan')
          && !await deps.windows.confirmed(ctx.t('允许局域网 HTTPS 访问？', 'Allow LAN access over HTTPS?'),
            ctx.t('同一网络中的设备可以连接。请仅向可信设备分享登录链接，并在设备上核对和信任 CA 证书。', 'Devices on your local network can connect. Share login links only with trusted devices, and verify and trust the CA certificate on each device.'))) return
        await ctx.runtime.applyPreferences(preferences)
      }
      if (ctx.mainWindow) applyWindowMaterial(ctx.mainWindow, preferences)
    } },

    switch: profileCommand('switch'),
    restart: profileCommand('restart'),
    recover: profileCommand('recover'),
    'safe-mode': profileCommand('safe-mode'),
    'normal-mode': profileCommand('normal-mode'),
    rollback: profileCommand('rollback'),
    'repair-global': profileCommand('repair-global'),
  }

  async function loggedCommand(input: Record<string, unknown>, type: string, source: CommandSource): Promise<unknown> {
    const end = ctx.runtime.diagnostics.operation('electron.commands', type, { caller: source }, true)
    try {
      const result = await performCommand(input, type, source)
      end()
      return result
    } catch (error) { end(error); throw error }
  }

  async function performCommand(input: Record<string, unknown>, type: string, source: CommandSource): Promise<unknown> {
    const handler = handlers[type]
    if (handler === undefined) throw new Error('Invalid Next command')
    if (handler.phase === 'busy') {
      if (handler.beforeGate !== undefined) await handler.beforeGate(input)
      if (ctx.quitting || ctx.runtime.busy) throw new Error(ctx.t('另一项操作正在进行，请稍候。', 'Another operation is in progress.'))
      ctx.runtime.busy = true; ctx.native.refresh()
      try {
        return await handler.run(input, source)
      } catch (error) {
        if (type === 'recovery-action' || ctx.onboarding && (type === 'onboarding-complete' || type === 'onboarding-skip')) ctx.runtime.diagnostics.append(String(error), 'error')
        else ctx.runtime.report(error)
        throw error
      } finally { ctx.runtime.busy = false; ctx.native.refresh() }
    }
    if (handler.silentWhenBusy === true && (ctx.quitting || ctx.runtime.busy)) return
    return handler.run(input, source)
  }

  async function run(value: unknown, source: CommandSource = 'app'): Promise<unknown> {
    if (!value || typeof value !== 'object' || !('type' in value)) throw new Error('Invalid Next command')
    const input = value as Record<string, unknown>
    const type = input.type
    if (typeof type !== 'string') throw new Error('Invalid Next command')
    // Match Stable's restartRequest lifetime: share an in-flight request and
    // release it after success, cancellation or failure so recovery can retry.
    if (['safe-mode', 'normal-mode', 'recover', 'restart', 'rollback', 'repair-global', 'restart-app', 'restart-recovery'].includes(type)) {
      if (ctx.recoveryRequest !== undefined) return ctx.recoveryRequest
      const request = loggedCommand(input, type, source).finally(() => {
        if (ctx.recoveryRequest === request) ctx.recoveryRequest = undefined
      })
      ctx.recoveryRequest = request
      return request
    }
    return loggedCommand(input, type, source)
  }

  return { run }
}
