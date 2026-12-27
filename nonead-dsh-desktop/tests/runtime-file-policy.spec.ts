import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { expect, it } from 'vitest'
import { HOST_PROVIDED_PACKAGES, nextRuntimeFileExclusion } from '../scripts/runtime-file-policy.ts'
import { DESKTOP_RUNTIME_FILE, physicalPayload, verifyPayload } from '../src/runtime-tree.ts'
import { runtimeFixture } from './runtime-fixture.ts'

const windows = { platform: 'win32' as const, archs: ['x64'] }
const universal = { platform: 'darwin' as const, archs: ['arm64', 'x64'] }
const linux = { platform: 'linux' as const, archs: ['arm64', 'x64'] }

it('omits development artifacts while preserving executable modules, assets and license files', () => {
  const root = mkdtempSync(join(tmpdir(), 'desktop-file-policy-'))
  const source = join(root, 'source')
  const output = join(root, 'output')
  const removed = [
    'example/index.d.ts', 'example/index.d.mts', 'example/index.d.cts',
    'example/index.js.map', 'example/index.mjs.map', 'example/index.cjs.map',
    'example/style.css.map', 'example/index.d.ts.map', 'example/index.d.mts.map',
    'example/index.d.cts.map', 'example/tsconfig.tsbuildinfo',
    'fs-ext/build/Release/obj/fs_ext/native.obj', 'fs-ext/build/Release/fs_ext.pdb',
    'fs-ext/build/Release/fs_ext.lib', 'fs-ext/build/Release/fs_ext.exp',
    'fs-ext/build/Release/fs_ext.iobj', 'fs-ext/build/Release/fs_ext.ipdb',
    'fs-ext/build/binding.sln', 'fs-ext/build/config.gypi',
    'fs-ext/build/fs_ext.vcxproj', 'fs-ext/build/fs_ext.vcxproj.filters',
    'node-pty/prebuilds/win32-arm64/conpty.node',
    'node-pty/prebuilds/linux-x64/pty.node', 'node-pty/prebuilds/darwin-x64/pty.node',
    'node-pty/prebuilds/win32-x64/conpty.pdb',
    '@koromix/koffi-win32-x64/win32_x64/koffi.lib',
    '@mixmark-io/domino/test/entities.html',
    '@deepseek-ai/libreoffice-kit-wasm/assets/soffice.data',
    '@deepseek-ai/libreoffice-kit-darwin-arm64/bin/libreoffice-kit',
    '.modules.yaml', '.pnpm-workspace-state-v1.json', '.yarn-state.yml', '.bin/tool', '.pnpm/cache',
  ]
  const retained = [
    'example/index.js', 'example/index.cjs', 'example/index.mjs', 'example/worker.js',
    'example/source.ts', 'example/src/entry.ts', 'example/test/runtime-fixture.json',
    'example/locale.json', 'example/data.map', 'example/module.wasm',
    'example/package.json', 'example/LICENSE', 'example/NOTICE', 'example/README.md',
    'example/native.lib', 'example/native.obj', 'example/symbols.pdb',
    'fs-ext/build/Release/fs_ext.node', 'fs-ext/build/Release/runtime.dll',
    'node-pty/prebuilds/win32-x64/conpty.node',
    'node-pty/prebuilds/win32-x64/conpty_console_list.node',
    'node-pty/prebuilds/win32-x64/conpty/conpty.dll',
    'node-pty/prebuilds/win32-x64/conpty/OpenConsole.exe',
    'node-pty/third_party/conpty/win10-x64/OpenConsole.exe',
    '@koromix/koffi-win32-x64/win32_x64/koffi.node',
    '@mixmark-io/domino/lib/HTMLParser.js', '@mixmark-io/domino/lib/EntityParser.js',
    '@img/sharp-win32-x64/lib/libvips-42.dll',
    '@deepseek-ai/libreoffice-kit-win32-x64/bin/libreoffice-kit.exe',
    '@deepseek-ai/libreoffice-kit-win32-x64/sources/core-source.json',
    '@deepseek-ai/libreoffice-kit-win32-x64/licenses/MPL-2.0.txt',
  ]
  try {
    const sealedSource = runtimeFixture(source)
    const modules = join(source, 'node_modules')
    for (const path of [...removed, ...retained]) {
      mkdirSync(join(modules, path, '..'), { recursive: true })
      writeFileSync(join(modules, path), `payload:${path}`)
    }
    cpSync(source, output, {
      recursive: true, dereference: true,
      filter: path => !path.startsWith(modules) || nextRuntimeFileExclusion(relative(modules, path), windows) === undefined,
    })
    for (const path of removed) expect(existsSync(join(output, 'node_modules', path)), path).toBe(false)
    for (const path of retained) expect(readFileSync(join(output, 'node_modules', path), 'utf8'), path).toBe(`payload:${path}`)
    const sealed = runtimeFixture(output)
    expect(verifyPayload(physicalPayload(output), join(output, DESKTOP_RUNTIME_FILE), sealed.release.version, { platform: process.platform, archs: [process.arch] })).toEqual(sealed)
    expect(sealed.files.length).toBe(sealedSource.files.length + retained.length)
    expect(readFileSync(join(modules, removed[0]!), 'utf8')).toBe(`payload:${removed[0]}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('applies package-specific rules inside scoped and nested dependency containers', () => {
  expect(nextRuntimeFileExclusion('outer/node_modules/@mixmark-io/domino/test/data.html', windows)).toBeDefined()
  expect(nextRuntimeFileExclusion('outer/node_modules/@mixmark-io/domino/.yarn/plugin.cjs', windows)).toBeDefined()
  expect(nextRuntimeFileExclusion('@mixmark-io/domino/.yarn', windows)).toBeDefined()
  expect(nextRuntimeFileExclusion('@mixmark-io/domino/.yarn-data.json', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('outer\\node_modules\\node-pty\\prebuilds\\win32-arm64\\conpty.node', windows)).toBeDefined()
  expect(nextRuntimeFileExclusion('node-pty/third_party/conpty/win10-x64/OpenConsole.exe', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('outer/node_modules/unrelated/test/data.html', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('outer/fs-ext/build/Release/fs_ext.lib', windows)).toBeUndefined()
})

it('omits version-control and operating-system metadata that a copied dependency carries', () => {
  expect(nextRuntimeFileExclusion('dsh-nonead-client-skin/.git/config', windows)).toBe('version-control or cache metadata')
  expect(nextRuntimeFileExclusion('dsh-nonead-client-skin/.git/objects/pack/pack-a.pack', windows)).toBe('version-control or cache metadata')
  expect(nextRuntimeFileExclusion('.github/workflows/ci.yml', windows)).toBe('version-control or cache metadata')
  expect(nextRuntimeFileExclusion('example/__pycache__/module.cpython-312.pyc', windows)).toBe('version-control or cache metadata')
  expect(nextRuntimeFileExclusion('.DS_Store', windows)).toBe('operating-system metadata')
  // Exact names only: a file whose name merely starts with the same characters stays.
  expect(nextRuntimeFileExclusion('dsh-nonead-client-skin/.gitignore', windows)).toBe('version-control or cache metadata')
  expect(nextRuntimeFileExclusion('dsh-nonead-client-skin/lib/client.js', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('example/.github-actions.md', windows)).toBeUndefined()
})
it('omits node-gyp link intermediates that only the build reads', () => {
  expect(nextRuntimeFileExclusion('fs-ext/build/Release/obj.target/fs_ext/fs-ext.o', windows)).toBe('node-gyp build intermediate')
  // Exact part match: a directory that merely starts with the same characters stays.
  expect(nextRuntimeFileExclusion('fs-ext/build/obj.targetx/fs-ext.o', windows)).toBeUndefined()
})
it('retains native prebuilds and Office engines for every architecture of a universal macOS package', () => {
  expect(nextRuntimeFileExclusion('node-pty/prebuilds/darwin-arm64/pty.node', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('node-pty/prebuilds/darwin-x64/spawn-helper', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('node-pty/prebuilds/linux-arm64/pty.node', universal)).toBe('node-pty other platform')
  expect(nextRuntimeFileExclusion('node-pty/prebuilds/win32-x64/conpty.node', universal)).toBe('node-pty other platform')
  expect(nextRuntimeFileExclusion('node-pty/third_party/conpty/win10-x64/OpenConsole.exe', universal)).toBe('node-pty Windows ConPTY sources')
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit-darwin-arm64/program/soffice', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit-darwin-x64/program/soffice', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit-win32-x64/bin/libreoffice-kit.exe', universal)).toBe('LibreOffice other platform')
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit/lib/cli.js', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@anthropic-ai/claude-agent-sdk-win32-x64/package.json', universal)).toBe('Claude Agent SDK platform binary')
  expect(nextRuntimeFileExclusion('@anthropic-ai/claude-agent-sdk-darwin-arm64/package.json', universal)).toBe('Claude Agent SDK platform binary')
  expect(nextRuntimeFileExclusion('@anthropic-ai/claude-agent-sdk-darwin-x64/package.json', universal)).toBe('Claude Agent SDK platform binary')
  expect(nextRuntimeFileExclusion('@anthropic-ai/claude-agent-sdk/package.json', universal)).toBeUndefined()
})

it('retains the glibc Office engines kit 0.2.5 publishes for both Linux architectures', () => {
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit-linux-x64-glibc/bin/libreoffice-kit', linux)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit-linux-arm64-glibc/bin/libreoffice-kit', linux)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit-win32-x64/bin/libreoffice-kit.exe', linux)).toBe('LibreOffice other platform')
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit-darwin-arm64/program/soffice', linux)).toBe('LibreOffice other platform')
})

it('keeps every other platform file and unrecognized asset', () => {
  for (const path of ['@dataiku/uv-darwin-arm64/bin/uv',
    'sherpa-onnx-darwin-x64/libonnxruntime.dylib', 'lucide-react/dist/esm/icons/a.js', 'openai/src/client.ts', 'dshmarket/package.json']) {
    expect(nextRuntimeFileExclusion(path, universal), path).toBeUndefined()
  }
})

it('omits the Electron development package and native binaries for other platforms and CPUs', () => {
  // Electron is supplied by the packaged host process; the npm package is a development downloader.
  expect(HOST_PROVIDED_PACKAGES.has('electron')).toBe(true)
  expect(nextRuntimeFileExclusion('@dataiku/uv-win32-arm64/bin/uv.exe', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('@dataiku/uv-win32-x64/bin/uv.exe', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('meshcall-router-win32-arm64/package.json', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('meshcall-router-win32-x64/package.json', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@img/sharp-win32-arm64/lib/sharp.dll', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('@img/sharp-win32-x64/lib/libvips-42.dll', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@vscode/ripgrep-win32-arm64/bin/rg.exe', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('@vscode/ripgrep-win32-x64/bin/rg.exe', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@koromix/koffi-win32-arm64/win32_arm64/koffi.node', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('@koromix/koffi-win32-x64/win32_x64/koffi.node', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('node-addon-require-builtin-win32-arm64-msvc/package.json', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('node-addon-require-builtin-win32-x64-msvc/package.json', windows)).toBeUndefined()
  // The unscoped core package does not carry a platform suffix.
  expect(nextRuntimeFileExclusion('node-addon-require-builtin/package.json', windows)).toBeUndefined()
  // A universal macOS payload keeps both Darwin CPU variants.
  expect(nextRuntimeFileExclusion('@dataiku/uv-darwin-x64/bin/uv', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@dataiku/uv-darwin-arm64/bin/uv', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@dataiku/uv-win32-x64/bin/uv.exe', universal)).toBe('native package for another platform')
  // The Computer Use helper is staged per Windows CPU; only the packaged CPU's copy ships.
  expect(nextRuntimeFileExclusion('@deepseek-ai/dsh-cua-windows/native/bin/win-arm64/dsh-cua-windows.exe', windows)).toBe('Computer Use helper for another CPU')
  expect(nextRuntimeFileExclusion('@deepseek-ai/dsh-cua-windows/native/bin/win-x64/dsh-cua-windows.exe', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/dsh-cua-windows/native/bin/win-arm64/dsh-cua-windows.exe', { platform: 'win32', archs: ['arm64'] })).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/dsh-cua-windows/lib/index.js', windows)).toBeUndefined()
  // The macOS dock icon is never loaded on Windows or Linux.
  expect(nextRuntimeFileExclusion('build/app-icon-mac.png', windows)).toBe('macOS-only dock icon')
  expect(nextRuntimeFileExclusion('build/app-icon-mac.png', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('build/app-icon.png', windows)).toBeUndefined()
  // Native prebuilds selected by platform directory at load time ship only for the packaged targets.
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit/frame-forwarding/prebuilds/darwin-arm64/frame-forwarding.node', windows)).toBe('LibreOffice frame forwarding prebuild for another platform')
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit/frame-forwarding/prebuilds/darwin-x64/libdsh_frame_forwarding_sdk.a', windows)).toBe('LibreOffice frame forwarding prebuild for another platform')
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit/frame-forwarding/prebuilds/win32-x64/frame-forwarding.node', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit/frame-forwarding/prebuilds/win32-arm64/frame-forwarding.node', windows)).toBe('LibreOffice frame forwarding prebuild for another platform')
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit/frame-forwarding/prebuilds/darwin-arm64/frame-forwarding.node', universal)).toBeUndefined()
  expect(nextRuntimeFileExclusion('@deepseek-ai/libreoffice-kit/frame-forwarding/prebuilds/win32-x64/frame-forwarding.node', universal)).toBe('LibreOffice frame forwarding prebuild for another platform')
  // pnpm's bundled reflink helper is published per platform and CPU as a named sibling package.
  expect(nextRuntimeFileExclusion('pnpm/dist/node_modules/@reflink/reflink-darwin-arm64/reflink.darwin-arm64.node', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('pnpm/dist/node_modules/@reflink/reflink-win32-arm64-msvc/reflink.win32-arm64-msvc.node', windows)).toBe('native package for another platform')
  expect(nextRuntimeFileExclusion('pnpm/dist/node_modules/@reflink/reflink-win32-x64-msvc/reflink.win32-x64-msvc.node', windows)).toBeUndefined()
  expect(nextRuntimeFileExclusion('pnpm/dist/node_modules/@reflink/reflink-darwin-x64/reflink.darwin-x64.node', universal)).toBeUndefined()
})
