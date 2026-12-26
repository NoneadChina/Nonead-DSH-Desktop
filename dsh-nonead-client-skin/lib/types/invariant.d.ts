/**
 * Package-owned invariant companion for `dsh-nonead-client-skin`.
 * @module dsh-nonead-client-skin/invariant
 */
import type { Context, Inject } from '@deepseek-ai/cordis';
/**
 * `@deepseek-ai/dsh-invariants` was retired from the harness in 0.2.0-rc.2
 * (service, `InvariantRegistry`, and the `Context.invariants` augmentation
 * are all gone from the tree), so the installer contract it exported is
 * shadowed here from its published 0.2.0-rc.2 declarations: this keeps
 * `./invariant` typeable and `lib/types` regenerable without the dead
 * package.
 */
type InvariantFailure = (message: string) => never;
interface InvariantInstaller {
    (ctx: Context, fail: InvariantFailure): void | Promise<void>;
    readonly inject?: Inject;
}
declare module '@deepseek-ai/cordis' {
    interface Context {
        invariants: {
            register(packageName: string, install: InvariantInstaller): () => void;
        };
    }
}
/** Cordis companion plugin name. */
export declare const name = "dsh-nonead-client-skin-invariant";
/** Service required before the companion can reserve package ownership. */
export declare const inject: string[];
/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export declare const apply: (ctx: Context) => Promise<() => void>;
export {};
//# sourceMappingURL=invariant.d.ts.map