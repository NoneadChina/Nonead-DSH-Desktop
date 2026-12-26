import { spawnSync } from 'node:child_process'
import { afterEach, expect, it, vi } from 'vitest'
import { runNextPackagingCommand } from '../scripts/packaging-command.ts'

vi.mock('node:child_process', () => ({ spawnSync: vi.fn() }))
const spawn = vi.mocked(spawnSync)
afterEach(() => spawn.mockReset())
const succeeded: ReturnType<typeof spawnSync> = { status: 0, output: [], pid: 1, signal: null, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) }

it('includes the Next build after the shared gate and aborts packaging when either gate fails', () => {
  const env = { PATH: '/test/bin' }
  spawn.mockReturnValue(succeeded)
  runNextPackagingCommand('yarn', ['run', 'check'], '/workspace', env, '/workspace')
  expect(spawn.mock.calls.map(call => call[1])).toEqual([['run', 'check'], ['run', 'check:stable']])
  expect(spawn.mock.calls.every(call => call[2]?.env === env)).toBe(true)
  spawn.mockReset().mockReturnValue({ ...succeeded, status: 1 })
  expect(() => runNextPackagingCommand('yarn', ['run', 'check'], '/workspace', env, '/workspace')).toThrow('Packaging command failed')
  expect(spawn).toHaveBeenCalledOnce()
  spawn.mockReset().mockReturnValueOnce(succeeded).mockReturnValue({ ...succeeded, status: 1 })
  expect(() => runNextPackagingCommand('yarn', ['run', 'check'], '/workspace', env, '/workspace')).toThrow('Packaging command failed')
  expect(spawn).toHaveBeenCalledTimes(2)
})

it('forwards the caller-built package command verbatim without rewriting workspace names', () => {
  spawn.mockReturnValue(succeeded)
  runNextPackagingCommand('cmd.exe', ['/d', '/s', '/c', 'corepack yarn workspace nonead-dsh-desktop check:win-package'], '/workspace', {}, '/workspace')
  expect(spawn).toHaveBeenCalledOnce()
  expect(spawn.mock.calls[0]?.[1]).toEqual(['/d', '/s', '/c', 'corepack yarn workspace nonead-dsh-desktop check:win-package'])
})
