/** Desktop-only omissions from the production dependency tree Electron Builder copies into the payload. */

/**
 * Packages the Electron runtime provides itself. `require('electron')` inside the packaged
 * application resolves to the host's built-in module; the npm `electron` package only downloads a
 * development binary, so it and its transitive dependencies never belong in the payload.
 */
export const HOST_PROVIDED_PACKAGES: ReadonlySet<string> = new Set(['electron'])

/** Platforms whose Office kit publishes an unsuffixed native engine; the Linux engines carry a
 * `-glibc` suffix and are matched by name below. Platforms outside this set fall back to the WASM
 * engine, which `selectOfficeEngine` also selects. */
const OFFICE_NATIVE_PLATFORMS: ReadonlySet<string> = new Set(['darwin', 'win32'])

/** Package-name prefixes of sibling packages that publish one native binary per platform and CPU. */
const NATIVE_PLATFORM_PACKAGES: readonly string[] = [
  '@dataiku/uv-', 'meshcall-router-', '@img/sharp-', '@vscode/ripgrep-', '@koromix/koffi-', 'node-addon-require-builtin-',
  '@reflink/reflink-',
]

/** Platform, CPU and optional ABI suffix of a native platform package name, e.g. `win32-arm64-msvc`. */
const PLATFORM_ARCH_SUFFIX = /^(win32|darwin|linux|freebsd|openbsd|sunos|aix|android)-(x64|arm64|ia32|arm|armv7|ppc64|ppc64le|s390x|loong64|riscv64|mips64el|universal)(?:-(?:msvc|gnu|musl))?$/u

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
  // The macOS dock icon is read only by darwin's development dock; Windows and Linux never load it.
  if (target.platform !== 'darwin' && parts[0] === 'build' && parts[1] === 'app-icon-mac.png') return 'macOS-only dock icon'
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
  // The kit's frame-forwarding prebuilds are selected by platform-arch directory at load time; a
  // Windows payload never loads the darwin (or another CPU's) native module or its static archive.
  if (name === '@deepseek-ai/libreoffice-kit' && entry.startsWith('frame-forwarding/prebuilds/')) {
    const platformDir = packageParts[nameParts + 2]
    if (platformDir !== undefined && !targets.includes(platformDir)) return 'LibreOffice frame forwarding prebuild for another platform'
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
  // Sibling native packages (uv, sharp, ripgrep, meshcall router, koffi, node-addon-require-builtin)
  // carry a `-<platform>-<arch>` name suffix; only the target platform and CPUs can load them.
  for (const prefix of NATIVE_PLATFORM_PACKAGES) {
    if (!name.startsWith(prefix)) continue
    const variant = PLATFORM_ARCH_SUFFIX.exec(name.slice(prefix.length))
    if (variant !== null && !targets.includes(`${variant[1] ?? ''}-${variant[2] ?? ''}`)) {
      return 'native package for another platform'
    }
  }
  // The Computer Use helper is staged per Windows CPU; the installed tree may hold builds for both
  // CPUs after packaging each architecture, but a payload can only launch its own CPU's helper.
  if (name === '@deepseek-ai/dsh-cua-windows' && entry.startsWith('native/bin/')) {
    const cpu = packageParts[nameParts + 2]?.replace(/^win-/u, '')
    if (cpu !== undefined && !targets.includes(`win32-${cpu}`)) return 'Computer Use helper for another CPU'
  }
  if (name === '@koromix/koffi-win32-x64' && entry === 'win32_x64/koffi.lib') return 'Koffi import library'
  return undefined
}
