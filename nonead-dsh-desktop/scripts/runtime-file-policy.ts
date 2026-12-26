/** Desktop-only omissions from the production dependency tree Electron Builder copies into the payload. */

/** Platforms whose Office kit publishes an unsuffixed native engine; the Linux engines carry a
 * `-glibc` suffix and are matched by name below. Platforms outside this set fall back to the WASM
 * engine, which `selectOfficeEngine` also selects. */
const OFFICE_NATIVE_PLATFORMS: ReadonlySet<string> = new Set(['darwin', 'win32'])

/** Platform and every CPU architecture whose native dependencies one Next package carries. */
export interface NextPackagingTarget {
  readonly platform: NodeJS.Platform
  readonly archs: readonly string[]
}

/**
 * Identify build and diagnostic files omitted from the packaged Next runtime.
 * Unrecognized assets and target runtime binaries are retained. Paths name the copied
 * node_modules tree, including nested package containers.
 * @param path - Path relative to the production node_modules directory.
 * @param target - Platform and CPU architectures of the packaged Electron Node runtime.
 * @returns Omission reason, or undefined when the entry must be kept.
 */
export function nextRuntimeFileExclusion(path: string, target: NextPackagingTarget): string | undefined {
  const parts = path.split(/[\\/]/u)
  if (parts.some(part => ['.bin', '.pnpm', '.modules.yaml', '.pnpm-workspace-state-v1.json', '.yarn-state.yml'].includes(part))) {
    return 'package-manager metadata'
  }
  // Electron Builder's default exclusions never reach a payload it copies from another `from`
  // root, so version-control and cache metadata inside dependencies is dropped here instead.
  if (parts.some(part => ['.git', '.gitattributes', '.github', '.gitignore', '.hg', '.pytest_cache', '.svn', '__pycache__'].includes(part))) {
    return 'version-control or cache metadata'
  }
  if (parts.some(part => ['.DS_Store', 'Thumbs.db', 'desktop.ini'].includes(part))) return 'operating-system metadata'
  // node-gyp leaves linker intermediates (obj.target) inside the package tree; only the build reads them.
  if (parts.some(part => part === 'obj.target')) return 'node-gyp build intermediate'
  const file = parts.at(-1) ?? ''
  if (/\.(?:[cm]?[jt]s|css)\.map$/u.test(file)) return 'source map'
  if (/\.d\.[cm]?ts$/u.test(file)) return 'TypeScript declaration'
  if (/\.tsbuildinfo$/u.test(file)) return 'TypeScript build cache'
  const packageParts = parts.slice(parts.lastIndexOf('node_modules') + 1)
  const nameParts = packageParts[0]?.startsWith('@') ? 2 : 1
  const name = packageParts.slice(0, nameParts).join('/')
  const entry = packageParts.slice(nameParts).join('/')
  const targets = target.archs.map(arch => `${target.platform}-${arch}`)
  if (name.startsWith('@deepseek-ai/libreoffice-kit-')) {
    const suffix = name.slice('@deepseek-ai/libreoffice-kit-'.length)
    // Kit 0.2.5 names the Linux engines `linux-<arch>-glibc`; accept both spellings per CPU.
    if (targets.some(candidate => suffix === candidate || suffix === `${candidate}-glibc`)) return undefined
    // Platforms without a native engine fall back to the CPU- and OS-neutral WASM engine, which
    // `selectOfficeEngine` also selects, so that one must stay in the payload of those platforms.
    if (name === '@deepseek-ai/libreoffice-kit-wasm' && !OFFICE_NATIVE_PLATFORMS.has(target.platform)) return undefined
    return 'LibreOffice other platform'
  }
  // Claude Agent SDK's platform packages each embed a ~400 MiB native CLI. The Agent Bridge
  // resolves a user-installed `claude` executable instead (see its connector.js), so desktop
  // payloads omit every platform binary and keep only the SDK's JavaScript package.
  if (name.startsWith('@anthropic-ai/claude-agent-sdk-')) {
    return 'Claude Agent SDK platform binary'
  }
  if (name === 'fs-ext' && /^build\/(?:Release|Debug)\/(?:obj(?:\/|$)|fs_ext\.(?:exp|lib|pdb|iobj|ipdb)$)/u.test(entry)) {
    return 'fs-ext compiler output'
  }
  if (name === 'fs-ext' && /^build\/(?:binding\.sln|config\.gypi|fs_ext\.vcxproj(?:\.filters)?)$/u.test(entry)) {
    return 'fs-ext build configuration'
  }
  if (name === '@mixmark-io/domino' && (entry === 'test' || entry.startsWith('test/'))) return 'Domino test fixtures'
  if (name === '@mixmark-io/domino' && (entry === '.yarn' || entry.startsWith('.yarn/'))) return 'Domino development tooling'
  if (name === 'node-pty' && target.platform !== 'win32' && /^third_party\/conpty(?:\/|$)/u.test(entry)) {
    return 'node-pty Windows ConPTY sources'
  }
  if (name === 'node-pty' && entry.startsWith('prebuilds/')) {
    const platform = packageParts[nameParts + 1]
    if (platform !== undefined && !targets.includes(platform)) return 'node-pty other platform'
    if (file.endsWith('.pdb')) return 'node-pty debug symbols'
  }
  if (name === '@koromix/koffi-win32-x64' && entry === 'win32_x64/koffi.lib') return 'Koffi import library'
  return undefined
}
