import { describe, expect, it, vi } from 'vitest'
import {
  REMOTE_CONTROL_BUNDLE,
  createRemoteControl,
  type RemotePluginManager,
} from '../src/remote-control.ts'

function ok<T>(value: T) {
  return { ok: true as const, value }
}

function bundle(state: { enabled?: boolean; availability?: string } = {}) {
  return {
    name: REMOTE_CONTROL_BUNDLE,
    availability: state.availability ?? 'installation',
    enabled: state.enabled ?? false,
  }
}

function manager(overrides: Partial<RemotePluginManager> = {}): RemotePluginManager {
  return {
    listBundles: vi.fn(async () => ok([bundle()])),
    setBundleEnabled: vi.fn(async (_name: string, enabled: boolean) => ok({
      application: 'applied' as const,
      enabled,
    })),
    ...overrides,
  }
}

describe('remote control bundle', () => {
  it('reads the real Agent bridge switch and reports it unavailable when skipped', async () => {
    const off = createRemoteControl(manager())
    await expect(off.read()).resolves.toEqual({ enabled: false, available: true })

    const on = createRemoteControl(manager({
      listBundles: vi.fn(async () => ok([bundle({ enabled: true })])),
    }))
    await expect(on.read()).resolves.toEqual({ enabled: true, available: true })

    const missing = createRemoteControl(manager({
      listBundles: vi.fn(async () => ok([bundle({ enabled: true, availability: 'missing' })])),
    }))
    await expect(missing.read()).resolves.toEqual({ enabled: false, available: false })

    const absent = createRemoteControl(manager({ listBundles: vi.fn(async () => ok([])) }))
    await expect(absent.read()).resolves.toEqual({ enabled: false, available: false })
  })

  it('toggles only the Agent bridge bundle through the official plugin manager', async () => {
    const api = manager()
    const remote = createRemoteControl(api)

    await expect(remote.set(true)).resolves.toBe(true)
    expect(api.setBundleEnabled).toHaveBeenCalledWith(REMOTE_CONTROL_BUNDLE, true)

    await expect(remote.set(false)).resolves.toBe(false)
    expect(api.setBundleEnabled).toHaveBeenLastCalledWith(REMOTE_CONTROL_BUNDLE, false)
  })

  it('accepts a restart-required save as persisted success but rejects unapplied results', async () => {
    const restart = createRemoteControl(manager({
      setBundleEnabled: vi.fn(async () => ok({ application: 'restart-required' as const })),
    }))
    await expect(restart.set(true)).resolves.toBe(true)

    for (const application of ['failed', 'cancelled', 'overridden'] as const) {
      const failed = createRemoteControl(manager({
        setBundleEnabled: vi.fn(async () => ok({
          application,
          error: { diagnostic: 'agent bridge was not enabled' },
        })),
      }))
      await expect(failed.set(true)).rejects.toThrow('agent bridge was not enabled')
    }
  })

  it('surfaces remote transport errors instead of pretending the toggle worked', async () => {
    const readFailure = createRemoteControl(manager({
      listBundles: vi.fn(async () => ({ ok: false as const, error: { message: 'host offline' } })),
    }))
    await expect(readFailure.read()).rejects.toThrow('host offline')

    const writeFailure = createRemoteControl(manager({
      setBundleEnabled: vi.fn(async () => ({ ok: false as const, error: { message: 'permission denied' } })),
    }))
    await expect(writeFailure.set(true)).rejects.toThrow('permission denied')
  })
})
