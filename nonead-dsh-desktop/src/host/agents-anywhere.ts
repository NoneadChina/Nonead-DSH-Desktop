/** Point the Agents Anywhere bridge and its managed connector at the physical MeshCall binaries unpacked beside the archive. */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { unpackedPath } from '../asar-archive-policy.ts'

/** MeshCall's documented override for the Router binary; its CLI is resolved from the same directory. */
export const MESHCALL_ROUTER_BINARY_ENV = 'MESHCALL_ROUTER_BINARY'

/**
 * Check whether the MeshCall binary bundled for this platform and CPU was unpacked beside the archive.
 *
 * MeshCall locates its package-local binary through `require.resolve` and `dirname`. Electron's
 * archive view makes that path look executable inside `app.asar`, but a spawned child process
 * receives the virtual path and fails with ENOENT. The bridge forwards its environment to the
 * embedded and cached Agents Anywhere connectors, so setting MeshCall's documented override here
 * makes the Router and the sibling CLI resolve to their real `app.asar.unpacked` files.
 * @param runtimeDir - Prepared or archived runtime directory passed to the Host.
 * @param environment - Environment inherited by the bridge and the connectors it starts.
 * @param platform - Target Node platform.
 * @param arch - Target Node architecture.
 * @returns The configured Router path, or undefined when no bundled binary exists or the app sets its own.
 */
export function configureMeshcallRouterBinary(
  runtimeDir: string,
  environment: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): string | undefined {
  if (environment[MESHCALL_ROUTER_BINARY_ENV] !== undefined) return undefined
  const executable = platform === 'win32' ? 'meshcall-router.exe' : 'meshcall-router'
  const binary = unpackedPath(join(runtimeDir, 'node_modules', `meshcall-router-${platform}-${arch}`, 'bin', executable))
  if (!existsSync(binary)) return undefined
  environment[MESHCALL_ROUTER_BINARY_ENV] = binary
  return binary
}
