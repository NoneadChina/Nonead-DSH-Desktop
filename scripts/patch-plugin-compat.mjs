/**
 * Apply local compatibility patches to bundled plugin archives.
 *
 * `@stardustlc/dsh-updates@0.2.12` reads `host.root`, which Cordis 4.2 rejects as
 * an un-injected property. The ffmpeg, Remotion and HyperFrames host entries wrap their
 * `registerUpdates` context so `.root` resolves to the real root context, and
 * their embedded update clients read the Cordis root symbol instead.
 *
 * The archives keep their original package identity and version. Re-running is
 * idempotent. Unsupported versions are skipped; the command never overwrites an
 * archive it cannot recognize.
 *
 * Usage: corepack yarn plugins:patch-compat
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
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
const ALPHA_RUNTIME = '0.4.0-alpha.1'

/**
 * Latest published archives whose manifests still exclude the bundled Alpha runtime.
 * Each entry is an archive version inspected against Alpha; the declared ranges gain only
 * that exact runtime, never an open-ended future major. Runtime loading is verified separately.
 *
 * The install gate (dsh-app-boot evaluatePluginCompatibility) matches with
 * `includePrerelease: true`, so an open upper bound such as `<0.4.0` already admits
 * 0.4.0-alpha.1 and needs no entry. Only ranges that numerically exclude the Alpha
 * (for example a `<0.4.0-0` bound, which alpha.1 outranks) are listed here.
 * dsh-nonead-prompt-rewind 0.6.11 widened its engines.dsh to `<0.4.1-0`,
 * dsh-client-auto-continue 0.24.2 widened it to `>=0.1.0-rc.7`, and
 * dsh-nonead-ursim 0.4.1 widened it to `>=0.2.2 <0.5.0`; all three now admit the
 * Alpha runtime natively and stay off this table.
 */
const ALPHA_MANIFEST_TARGETS = new Map([
  ['@wenaixi/dsh-superpower@8.1.10', 'engines'],
  ['dsh-excel-chat@0.47.2', 'peers'],
  ['dsh-find-plugins@0.3.1', 'engines'],
  ['dsh-prime-memory@0.37.0', 'engines'],
  ['dsh-skill-harbor@0.9.101', 'engines'],
])

const TARGETS = [
  {
    file: 'dsh-ffmpeg-0.7.24.tgz',
    name: 'dsh-ffmpeg',
    version: '0.7.24',
    host: 'package/lib/index.js',
    client: 'package/lib/update-client.js',
    call: 'registerUpdates(ctx, { name: "dsh-ffmpeg" });',
  },
  {
    file: 'dsh-remotion-0.14.0.tgz',
    name: 'dsh-remotion',
    version: '0.14.0',
    host: 'package/lib/index.js',
    client: 'package/lib/client.js',
    call: 'registerUpdates(ctx, { name: "dsh-remotion" });',
  },
  {
    file: 'dsh-hyperframes-0.15.1.tgz',
    name: 'dsh-hyperframes',
    version: '0.15.1',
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

const sha256 = file => createHash('sha256').update(readFileSync(file)).digest('hex')

for (const target of TARGETS) {
  const archive = join(pluginDir, target.file)
  if (!existsSync(archive)) {
    console.log(`${target.file}: 未找到，跳过`)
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
    let host = readFileSync(hostFile, 'utf8')
    let client = readFileSync(clientFile, 'utf8')
    const alreadyPatched = host.includes('__registerUpdatesCompat') && !client.includes(CLIENT_ROOT)
    if (!alreadyPatched) {
      if (!host.includes(HOST_IMPORT) || !host.includes(target.call)) {
        throw new Error(`${target.file}: 找不到预期的 registerUpdates 入口，拒绝猜测修改`)
      }
      if (!client.includes(CLIENT_ROOT)) {
        throw new Error(`${target.file}: 找不到预期的 host.root 客户端读取`)
      }
      host = host.replace(HOST_IMPORT, HELPERS).replace(target.call, target.call.replace('registerUpdates(', '__registerUpdatesCompat('))
      client = client.replaceAll(CLIENT_ROOT, CLIENT_ROOT_FIX)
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

const manifestPath = join(pluginDir, 'manifest.json')
const manifestEntries = JSON.parse(readFileSync(manifestPath, 'utf8')).plugins
const lockPath = join(pluginDir, 'integrity.json')
const lock = parsePluginIntegrityLock(readFileSync(lockPath, 'utf8'))

function includeAlpha(range) {
  if (typeof range !== 'string' || range.trim() === '') throw new Error('需要扩展的版本范围为空')
  return range.split('||').map(part => part.trim()).includes(ALPHA_RUNTIME) ? range : `${range} || ${ALPHA_RUNTIME}`
}

for (const entry of manifestEntries) {
  const identity = `${entry.name}@${entry.version}`
  const target = ALPHA_MANIFEST_TARGETS.get(identity)
  if (target === undefined) continue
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
    if (target === 'engines') {
      if (typeof pkg.engines?.dsh !== 'string') throw new Error(`${identity}: 缺少 engines.dsh，拒绝猜测修改`)
      const next = includeAlpha(pkg.engines.dsh)
      changed = next !== pkg.engines.dsh
      pkg.engines.dsh = next
    } else {
      const peers = Object.entries(pkg.peerDependencies ?? {}).filter(([name]) => name === '@deepseek-ai/dsh' || name.startsWith('@deepseek-ai/dsh-'))
      if (peers.length === 0) throw new Error(`${identity}: 缺少 dsh peerDependencies，拒绝猜测修改`)
      for (const [name, range] of peers) {
        const next = includeAlpha(range)
        changed ||= next !== range
        pkg.peerDependencies[name] = next
      }
    }
    if (changed) {
      writeFileSync(packageFile, `${JSON.stringify(pkg, null, 2)}\n`)
      const temporary = `${archive}.compat-tmp`
      try {
        run(['-czf', temporary, '-C', work, 'package'])
        renameSync(temporary, archive)
      } finally {
        if (existsSync(temporary)) rmSync(temporary, { force: true })
      }
    }
    console.log(`${entry.file}: Alpha 兼容范围 ${target === 'engines' ? pkg.engines.dsh : ALPHA_RUNTIME}`)
    console.log(`  sha256 ${sha256(archive)} size ${readFileSync(archive).length}`)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

// Both patch loops above rewrite archives in place, so the lock is reconciled against the bytes
// on disk instead of trusting a patch bookkeeping set: any archive whose digest moved (including
// one patched by an earlier run whose lock entry went stale) is refreshed here, and the manifest
// is rebuilt only when something actually changed, keeping re-runs idempotent.
const lockChanged = []
for (const file of readdirSync(pluginDir).filter(name => name.endsWith('.tgz')).sort()) {
  const integrity = pluginIntegrity(readFileSync(join(pluginDir, file)))
  if (lock.archives[file] !== integrity) {
    lock.archives[file] = integrity
    lockChanged.push(file)
  }
}
if (lockChanged.length > 0) {
  writeFileSync(lockPath, renderPluginIntegrityLock(lock.archives))
  for (const file of lockChanged) console.log(`${file}: integrity.json 摘要已同步`)
  const rebuilt = spawnSync(process.execPath, [join(root, 'scripts', 'build-plugin-manifest.mjs')], { cwd: root, stdio: 'inherit' })
  if (rebuilt.error) throw rebuilt.error
  if (rebuilt.status !== 0) process.exit(rebuilt.status ?? 1)
}
