import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { isForeignArchitecture } from '../scripts/verify-fuses.ts'

const roots: string[] = []

function fixture(name: string, bytes: Buffer): string {
  const root = mkdtempSync(join(tmpdir(), 'dsh-verify-fuses-'))
  roots.push(root)
  const path = join(root, name)
  writeFileSync(path, bytes)
  return path
}

function machThin(cpu: number): Buffer {
  const bytes = Buffer.alloc(32)
  bytes.writeUInt32LE(0xfeedfacf, 0)
  bytes.writeUInt32LE(cpu, 4)
  return bytes
}

function machUniversal(cpus: readonly number[]): Buffer {
  const bytes = Buffer.alloc(12 + cpus.length * 20)
  bytes.writeUInt32BE(0xcafebabe, 0)
  bytes.writeUInt32BE(cpus.length, 4)
  cpus.forEach((cpu, index) => bytes.writeUInt32BE(cpu, 8 + index * 20))
  return bytes
}

function elf(machine: number): Buffer {
  const bytes = Buffer.alloc(64)
  bytes.set([0x7f, 0x45, 0x4c, 0x46], 0)
  bytes[5] = 2
  bytes.writeUInt16BE(machine, 18)
  return bytes
}

function pe(machine: number): Buffer {
  const bytes = Buffer.alloc(0x100)
  bytes.write('MZ', 0, 'ascii')
  bytes.writeUInt32LE(0x80, 0x3c)
  bytes.write('PE\0\0', 0x80, 'binary')
  bytes.writeUInt16LE(machine, 0x84)
  return bytes
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('packaged executable architecture', () => {
  const X64 = 0x01000007
  const ARM64 = 0x0100000c

  it('does not mistake thin macOS executables for Linux ELF files', () => {
    const x64 = fixture('x64 app', machThin(X64))
    const arm64 = fixture('arm64 app', machThin(ARM64))
    expect(isForeignArchitecture(x64, 'x64')).toBe(false)
    expect(isForeignArchitecture(x64, 'arm64')).toBe(true)
    expect(isForeignArchitecture(arm64, 'arm64')).toBe(false)
    expect(isForeignArchitecture(arm64, 'x64')).toBe(true)
  })

  it('runs the host slice of a universal macOS executable', () => {
    const universal = fixture('universal app', machUniversal([X64, ARM64]))
    expect(isForeignArchitecture(universal, 'x64')).toBe(false)
    expect(isForeignArchitecture(universal, 'arm64')).toBe(false)
  })

  it('keeps excluding macOS slices for CPUs other than x64 and arm64', () => {
    const foreignOnly = fixture('foreign app', machThin(0x0200000c))
    expect(isForeignArchitecture(foreignOnly, 'x64')).toBe(true)
    expect(() => isForeignArchitecture(foreignOnly, 'arm64')).not.toThrow()
  })

  it('keeps inspecting Linux ELF and Windows PE machines', () => {
    const elfX64 = fixture('linux-x64', elf(62))
    const elfArm64 = fixture('linux-arm64', elf(183))
    const peX64 = fixture('win-x64.exe', pe(0x8664))
    const peArm64 = fixture('win-arm64.exe', pe(0xaa64))
    expect(isForeignArchitecture(elfX64, 'x64')).toBe(false)
    expect(isForeignArchitecture(elfX64, 'arm64')).toBe(true)
    expect(isForeignArchitecture(elfArm64, 'arm64')).toBe(false)
    expect(isForeignArchitecture(elfArm64, 'x64')).toBe(true)
    expect(isForeignArchitecture(peX64, 'x64')).toBe(false)
    expect(isForeignArchitecture(peX64, 'arm64')).toBe(true)
    expect(isForeignArchitecture(peArm64, 'arm64')).toBe(false)
    expect(isForeignArchitecture(peArm64, 'x64')).toBe(true)
  })
})
