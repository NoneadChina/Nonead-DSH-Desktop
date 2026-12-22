import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { configureMeshcallRouterBinary, MESHCALL_ROUTER_BINARY_ENV } from '../src/host/agents-anywhere.ts'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function fixture(): { root: string; runtime: string; unpacked: string } {
  const root = mkdtempSync(join(tmpdir(), 'desktop-meshcall-router-'))
  roots.push(root)
  return { root, runtime: join(root, 'resources', 'app.asar'), unpacked: join(root, 'resources', 'app.asar.unpacked') }
}

describe('MeshCall Router resolution for Agents Anywhere', () => {
  it('points a packaged Host at the unpacked Windows binaries without changing an explicit override', () => {
    const f = fixture()
    const binary = join(f.unpacked, 'node_modules', 'meshcall-router-win32-x64', 'bin', 'meshcall-router.exe')
    mkdirSync(dirname(binary), { recursive: true })
    writeFileSync(binary, '')
    const environment: NodeJS.ProcessEnv = {}
    expect(configureMeshcallRouterBinary(f.runtime, environment, 'win32', 'x64')).toBe(binary)
    expect(environment[MESHCALL_ROUTER_BINARY_ENV]).toBe(binary)

    const explicit: NodeJS.ProcessEnv = { [MESHCALL_ROUTER_BINARY_ENV]: join(f.root, 'custom', 'meshcall-router.exe') }
    expect(configureMeshcallRouterBinary(f.runtime, explicit, 'win32', 'x64')).toBeUndefined()
    expect(explicit[MESHCALL_ROUTER_BINARY_ENV]).toBe(join(f.root, 'custom', 'meshcall-router.exe'))
  })

  it('selects the CPU-specific binary and non-Windows executable name', () => {
    const f = fixture()
    const binary = join(f.unpacked, 'node_modules', 'meshcall-router-darwin-arm64', 'bin', 'meshcall-router')
    mkdirSync(dirname(binary), { recursive: true })
    writeFileSync(binary, '')
    const environment: NodeJS.ProcessEnv = {}
    expect(configureMeshcallRouterBinary(f.runtime, environment, 'darwin', 'arm64')).toBe(binary)
    expect(environment[MESHCALL_ROUTER_BINARY_ENV]).toBe(binary)
  })

  it('leaves the environment alone for a prepared tree or a missing platform binary', () => {
    const f = fixture()
    const prepared: NodeJS.ProcessEnv = {}
    expect(configureMeshcallRouterBinary(join(f.root, 'prepared'), prepared, 'win32', 'x64')).toBeUndefined()
    expect(prepared[MESHCALL_ROUTER_BINARY_ENV]).toBeUndefined()
    expect(configureMeshcallRouterBinary(f.runtime, prepared, 'win32', 'arm64')).toBeUndefined()
    expect(prepared[MESHCALL_ROUTER_BINARY_ENV]).toBeUndefined()
  })
})
