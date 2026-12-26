import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const artifact = new URL('../lib/client.js', import.meta.url)
const registrations = []
const window = {
  __ModuleLoader__: {
    load(registration) {
      registrations.push(registration)
    },
  },
}

// Minimal globals beyond `window`: a bundle that touches `console` must not die
// with an opaque ReferenceError. Anything else host-global the bundle needs has
// to be stubbed here explicitly so the failure stays loud and pointed.
runInNewContext(readFileSync(artifact, 'utf8'), { window, console }, {
  filename: artifact.pathname,
})

if (registrations.length !== 1) {
  throw new Error(`market client registered ${String(registrations.length)} Loader modules`)
}
const [registration] = registrations
if (registration?.id !== 'dsh-community-market' || typeof registration.factory !== 'function') {
  throw new Error('market client did not register the expected Loader module')
}

const requestedModules = new Set()
// The factory return value is intentionally not consumed: the registration's
// side effects (module id and its request set) are the contract this gate
// checks; the real Loader consumes the returned module object at runtime.
registration.factory((specifier) => {
  requestedModules.add(specifier)
  return {}
})
if (!requestedModules.has('@deepseek-ai/dsh-client-store')) {
  throw new Error('market client bundled a private store engine instead of using the alpha platform module')
}
if (requestedModules.has('@deepseek-ai/dsh-client-runtime/client')) {
  throw new Error('market client still requests the removed legacy client runtime')
}

process.stdout.write('verify-market-client-loader: dsh-community-market registered one client module\n')
