import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { NextUpdates, keepsPreparedInstaller, type NextUpdateOptions } from '../src/updates.ts'
import { serveMacUpdate } from '../src/mac-update-feed.ts'
import { updateAction, updateLabel } from '../src/update-state.ts'
import type { UpdateRequest } from '../../dsh-plugin-desktop-beta/src/update-checker.ts'
import type { UpdateArtifactRequest } from '../../dsh-plugin-desktop-beta/src/update-download.ts'

const roots: string[] = []
const owners: NextUpdates[] = []
afterEach(async () => { for (const owner of owners.splice(0)) await owner.dispose(); for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true }); vi.useRealTimers() })
async function fixture(overrides: Partial<NextUpdateOptions> = {}) {
  const home = await mkdtemp(join(tmpdir(), 'next-updates-test-')); roots.push(home)
  const artifact = Buffer.alloc(1024); artifact.write('koly', 512)
  const digest = createHash('sha256').update(artifact).digest('hex')
  const request = vi.fn<UpdateRequest>(async url => url.includes('/version')
    ? Response.json({ version: '2.1.4', channel: 'stable', sha256: { windows: digest, mac: digest } }) : new Response(artifact, { headers: { 'content-length': '1024' } }))
  const artifactRequest = vi.fn<UpdateArtifactRequest>(async (url, init) => ({ response: await request(url, init), finalUrl: url }))
  const options: NextUpdateOptions = { userData: home, version: '2.1.3', platform: 'darwin', packaged: true,
    request, artifactRequest, prepare: vi.fn(async path => { expect(await readFile(path)).toEqual(artifact) }), install: vi.fn(async () => {}),
    changed: vi.fn(), log: vi.fn(), ...overrides }
  const updates = new NextUpdates(options); owners.push(updates)
  return { updates, options, request, artifactRequest }
}

it('keeps the prepared installer while an install runs, after a retryable failure, or on request', () => {
  // A running install still serves Squirrel's feed; a retryable failure owns the in-process retry.
  expect(keepsPreparedInstaller('installing', undefined, false)).toBe(true)
  expect(keepsPreparedInstaller('error', true, false)).toBe(true)
  expect(keepsPreparedInstaller('ready', undefined, true)).toBe(true)
  // Nothing is using the package once a ready release is not being installed.
  expect(keepsPreparedInstaller('ready', undefined, false)).toBe(false)
})

it('downloads silently once a check offers a release; installation still waits for the user', async () => {
  const { updates, options, request } = await fixture()
  await updates.check()
  // The version check plus the download's own recheck: one offer, two service answers.
  expect(request).toHaveBeenCalledTimes(3)
  expect(updates.snapshot()).toMatchObject({ phase: 'ready', received: 1024, total: 1024 })
  expect(options.prepare).toHaveBeenCalledOnce()
  expect(options.install).not.toHaveBeenCalled()
  await updates.install()
  expect(options.install).toHaveBeenCalledOnce()
  expect(updates.snapshot().phase).toBe('installing')
})
it('resumes the retained partial on the next attempt instead of starting over', async () => {
  const artifact = Buffer.alloc(1024); artifact.write('koly', 512)
  const digest = createHash('sha256').update(artifact).digest('hex')
  const home = await mkdtemp(join(tmpdir(), 'next-updates-resume-')); roots.push(home)
  const versionResponse = () => Response.json({ version: '2.1.4', channel: 'stable', sha256: { mac: digest } })
  // One interrupted attempt: the stream dies after 400 bytes and the partial keeps them.
  // An error raised inside start() would short-circuit the queued chunk, so the stream
  // supplies its 400 bytes through pull() and fails on the following read.
  let brokenSent = false
  const broken = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!brokenSent) { brokenSent = true; controller.enqueue(artifact.subarray(0, 400)); return }
      controller.error(new Error('connection reset'))
    },
  })
  const requestOne = vi.fn<UpdateRequest>(async url => url.includes('/version')
    ? versionResponse() : new Response(broken, { headers: { 'content-length': '1024' } }))
  const prepare = vi.fn(async (path: string) => { expect(await readFile(path)).toEqual(artifact) })
  const shared: Omit<NextUpdateOptions, 'request' | 'artifactRequest'> = {
    userData: home, version: '2.1.3', platform: 'darwin', packaged: true,
    prepare, install: vi.fn(async () => {}), changed: vi.fn(), log: vi.fn(),
  }
  const first = new NextUpdates({ ...shared, request: requestOne,
    artifactRequest: async (url, init) => ({ response: await requestOne(url, init), finalUrl: url }) })
  owners.push(first)
  await first.check()
  expect(first.snapshot()).toMatchObject({ phase: 'error', error: 'download' })
  const partial = join(home, 'next-updates', 'Nonead-DSH-Desktop-2.1.4-mac.dmg.partial')
  expect((await stat(partial)).size).toBe(400)
  // The next process answers the range and completes the download from byte 400.
  const ranges: (string | null)[] = []
  const requestTwo = vi.fn<UpdateRequest>(async (url, init) => {
    if (url.includes('/version')) return versionResponse()
    const range = new Headers(init.headers).get('range')
    ranges.push(range)
    return range === 'bytes=400-'
      ? new Response(artifact.subarray(400), { status: 206, headers: { 'content-length': '624', 'content-range': 'bytes 400-1023/1024' } })
      : new Response(artifact, { headers: { 'content-length': '1024' } })
  })
  const second = new NextUpdates({ ...shared, request: requestTwo,
    artifactRequest: async (url, init) => ({ response: await requestTwo(url, init), finalUrl: url }) })
  owners.push(second)
  await second.check()
  expect(second.snapshot()).toMatchObject({ phase: 'ready', received: 1024, total: 1024 })
  expect(ranges).toEqual(['bytes=400-'])
  expect(prepare).toHaveBeenCalledOnce()
  expect(existsSync(partial)).toBe(false)
})
it('does not confuse an unpublished channel, invalid response or network failure with up to date', async () => {
  for (const response of [new Response('', { status: 400 }), new Response('', { status: 503 }), Response.json({ version: '2.1.4', channel: 'beta' })]) {
    const { updates } = await fixture({ request: async () => response })
    await updates.check()
    expect(updates.snapshot()).toMatchObject({ phase: 'error', error: 'service' })
  }
})
it('allows checks in development, but never downloads or replaces the development application', async () => {
  const { updates, options, request } = await fixture({ packaged: false })
  await updates.check(); await updates.download()
  expect(updates.snapshot()).toMatchObject({ installable: false, error: 'development' })
  expect(request).toHaveBeenCalledOnce(); expect(options.prepare).not.toHaveBeenCalled()
})
it('refuses to download a stable release that publishes no installer digest', async () => {
  const request = vi.fn<UpdateRequest>(async () => Response.json({ version: '2.1.4', channel: 'stable' }))
  const { updates, options, artifactRequest } = await fixture({ request })
  await updates.download()
  expect(updates.snapshot()).toMatchObject({ phase: 'error', error: 'download' })
  expect(artifactRequest).not.toHaveBeenCalled()
  expect(options.prepare).not.toHaveBeenCalled()
})
it('rechecks the selected version before downloading, and preserves preparation failures for retry', async () => {
  const { updates, options } = await fixture({ prepare: async () => { throw new Error('Signature mismatch') } })
  await updates.download()
  expect(updates.snapshot()).toMatchObject({ phase: 'error', error: 'prepare' })
  await updates.install(); expect(options.install).not.toHaveBeenCalled()
  expect(updateAction(updates.snapshot())).toBe('download-update')
})
it('keeps the verified package after a failed install and retries it without downloading again', async () => {
  const install = vi.fn<() => Promise<void>>(async () => { throw new Error('the installer exited before handing off') })
  const { updates, options, artifactRequest } = await fixture({ install })
  await updates.download()
  const path = vi.mocked(options.prepare).mock.calls[0]![0]
  expect(existsSync(path)).toBe(true)
  await updates.install()
  expect(updates.snapshot()).toMatchObject({ phase: 'error', error: 'install', retryInstall: true })
  expect(updateAction(updates.snapshot())).toBe('retry-install-update')
  expect(updateLabel(updates.snapshot(), 'en')).toContain('kept')
  // The failure must hand the same verified package to the retry action, not delete it.
  expect(existsSync(path)).toBe(true)
  expect(artifactRequest).toHaveBeenCalledOnce()
  install.mockImplementationOnce(async () => {})
  await updates.retryInstall()
  expect(install).toHaveBeenCalledTimes(2)
  expect(artifactRequest).toHaveBeenCalledOnce()
  expect(updates.snapshot()).toMatchObject({ phase: 'installing' })
  expect(updates.snapshot().retryInstall).toBeUndefined()
})
it('stays retryable across repeated install failures and keeps the package through shutdown', async () => {
  const install = vi.fn<() => Promise<void>>(async () => { throw new Error('installer failed') })
  const { updates, options } = await fixture({ install })
  // Without a kept package there is nothing to retry.
  await updates.retryInstall(); expect(install).not.toHaveBeenCalled()
  await updates.download()
  const path = vi.mocked(options.prepare).mock.calls[0]![0]
  await updates.install()
  // The ready-only Install action must not restart a failed install behind the retry action.
  await updates.install(); expect(install).toHaveBeenCalledOnce()
  await updates.retryInstall()
  expect(install).toHaveBeenCalledTimes(2)
  expect(updates.snapshot()).toMatchObject({ phase: 'error', error: 'install', retryInstall: true })
  await updates.dispose()
  expect(existsSync(path)).toBe(true)
})
it('stops polling and aborts an active request on shutdown', async () => {
  const request = vi.fn<UpdateRequest>(async (_url, init) => new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted')), { once: true })))
  const { updates } = await fixture({ request, packaged: false })
  const check = updates.check()
  await vi.waitFor(() => expect(request).toHaveBeenCalledOnce())
  await updates.dispose(); await check
  expect(request.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
})
it('shows progress and an actionable downloaded state in both languages', () => {
  expect(updateLabel({ phase: 'downloading', installable: true, received: 25, total: 100 }, 'zh-CN')).toContain('25%')
  expect(updateLabel({ phase: 'downloading', installable: true, received: 2 * 1048576 }, 'en')).toContain('2 MB')
  expect(updateAction({ phase: 'preparing', installable: true })).toBeUndefined()
  expect(updateAction({ phase: 'ready', installable: true })).toBe('install-update')
  expect(updateAction({ phase: 'error', error: 'install', retryInstall: true, installable: true })).toBe('retry-install-update')
  // A failure without a kept package still needs the download it lost (the version was recorded
  // before the install attempt, as it is on the live path).
  expect(updateAction({ phase: 'error', error: 'install', version: '2.1.4', installable: true })).toBe('download-update')
  expect(updateLabel({ phase: 'error', error: 'install', retryInstall: true, installable: true }, 'zh-CN')).toContain('重试')
})
it('downloads a Next installer through the injected artifact transport', async () => {
  const cdn = 'https://cdn-lfs-cn-1.modelscope.cn/prod/lfs-objects/next.dmg'
  const artifact = Buffer.alloc(1024); artifact.write('koly', 512)
  const digest = createHash('sha256').update(artifact).digest('hex')
  const request = vi.fn<UpdateRequest>(async () => Response.json({ version: '2.1.4', channel: 'stable', sha256: { mac: digest } }))
  const artifactRequest = vi.fn<UpdateArtifactRequest>(async () => ({ response: new Response(artifact), finalUrl: cdn }))
  const { updates, options } = await fixture({ request, artifactRequest })
  await updates.download()
  expect(updates.snapshot()).toMatchObject({ phase: 'ready', version: '2.1.4' })
  expect(artifactRequest).toHaveBeenCalledOnce()
  expect(options.prepare).toHaveBeenCalledOnce()
})
it('publishes release notes with the offered release and drops them with the next answer', async () => {
  const notes = '本次更新修复了若干稳定性问题。'
  const notesUrl = 'https://www.nonead.com/software/ndsh-desktop/releases/2.1.4'
  const request = vi.fn<UpdateRequest>(async () => Response.json({ version: '2.1.4', channel: 'stable', notes, notesUrl }))
  // An unpackaged shell never offers the silent download, so the notes stay on the card.
  const { updates } = await fixture({ request, packaged: false })
  await updates.check()
  expect(updates.snapshot()).toMatchObject({ phase: 'available', version: '2.1.4', notes, notesUrl })
  // A later answer without notes must not leave the previous summary under the same version.
  request.mockImplementation(async () => Response.json({ version: '2.1.4', channel: 'stable' }))
  await updates.check()
  expect(updates.snapshot().notes).toBeUndefined()
  expect(updates.snapshot().notesUrl).toBeUndefined()
})
it('keeps the offered release notes after the update downloads', async () => {
  const notes = '本次更新修复了若干稳定性问题。'
  const notesUrl = 'https://www.nonead.com/software/ndsh-desktop/releases/2.1.4'
  const artifact = Buffer.alloc(1024); artifact.write('koly', 512)
  const digest = createHash('sha256').update(artifact).digest('hex')
  const request = vi.fn<UpdateRequest>(async () => Response.json({ version: '2.1.4', channel: 'stable', notes, notesUrl, sha256: { mac: digest } }))
  const { updates } = await fixture({ request })
  await updates.check()
  await updates.download()
  expect(updates.snapshot()).toMatchObject({ phase: 'ready', version: '2.1.4', notes, notesUrl })
})
it('serves only the private archive to the native updater and closes its loopback listener', async () => {
  const root = await mkdtemp(join(tmpdir(), 'next-feed-test-')); roots.push(root)
  const path = join(root, 'update.zip'); await writeFile(path, 'test archive')
  const feed = await serveMacUpdate(path, '2.1.4')
  try {
    const metadata = await (await fetch(feed.url)).json() as { url: string; name: string }
    expect(metadata.name).toBe('2.1.4')
    expect(await (await fetch(metadata.url)).text()).toBe('test archive')
    expect((await fetch(new URL('/update.zip', feed.url))).status).toBe(404)
    expect((await fetch(feed.url, { method: 'POST' })).status).toBe(404)
  } finally { await feed.close() }
  await expect(fetch(feed.url)).rejects.toThrow()
})
