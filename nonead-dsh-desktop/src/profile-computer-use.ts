/**
 * Computer Use selection for a Profile.
 *
 * The kernel ships Computer Use as an optional bundle, so the desktop shell no
 * longer mounts a provider of its own: the choice is the presence of that
 * bundle in `dsh.profile.bundles`, the same field that carries the Agents
 * Anywhere bridge and the plugin markets. The user's `cordis.patch.yml` is
 * never part of this decision and stays exactly as they wrote it.
 */
export const CUA_BUNDLE_PACKAGE = '@deepseek-ai/dsh-cua-bundle'

/**
 * Apply one enablement choice to a bundle list.
 *
 * Idempotent in both directions: enabling appends the bundle once, disabling
 * removes every copy, and unrelated bundles keep their original order.
 */
export function applyComputerUse(bundles: string[], enabled: boolean): string[] {
  const remaining = bundles.filter(name => name !== CUA_BUNDLE_PACKAGE)
  return enabled ? [...remaining, CUA_BUNDLE_PACKAGE] : remaining
}
