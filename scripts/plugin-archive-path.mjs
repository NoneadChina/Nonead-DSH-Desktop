import { basename, dirname, join, resolve } from 'node:path'

// npm package names are lowercase URL-safe identifiers, optionally scoped once.
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u
// Registry versions become filenames. Keep them to strict SemVer and never separators,
// whitespace, NUL or path traversal components.
const SEMVER = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u

export function archiveName(name, version) {
  if (typeof name !== 'string' || !PACKAGE_NAME.test(name)) {
    throw new Error(`invalid npm package name: ${JSON.stringify(name)}`)
  }
  if (typeof version !== 'string' || !SEMVER.test(version)) {
    throw new Error(`invalid npm package version: ${JSON.stringify(version)}`)
  }
  const file = `${name.replace(/^@/u, '').replace(/\//gu, '-')}-${version}.tgz`
  if (!/^[A-Za-z0-9@._+-]+\.tgz$/u.test(file)) throw new Error(`unsafe npm archive filename: ${JSON.stringify(file)}`)
  return file
}

/** Resolve the archive only after validating both registry identity and the final parent. */
export function archivePath(pluginDir, name, version) {
  const directory = resolve(pluginDir)
  const file = archiveName(name, version)
  const path = resolve(directory, file)
  if (dirname(path) !== directory || basename(path) !== file || join(directory, file) !== path) {
    throw new Error(`npm archive escapes the plugin directory: ${JSON.stringify(file)}`)
  }
  return { file, path }
}

/**
 * Registry metadata is untrusted network input. The archive may only be named for the
 * manifest's plugin (a different reported name is identity confusion, not an alias).
 */
export function validatedRegistryVersion(pluginName, meta) {
  if (meta === null || typeof meta !== 'object' || Array.isArray(meta)) {
    throw new Error('registry metadata is not an object')
  }
  if (meta.name !== undefined && meta.name !== pluginName) {
    throw new Error(`registry metadata name mismatch: expected ${JSON.stringify(pluginName)}, got ${JSON.stringify(meta.name)}`)
  }
  if (typeof meta.version !== 'string') throw new Error('dist-tag has no version')
  archiveName(pluginName, meta.version)
  return meta.version
}
