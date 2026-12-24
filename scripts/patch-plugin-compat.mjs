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
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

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
    file: 'dsh-hyperframes-0.15.0.tgz',
    name: 'dsh-hyperframes',
    version: '0.15.0',
    host: 'package/lib/index.js',
    client: 'package/lib/client.js',
    call: 'registerUpdates(ctx, { name: "dsh-hyperframes" });',
  },
]

function run(args) {
  const result = spawnSync(tar, args, { cwd: pluginDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (result.status !== 0) throw new Error(`tar ${args.join(' ')} failed: ${result.stderr || result.stdout}`)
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
