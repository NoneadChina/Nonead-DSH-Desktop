import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { PRE_PAINT_FILL, SURFACE_PROBE, interpretSurfaceProbe, isUniformFrame } from '../src/blank-surface.ts'

function frame(width: number, height: number, red: number, green: number, blue: number): Buffer {
  const bitmap = Buffer.alloc(width * height * 4)
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    bitmap[pixel * 4] = blue
    bitmap[pixel * 4 + 1] = green
    bitmap[pixel * 4 + 2] = red
    bitmap[pixel * 4 + 3] = 255
  }
  return bitmap
}

it('uses a dark fill before the first frame instead of the native white', () => {
  expect(PRE_PAINT_FILL).toBe('#0f1115')
})

it('reads the root, the splash state, the onboarding portal and the document state', () => {
  const splash = { display: 'grid', visibility: 'visible', opacity: '1' }
  const mountedRoot = { childElementCount: 3, opacity: '1' }
  const fadedRoot = { childElementCount: 1, opacity: '0' }
  const surface = { display: 'flex', visibility: 'visible', opacity: '1', getBoundingClientRect: () => ({ width: 800, height: 600 }) }
  const documentFor = (root: unknown, portal: unknown, readyState: string) => ({
    getElementById: (id: string) => id === 'root' ? root : id === 'dsh-boot-splash' ? splash : null,
    querySelector: (selector: string) => selector === '[data-desktop-onboarding-surface]' ? portal : null,
    readyState,
  })
  const styleFor = (element: unknown, splashOpacity = '1') => element === fadedRoot ? { ...splash, opacity: '0' }
    : element === mountedRoot ? { ...splash, display: 'block', opacity: '1' }
      : element === surface ? { ...surface } : { ...splash, opacity: splashOpacity }
  const run = (root: unknown, portal: unknown, readyState: string, splashOpacity = '1'): Record<string, unknown> => runInNewContext(SURFACE_PROBE, {
    document: documentFor(root, portal, readyState), getComputedStyle: (element: unknown) => styleFor(element, splashOpacity),
  }) as Record<string, unknown>
  expect(run(null, null, 'loading')).toEqual({ rootChildren: -1, rootOpacity: -1, splashVisible: true,
    hasOnboardingSurface: false, onboardingSurfaceVisible: false, readyState: 'loading' })
  // Once the client paints, the splash stays in the DOM but is hidden by the stylesheet.
  expect(run(mountedRoot, surface, 'complete', '0')).toEqual({ rootChildren: 3, rootOpacity: 1, splashVisible: false,
    hasOnboardingSurface: true, onboardingSurfaceVisible: true, readyState: 'complete' })
  // The official onboarding state that produced the blank window: a hidden root with no portal.
  expect(run(fadedRoot, null, 'complete', '0')).toEqual({ rootChildren: 1, rootOpacity: 0, splashVisible: false,
    hasOnboardingSurface: false, onboardingSurfaceVisible: false, readyState: 'complete' })
})

it('accepts a complete probe and rejects a partial one', () => {
  expect(interpretSurfaceProbe({ rootChildren: 0, rootOpacity: 0, splashVisible: true, hasOnboardingSurface: false, onboardingSurfaceVisible: false, readyState: 'loading' }))
    .toEqual({ rootChildren: 0, rootOpacity: 0, splashVisible: true, hasOnboardingSurface: false, onboardingSurfaceVisible: false, readyState: 'loading' })
  // A renderer that answered without these fields still gives the only fact that decides; absent
  // visibility fields default to the healthy values, never to a hidden root.
  expect(interpretSurfaceProbe({ rootChildren: 2 }))
    .toEqual({ rootChildren: 2, rootOpacity: -1, splashVisible: false, hasOnboardingSurface: false, onboardingSurfaceVisible: false, readyState: 'unknown' })
  expect(interpretSurfaceProbe({ rootChildren: 'two' })).toBeUndefined()
  expect(interpretSurfaceProbe({ rootChildren: 1.5 })).toBeUndefined()
  expect(interpretSurfaceProbe(null)).toBeUndefined()
  expect(interpretSurfaceProbe(true)).toBeUndefined()
})

it('calls an exactly uniform frame blank regardless of its tint', () => {
  expect(isUniformFrame(frame(64, 64, 255, 255, 255))).toBe(true)
  expect(isUniformFrame(frame(64, 64, 15, 17, 21))).toBe(true)
  // The alpha byte is ignored: a uniformly transparent frame still has a color.
  const transparent = frame(8, 8, 0, 0, 0)
  for (let pixel = 0; pixel < 64; pixel += 1) transparent[pixel * 4 + 3] = 0
  expect(isUniformFrame(transparent)).toBe(true)
})

it('keeps a frame that differs in one pixel', () => {
  const bitmap = frame(64, 64, 40, 40, 40)
  bitmap[bitmap.length - 4] = 41
  expect(isUniformFrame(bitmap)).toBe(false)
})

it('never calls a failed or empty capture blank', () => {
  expect(isUniformFrame(new Uint8Array(0))).toBe(false)
  expect(isUniformFrame(new Uint8Array(3))).toBe(false)
})
