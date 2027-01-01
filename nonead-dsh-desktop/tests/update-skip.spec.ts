import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { NextUpdates, type NextUpdateOptions } from '../src/updates.ts'
import { clearSkippedVersion, readSkippedVersion, skippedVersionFile, writeSkippedVersion } from '../src/update-skip.ts'
import { canSkipUpdate, updateAction, updateLabel } from '../src/update-state.ts'
import type { UpdateRequest } from '../../dsh-plugin-desktop-beta/src/update-checker.ts'
import type { UpdateArtifactRequest } from '../../dsh-plugin-desktop-beta/src/update-download.ts'

const roots: string[] = []
const owners: NextUpdates[] = []
afterEach(async () => { for (const owner of owners.splice(0)) await owner.dispose(); for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true }) })
async function home(): Promise<string> { const root = await mkdtemp(join(tmpdir(), 'next-update-skip-')); roots.push(root); return root }

async function fixture(version: () => string, existing?: string) {
  const userData = existing ?? await home()
  // The silent pre-download needs a published digest and a real installer body, so the
  // fixture publishes one for both platforms.
  const artifact = Buffer.alloc(1024); artifact.write('koly', 512)
  const digest = createHash('sha256').update(artifact).digest('hex')
  const request = vi.fn<UpdateRequest>(async url => url.includes('/version')
    ? Response.json({ version: version(), channel: 'stable', sha256: { mac: digest, windows: digest } })
    : new Response(artifact, { headers: { 'content-length': '1024' } }))
  const artifactRequest = vi.fn<UpdateArtifactRequest>(async (url, init) => ({ response: await request(url, init), finalUrl: url }))
  const options: NextUpdateOptions = { userData, version: '2.1.3', platform: 'darwin', packaged: true, request, artifactRequest,
    prepare: vi.fn(async () => {}), install: vi.fn(async () => {}), changed: vi.fn(), log: vi.fn() }
  const updates = new NextUpdates(options); owners.push(updates)
  return { updates, options }
}

it('stores the skipped version and ignores an unreadable or malformed record', async () => {
  const userData = await home()
  expect(readSkippedVersion(userData)).toBeUndefined()
  writeSkippedVersion(userData, '2.1.4')
  expect(readSkippedVersion(userData)).toBe('2.1.4')
  expect(JSON.parse(await readFile(skippedVersionFile(userData), 'utf8'))).toEqual({ version: '2.1.4' })
  clearSkippedVersion(userData)
  expect(readSkippedVersion(userData)).toBeUndefined()
  // A record that no longer parses must not block updates: it reads as "nothing skipped".
  await writeFile(skippedVersionFile(userData), '{"version":"not a version"}')
  expect(readSkippedVersion(userData)).toBeUndefined()
  await writeFile(skippedVersionFile(userData), 'not json at all')
  expect(readSkippedVersion(userData)).toBeUndefined()
  // The version becomes part of a JSON record, so anything else is refused.
  expect(() => writeSkippedVersion(userData, '../../etc/passwd')).toThrow()
})

it('only skips a release that was actually offered', async () => {
  const { updates, options } = await fixture(() => '2.1.4')
  updates.skip()
  expect(updates.snapshot().phase).toBe('idle')
  expect(readSkippedVersion(options.userData)).toBeUndefined()
})

it('keeps a skipped release hidden across a restart until a newer one appears', async () => {
  let version = '2.1.4'
  const first = await fixture(() => version)
  await first.updates.check()
  // The offered release downloads silently and waits at "ready" for the install button.
  expect(first.updates.snapshot()).toMatchObject({ phase: 'ready', version: '2.1.4' })
  first.updates.skip()
  expect(first.updates.snapshot()).toMatchObject({ phase: 'skipped', version: '2.1.4' })
  expect(updateAction(first.updates.snapshot())).toBe('check-updates')
  expect(readSkippedVersion(first.options.userData)).toBe('2.1.4')

  // A restarted process reads the decision before its first check offers anything.
  const second = await fixture(() => version, first.options.userData)
  await second.updates.check()
  expect(second.updates.snapshot()).toMatchObject({ phase: 'skipped', version: '2.1.4' })
  // A skipped release is never downloaded, even when a stale action asks for it.
  await second.updates.download()
  expect(second.options.artifactRequest).not.toHaveBeenCalled()
  expect(second.updates.snapshot()).toMatchObject({ phase: 'skipped', version: '2.1.4' })

  // A newer release supersedes the skip and drops the stale record.
  version = '2.1.5'
  await second.updates.check()
  expect(second.updates.snapshot()).toMatchObject({ phase: 'ready', version: '2.1.5' })
  expect(readSkippedVersion(second.options.userData)).toBeUndefined()
})

it('undoes a skip so the same release is offered again', async () => {
  const { updates, options } = await fixture(() => '2.1.4')
  await updates.check()
  expect(updates.snapshot().phase).toBe('ready')
  updates.skip()
  expect(updates.snapshot().phase).toBe('skipped')
  await updates.clearSkip()
  // Clearing the skip re-offers the release, and the silent download runs again.
  expect(updates.snapshot()).toMatchObject({ phase: 'ready', version: '2.1.4' })
  expect(readSkippedVersion(options.userData)).toBeUndefined()
})

it('aborts a download in flight when the user skips the offered release', async () => {
  const userData = await home()
  const artifact = Buffer.alloc(1024); artifact.write('koly', 512)
  const digest = createHash('sha256').update(artifact).digest('hex')
  let abortStream: (() => void) | undefined
  const stream = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(artifact.subarray(0, 100)); abortStream = () => controller.error(new Error('aborted')) },
    // A pending promise keeps the second read stalled until the abort rejects the stream;
    // a bare return would close the stream and let the short body "complete".
    pull() { return new Promise<void>(() => { /* resolved by the abort's stream error */ }) },
  })
  const request = vi.fn<UpdateRequest>(async url => url.includes('/version')
    ? Response.json({ version: '2.1.4', channel: 'stable', sha256: { mac: digest } })
    : new Response(stream, { headers: { 'content-length': '1024' } }))
  const options: NextUpdateOptions = {
    userData, version: '2.1.3', platform: 'darwin', packaged: true, request,
    artifactRequest: async (url, init) => {
      init.signal?.addEventListener('abort', () => abortStream?.(), { once: true })
      return { response: await request(url, init), finalUrl: url }
    },
    prepare: vi.fn(async () => {}), install: vi.fn(async () => {}), changed: vi.fn(), log: vi.fn(),
  }
  const updates = new NextUpdates(options); owners.push(updates)
  const checking = updates.check()
  await vi.waitFor(() => expect(updates.snapshot().phase).toBe('downloading'))
  updates.skip()
  await checking
  expect(updates.snapshot()).toMatchObject({ phase: 'skipped', version: '2.1.4' })
  expect(readSkippedVersion(userData)).toBe('2.1.4')
  // The stalled transfer keeps its partial bytes for a later attempt.
  expect((await stat(join(userData, 'next-updates', 'Nonead-DSH-Desktop-2.1.4-mac.dmg.partial'))).size).toBe(100)
})

it('covers the skip action across the silent-download phases', () => {
  expect(canSkipUpdate({ phase: 'available', version: '2.1.4', installable: true })).toBe(true)
  expect(canSkipUpdate({ phase: 'downloading', version: '2.1.4', installable: true })).toBe(true)
  expect(canSkipUpdate({ phase: 'ready', version: '2.1.4', installable: true })).toBe(true)
  expect(canSkipUpdate({ phase: 'error', error: 'download', version: '2.1.4', installable: true })).toBe(true)
  expect(canSkipUpdate({ phase: 'error', error: 'service', installable: true })).toBe(false)
  expect(canSkipUpdate({ phase: 'skipped', version: '2.1.4', installable: true })).toBe(false)
  expect(canSkipUpdate({ phase: 'current', installable: true })).toBe(false)
})

it('labels a skipped release in both languages', () => {
  expect(updateLabel({ phase: 'skipped', version: '2.1.4', installable: true }, 'zh-CN')).toContain('已跳过版本 2.1.4')
  expect(updateLabel({ phase: 'skipped', version: '2.1.4', installable: true }, 'en')).toContain('Version 2.1.4 skipped')
  expect(updateAction({ phase: 'skipped', version: '2.1.4', installable: true })).toBe('check-updates')
})
