<p align="center">
  <a href="https://www.nonead.com"><img src="https://www.nonead.com/assets/img/desktop-Nonead.jpg" alt="Nonead DSH Desktop, an open-source desktop client built on DeepSeek Harness" width="100%"></a>
</p>

<h1 align="center">Nonead DSH Desktop</h1>

<p align="center">
  <a href="https://github.com/NoneadChina/Nonead-DSH-Desktop/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/NoneadChina/Nonead-DSH-Desktop/ci.yml?branch=main&amp;label=CI&amp;logo=github" alt="CI"></a>
  <a href="https://github.com/NoneadChina/Nonead-DSH-Desktop/tags"><img src="https://img.shields.io/github/v/tag/NoneadChina/Nonead-DSH-Desktop?label=tag&amp;logo=git&amp;logoColor=white" alt="latest tag"></a>
  <a href="https://github.com/NoneadChina/Nonead-DSH-Desktop/stargazers"><img src="https://img.shields.io/github/stars/NoneadChina/Nonead-DSH-Desktop?logo=github" alt="stars"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-orange" alt="license: MIT"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-0078D6" alt="Windows, macOS, Linux">
  <img src="https://img.shields.io/badge/Electron-44-47848F?logo=electron&amp;logoColor=white" alt="Electron 44">
  <img src="https://img.shields.io/badge/DSH%20runtime-0.4.1--alpha.2-4B32C3" alt="DSH runtime 0.4.1-alpha.2">
  <img src="https://img.shields.io/badge/node-%5E24.24.0%20%7C%20%3E%3D26.13.1-339933?logo=node.js&amp;logoColor=white" alt="Node.js">
</p>

<p align="center">
  <strong>An open-source desktop client for Windows, macOS and Linux, built on DeepSeek Harness.</strong>
</p>

<p align="center">
  Product <code>4.1.2</code> · DSH runtime <code>0.4.1-alpha.2</code> · Electron 44 · MIT License
</p>

<h3 align="center"><a href="https://www.nonead.com">One-click download, ready to use out of the box.</a></h3>

<p align="center">
  Everything is a plugin — including the desktop itself.
</p>

<p align="center"><sub>An independent community open-source project. It is not affiliated with, partnered with, licensed by, or endorsed by DeepSeek.<br>No DeepSeek employees or DeepSeek Harness upstream team members currently take part in this repository; upstream contributors shown on GitHub Contributors come from forked and synchronized commit history.<br><a href="README.md">中文</a> · English · <a href="README.ja.md">日本語</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.pt.md">Português</a></sub></p>

<a id="toc"></a>

## Table of contents

| Section | Content |
| --- | --- |
| [What this is](#what) | Product positioning and process model |
| [Versions and runtime](#versions) | Versions, upstream pin, dependency baseline |
| [Download and install](#download) | Installation on three platforms |
| [Capabilities](#features) | Desktop shell, profiles, market, updates |
| [Security boundaries](#security) | Renderer credential, LAN, update verification |
| [Documentation](#docs) | User and developer entry points |
| [Repository layout](#layout) | Directories and the four workspaces |
| [Building from source](#dev) | Environment, commands, gates |
| [Release and updates](#release) | Channel protocol and release flow |
| [Plugin ecosystem](#plugins) | Why everything is a plugin |
| [Relationship to upstream](#upstream) | Boundaries and division of work |
| [Changelog](#changelog) | Version history |
| [Known limitations](#limits) | Behaviour worth knowing in advance |
| [Community](#community) | QQ group and community chat |
| [Links](#links) | Ecosystem projects |
| [License](#license) | Licence and notices |

<a id="what"></a>

## What this is

Nonead DSH Desktop brings the local Web UI, Host service and plugin system of [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) into a native desktop application. The upstream source runs **unmodified** and is pinned to a specific release; the desktop shell owns windows, tray, terminal, auto-update, multiple working profiles and packaging, and **is itself mounted as a DSH plugin** through the same composition mechanism third-party plugins use.

The product is not a reimplementation of the client — it is a thin Electron host plus a complete DSH runtime:

| Layer | Location | Responsibility |
| --- | --- | --- |
| Desktop shell | Electron main process | Single-instance lock, windows and materials, tray and menus, permissions, terminal, updates, data directory, profile state |
| Host | Node-mode child process | Loads the profile patch layer, starts the upstream profile boot, serves the Web carrier, hosts third-party Host plugins |
| Web carrier | Loopback HTTP + WebSocket | Serves the official Web UI (ephemeral port by default) |
| Renderer | Sandboxed BrowserWindow | Loads the official Web UI and is identified by a native credential header |

Shell and Host communicate over exactly one child-process IPC channel. Switching a profile or mode disposes the whole Host generation and spawns a new child process; no state is cached across a generation. The renderer never receives Electron APIs — it receives the official Web UI plus an access credential generated by the shell.

<a id="versions"></a>

## Versions and runtime

| Item | Value |
| --- | --- |
| Product version | `4.1.2` (`nonead-dsh-desktop` and `dsh-plugin-desktop-beta` in lockstep) |
| Stable-channel workspace | `nonead-dsh-desktop` (root scripts use the `:stable` suffix) |
| Beta-channel workspace | `dsh-plugin-desktop-beta` (root scripts use the `:beta` suffix) |
| DSH runtime | `0.4.1-alpha.2`, every `@deepseek-ai/dsh*` dependency pinned exactly, runtime vendored |
| Vendored runtime | `vendor/dsh-runtime/0.4.1-alpha.2/` (several historical version directories are kept) |
| Upstream pin | `361c7c02f1cdfd9afb63042cbbdf7f909d127754` (`channels.beta` in `upstream.json`; `nonead-dsh-desktop/upstream-reference.json` records the same `361c7c02…` baseline for patch provenance) |
| Electron / packager | Electron `44.0.0` / electron-builder `26.17.0` (patched `app-builder-lib`) |
| Node / Yarn | Node `^24.24.0` or `>=26.13.1`; Yarn `4.18.0` via Corepack (`nodeLinker: node-modules`) |
| Plugin market | `dshmarket` `1.89.4`, plus this repository's `dsh-community-market` `0.1.0-dev.0` |
| Agents Anywhere connection | `@agents-anywhere/dsh-agent-bridge` `1.2.1` (bundles the AA 3.0 connector); an ordinary optional plugin managed on the official Plugins page; disabled by default in fresh Profiles and available from the wizard’s Remote control page or the official Plugins page (requires Agents Anywhere 3.0.1 or later); Profiles that enabled the legacy bridge migrate automatically with enabled state preserved |
| Brand skin | `dsh-nonead-client-skin` (shipped in the installer, mounted per profile) |

`upstream.json` records two vendored runtime lines: `stable` maps to upstream `0.4.1-alpha.2` and `beta` to upstream `0.4.1-alpha.2`. What actually ships inside an installer is the line a workspace pins exactly — currently both desktop workspaces pin `0.4.1-alpha.2`. **Channel names describe runtime lines, not the release channel a workspace queries.**

<a id="download"></a>

## Download and install

Official installers cover Windows x64, Windows ARM64, macOS (Universal, Intel and Apple Silicon) and Linux x64 (AppImage). No extra environment is required. The Windows x64 and Windows ARM64 installers are produced by `corepack yarn dist:win:stable` and `corepack yarn dist:win:arm64:stable` respectively, and each bundles native runtimes for its architecture. The Linux x64 AppImage and deb are built by the Beta channel; the stable channel only produces a runnable directory on Linux, not an installer.

| Platform | Download | Installation |
| --- | --- | --- |
| Windows x64 / ARM64 | [Download installer](https://www.nonead.com/software/ndsh-desktop/downloads/windows) | Run the NSIS installer for your architecture (`Nonead-DSH-Desktop-*-x64-Setup.exe` or `*-arm64-Setup.exe`) and follow the prompts |
| macOS Universal | [Download DMG](https://www.nonead.com/software/ndsh-desktop/downloads/mac) | Open the DMG and drag Nonead DSH Desktop into Applications |
| Linux x64 | [Download AppImage](https://www.nonead.com/software/ndsh-desktop/downloads/linux) | Make it executable and run: `chmod +x Nonead-DSH-Desktop-*.AppImage && ./Nonead-DSH-Desktop-*.AppImage` |

Linux notes: some distributions need FUSE installed, or you can run with `--appimage-extract-and-run`. In-app update on Linux **only checks the version and never downloads an installer**; upgrade by downloading a fresh AppImage. Use the Beta channel when you need a Linux installer — the stable channel only produces a runnable directory on Linux.

The Windows ARM64 installer bundles a native arm64 shell and native arm64 Python / Node / Office runtimes, built with `corepack yarn dist:win:arm64:stable`. Building the ARM64 installer on an x64 host is a cross-architecture build that skips the smoke tests which can only run on this host; the current release has not yet been run on ARM hardware.

Step-by-step usage, profiles and plugin commands are in the [user guide](docs/user-guide.en.md); platform and scope questions are answered in the [FAQ](docs/faq.en.md).

<a id="features"></a>

## Capabilities

| Capability | Description |
| --- | --- |
| Native desktop shell | Single-instance lock, native windows and menus, system tray, Dock icon; window materials are capability-gated (macOS accepts `off`/`transparent` and defaults to `transparent`, Linux accepts both but always resolves to `off`, Windows only `off`) |
| Local Host management | The shell spawns the Host child process and owns its lifecycle: graceful shutdown first, `SIGTERM` after 10 s, `SIGKILL` after 5 more; installer updates require a graceful shutdown and are refused otherwise |
| Official Web UI | Binds `127.0.0.1` only, ephemeral port by default; the shell generates a 32-byte random credential per Host generation and delivers it via `x-dsh-desktop-renderer` |
| Profiles and first-run setup | Profiles live under `$DSH_HOME/profiles/<name>`; an uninitialized Profile first shows Desktop’s six-step Setup Wizard (Welcome, Plugin market, Computer use, Bundled plugins, Remote control, Recovery mode), localized into eight languages and following the installer language. `@agents-anywhere/dsh-agent-bridge` is an ordinary optional plugin and is disabled by default in fresh Profiles; enable it with the Remote control switch (requires Agents Anywhere 3.0.1 or later), after which the official Plugins page manages it and switching it off also disables it. Profiles that enabled the legacy bridge migrate with enabled state preserved. Bundled plugins installs the 21 shipped plugins in place with real progress; Skip installs nothing and goes directly to Recovery mode. Finishing or skipping starts the Host, after which official account onboarding takes over and its Desktop setup complete page shows the switchable Collaboration flow / Tips carousel; finishing the wizard also enables the Session Search experimental plugin by default (Experimental group on the Plugins page), and fresh Profiles additionally default-enable Chat Mode and Legacy Mode |
| Browser and LAN access | "Open in browser" only controls whether the system browser is launched and does not change exposure; LAN access is a separate opt-in that also shows the current LAN URL |
| Built-in plugin market | DSH Community Market provides discovery / installable / installed / sources views with extensible catalog sources and reviewed adapters |
| Brand skin | `dsh-nonead-client-skin` ships with the installer and is mounted by the Profile for every profile, with no separate installation |
| Auto-update | Fixed version check against `https://www.nonead.com/software/ndsh-desktop/version` with current version, channel and a random installation id; Windows and macOS download and install, Linux only checks |
| Update experience | The update card shows release notes supplied by the version response, and the Beta channel's tray menu and native dialogs add a "view full release notes" entry; as soon as any check (startup, the every-6-hours background check, the tray, or a manual one) finds a new release the installer starts downloading silently on its own — no need to click "Download update" first — downloads support server resume (an interrupted download, including an app quit/restart, continues from the retained partial file), and after the download verifies the card waits at "Install and restart" for the user to click; "skip this version" persists so an unattended scheduled check does not offer it again; a failed install can be retried and rolled back to any saved snapshot |
| Window and session state | Remembers window position and size; a saved position is restored only while it still overlaps a mounted display, so unplugging a monitor cannot restore the window offscreen |
| Deep links and login item | `dsh-desktop://` links are supported, for example `dsh-desktop://settings/general` opens settings directly; the launch-at-login switch reads the effective OS state |
| Environment file | Strict layered `.env` support fills in missing variables for the Host child process and never overrides the existing environment |
| Market improvements | The plugin market previews non-image media and can install a plugin by name |
| Terminal and working directory | The shell exposes terminal and working-directory capabilities as Desktop services for plugins |
| Experimental capabilities | Computer Use is built into the dsh kernel and only introduced by the first-run wizard; it becomes available once permission is granted; speech, translation, Agent Team and Ralph ship with the runtime |

<a id="security"></a>

## Security boundaries

| Boundary | Actual behaviour |
| --- | --- |
| Renderer identity | Only requests carrying the current generation credential (`x-dsh-desktop-renderer`) count as the Electron renderer; with browser access disabled every other request gets 403 and existing browser WebSockets are dropped |
| Renderer credential transport | The credential lives only in main-process and Host memory; the Host receives one line over its **private stdin** at startup and the pipe closes immediately, so it never enters the child environment, argv or a file (the old implementation used an environment variable, which same-user processes could read from process environment or a crash dump to impersonate the renderer) |
| Web access gate | When the Host has no credential it **fails closed** for browser-class requests and logs one warning instead of permitting them; the `/connect` login exchange and read-only requests are exempted in code, and Market routes need a connection credential even for reads |
| LAN access | **No authentication**: anyone on the same network who can reach the port can open DSH and operate this machine. Enable it only on fully trusted networks |
| Installer verification | The download path supports a server-published `installerSha256` and enforces it as a hard gate, but the version endpoint does not publish that field yet; until it does, Windows verifies only `ProductName` and `ProductVersion` from the PE version resource, while macOS verifies bundle identity, embedded manifest, code signature and Team Identifier; that identity check exists only in the Stable shell, whereas the Beta shell's download path checks just the installer magic bytes and size before executing it |
| Plugin misconfiguration | A patch `id` that matches nothing logs `entry not found` and is skipped; a mismatched `name` logs `name mismatch ... skipping`; but a wrong `inject` service name **does not error** — the plugin stays pending forever and the UI merely shows unexplained HTTP 4xx |

<a id="docs"></a>

## Documentation

Ordinary users can start with the [user guide](docs/user-guide.en.md); developer documentation matters only when extending or maintaining. The full index is in the [documentation index](docs/README.en.md).

### User documentation

| Goal | Entry point |
| --- | --- |
| Install, profiles, modes, terminal, plugin commands and updates | [User guide](docs/user-guide.en.md) |
| Direct answers on platforms, bundled environment, data, plugins and updates | [FAQ](docs/faq.en.md) |
| Understand why the project exists | [Why Nonead DSH Desktop](docs/why-desktop.en.md) |
| Read version history | [Changelog](CHANGELOG.en.md) |

### Developer and maintainer documentation

| Goal | Entry point |
| --- | --- |
| Shell, Host child process, Web carrier and packaging | [Architecture](docs/architecture.en.md) |
| Write ordinary or Desktop plugins | [Plugin development](docs/plugin-development.en.md) |
| Read the plugin ecosystem proposal | [DSH plugin ecosystem proposal](docs/plugin-ecosystem.en.md) |
| Use `desktopProfiles` / `desktopPnpm` and other Desktop services | [Desktop plugin services](dsh-plugin-desktop-beta/docs/plugin-services.md) |
| Join the unified plugin contract discussion | [DSH Community Fabric Draft](dsh-community-fabric/README.md) |
| Read the market's product and security design | [DSH Community Market](dsh-community-market/README.md) |
| Package-level build, release and known limitations | [`dsh-plugin-desktop-beta/README.md`](dsh-plugin-desktop-beta/README.md) |
| The stable-channel shell workspace | [`nonead-dsh-desktop/README.md`](nonead-dsh-desktop/README.md) |
| The brand skin plugin | [`dsh-nonead-client-skin/README.md`](dsh-nonead-client-skin/README.md) |

<a id="layout"></a>

## Repository layout

The root is a Yarn `4.18.0` workspace (`nodeLinker: node-modules`) with the following members and responsibilities:

| Path | Responsibility |
| --- | --- |
| `nonead-dsh-desktop/` | Stable-channel desktop workspace: its own shell (profiles and recovery, window controls, onboarding), the Agents Anywhere bridge and Community Market adapters, Electron bootstrap and packaging |
| `dsh-plugin-desktop-beta/` | Beta-channel desktop workspace: dual Host/Client faces, Electron bootstrap, packaging and release tests |
| `dsh-community-market/` | Product and security design of the built-in plugin market, catalog provider contract, tests and build |
| `dsh-community-fabric/` | Community interoperability RFC: Manifest/Capability, Runtime/Presentation, service composition and provenance diagnostics |
| `dsh-nonead-client-skin/` | Brand skin shipped with the installer, pulled in via a `file:` dependency and not part of the root workspace list |
| `vendor/dsh-runtime/<version>/` | Vendored DSH runtime packages and `manifest.json` per channel |
| `vendor/agents-anywhere/` | Vendored Agents Anywhere bridge packages |
| `patches/` | Yarn patches for the Electron packager, pnpm, `open`, `fs-ext`, DSH subprocess and more |
| `scripts/` | Root gates and release scripts (bilingual docs, market dependency direction, vendored runtime, icons, layout, AA release) |
| `docs/` | Product documentation; `docs/evidence/` keeps measured release and installer records |
| `deepseek-harness/` | Read-only upstream submodule, pinned to `channels.beta.commit` in `upstream.json` |

**The submodule is not required for everyday development.** The runtime is vendored, so `corepack yarn install`, `build`, `typecheck`, `test`, `dev:*` and `dist:*` do not need it; only the `upstream:*` scripts (rebuild and repack the runtime) do. `corepack yarn check:layout` does verify the submodule commit and worktree, so it necessarily fails in an uninitialised clone — that is expected.

<a id="dev"></a>

## Building from source

### Repositories

The same code is mirrored to four repositories; any of them works for cloning, issues and release history.

| Repository | URL |
| --- | --- |
| Internal GitLab (primary) | http://git.corp.nonead.com/tonyke/nonead-dsh-desktop |
| GitHub | https://github.com/NoneadChina/Nonead-DSH-Desktop |
| GitCode | https://gitcode.com/nonead/Nonead-DSH-Desktop |
| Gitee | https://gitee.com/nonead/nonead-dsh-desktop |

### Requirements

- Node.js `^24.24.0` or `>=26.13.1`
- Root Yarn `4.18.0` through Corepack (do not install root dependencies with pnpm or npm)
- Git; only needed to initialise the upstream submodule when rebuilding the runtime

```sh
git clone https://github.com/NoneadChina/Nonead-DSH-Desktop.git
cd Nonead-DSH-Desktop
corepack yarn install
corepack yarn dev:beta     # Beta workspace
# corepack yarn dev:stable # stable-channel workspace (nonead-dsh-desktop)
```

The commit hooks (remote allowlist guard) need a one-time wiring: `git config core.hooksPath .githooks`.

When you actually need upstream source:

```sh
git submodule update --init --recursive
```

### Common commands

| Command | Purpose |
| --- | --- |
| `corepack yarn dev:beta` / `dev:stable` | Start the development flow for that workspace (verifies the pinned `dshmarket`, prepares AA artifacts and builds the market first) |
| `corepack yarn build` | Build the market, the Beta workspace and the stable-channel workspace (also verifies the pinned `dshmarket` first) |
| `corepack yarn typecheck` | Type-check all three workspaces |
| `corepack yarn test` | Unit tests for all three workspaces |
| `corepack yarn check` | Full headless gate: layout, architecture direction, vendored runtime, bilingual docs, AA connector, per-workspace checks |
| `corepack yarn check:ci` | The chain CI actually runs: same as `check`, but the Beta workspace uses `check:ci` (drops the upstream-paused `verify:aa`) instead of rewriting the manifest inside CI |
| `corepack yarn check:layout` | Workspace topology, exact pins, submodule, vendored runtime, icons and layout gates |
| `corepack yarn check:bilingual-docs` | Verify that the Git blob hashes recorded in `*.i18n.yaml` match the documents |
| `corepack yarn check:vendored-runtime` | Verify `vendor/dsh-runtime/` against `upstream.json` |
| `corepack yarn market:prepare` / `market:check` | `market:prepare` moves `dshmarket` to npm `latest` (only the two desktop workspaces' `resolutions`/dependencies and `yarn.lock`); `market:check` is the offline consistency check every build runs, and only `--latest` reaches the network |
| `corepack yarn aa:prepare-release` / `aa:check` | Build or verify Agents Anywhere release artifacts |
| `corepack yarn package:dir:beta` | Produce an unpacked application directory |
| `corepack yarn dist:win:beta` / `dist:mac:beta` / `dist:win-portable:beta` | Produce platform release artifacts |
| `corepack yarn dist:win:stable` / `corepack yarn dist:win:arm64:stable` | Produce the Windows x64 and Windows ARM64 stable installers respectively (a cross-arch build skips the smokes that can only run on this host) |

Conventions:

- Root `build`, `dev:*` and `dist:*` run `corepack yarn market:check` first: it verifies offline that the committed `dshmarket` version, lockfile and compatibility patch agree, without reaching the network or rewriting manifests. Moving the pin requires a human to run `corepack yarn market:prepare` and commit the version, lockfile and patch together.
- `nonead-dsh-desktop` and `dsh-plugin-desktop-beta` are **separate workspaces**: shared changes must land in both while preserving their declared differences; run `corepack yarn check` and each workspace check before release.
- After editing `README*.md` or `CHANGELOG*.md` in any language, refresh the Git blob hashes in the matching `*.i18n.yaml` (take them with `git hash-object`), otherwise `check:bilingual-docs` fails.
- `corepack yarn check:layout` needs an initialised submodule; in a purely headless environment, validate business code with `typecheck` / `test` / per-workspace `check` instead.
- **CI must not let the code under review decide what runs**: the `changes` job restores `scripts/` from the **pull request base** before running the classifier and the documentation/market gates (documents still come from the working tree); `workflow_dispatch` has no base, so it falls back to the head copy with a warning. CI runs `corepack yarn check:ci` (= local `check` without `verify:aa`) instead of rewriting `dsh-plugin-desktop-beta/package.json` at run time.
- **Version parity is part of the gate**: `scripts/verify-layout.mjs` requires both workspaces' `version` to equal the newest `## <version> — <date>` heading in `CHANGELOG.md`, so missing either side on a release fails.

<a id="release"></a>

## Release and updates

- **Two product lines**: produced by the two desktop workspaces. Beta and stable installers differ in bundle id, artifact prefix and update channel and must not be mixed.
- **Channel protocol**: the version check requests `https://www.nonead.com/software/ndsh-desktop/version`, reporting the current version in `X-DSH-Desktop-Version`, `stable` / `beta` in `X-DSH-Desktop-Channel`, and a locally generated, persisted random UUID in `X-DSH-Desktop-Installation-Id`. Installer downloads carry `channel` and `X-DSH-Desktop-Target-Version` but never the installation id or the current version.
- **Channel enforcement**: the server response must echo the channel; the stable channel accepts only plain SemVer while the Beta channel accepts only `-beta.N`, and the client never silently downloads across channels.
- **Version consistency**: the uploaded artifact, the bare download URL's version-to-file mapping and the version reported by the endpoint must all match — a mismatch surfaces as a 404 rather than a wrong install.
- **Release prerequisites**: run `corepack yarn aa:prepare-release` first; if this release ships a new `dshmarket`, a human must also run `corepack yarn market:prepare` and commit it. The Windows distribution commands additionally verify AA artifacts with `--verify-release`.

<a id="plugins"></a>

## Plugin ecosystem

Plugins extend DSH — models, tools, UI and workflows are all plugins that compose like building blocks. Nonead DSH Desktop does not modify upstream source and is not a hard-coded shell: the pinned upstream runs as-is, and the desktop shell itself plugs in through the same "everything is a plugin" rule.

Plugin authors only need three things:

1. **Ordinary DSH plugins** are developed exactly as in any DSH environment — see [plugin development](docs/plugin-development.en.md).
2. **Desktop services** (`desktopProfiles`, `desktopPnpm`, …) let plugins inspect or switch profiles and install, update or remove plugins — see [desktop plugin services](dsh-plugin-desktop-beta/docs/plugin-services.md).
3. **Composition and patches**: a profile is composed by stacking patch layers, where `id` matches an existing row and `insert` appends new rows; mind the three "silently inert" failure modes in [Security boundaries](#security).

The vision and three principles are in the [DSH plugin ecosystem proposal](docs/plugin-ecosystem.en.md); the community proposal for a unified plugin contract is [Community Fabric](dsh-community-fabric/README.md).

<a id="upstream"></a>

## Relationship to upstream

Nonead DSH Desktop is an independent community project built on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) and the Cordis plugin model, developed and maintained by **Nonead Corporation**.

Upstream provides the core agent capabilities, plugin system, Web UI and runtime packages. This repository owns:

- Desktop application packaging (Electron main process, windows, tray, menus, materials)
- Starting, stopping and recovering the local Host service, including crash fallbacks
- Profiles and patch layers, the first-run wizard, browser and LAN access control
- Shipping the brand skin inside the installer; plugins are installed from the plugin market
- Windows / macOS / Linux builds, signing and release flow, and auto-update

If you only want to use DeepSeek Harness from the command line, or want to work on its core, go to the upstream repository instead.

<a id="changelog"></a>

## Changelog

The full history is in the [changelog](CHANGELOG.en.md) ([中文](CHANGELOG.md)). Recent releases:

| Version | Date | Highlights |
| --- | --- | --- |
| `4.1.2` | 2027-01-02 | Kernel upgrade to DSH `0.4.1-alpha.2` (upstream `361c7c02`, 453 packages — `dsh-file-lock` added over alpha.1); all 24 desktop patches re-based and verified — 16 ported cleanly, 5 minified bundles via character-level three-way merges, `dsh-app-boot`/`dsh-hmr` via three-way merges, `dsh-web-frontend` remapped across the upstream asset renames; the vendor retention window retires `0.4.0-alpha.1` and keeps `rc.2`/`rc.1`/`alpha.1` as the N=3 history window; the cordis family upgrades to alpha.3 (`cordis` `4.3.1-alpha.3`, group/include/loader `1.3.1-alpha.3`, timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3`, `cosmokit` `1.11.1-alpha.3`) with the desktop shells adapting in step to API changes such as `on()` returning `Disposable<void>` and single-argument `reflect.get()`, and beta typecheck plus 1876 tests all green; bundled plugin `dsh-cost-meter` updated to `1.9.156` with the other 20 confirmed at npm latest; the AA bridge re-staged against alpha.2 peers (`2.2.0-desktop.cad2a92726e35.rc4268111`, still pinned to Agents Anywhere v3.0.1); `upstream-reference.json` updated to the new baseline; both workspaces sync to `4.1.2`; README, changelog and the nine-language user manual updated in sync |
| `4.1.1` | 2027-01-01 | Kernel upgrade to DSH `0.4.1-alpha.1` (upstream `c66d0951`, 452 packages — three more than rc.2, as the shell executor hierarchy split out `dsh-shell-local`); all 24 desktop patches re-based and verified — 16 ported cleanly, `dsh-web-frontend` and `dsh` ported across upstream chunk renames, 5 single-line minified bundles via narrowed/chunked three-way merges; the vendor retention window retires `0.3.0-rc.5` and keeps `0.4.0-rc.2`/`rc.1`/`alpha.1` as the N=3 history window; both workspaces add the `dsh-shell-local` peer and the 36 provenance digests in `upstream-reference.json` are recomputed; bundled plugins rebased to 21 — the 12-31 refresh first lifts 4 to npm latest, then 8 bundled plugins are removed (`plugin/` archives drop to 20 with them), then 5 more are updated — `dsh-genui` `0.3.7` replaced by `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — and `@furongjun1999/dsh-memory` `0.12.1` added (Lingshu cognitive graph), and the compat table gains `0.4.1-alpha.1`; bundled market `dshmarket` `1.89.4` with its `dshmarket-desktop` patch rebased; wizard completion default-enables the Session Search experimental plugin and fresh Profiles default-enable Chat Mode and Legacy Mode; the sidebar footer gains a blank-line guard (launcher outer margin zeroed, empty cost rows collapsed); the AA bridge stays pinned to Agents Anywhere v3.0.1 and is re-staged against alpha.1 peers; new silent update pre-download — any check that finds a new release downloads the installer automatically (with server resume), then waits at "Install and restart" for the user; both desktop workspaces sync to `4.1.1` |
| `4.0.3` | 2026-12-30 | Kernel upgrade to DSH `0.4.0-rc.2` (upstream `29eacede`, 449 packages); all 24 desktop patches re-based and verified — three single-line minified bundles (settings-account/general, sidebar) ported via character-level three-way merges, the `dsh-web-frontend` patch ported across an upstream chunk rename; the AA bridge stays pinned to Agents Anywhere v3.0.1 and is re-staged against rc.2 peers (`2.2.0-desktop.cad2a92726e35.r376cbd87`), `dsh-agent-bridge` 1.2.1 unchanged; the 12-30 bundled-plugin refresh lifts 16 plugins to npm latest (task-board `0.4.43`, cost-meter `1.9.143`, prime-memory `0.38.0`, remotion `0.15.0`, hyperframes `0.15.5`, ffmpeg `0.7.26`, excel-chat `0.48.1`, config-manager `0.20.0`, dsh-context `0.101.3`, find-plugins `0.3.2`, skill-harbor `0.9.102`, session-manager `0.8.7`, mcp-connector `0.2.137`, agency-agents `1.6.6`, archive-manager `1.12.3`, code-review `1.0.27`), all 28 archives passing the rc.2 compatibility scan; the vendor retention window retires `0.3.0-rc.4`; both desktop workspaces sync to `4.0.3`; install/uninstall app-closing, eight-language notices, directory adoption and logo behavior unchanged |
| `4.0.2` | 2026-12-28 | Runtime upgraded to DSH `0.4.0-rc.1` (upstream `a27af8b2`, 449 packages) and all 24 desktop patches rebased; the AA bridge is rebuilt against Agents Anywhere 3.0.1 and adapted to the new kernel, with `dsh-agent-bridge` 1.2.1 supporting Agents Anywhere 3.0.1 and above; after the 26-12, 27-12 and 28-12 bundled-plugin refresh rounds `plugin/` ships 28 archives — 12 bumped (task-board `0.4.41`, code-review `1.0.26`, config-manager `0.19.1`, cost-meter `1.9.131`, prompt-rewind `0.7.0`, ursim `0.4.3`, session-manager `0.8.5`, mcp-connector `0.2.136`, hyperframes `0.15.3`, agency-agents `1.6.5`, archive-manager `1.12.2`, superpower `8.2.0`) and 4 compatibility rewrites (excel-chat `0.47.2`, find-plugins `0.3.1`, prime-memory `0.37.0`, skill-harbor `0.9.101`); the 28-12 round bumps 6 more (dsh-better-sidebar `0.37.0`, dsh-config-manager `0.19.3`, dsh-context `0.101.1`, dsh-cost-meter `1.9.136`, dsh-excel-chat `0.48.0`, dsh-prime-memory `0.37.1`) — all passing the rc.1 compatibility scan; review remediation closes out vendor retention-window cleanup, script guards, the skin `file:` lock cross-platform hash fix, the win-arm64 packaging gate and stable CI wiring; the main entry is modularized with a drift-review baseline; pre-commit hooks pin tracked scripts and the `check:ci` gate chain is hardened; `yarn.lock` normalized to LF; both desktop workspaces sync to `4.0.2`; closing before install/uninstall, eight-language copy, install-directory reuse and logo behavior remain intact |
| `4.0.1` | 2026-12-24 | Core upgraded to DSH `0.4.0-alpha.1` (upstream `e018ed8b`, 442 packages), with desktop patches and official clients adapted to the new slots; the bundled market `dshmarket` moves to `1.88.11`, Profile-installed official markets upgrade compatibly via the `dsh-market-upgrade` mechanism and the asar install migration is fixed; all 28 bundled plugins in `plugin/` are refreshed to their latest compatible npm versions (eleven plugins refreshed across two rounds this cycle, the latest 26-12 round moving seven: `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`); the 26-12 round also adds the bundled plugin `dsh-session-manager` `0.8.4` (session and workspace management); typecheck and all workspace tests pass, and README, changelog and user manual are synchronized to `4.0.1` |
| `3.0.9` | 2026-12-24 | Runtime upgraded to DSH `0.3.0-rc.5` (upstream `42235f12`, 444 packages) and all 27 desktop patches rebased; all 27 bundled plugins in `plugin/` are updated to their latest versions and individually verified by real installation on rc.5; the app and installers keep bundling them and first-run setup retains the Bundled plugins page; eight-language copy, closing before install/uninstall, install-directory reuse and logo behavior remain intact |
| `3.0.5` | 2026-12-18 | Runtime raised to DSH `0.3.0-rc.4` (upstream `22a53e17`, 444 packages); all 26 desktop patches rebased and validated; 5 preinstalled plugins updated to their latest versions and validated on rc.4; AA bridge rebuilt as `rc8cd0f3c`; installer/uninstaller process closing, 8-language UI and messages, install-directory reuse, and logo behavior unchanged |
| `3.0.3` | 2026-12-17 | Runtime raised to DSH `0.3.0-rc.3` (upstream `181d6850`, 444 packages); all 26 desktop patches rebased and validated; `dshmarket` moves to 1.88.3; preinstalled plugins updated and validated; AA bridge `r943e2da9`; Computer Use now ships in the kernel; desktop market toggle and old entries removed; the six-page wizard is localised in 8 languages (the preinstalled-plugins page is restored with in-wizard installation, progress, and localized per-plugin introductions; Skip advances to Recovery without installing); installer/uninstaller process closing and 8-language selection fixed; also bundles the optional AA Bridge `1.2.1`, onboarding default-enables `dshmarket` and `ui-cua`, and fixes the blank plugin page and CUA helper unpack |
| `2.3.8` | 2026-12-06 | Runtime raised to DSH `0.2.3-alpha.4` (upstream `da0d9842`, 436 packages); all 25 desktop patches rebased line by line and forward-checked; `cordis`, `schemastery` and the cordis plugin family move to alpha.3 to match the kernel ranges; bundled `dshmarket` raised to 1.86.1 with its patch migrated to the new manifest context; the AA bridge is rebuilt for alpha.4 peers as `r19879698`; fixed agent presets reporting `agent-preset/invalid` after installation — duplicate runtime-closure copies are deduplicated by digest and archive views fall back to the physical copy |
| `2.3.6` | 2026-11-30 | Runtime raised to DSH `0.2.3-alpha.3` (upstream `841f76d3c5`, 420 packages) with all 24 desktop patches rebased and verified both ways; bundled `dshmarket` raised to 1.85.1 with its update context migrated; AA bridge rebuilt for the alpha.3 peers as `ra5308528`; fixes a blank application window on a first install (no `.dsh`): a blank document reloads once and then goes to Recovery, and the platform-login watcher no longer stops on a missing `attempt`; the wizard’s built-in plugin page and the bundled plugin directory (with four manifest scripts) are removed, so plugins now come from the plugin market ; the first-install blank-window fixes are folded in: the setup wizard portals to the body again, the main window paints its dark first frame with the branded boot page, bootstrap errors reach the main process early, and a 120-second boot deadline with `boot-trace` diagnostics ships alongside; a missing interface now shows a dark failure page, Windows 10 disables GPU compositing and keeps painting while occluded, and the splash copy follows the interface language |
| `2.3.4` | 2026-11-26 | Runtime raised to DSH `0.2.3-alpha.2` (upstream `4b399c39a6`, 398 packages) and all 24 desktop patches rebased line by line; Node.js floor raised to 24.22.3; bundled `dshmarket` raised to 1.84.1; AA bridge rebuilt for the alpha.2 peers |
| `2.3.2` | 2026-11-24 | Runtime raised to DSH `0.2.3-alpha.1` (upstream `d98f5d6851`, 398 packages), all 24 desktop patches rebased and the shell moved to the IPC credential handoff; bundled `dshmarket` raised to 1.80.1; AA bridge rebuilt against the new peers |
| `2.2.11` | 2026-11-12 | Runtime upgraded to DSH `0.2.2-rc.2` (upstream `ddac96760b`, 374 packages) with all 24 desktop patches rebased and the upstream whitespace minifier disabled; bundled market `dshmarket` raised to 1.73.17; AA bridge gains an exact-version exemption |
| `2.2.8` | 2026-11-04 | Runtime upgraded to DSH `0.2.2-rc.1` (upstream `66491b05`) with the vendored runtime repacked (373 packages); bundled market `dshmarket` raised to 1.73.10; all 24 desktop customisation patches renamed and re-applied |
| `2.2.7` | 2026-11-03 | Runtime upgraded to DSH `0.2.2-alpha.3` (upstream `05b1cae8`), bundled market `dshmarket` raised to 1.73.9, and all 24 desktop customization patches regenerated against the new build output |
| `2.2.6` | 2026-11-02 | Stability and gate maintenance: lifecycle evidence no longer stops after a day of uptime, the launcher no longer exits silently from an npm/pnpm global bin, private files and the data-operation lock bind to the validated inode, factory reset cannot leave the installation without a data directory, the LAN dialog gains focus management, and the market page limit matches its published schema; new gates cover release pins, eight-language version parity and third-party notices |
| `2.2.3` | 2026-10-29 | The desktop shell is fully localized into eight languages (Chinese, English, Japanese, Spanish, French, German, Russian, Brazilian Portuguese): five new shell dictionaries plus settings-page dictionaries in six languages, template-based lookups for interpolated dialogs, and the client locale namespace and native menus follow the same set |
| `2.2.2` | 2026-10-28 | Runtime moved to DSH `0.2.2-alpha.2` (370 packages re-vendored, 24 version patches and the market patch rebased), dshmarket moves to 1.73.1, and the Agents Anywhere bridge is rebuilt for the new peer ranges |
| `2.1.18` | 2026-10-24 | Runtime moved to DSH `0.2.2-alpha.2` (344 packages re-vendored, 24 patches rebased), the Agents Anywhere bridge is built from source with a rebased connector patch, an experimental Windows ARM64 build lands, and the update card copy and progress placement are fixed; includes the 2.1.17 audit fix batch |
| `2.1.17` | 2026-10-24 | Audit fix batch: recovery refresh race, checkpoint inode re-checks and single-slot degradation, atomic settings writes, update failure-path release, plugin state and staging cleanup, tray dialog ownership, market paging and skin declaration, CI gate fixes |
| `2.1.16` | 2026-10-22 | Security and gate fixes: CI gates run the base-side classifier, Electron fuses tightened (`NODE_OPTIONS`/`--inspect` closed, Stable loads only from `app.asar`; `runAsNode` kept because the Host/CLI/pnpm shims need it, and now pinned by layout-derived assertions), renderer credential injected over a private pipe, web gate fails closed, deep-link action allowlist, base64url secret masking; the Stable-shell `asarUnpack` / `files[].from` coupling is now pinned by a prefix-deriving test (the existing patterns verified correct), added Stable packaging CI, and `verify-layout` now enforces version parity |
| `2.1.15` | 2026-10-22 | Release notes in the update card, tray and native dialogs, skip-a-version, install retry and snapshot rollback; remembered window state, layered `.env`, `dsh-desktop://` deep links and launch at login; market media preview and install-by-name; `dshmarket` `1.66.45` |
| `2.1.13` | 2026-10-21 | Runtime moved to DSH `0.2.1-rc.2`, `dshmarket` `1.66.44`, AA bridge `39b82d4`, new boot wordmark and onboarding API-key guidance, AA queue overflow drops events instead of crashing |

<a id="limits"></a>

## Known limitations

- **In-app update on Linux only checks the version** and never downloads an installer; upgrade by downloading a fresh AppImage.
- **Both Windows x64 and ARM64 installers are available**: `dist:win:stable` produces x64 and `corepack yarn dist:win:arm64:stable` produces arm64, each with native binaries for its architecture. Building ARM64 on an x64 host is a cross-architecture build that skips the smoke tests which can only run on the host, and the current release has not yet been run on ARM hardware. The update channel currently carries a single `windows` artifact, so it cannot serve x64 and arm64 automatically at the same time.
- **Windows installers are not cryptographically verified yet**: the download path supports a server `installerSha256`, but the version endpoint does not publish it, so only `ProductName` / `ProductVersion` are compared for now (Stable shell only; the Beta shell checks just the installer magic bytes and size, then executes it).
- **LAN access has no authentication** — it hands this machine's DSH to everyone on the same network segment.
- **A wrong plugin `inject` service name fails silently** as a permanently pending plugin, showing up only as HTTP 4xx.
- A local `yarn install` may rewrite the `dsh-nonead-client-skin` content fingerprint in `yarn.lock` (not reproducible across machines); **do not commit such local lockfile changes**.

<a id="community"></a>

## Community

QQ group: **902640851** — scan the code below to join:

![Nonead DeepSeek community QQ group QR code](docs/assets/qq-group.jpg)

<a id="links"></a>

## Links

DeepSeek Harness ecosystem projects and developer tools:

| Project | Description | Link |
| --- | --- | --- |
| dshfind | Learning and sharing community for DeepSeek Harness (DSH). | [GitHub](https://github.com/hikariming/dshfind) · [Website](https://dshfind.com) |
| DSH 1024Store | Community plugin catalogue for DSH, with an open-sourced market, catalogue pipeline and public query API. | [GitHub](https://github.com/imsai-sh/awesome-deepseek-harness-plugins) |
| Awesome DSH Plugin | Curated list of DeepSeek Harness plugins. | [GitHub](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) |
| dsh-market | Visual plugin market inside DSH with browsing, search and one-click install. | [GitHub](https://github.com/dsh-market/dsh-market) |
| ModLens | OCR, layout and semantic recognition for DSH and text-only coding agents. | [GitHub](https://github.com/liustack/modlens) |
| DeepSeek Harness orange book | Community handbook of measured DeepSeek Harness practice. | [GitHub](https://github.com/alchaincyf/deepseek-harness-orange-book) |
| dsh-web-ui | Collection of DeepSeek Harness Web UI plugins and skins. | [GitHub](https://github.com/zhu1090093659/dsh-web-ui) |
| dsh-TUI | Full-screen interactive terminal UI for DeepSeek Harness. | [GitHub](https://github.com/ccch1mneyyy/dsh-TUI) |
| dsh-context | Context insight panel for DSH: dashboard, `/context` command and browser. | [GitHub](https://github.com/bowenliang123/dsh-context) |
| Agents-Anywhere | Control a coding agent on your computer from your phone. | [GitHub](https://github.com/anywhere-labs/Agents-Anywhere) |
| DSH-better-sidebar | DSH sidebar workbench integrating files, terminal, Git and subagents. | [GitHub](https://github.com/omdsh-dev/DSH-better-sidebar) |
| Awesome DeepSeek Harness | Curated list of DSH plugins, tools and infrastructure. | [GitHub](https://github.com/0xsline/awesome-deepseek-harness) |

<a id="license"></a>

## License

Copyright © 2026 **Nonead Corporation**. Released under the [MIT License](LICENSE).

> "DeepSeek Harness" is a registered trademark of DeepSeek. The name is used only to accurately describe compatibility, technical provenance and the relationship with upstream software.

> This project is completely free and open source. If anyone sells you this software in any form, decline the transaction.

> Nonead DSH Desktop is an independent community project and is not affiliated with, partnered with, licensed by, or endorsed by DeepSeek.

