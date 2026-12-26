/**
 * Package-owned invariant companion for `dsh-nonead-client-skin`.
 * @module dsh-nonead-client-skin/invariant
 */

/* jscpd:ignore-start */
import type { Context, Inject } from '@deepseek-ai/cordis'

/**
 * `@deepseek-ai/dsh-invariants` was retired from the harness in 0.2.0-rc.2
 * (service, `InvariantRegistry`, and the `Context.invariants` augmentation
 * are all gone from the tree), so the installer contract it exported is
 * shadowed here from its published 0.2.0-rc.2 declarations: this keeps
 * `./invariant` typeable and `lib/types` regenerable without the dead
 * package.
 */
type InvariantFailure = (message: string) => never
interface InvariantInstaller {
  (ctx: Context, fail: InvariantFailure): void | Promise<void>
  readonly inject?: Inject
}
declare module '@deepseek-ai/cordis' {
  interface Context {
    invariants: { register(packageName: string, install: InvariantInstaller): () => void }
  }
}

const PACKAGE_NAME = 'dsh-nonead-client-skin'

/** Cordis companion plugin name. */
export const name = 'dsh-nonead-client-skin-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: the skin is a pure browser-side CSS/DOM injection with
 * no service state, session events, or registry relationships to check against
 * an authoritative stream. Teardown removes the injected style and observer,
 * which the package's loader-composition coverage verifies through the effect
 * disposers, not a runtime data relation.
 */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */
