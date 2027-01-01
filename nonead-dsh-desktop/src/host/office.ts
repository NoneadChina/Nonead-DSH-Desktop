/** Next Office skills and bundled authoring dependencies; ported from upstream Desktop's Host composition. */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import * as officeSkills from '@deepseek-ai/dsh-skill-office'
import * as workspaceDependencies from '@deepseek-ai/dsh-tool-workspace-dependencies'
import { insideArchive, unpackedPath } from '../asar-archive-policy.ts'

/** Loader identity for the application-owned Office composition. */
export const name = 'desktop-office'

/** Application-selected bundled payload and installation directories. */
export interface Config {
  /** Bundled payload directory; the sibling `office-skills` directory holds the skill resources. Missing resources fail Host startup. */
  readonly source: string
  /** Directory under the Next home receiving the installed payload. */
  readonly root: string
  /**
   * Whether this composition registers the Office skill provider itself. The official Web
   * composition mounts the `skill-office` row unconditionally in every mode (development and
   * packaged alike — the row has shipped in `dsh-web-app` since 0.4.0-rc.1), so registering the
   * same `dsh-office` provider a second time aborts Host startup; `resolveOfficeConfig` therefore
   * always defers to it. The switch stays for compositions that mount this plugin without the
   * official rows.
   */
  readonly mountSkills?: boolean
}

/**
 * Installation name under `<home>/dsh-runtimes`. Next shares `~/.dsh` with the official Desktop, and the
 * tool replaces an installation whose manifest differs, so each edition keeps its own directory.
 */
export const PRIMARY_RUNTIME_INSTALL_NAME = 'nonead-dsh-desktop-primary-runtime'

/**
 * Platforms whose package carries a bundled primary runtime payload with the Office resources.
 * Linux packages ship none: the shell still forwards a payload path, and the skill registry would
 * then fail Host startup looking for `office-skills` beside a directory that is not there.
 */
const OFFICE_PLATFORMS: ReadonlySet<NodeJS.Platform> = new Set(['darwin', 'win32'])

/**
 * Resolve the Office composition for one Host start.
 * @param runtimeDir - Application directory; the archive itself when packaged.
 * @param source - Bundled payload directory the shell selected for this CPU.
 * @param home - Next home receiving the installation.
 * @param platform - Platform of the running package.
 * @returns The configuration, or undefined for a development tree whose payload was not prepared
 *   and for a platform that ships no payload.
 * @throws For a packaged Host started without a payload path.
 */
export function resolveOfficeConfig(runtimeDir: string, source: string | undefined, home: string, platform: NodeJS.Platform = process.platform): Config | undefined {
  if (!OFFICE_PLATFORMS.has(platform)) return undefined
  const packaged = insideArchive(runtimeDir)
  if (source === undefined) {
    if (packaged) throw new Error('Next Host requires the bundled primary runtime path')
    return undefined
  }
  if (!packaged && !existsSync(join(source, 'runtime.json'))) return undefined
  // The official Web composition owns the `dsh-office` provider in every mode (its `skill-office`
  // row is unconditional); a second registration here aborts Host startup. This composition only
  // installs the bundled payload and mounts the workspace-dependencies tool.
  return { source, root: join(home, 'dsh-runtimes', PRIMARY_RUNTIME_INSTALL_NAME), mountSkills: false }
}

/**
 * Enable offline Office authoring and structural checks in the Next profile.
 * @param ctx - Profile scope; child plugins declare their own service requirements.
 * @param config - Bundled payload source and installation root.
 */
export async function apply(ctx: Context, config: Config): Promise<void> {
  await ctx.plugin(workspaceDependencies, config)
  // The official Web composition already mounts the Office skills in every mode; a second
  // `dsh-office` provider registration aborts Host startup. Compositions without those rows opt
  // back in by leaving `mountSkills` unset.
  if (config.mountSkills === false) return
  // The CLI runs under the bundled standalone Node, which reads no archive; its package closure is unpacked beside the archive.
  const manifest = fileURLToPath(import.meta.resolve('@deepseek-ai/libreoffice-kit/package.json'))
  const packageRoot = dirname(insideArchive(manifest) ? unpackedPath(manifest) : manifest)
  await ctx.plugin(officeSkills, {
    assetRoot: join(dirname(config.source), 'office-skills'),
  })
}
