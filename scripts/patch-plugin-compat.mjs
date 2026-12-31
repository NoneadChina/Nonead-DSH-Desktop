/**
 * Apply local compatibility patches to bundled plugin archives.
 *
 * `@stardustlc/dsh-updates@0.2.12` reads `host.root`, which Cordis 4.2 rejects as
 * an un-injected property. The ffmpeg, Remotion and HyperFrames host entries wrap their
 * `registerUpdates` context so `.root` resolves to the real root context, and
 * their embedded update clients read the Cordis root symbol instead. Newer client
 * bundles (dsh-ffmpeg 0.7.25, dsh-remotion 0.14.1, dsh-hyperframes 0.15.3) already
 * resolve the root symbol themselves, so a compat run rewrites only their host entry.
 *
 * The archives keep their original package identity and version. Re-running is
 * idempotent. Unsupported versions are skipped; the command never overwrites an
 * archive it cannot recognize.
 *
 * Archive file names and versions are derived from `plugin/manifest.json` instead of
 * being duplicated here. A target the manifest does not name, or names but whose file is
 * absent from `plugin/`, fails the run unless `--allow-missing` downgrades it to a
 * warning — a silently skipped target used to hide a moved or renamed archive.
 *
 * Usage: corepack yarn plugins:patch-compat [--allow-missing]
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sha256File as sha256 } from './lib/hash.mjs'
import { parsePluginIntegrityLock, pluginIntegrity, renderPluginIntegrityLock } from './plugin-integrity.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pluginDir = join(root, 'plugin')
const tar = process.platform === 'win32'
  ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
  : 'tar'

const HELPERS = `import { registerUpdates as __registerUpdatesRaw } from '@stardustlc/dsh-updates';
const __cordisRoot = Symbol.for('cordis.root');
function __cordisRootContext(ctx) {
    if (!ctx || typeof ctx.inject !== 'function') return ctx;
    const wrap = (target) => new Proxy(target, {
        get(obj, prop) {
            if (prop === 'root') return obj[__cordisRoot] ?? obj;
            if (prop === 'inject') {
                const original = Reflect.get(obj, prop, obj);
                if (typeof original !== 'function') return original;
                return (names, callback, ...rest) => Reflect.apply(original, obj, [names, (child) => callback(wrap(child)), ...rest]);
            }
            const value = Reflect.get(obj, prop, obj);
            return typeof value === 'function' ? value.bind(obj) : value;
        },
    });
    return wrap(ctx);
}
function __registerUpdatesCompat(ctx, participant) {
    return __registerUpdatesRaw(__cordisRootContext(ctx), participant);
}
`
const HOST_IMPORT = "import { registerUpdates } from '@stardustlc/dsh-updates';\n"
const CLIENT_ROOT = 'host.root || host'
const CLIENT_ROOT_FIX = "host[Symbol.for('cordis.root')] || host"

/**
 * Root resolution the newer dsh-updates client bundles ship themselves: the client
 * reads `Symbol.for('cordis.root')` before falling back, so a compat run leaves
 * such a client untouched and rewrites only the host entry.
 */
const CLIENT_ROOT_NATIVE = "Symbol.for('cordis.root')"

/**
 * The exact DSH runtimes the bundle must load under: the one the installer currently
 * vendors (0.4.1-alpha.1) and the historical releases the plugin archives keep admitting
 * (0.4.0-alpha.1, 0.4.0-rc.1, 0.4.0-rc.2). A listed range gains only these exact runtimes as
 * alternatives, never an open-ended future major.
 */
const COMPAT_RUNTIMES = ['0.4.0-alpha.1', '0.4.0-rc.1', '0.4.0-rc.2', '0.4.1-alpha.1']

/**
 * Bundled plugins whose manifests still exclude one of the COMPAT_RUNTIMES runtimes, keyed
 * by package name; the archive file and version come from `plugin/manifest.json` at run
 * time. Each entry's declared ranges gain only those exact runtimes, never an open-ended
 * future major. Runtime loading is verified separately.
 *
 * The install gate (dsh-app-boot evaluatePluginCompatibility) matches with
 * `includePrerelease: true`, so an open upper bound such as `<0.4.0` already admits both
 * 0.4.0-alpha.1 and 0.4.0-rc.1 and needs no entry. Only ranges that numerically exclude a
 * listed runtime (for example a `<0.4.0-0` bound, which both outrank) are listed here.
 * @linxin666/dsh-client-ui-task-board 0.4.40 declares no engines.dsh and narrowed its
 * `@deepseek-ai/dsh` peer to `>=0.4.0-rc.1`, which excludes the Alpha runtime the current
 * installer vendors, so its peers are listed.
 * dsh-nonead-prompt-rewind 0.6.11 widened its engines.dsh to `<0.4.1-0`,
 * dsh-client-auto-continue 0.24.2 widened it to `>=0.1.0-rc.7`,
 * dsh-nonead-ursim 0.4.1 widened it to `>=0.2.2 <0.5.0`, and
 * @wenaixi/dsh-superpower 8.2.0 widened it to `>=0.4.0-alpha.1 <=0.4.99`; all four now
 * admit the Alpha and RC runtimes natively and stay off this table.
 */
const COMPAT_MANIFEST_TARGETS = new Map([
  ['@linxin666/dsh-client-ui-task-board', 'peers'],
  ['dsh-excel-chat', 'peers'],
  ['dsh-find-plugins', 'engines'],
  ['dsh-prime-memory', 'engines'],
  ['dsh-skill-harbor', 'engines'],
])

/**
 * Host/client archives patched for the Cordis 4.2 `.root` rejection. Only the package
 * identity and the in-archive member paths are pinned here; the archive file name and
 * version are resolved from `plugin/manifest.json` so a bumped plugin cannot drift out
 * of the patch silently.
 */
const TARGETS = [
  {
    name: 'dsh-ffmpeg',
    host: 'package/lib/index.js',
    client: 'package/lib/update-client.js',
    call: 'registerUpdates(ctx, { name: "dsh-ffmpeg" });',
  },
  {
    name: 'dsh-remotion',
    host: 'package/lib/index.js',
    client: 'package/lib/client.js',
    call: 'registerUpdates(ctx, { name: "dsh-remotion" });',
  },
  {
    name: 'dsh-hyperframes',
    host: 'package/lib/index.js',
    client: 'package/lib/client.js',
    call: 'registerUpdates(ctx, { name: "dsh-hyperframes" });',
  },
]

function run(args) {
  const result = spawnSync(tar, args, { cwd: pluginDir, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`tar ${args.join(' ')} failed with status ${result.status}`)
  return result.stdout
}

/**
 * Pure patch logic for one host/client archive: swap the `registerUpdates` import for the
 * compatibility helpers, rewrite the client's `host.root` read to the Cordis root symbol
 * when the client still carries the pre-fix pattern, and leave a client that already
 * resolves the root symbol itself untouched. Returns `patched: false` when the archive
 * already carries the patch. Throws when the expected entry points are missing instead
 * of guessing at a replacement.
 */
export function applyCompatPatch(target, host, client) {
  const alreadyPatched = host.includes('__registerUpdatesCompat') && !client.includes(CLIENT_ROOT)
  if (alreadyPatched) return { host, client, patched: false }
  if (!host.includes(HOST_IMPORT) || !host.includes(target.call)) {
    throw new Error(`${target.file}: 找不到预期的 registerUpdates 入口，拒绝猜测修改`)
  }
  let patchedClient = client
  if (client.includes(CLIENT_ROOT)) {
    patchedClient = client.replaceAll(CLIENT_ROOT, CLIENT_ROOT_FIX)
  } else if (!client.includes(CLIENT_ROOT_NATIVE)) {
    throw new Error(`${target.file}: 找不到预期的 host.root 客户端读取`)
  }
  return {
    host: host.replace(HOST_IMPORT, HELPERS).replace(target.call, target.call.replace('registerUpdates(', '__registerUpdatesCompat(')),
    client: patchedClient,
    patched: true,
  }
}

export function includeRuntimes(range) {
  if (typeof range !== 'string' || range.trim() === '') throw new Error('需要扩展的版本范围为空')
  const admitted = range.split('||').map(part => part.trim())
  const missing = COMPAT_RUNTIMES.filter(runtime => !admitted.includes(runtime))
  return missing.length === 0 ? range : `${range} || ${missing.join(' || ')}`
}

function main() {
  const allowMissing = process.argv.includes('--allow-missing')
  const manifestPath = join(pluginDir, 'manifest.json')
  const manifestEntries = JSON.parse(readFileSync(manifestPath, 'utf8')).plugins
  const entryByName = new Map(manifestEntries.map(entry => [entry.name, entry]))
  const rewritten = new Set()

  for (const spec of TARGETS) {
    const entry = entryByName.get(spec.name)
    if (entry === undefined) {
      if (!allowMissing) throw new Error(`${spec.name}: plugin/manifest.json 没有该归档条目；确认后可用 --allow-missing 显式降级为跳过`)
      console.log(`${spec.name}: 清单无条目，跳过（--allow-missing）`)
      continue
    }
    const target = { ...spec, file: entry.file, version: entry.version }
    const archive = join(pluginDir, target.file)
    if (!existsSync(archive)) {
      if (!allowMissing) throw new Error(`${target.file}: 未找到；确认后可用 --allow-missing 显式降级为跳过`)
      console.log(`${target.file}: 未找到，跳过（--allow-missing）`)
      continue
    }
    const work = mkdtempSync(join(tmpdir(), 'nonead-plugin-compat-'))
    try {
      run(['-xzf', archive, '-C', work])
      const packageFile = join(work, 'package', 'package.json')
      const manifest = JSON.parse(readFileSync(packageFile, 'utf8'))
      if (manifest.name !== target.name || manifest.version !== target.version) {
        console.log(`${target.file}: 身份不是 ${target.name}@${target.version}，跳过`)
        continue
      }
      const hostFile = join(work, target.host)
      const clientFile = join(work, target.client)
      const { host, client, patched } = applyCompatPatch(target, readFileSync(hostFile, 'utf8'), readFileSync(clientFile, 'utf8'))
      if (patched) {
        rewritten.add(target.file)
        writeFileSync(hostFile, host)
        writeFileSync(clientFile, client)
        const temporary = `${archive}.patch-tmp`
        try {
          run(['-czf', temporary, '-C', work, 'package'])
          renameSync(temporary, archive)
        } finally {
          if (existsSync(temporary)) rmSync(temporary, { force: true })
        }
        console.log(`${target.file}: 已应用兼容补丁`)
      } else {
        console.log(`${target.file}: 已包含兼容补丁`)
      }
      console.log(`  sha256 ${sha256(archive)} size ${readFileSync(archive).length}`)
    } finally {
      rmSync(work, { recursive: true, force: true })
    }
  }

  const lockPath = join(pluginDir, 'integrity.json')
  const lock = parsePluginIntegrityLock(readFileSync(lockPath, 'utf8'))
  for (const entry of manifestEntries) {
    const kind = COMPAT_MANIFEST_TARGETS.get(entry.name)
    if (kind === undefined) continue
    const identity = `${entry.name}@${entry.version}`
    const archive = join(pluginDir, entry.file)
    const work = mkdtempSync(join(tmpdir(), 'nonead-plugin-alpha-compat-'))
    try {
      run(['-xzf', archive, '-C', work])
      const packageFile = join(work, 'package', 'package.json')
      const originalText = readFileSync(packageFile, 'utf8')
      const pkg = JSON.parse(originalText)
      if (`${pkg.name}@${pkg.version}` !== identity) {
        throw new Error(`${entry.file}: 归档身份 ${pkg.name}@${pkg.version} 与清单 ${identity} 不一致`)
      }
      let changed = false
      if (kind === 'engines') {
        if (typeof pkg.engines?.dsh !== 'string') throw new Error(`${identity}: 缺少 engines.dsh，拒绝猜测修改`)
        const next = includeRuntimes(pkg.engines.dsh)
        changed = next !== pkg.engines.dsh
        pkg.engines.dsh = next
      } else {
        const peers = Object.entries(pkg.peerDependencies ?? {}).filter(([name]) => name === '@deepseek-ai/dsh' || name.startsWith('@deepseek-ai/dsh-'))
        if (peers.length === 0) throw new Error(`${identity}: 缺少 dsh peerDependencies，拒绝猜测修改`)
        for (const [name, range] of peers) {
          const next = includeRuntimes(range)
          changed ||= next !== range
          pkg.peerDependencies[name] = next
        }
      }
      if (changed) {
        rewritten.add(entry.file)
        writeFileSync(packageFile, `${JSON.stringify(pkg, null, 2)}\n`)
        const temporary = `${archive}.compat-tmp`
        try {
          run(['-czf', temporary, '-C', work, 'package'])
          renameSync(temporary, archive)
        } finally {
          if (existsSync(temporary)) rmSync(temporary, { force: true })
        }
      }
      console.log(`${entry.file}: 运行时兼容范围 ${kind === 'engines' ? pkg.engines.dsh : COMPAT_RUNTIMES.join(', ')}`)
      console.log(`  sha256 ${sha256(archive)} size ${readFileSync(archive).length}`)
    } finally {
      rmSync(work, { recursive: true, force: true })
    }
  }

  // The lock records the reviewed digest of every archive. Only a file this run rewrote with a
  // recognized compatibility patch may receive a new digest; an unexpected archive whose bytes no
  // longer match the lock fails the run instead of being silently re-signed. Entries for archives
  // that no longer exist are dropped so the lock cannot keep stale digests.
  const lockChanged = []
  const present = new Set(readdirSync(pluginDir).filter(name => name.endsWith('.tgz')))
  for (const file of [...present].sort()) {
    const integrity = pluginIntegrity(readFileSync(join(pluginDir, file)))
    if (lock.archives[file] === integrity) continue
    if (!rewritten.has(file)) {
      throw new Error(`${file}: 归档摘要与 integrity.json 不符，且本次没有兼容补丁改写它，拒绝自动重签`)
    }
    lock.archives[file] = integrity
    lockChanged.push(file)
  }
  for (const file of Object.keys(lock.archives)) {
    if (present.has(file)) continue
    delete lock.archives[file]
    lockChanged.push(`${file} (已不存在，移除条目)`)
  }
  if (lockChanged.length > 0) {
    writeFileSync(lockPath, renderPluginIntegrityLock(lock.archives))
    for (const file of lockChanged) console.log(`${file}: integrity.json 摘要已同步`)
    const rebuilt = spawnSync(process.execPath, [join(root, 'scripts', 'build-plugin-manifest.mjs')], { cwd: root, stdio: 'inherit' })
    if (rebuilt.error) throw rebuilt.error
    if (rebuilt.status !== 0) process.exit(rebuilt.status ?? 1)
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main()
}
