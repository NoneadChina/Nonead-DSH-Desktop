/** Remote control is backed by the official Agent bridge bundle in the active profile. */

export const REMOTE_CONTROL_BUNDLE = '@agents-anywhere/dsh-agent-bridge'

export interface RemoteControlState {
  enabled: boolean
  available: boolean
}

export interface RemoteControl {
  read(): Promise<RemoteControlState>
  set(enabled: boolean): Promise<boolean>
}

type RemoteAnswer<T> =
  | { ok: true; value: T }
  | { ok: false; error: { message: string } }

interface RemoteBundle {
  name: string
  availability: string
  enabled: boolean
}

interface RemoteChange {
  application: 'applied' | 'restart-required' | 'overridden' | 'failed' | 'cancelled'
  enabled?: boolean
  error?: { diagnostic?: string }
}

/** The subset of the generated `remote.pluginManager` face used by onboarding. */
export interface RemotePluginManager {
  listBundles(options?: Record<string, never>): Promise<RemoteAnswer<readonly RemoteBundle[]>>
  setBundleEnabled(name: string, enabled: boolean): Promise<RemoteAnswer<RemoteChange>>
}

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim() !== '') return error.message
  if (typeof error === 'string' && error.trim() !== '') return error
  return fallback
}

export function createRemoteControl(pluginManager: RemotePluginManager): RemoteControl {
  return {
    async read() {
      const answer = await pluginManager.listBundles({})
      if (!answer.ok) throw new Error(messageOf(answer.error?.message, 'Unable to read remote control status'))
      const bundle = answer.value.find(item => item.name === REMOTE_CONTROL_BUNDLE)
      const available = bundle !== undefined && bundle.availability !== 'missing'
      return { available, enabled: available && bundle.enabled }
    },
    async set(enabled) {
      const answer = await pluginManager.setBundleEnabled(REMOTE_CONTROL_BUNDLE, enabled)
      if (!answer.ok) throw new Error(messageOf(answer.error?.message, 'Unable to update remote control'))
      const change = answer.value
      if (change.application !== 'applied' && change.application !== 'restart-required') {
        throw new Error(messageOf(change.error?.diagnostic, 'Remote control could not be updated'))
      }
      if (change.enabled !== undefined && change.enabled !== enabled) {
        throw new Error('Remote control was not updated to the requested state')
      }
      return enabled
    },
  }
}
