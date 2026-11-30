/**
 * Detection helpers for a window whose document is mounted but whose surface never paints.
 *
 * The document watchdog reads the DOM, so it cannot see a compositor that stops producing frames
 * after sleep, tray residence or a GPU reset: the DOM still reports content while the window is
 * uniformly white. These helpers read what the user actually sees.
 */

/** Fill painted before the first frame; a window is never white while the document loads. */
export const PRE_PAINT_FILL = '#0f1115'

/**
 * Read `#root` population and whether the pre-paint splash still covers the document.
 *
 * `rootChildren` is `-1` when the document has no `#root`; callers must treat that as "nothing
 * rendered" rather than "undetermined", the same way the document watchdog does.
 */
export const SURFACE_PROBE = `(() => {
  const root = document.getElementById('root')
  const splash = document.getElementById('dsh-boot-splash')
  let splashVisible = false
  if (splash !== null) {
    const style = getComputedStyle(splash)
    splashVisible = style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05
  }
  const surface = document.querySelector('[data-desktop-onboarding-surface]')
  let onboardingSurfaceVisible = false
  if (surface !== null) {
    const style = getComputedStyle(surface)
    const rect = surface.getBoundingClientRect()
    onboardingSurfaceVisible = style.display !== 'none' && style.visibility !== 'hidden'
      && Number(style.opacity) > 0.05 && rect.width > 0 && rect.height > 0
  }
  return {
    rootChildren: root === null ? -1 : root.childElementCount,
    rootOpacity: root === null ? -1 : (Number.isFinite(Number(getComputedStyle(root).opacity)) ? Number(getComputedStyle(root).opacity) : -1),
    splashVisible: splashVisible,
    hasOnboardingSurface: surface !== null,
    onboardingSurfaceVisible: onboardingSurfaceVisible,
    readyState: document.readyState,
  }
})()`

/** Renderer state the surface probe reports. */
export interface SurfaceProbe {
  /** Element children of `#root`; `-1` means the document has no such container. */
  readonly rootChildren: number
  /** Computed `#root` opacity; `-1` means the document has no such container. */
  readonly rootOpacity: number
  /** Whether the pre-paint splash still covers the surface. */
  readonly splashVisible: boolean
  /** Whether the document carries the onboarding surface portal at all. */
  readonly hasOnboardingSurface: boolean
  /** Whether that portal is present and actually paints. */
  readonly onboardingSurfaceVisible: boolean
  /** `document.readyState` at capture time. */
  readonly readyState: string
}

/**
 * Accept only a complete probe result. A renderer that is navigating, destroyed, or serving a
 * foreign document cannot answer with this shape, and guessing from a partial answer would let a
 * healthy window be reported as blank.
 * @param value - Unknown result of {@link SURFACE_PROBE}.
 * @returns The probe, or `undefined` when the renderer did not answer completely.
 */
export function interpretSurfaceProbe(value: unknown): SurfaceProbe | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const record = value as Record<string, unknown>
  const children = record.rootChildren
  if (typeof children !== 'number' || !Number.isInteger(children)) return undefined
  // Older snapshots of the probe only carried these fields; absence must not look like a hidden
  // root, so the defaults are the healthy ones.
  const opacity = typeof record.rootOpacity === 'number' && Number.isFinite(record.rootOpacity) ? record.rootOpacity : -1
  return {
    rootChildren: children,
    rootOpacity: opacity,
    splashVisible: record.splashVisible === true,
    hasOnboardingSurface: record.hasOnboardingSurface === true,
    onboardingSurfaceVisible: record.onboardingSurfaceVisible === true,
    readyState: typeof record.readyState === 'string' ? record.readyState : 'unknown',
  }
}

/**
 * Whether every sampled pixel carries the same color.
 *
 * `capturePage()` returns BGRA on every platform this shell ships; the alpha byte is ignored so a
 * transparent-but-uniform frame is still recognised. A bitmap shorter than one pixel is not a
 * frame, so it is never called blank: a failed capture must not trigger a reload.
 * @param bitmap - Raw `NativeImage.toBitmap()` bytes.
 * @param samples - Upper bound on sampled pixels; large surfaces are sampled evenly.
 * @returns `true` when no sampled pixel differs from the first one.
 */
export function isUniformFrame(bitmap: Uint8Array, samples = 2048): boolean {
  if (bitmap.length < 4) return false
  const pixels = Math.floor(bitmap.length / 4)
  if (pixels < 1) return false
  const limit = Math.max(1, Math.min(samples, pixels))
  const stride = Math.max(1, Math.floor(pixels / limit))
  const blue = bitmap[0]!
  const green = bitmap[1]!
  const red = bitmap[2]!
  for (let pixel = 0; pixel < pixels; pixel += stride) {
    const at = pixel * 4
    if (bitmap[at] !== blue || bitmap[at + 1] !== green || bitmap[at + 2] !== red) return false
  }
  const last = (pixels - 1) * 4
  return bitmap[last] === blue && bitmap[last + 1] === green && bitmap[last + 2] === red
}
