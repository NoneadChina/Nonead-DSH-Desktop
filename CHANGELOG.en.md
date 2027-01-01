<p align="center">
  <strong>Nonead DSH Desktop · Changelog</strong><br>
  <sub><a href="CHANGELOG.md">中文</a> · English · <a href="CHANGELOG.ja.md">日本語</a> · <a href="CHANGELOG.es.md">Español</a> · <a href="CHANGELOG.fr.md">Français</a> · <a href="CHANGELOG.de.md">Deutsch</a> · <a href="CHANGELOG.ru.md">Русский</a> · <a href="CHANGELOG.pt.md">Português</a></sub>
</p>

# Changelog

This file records user-facing changes to Nonead DSH Desktop. Every release raises the version in both desktop workspaces (`nonead-dsh-desktop` and `dsh-plugin-desktop-beta`) in lockstep; the version also appears in installer filenames, the update endpoint response and the bare download URL mapping, and all three must agree.

Maintenance conventions:

- Every release adds one entry per language (`CHANGELOG.md`, `CHANGELOG.en.md` and the ja/es/fr/de/ru/pt versions) and refreshes the Git blob hashes recorded in `CHANGELOG.i18n.yaml`, otherwise `corepack yarn check:bilingual-docs` fails.
- Entries record only changes users can perceive and boundary changes maintainers must know about; pure refactors do not get their own entry.
- Earlier history lives in the Git tags (`v1.7.3`, `v2.0.7`, `v2.0.8`, `v2.1.3`, `v2.1.4`, `v2.1.5`, `v2.3.8`) and in the commit log.

## 4.1.2 — 2027-01-02

Kernel-upgrade release after 4.1.1: the kernel moves to DSH 0.4.1-alpha.2, all 24 desktop patches are re-based, the cordis family upgrades to alpha.3 with the desktop shells adapted to the new APIs, the AA bridge is re-staged against the new kernel peers, and the bundled plugin dsh-cost-meter is updated; the vendor retention window moves. No other new UI features.

- Kernel: the runtime moves to DSH `0.4.1-alpha.2` (upstream `361c7c02`, 453 official-profile tarballs — one more package than alpha.1: `dsh-file-lock` is added, and session persistence switches to its file lock); `upstream.json` re-pins both channels in step; `vendor/dsh-runtime/0.4.1-alpha.2` lands in the tree, and the root `resolutions` plus every `@deepseek-ai/dsh*` dependency family in both desktop workspaces are rewritten with it.
- Patch re-base: all 24 desktop patches were ported onto `0.4.1-alpha.2` and pass application verification one by one — 16 ported cleanly; 5 single-line minified bundles (plugin-manager, primitives, settings-account, settings-general, sidebar) were ported via character-level three-way merges, and settings-account keeps both the desktop `DSH_CLIENT_VERSION` overlay and the onboarding slot registration; `dsh-app-boot` and `dsh-hmr` were ported via three-way merges (Nonead's unmount root containment and public-loader embedding watch semantics coexist with the upstream shutting-down marker); `dsh-web-frontend` is remapped across the upstream asset renames (the boot wordmark "NONEAD DEEPSEEK HARNESS" is rewritten into the new chunk).
- Retention window: the `0.4.0-alpha.1` runtime directory and its patch group are retired; `0.4.0-rc.2`, `0.4.0-rc.1` and `0.4.1-alpha.1` are kept as the N=3 history window.
- Cordis family upgrade: `cordis` `4.3.1-alpha.3`, cordis-plugin-group/include/loader `1.3.1-alpha.3`, cordis-plugin-timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3` and `cosmokit` `1.11.1-alpha.3` — 14 new keys in the root `resolutions`, with the peer/dev chains of both shells and the market synced; the desktop shells adapt to the upstream API changes (`ctx.on()` now returns `Disposable<void>`, `reflect.get()` takes a single argument); the `desktop-office` plugin declares `inject: ['tools']` to fix loader scheduling (a nested `ctx.use` never awaits a pending fiber), and the related tests are updated in kind; all beta checks (typecheck + 1876 vitest cases) pass.
- AA bridge: `dsh-bridge-next` stays pinned to Agents Anywhere v3.0.1 (commit `ad2a9272`) and is re-staged against the `0.4.1-alpha.2` kernel peers as `2.2.0-desktop.cad2a92726e35.rc4268111`; `dsh-agent-bridge` `1.2.1` is unchanged; `aa:check` passes.
- Bundled plugins: `dsh-cost-meter` `1.9.152` → `1.9.156`, with the manifest and integrity rebuilt accordingly; the other 20 are confirmed by `plugins:check-updates` to already be at npm latest (the pinned `dsh-ppt-master` `6.1.0` stays); `THIRD_PARTY_NOTICES.md` is regenerated against the new dependency graph.
- Provenance: `nonead-dsh-desktop/upstream-reference.json` is updated to the `361c7c02` / `0.4.1-alpha.2` baseline.
- Version sync: `nonead-dsh-desktop` and `dsh-plugin-desktop-beta` move to `4.1.2` together; README, changelog and the nine-language user manual are updated in kind.
## 4.1.1 — 2027-01-01

Kernel-upgrade release after 4.0.3: the kernel moves to DSH 0.4.1-alpha.1, all 24 desktop patches are re-based, the bundled plugins are rebased to 21 and the wizard and Profile default enablements land (Session Search, Chat Mode, Legacy Mode), the AA bridge is re-staged against the new kernel peers, and the vendor retention window moves; the App updates card gains silent pre-download. No other new UI features.

- Kernel: the runtime moves to DSH `0.4.1-alpha.1` (upstream `c66d0951`, 452 official-profile tarballs — three more packages than rc.2, as the shell executor hierarchy split out `dsh-shell-local`); `upstream.json` re-pins both channels in step; `vendor/dsh-runtime/0.4.1-alpha.1` lands in the tree, and the root `resolutions` plus every `@deepseek-ai/dsh*` dependency family in both desktop workspaces are rewritten with it. The harness source tree was checked file by file against Git blob SHAs (27228 files, none missing, none differing), 11 orphan files left over from older batches were removed, and a clean rebuild fixed the false incremental-compile errors caused by stale rc.2 build artifacts.
- Patch re-base: all 24 desktop patches were ported onto `0.4.1-alpha.1` and pass application verification one by one — 16 ported cleanly; `dsh-web-frontend` and `dsh` were ported across upstream chunk renames (index-B4LutSwI → index-v44a7eEM, new bin/profile-boot chunk names); 5 single-line minified bundles (plugin-manager, primitives, settings-account, settings-general, sidebar) were ported via narrowed/chunked character-level three-way merges, and settings-account keeps both the upstream version-string change and the desktop `DSH_CLIENT_VERSION` overlay plus onboarding slot registration; util-file-operations had two hunks applied cleanly, its publish-site hunks were absorbed by an upstream restructure, and the remaining BigInt mode site was closed with the `modeBits` equivalent.
- Retention window: the `0.3.0-rc.5` runtime directory and its 27 patches are retired; `0.4.0-rc.2`, `0.4.0-rc.1` and `0.4.0-alpha.1` are kept as the N=3 history window.
- Desktop workspace adaptation: both workspaces add the `@deepseek-ai/dsh-shell-local` peer dependency (required by the `SandboxPwshExecutor` base-class chain after the executor hierarchy split); the 36 provenance digests in `nonead-dsh-desktop/upstream-reference.json` are recomputed against the new tree; PLAN.md's reference version is synced.
- Bundled plugins (rebased to 21): the 12-31 refresh first moved 4 plugins to npm latest — `task-board` `0.4.45`, `agency-agents` `1.6.7`, `archive-manager` `1.12.4`, `client-auto-continue` `0.24.3`; commit `0d19c8bd` then removed 8 bundled plugins — `dsh-client-auto-continue`, `dsh-excel-chat`, `dsh-find-plugins`, `dsh-github-skills`, `dsh-prime-memory`, `dsh-skill-harbor`, `@linxin666/dsh-client-ui-git-graph`, `@linxin666/dsh-client-ui-task-board` — taking `plugin/` down to 20 archives; the final tidy-up then updated 5 more — `dsh-genui` `0.3.7` replaced by `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — and added `@furongjun1999/dsh-memory` `0.12.1` (Lingshu cognitive graph), 21 in total; `dsh-ppt-master` stays pinned at the locally maintained `6.1.0`; the compat runtime table gains `0.4.1-alpha.1`, and the manifest and integrity are rebuilt with it.
- Bundled market: `dshmarket` `1.88.11` → `1.89.4` (synced across both desktop workspaces); the `.yarn/patches/dshmarket-desktop.patch` is rebased and `THIRD_PARTY_NOTICES.md` synced with it; the `dsh-community-market` `ajv` dependency moves `^8.20.0` → `^8.21.0`.
- Wizard and Profile default enablements: finishing the first-run setup wizard appends `@deepseek-ai/dsh-experimental-session-search` to the experimental bundle list (`ONBOARDING_EXPERIMENTAL_BUNDLES`, now 14 entries) and writes it into the profile bundles — the Session Search plugin is enabled by default in the Experimental group of the Plugins page, its dependency already shipping with the `0.4.1-alpha.1` kernel; fresh Profiles also default-enable Chat Mode (row `ui-agent-preset`, module `@deepseek-ai/dsh-client-ui-agent-preset`) and Legacy Mode (row `agent-preset-registry`, module `@deepseek-ai/dsh-agent-preset-registry`) via user-patch row overrides, the same mechanism as the existing Computer Use default.
- AA bridge: `dsh-bridge-next` stays pinned to Agents Anywhere v3.0.1 (commit `ad2a9272`) and is re-staged against the `0.4.1-alpha.1` kernel peers as `2.2.0-desktop.cad2a92726e35.reee905de`; `dsh-agent-bridge` `1.2.1` is unchanged.
- Silent update pre-download: in Settings → Desktop settings → App updates, as soon as any check (startup, the every-6-hours background check, the tray, or a manual one) finds a new release the installer starts downloading automatically — no need to click "Download update" first; downloads support server resume (Range/206 continuation), so an interrupted download — including an app quit/restart — continues from the retained partial file instead of starting over; after the download verifies, the card waits at "Install and restart" for the user to click. Skip-version, release notes and install-failure retry behave as before.
- Node runtime: the primary runtime moves `24.22.3` → `24.24.0` — six-platform runtime SHAs (harness lock, packaging gate, CI matrix, `setup-dsh` action), both shells' engines and every bundled runtime are repacked and re-verified together.
- Sidebar footer wrapping: the footer action row (cost, sessions and workspaces, archived, MCP connectors, market, settings) wraps with `flex-wrap` instead of scrolling horizontally, so on a narrow sidebar the entries stack onto more lines and stay directly clickable; also fixes the dev-boot fatal error from the office skill provider registering twice; the footer also gains a blank-line guard — the launcher’s outer margin is zeroed and empty cost rows collapse, so no blank line remains at the bottom of the sidebar.
- Update false-report fix: upgrading 4.0.2→4.0.3 compared the four-segment ProductVersion (e.g. `4.0.3.0`) against the three-segment version and falsely reported "update unfinished, retry"; the compare now trims and re-checks signature and SHA, so the silent download and install complete.
- Desktop settings check: every feature of Settings → Desktop settings (browser access, LAN HTTPS, window mode and material, titlebar actions, version/restart, developer tools, slot registration) verified against implementations and the 27+10 specs plus a live CDP walkthrough; zero code fixes.
- Cordis migration: 49 deprecated `ctx.plugin(` call sites across both shells move to `ctx.use` (cordis `4.3.1-alpha.1`); Fiber lifecycle and the `ctx.serial()/bail()` contracts verified, and native modules (node-pty, better-sqlite3, cua helper) re-confirmed on Node 24.24.0.
- Version sync: `nonead-dsh-desktop` and `dsh-plugin-desktop-beta` move to `4.1.1` together; README, changelog and the nine-language user manual are updated in kind.

## 4.0.3 — 2026-12-30

Kernel-upgrade release after 4.0.2: DSH 0.4.0-rc.2, the AA bridge re-staged against the new kernel peers, the 12-30 bundled-plugin refresh, and a moved vendor retention window. No new UI features.

- Kernel: the runtime moves to DSH `0.4.0-rc.2` (upstream `29eacede`, 449 tarballs in `dist/npm`); all 24 desktop patches were re-based onto rc.2 and verified — three single-line minified bundles (settings-account, settings-general, sidebar) via character-level three-way merges, and the `dsh-web-frontend` patch ported across the upstream chunk rename (index-BhM5BQUM → index-B4LutSwI). `vendor/dsh-runtime/0.4.0-rc.2` lands in the tree; the retention window retires the `0.3.0-rc.4` runtime directory and patch group.
- AA bridge: `dsh-bridge-next` stays pinned to Agents Anywhere v3.0.1 (commit `ad2a9272`) and is re-staged as `2.2.0-desktop.cad2a92726e35.r376cbd87` against the `0.4.0-rc.2` kernel peers; `dsh-agent-bridge` `1.2.1` (npm latest, with the AA v3 connector) is unchanged.
- Bundled plugins (12-30 refresh): 16 plugins move to npm latest — `task-board` `0.4.43`, `agency-agents` `1.6.6`, `archive-manager` `1.12.3`, `code-review` `1.0.27`, `config-manager` `0.20.0`, `dsh-context` `0.101.3`, `cost-meter` `1.9.143`, `excel-chat` `0.48.1`, `ffmpeg` `0.7.26`, `find-plugins` `0.3.2`, `hyperframes` `0.15.5`, `mcp-connector` `0.2.137`, `prime-memory` `0.38.0`, `remotion` `0.15.0`, `session-manager` `0.8.7`, `skill-harbor` `0.9.102`; `plugin/` keeps 28 archives, all passing the rc.2 compatibility scan (engines/peers all admit `0.4.0-rc.2`; the compat table gains that runtime).
- Installer: the Windows x64 and ARM64 single-file NSIS installers are rebuilt at `4.0.3`; closing the running app before install/uninstall, the eight-language "cannot close" notices, following the Windows display language, the install-directory adoption and the app-icon.png logo behavior are unchanged.
- Version sync: `nonead-dsh-desktop` and `dsh-plugin-desktop-beta` move to `4.0.3` together; README, changelog and the nine-language user manual are updated in kind.

## 4.0.2 — 2026-12-28

A maintenance and quality release after 4.0.1: the runtime upgrades to DSH 0.4.0-rc.1, the AA bridge adapts to Agents Anywhere 3.0.1, three bundled-plugin refresh rounds land, the full-project review remediation closes out, CI and gates are hardened, and the lockfile receives a cross-platform fix. No new interface features.

- Bundled plugins: the archives of the 7 plugins from the 26-12 refresh round join the shipped set — `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; `dsh-session-manager` `0.8.4` (session and workspace management) joins the bundled plugins, for 28 archives in total under `plugin/`.
- Review remediation: the findings of four audit batches close out — vendored-retention-window cleanup (retiring the `0.3.0-rc.1` runtime archive), converged script temp-directory and existence guards, non-null assertions replaced with explicit guards, a cross-platform hash fix for the skin toolchain's `file:` dependency lock, and win-arm64 packaging gates wired into stable CI.
- Structure and gates: the `nonead-dsh-desktop` main entry is split into standalone modules with a drift-review baseline; pre-commit hooks pin tracked scripts, `core.hooksPath` wires `.githooks`, remote whitelists and hygiene checks; the `check:ci` gate chain covers bilingual docs, architecture gates, plugin archives, the vendored runtime, inspector compatibility, icons and layout.
- Lockfile: `yarn.lock` is normalized to LF repository-wide, eliminating the Windows/Linux install hash drift.
- Version sync: `nonead-dsh-desktop` and `dsh-plugin-desktop-beta` move to `4.0.2` in lockstep; README, changelog and the nine-language user manual are updated together.
- Kernel upgrade: the runtime moves to DSH `0.4.0-rc.1` (upstream `a27af8b2`, 449 tarballs in `dist/npm`) and all 24 desktop patches are rebased and verified; `vendor/dsh-runtime/0.4.0-rc.1` lands, and the retention window retires the `0.3.0-rc.3` runtime directory and patch group.
- AA bridge: `dsh-bridge-next` is rebuilt from the `_deprecated/v2` snapshot of the Agents Anywhere 3.0.1 source tree and adapted to the `0.4.0-rc.1` kernel, supporting Agents Anywhere 3.0.1 and later; `dsh-agent-bridge` `1.2.1` (npm latest, bundling the AA v3 connector) is vendored verbatim, and its peers already accept rc.1.
- Bundled plugins (27-12 refresh round): 12 plugins are bumped — `task-board` `0.4.41`, `code-review` `1.0.26`, `config-manager` `0.19.1`, `cost-meter` `1.9.131`, `prompt-rewind` `0.7.0`, `ursim` `0.4.3`, `session-manager` `0.8.5`, `mcp-connector` `0.2.136`, `hyperframes` `0.15.3`, `agency-agents` `1.6.5`, `archive-manager` `1.12.2`, `superpower` `8.2.0`; `excel-chat` `0.47.2`, `find-plugins` `0.3.1`, `prime-memory` `0.37.0` and `skill-harbor` `0.9.101` receive compatibility rewrites; 28 archives in total under `plugin/`, all passing the rc.1 compatibility scan.
- Bundled plugins (28-12 refresh round): 6 plugins move to npm latest — `dsh-better-sidebar` `0.37.0` (new built-in image pixel viewer), `dsh-config-manager` `0.19.3`, `dsh-context` `0.101.1`, `dsh-cost-meter` `1.9.136` (custom quota providers and quick model hookup), `dsh-excel-chat` `0.48.0` (new ReSheet screenshot revival), `dsh-prime-memory` `0.37.1`; all 28 archives in `plugin/` pass the rc.1 compatibility scan.

- Sidebar footer: the bottom action buttons (cost, MCP connector, session & workspace pair, market, settings) no longer overflow the window horizontally — compact entries share the first row and the session/workspace pair takes its own row side by side.
- Inspector: fixed the bundled inspector plugin card failing at boot with “globalThis.fetch is an accessor” — the fetch property is now observed through an accessor and the original descriptor is restored on stop.

## 4.0.1 — 2026-12-24

A runtime upgrade and compatibility release:

- Runtime: DSH moves to `0.4.0-alpha.1` (upstream `e018ed8b99eca2bef24dcd5299146e4e9ab002c4`) with 442 packages in the vendored runtime; dependencies, `upstream.json` and patch pins in both desktop workspaces are synchronized with the new release.
- Patches and UI: desktop patches are rebased onto `0.4.0-alpha.1`; account onboarding, hidden plugin-manager entries, directory browsing and shared primitives are adapted to the new official slots while retaining first-run setup, the bundled-plugins page and remote control.
- Plugins and components: the `plugin/` set, bundled market, desktop Beta plugin and Agents Anywhere bridge use their latest compatible versions. First-run setup continues to install all 28 bundled plugins from the Bundled plugins page.
- Verification and versions: root-workspace typecheck and all tests pass; both desktop workspaces move to `4.0.1`, with README, changelog and the eight-language user manual updated together.
- Desktop setup: the native first-run wizard in packaged builds is now rendered through the document portal, so the account onboarding extension no longer opens blank and completed setup enters the app normally.
- Bundled plugin refresh: all 28 bundled plugins in `plugin/` move to their latest compatible npm versions in two rounds this cycle — the first round (25-12) refreshed `task-board` `0.4.35`, `mcp-connector` `0.2.134`, `prompt-rewind` `0.6.11`, `archive-manager` `1.11.1`, `dsh-client-auto-continue` `0.24.2`, `dsh-context` `0.100.0`, `cost-meter` `1.9.126`, `dsh-prime-memory` `0.37.0`, `ursim` `0.4.1`; the 26-12 round refreshed `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; `plugin.manifest.json` and `plugin.integrity.json` are rebuilt. The compat patch table migrates with the new versions: the `dsh-prime-memory` key re-applies the `0.4.0-alpha.1` range on `0.37.0`, the `dsh-client-auto-continue`, `dsh-nonead-ursim`, `dsh-config-manager` and `dsh-genui` keys retire because the new versions cover the new runtime natively, and the `dsh-hyperframes` registerUpdates patch is re-applied on `0.15.1`; `scripts/patch-plugin-compat.mjs` now reconciles every archive's sha512 digest at the end, so `integrity.json` no longer goes stale after patched archives are rewritten; the new `scripts/plugin-archive-path.mjs` validates that plugin archive filenames match their plugin directories. The 26-12 round also adds the bundled plugin `dsh-session-manager` `0.8.4` (session and workspace management: group sessions by workspace, check sessions with missing titles, move, archive, delete, favorite, pin for review, set priorities, tags and notes, and switch models, reasoning effort and agent presets in bulk).
- Plugin market: the bundled market `dshmarket` upgrades to `1.88.11`; the new `dsh-market-upgrade` mechanism upgrades the official market already installed in a Profile to a version compatible with the bundled Desktop; the migration copy for asar installs is fixed, and the first-run market migration probe passes against the packaged `app.asar`.
- Review hardening: reliability fixes for the preinstall-plugins install flow, Profile defaults and patches, update-installer and update-transport; `verify:fuses` joins the x64/arm64 packaging gates.

## 3.0.9 — 2026-12-24

A runtime-upgrade and preinstalled-plugin release:

- Runtime: DSH moves to `0.3.0-rc.5` (upstream `42235f1263a2e7bd2e07617d27f498dcbb77a261`) with 444 packages in the vendored runtime; every `@deepseek-ai/dsh*` dependency in both desktop workspaces, `upstream.json`, `nonead-dsh-desktop/upstream-reference.json` and the root `resolutions` are synchronized to this version, and the bundled market `dshmarket` moves to `1.88.8`.
- Patches: all 27 desktop patches are rebased onto `@0.3.0-rc.5` and forward-checked.
- Preinstalled plugins: the repository continues to ship the 27 desktop plugins in `plugin/`, together with their manifest, integrity lock, update and compatibility-patch scripts. Every plugin is updated to its latest release and individually verified by real installation on rc.5. The app and installers continue to include these third-party plugins, and first-run setup keeps the Bundled plugins page. The optional Agents Anywhere bridge is unchanged.
- Built-in components: the bundled market `dsh-community-market` and the desktop Beta plugin `dsh-plugin-desktop-beta` are built and supplied for rc.5; the app, installers and first-run wizard provide the refreshed bundled plugins alongside the official runtime components.
- Agents Anywhere: the bridge is rebuilt for the rc.5 peers as `2.2.0-desktop.caa12e7a2c181.r3b1ce87d`; the stable and Beta desktops ship the same bridge. The bundled optional connector `@agents-anywhere/dsh-agent-bridge` stays at `1.2.1`.
- Desktop interface: the bottom-right “NodeJS diagnostics and Host CPU sampling” launcher is no longer shown, so it cannot cover content. The underlying diagnostics remain available.
- First-run setup: Desktop’s six-step Setup Wizard covers Welcome, Plugin market, Computer use, Bundled plugins, Remote control and Recovery mode, localized into Simplified Chinese, English, Japanese, Spanish, French, German, Russian and Brazilian Portuguese and following the installer language. The Bundled plugins page installs the 27 shipped plugins in place with real progress, localized per-plugin introductions and a Skip hint; Skip installs nothing and goes directly to Recovery mode. Computer use introduces the Computer Use capability built into the runtime. Finishing or skipping starts the Host, after which official account onboarding takes over. The retained Remote control, Recovery mode and eight-language behavior are unchanged.
- Windows install and uninstall: single-file NSIS installers continue to be built for both x64 and ARM64 (stable), with app-icon.png as the installer and uninstaller logo. Fresh installs default to `C:\Program Files\Nonead DSH Desktop`; existing installs keep their directory. Both setup and uninstall actively close a running Nonead DSH Desktop first. If it cannot be closed, setup and uninstall each show a localized message in eight languages instead of a hard-coded Chinese dialog. The installer follows the Windows display language by default and only prompts for a choice when it cannot determine one.
- Documentation and versions: both desktop workspaces move to 3.0.9, with synchronized README, changelog, documentation and user manual updates.

## 3.0.7 — 2026-12-22

A release focused on first-run setup, remote control and the completion page:

- First-run wizard: now a six-step flow — Welcome, Plugin market, Computer use, Bundled plugins, Remote control and Recovery mode. Every step has an illustration and clearer copy. The complete interface is localized into Chinese, English, Japanese, Spanish, French, German, Russian and Portuguese and follows the installer language; long translations no longer overlap Continue and Back.
- Remote control: a dedicated wizard page. Fresh Profiles leave the optional `@agents-anywhere/dsh-agent-bridge` plugin (which contains the AA 3.0 connector) disabled by default. Turning on its switch in the wizard, or later on the official Plugins page, enables it as an ordinary optional plugin and requires Agents Anywhere 3.0.1 or later; turning the switch off disables it too. Profiles that had enabled the legacy `@agents-anywhere/dsh-bridge-next` migrate to the new bridge with enabled state preserved; other existing Profiles are not force-enabled. Desktop settings still has no separate remote-control section.
- Bundled plugins: the installer now carries 27 plugins. Added `dsh-genui` 0.3.6, `dsh-hyperframes` 0.15.0 and `dsh-skill-harbor` 0.9.101; removed `@michengai/dsh-skills-manager`; updated the task board, agency agents, engineering skills, configuration manager, context insight, MCP connector and tiered memory plugins. The Bundled plugins page installs them in place with real progress and localized per-plugin descriptions. Skip installs nothing and goes straight to Recovery mode; the hint beside it tells users who prefer to choose plugins themselves to click Skip and use the Plugin market.
- Completion page and desktop settings: finishing or skipping setup shows the redesigned “Desktop setup complete” page. It keeps the Visit NONEAD, Start exploring and DeepSeek API key guidance, and adds a two-tab carousel below for Collaboration flow and Tips. Flow advances every 8 seconds and Tips every 10 seconds; hover pauses it, tabs and pause/play are manual, and reduced-motion mode disables autoplay and animation. Desktop settings uses more consistent rounded cards and controls and fixes the repeated transition when switching languages.
- Installers and docs: Windows x64 and ARM64 installers were rebuilt as 3.0.7 on DSH `0.3.0-rc.4`. The installer language continues to propagate into the desktop UI. Startup now clears old front-end caches and sends no-cache responses so upgrades do not keep the previous interface. READMEs, user manuals, the user guide and release notes in all nine languages were updated for this release.

## 3.0.5 — 2026-12-18

A kernel follow-up release, bringing the desktop shell and bundled components to rc.4:

- Runtime: DSH moves to `0.3.0-rc.4` (upstream `22a53e17f6b4c38096bfa655da76c46f2f9887b3`) with 444 packages in the vendored runtime; every `@deepseek-ai/dsh*` dependency in both desktop workspaces, `upstream-reference.json` and the root resolutions follow that version.
- Patches: all 26 desktop patches are rebased onto `@0.3.0-rc.4` and forward-checked.
- Bundled plugins: five preinstalled plugins are updated to their latest releases (`dsh-client-auto-continue` 0.24.1, `linxin666-dsh-client-ui-task-board` 0.4.31, `michengai-dsh-agency-agents` 1.6.0, `michengai-dsh-archive-manager` 1.10.3, `michengai-dsh-code-review` 1.0.23); all 25 plugins in `plugin/` pass rc.4 compatibility validation.
- Agents Anywhere: the bridge is rebuilt for the rc.4 peers as `2.2.0-desktop.caa12e7a2c181.rc8cd0f3c`; the stable desktop ships the same bridge.
- Installers: NSIS x64/arm64 stable installers are rebuilt; the installer/uninstaller still closes running desktop processes, keeps its eight-language UI and message strings, preserves the existing install directory on upgrade, and retains the logo.

## 3.0.3 — 2026-12-17

A kernel follow-up release that moves the desktop shell and bundled components to rc.3:

- Runtime: DSH moves to `0.3.0-rc.3` (upstream `181d6850adc0aee018af2e4d66def7f42f23e3be`) with 444 packages in the vendored runtime; every `@deepseek-ai/dsh*` dependency in both desktop workspaces, `upstream-reference.json` and the root resolutions follow that version.
- Toolchain: `@deepseek-ai/cordis` moves to 4.2.1 and `@deepseek-ai/schemastery` to 3.20.1, while the cordis plugin family (`-loader`, `-include`, `-group`, `-timer`) moves to 1.2.1 / 1.3.1; their tarballs still come from `vendor/cordis/` with per-package integrity checks.
- Patches: all 26 desktop patches are rebased onto `@0.3.0-rc.3` and forward-checked; 25 replay from the script and 1 is ported by hand against the new artifacts (the plugin manager's `renderComponents` argument and rc.3's new slot declarations).
- Bundled market: `dshmarket` moves to 1.88.3; the desktop patch carries over and passes.
- Bundled plugins: all 25 preinstalled plugins in `plugin/` (including the URSim simulation plugin) are refreshed to their latest release and validated against `0.3.0-rc.3`.
- Wizard defaults: completing the first-run setup wizard sets the sidebar layout to Icons in Settings → Cost → Display and enables 13 experimental plugins by default: Voice Input, Custom Plugin Index, Automatic Permission Review, Change Requests and Worktrees, Connectors, Developer Tools, Timeline, Persistent Terminal, Chain-of-thought Translation, Titles Updated with Conversation, DSH Badge Skill, Read-only Office Preview, and Session Auto-resume.
- Setup wizard: the Preinstalled plugins page returns between Computer Use and Recovery (six steps). It installs every bundled plugin on that page with progress and localized per-plugin introductions; Skip advances to Recovery without installing. The plugin-market heading has new wording. The account completion page's secondary button now reads “Start exploring”.
- Agents Anywhere: the bridge is rebuilt for the rc.3 peers as `2.2.0-desktop.caa12e7a2c181.r943e2da9`; the stable desktop ships the same bridge; the remote-control popup drops the "Join beta group" and "Star on GitHub" buttons and gets a refreshed look.
- Agents Anywhere (follow-up): the desktop also bundles the optional `@agents-anywhere/dsh-agent-bridge` 1.2.1; legacy bridge profiles get the new bridge attached automatically on load; completing onboarding silently writes the default-enabled configuration for `dshmarket` and `ui-cua`.
- Fixes: fixes the blank plugin page and adds a client-alias regression check; fixes the unpacked Computer Use helper configuration in the installer; packaged builds exclude Claude Agent SDK platform binaries and declare the MCP SDK peer dependencies.
- Computer Use: CUA now ships entirely inside the rc.3 kernel (added by web-app's `cua.patch.yml`). The desktop no longer injects `@deepseek-ai/dsh-cua-bundle` or stores `computerUseEnabled`, and cleans the old profile entries on load; the Computer Use page in the setup wizard is introductory only, with no switch.
- Plugin market and first-run wizard: the desktop market toggle is removed; the wizard's plugin-market page only introduces `dshmarket` and offers no enable/skip buttons; "Access NONEAD" opens the matching `open-source[_xx].html` page for each of the 8 UI languages; all wizard copy is localised in 8 languages.
- Desktop settings: the page title becomes "Nonead DSH Desktop settings", and the remote-control switch moves to the Desktop settings page.
- Installer: closes running instances by process name (32-bit detection now sees 64-bit Electron processes), fixes the uninstaller branch that skipped closing because the uninstaller is named `Un.exe`, and removes the unexpanded `%USERNAME%` filter from the `taskkill` fallback; the 4 "cannot close the app" keys ship in all 8 languages (unprefixed key falls back to English); language selection matches Windows primary language IDs, is inherited by the UAC inner instance and uninstaller, and only prompts when unresolved (silent install/uninstall falls back to English).

## 3.0.2 — 2026-12-14

A major kernel follow-up release; the desktop shell and bundled components move to rc.1:

- Runtime: DSH moves to `0.3.0-rc.1` (upstream `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`) with 445 packages in the vendored runtime; every `@deepseek-ai/dsh*` dependency in both desktop workspaces, `upstream-reference.json` and the root resolutions follow that version.
- Toolchain: `@deepseek-ai/cordis` moves to 4.2.0 and `@deepseek-ai/schemastery` to 3.20.0, while the cordis plugin family (`-loader`, `-include`, `-group`, `-timer`) settles on the stable 1.2.0 / 1.3.0 releases; their tarballs come from `vendor/cordis/` with per-package integrity checks, so the alpha selectors are gone.
- Patches: all 25 desktop patches are rebased onto `@0.3.0-rc.1` and forward-checked; 23 replay from the script and 2 are ported by hand against the new artifacts (the always-visible wide-table scrollbar rules and the inspector chunk re-attachment).
- Bundled market: `dshmarket` moves to 1.88.1 and its patch restores the call site that hands the host-provided market version to the update check, so both empty and market-less profiles still see market updates.
- Agents Anywhere: the bridge is rebuilt for the rc.1 peers as `2.2.0-desktop.caa12e7a2c181.r0c34cb43`.
- Computer Use: the desktop no longer ships a CUA driver of its own and instead toggles the kernel bundle (`@deepseek-ai/dsh-cua-bundle`, which picks `dsh-cua-windows` on Windows and `dsh-cua-macos` on macOS); the shell only adds or removes that entry in `dsh.profile.bundles`, and the user's own `cordis.patch.yml` is never part of the decision.

## 2.3.8 — 2026-12-06

A kernel follow-up release; the desktop shell and bundled components move to the new kernel:

- Runtime: DSH is upgraded to `0.2.3-alpha.4` with the upstream pin moved to `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`; the vendored runtime now carries 436 packages (16 added, 0 retired), and every `@deepseek-ai/dsh*` dependency of both desktop workspaces, `upstream-reference.json` and the root resolutions follow the new pin.
- Build: the 25 desktop customization patches are rebased onto `@0.2.3-alpha.4`, each passing a forward-application check against the official artifacts; `sync-vendored-runtime --write` verified all 436 packages on both the stable and beta channels. The plugin list's hide and overview slots, and the directory picker's "Choose with Windows" button, are replayed against the new kernel's slots and `labels` API.
- Toolchain: `@deepseek-ai/cordis` moves to 4.2.0-alpha.3, `@deepseek-ai/schemastery` to 3.20.0-alpha.3 and `@deepseek-ai/cordis-plugin-loader`/`-include`/`-group` to 1.2.0-alpha.3, matching the ranges the kernel declares together with `cosmokit` 1.10.0-alpha.3. This also removes the duplicate alpha.2 and alpha.3 copies of the same package that produced two `Context` types in `node_modules` and failed the pre-packaging type check. The cordis family ships as tarballs in `vendor/cordis/`, each download integrity-checked.
- Bundled components: `dshmarket` moves to 1.86.1 with the desktop patch migrated to the new manifest context (15 hunks across 4 files) and `market:check` passing; the AA phone remote-control bridge is rebuilt for alpha.4 peers as `2.2.0-desktop.caa12e7a2c181.r19879698`.
- Kernel surface: the bundle set gains `dsh-remote-config`, `dsh-session-store`, `dsh-session-data`, `dsh-session-data-persisted`, `dsh-session-auto-resume`, `dsh-tool-environment`, `dsh-fs-env`, `dsh-util-bwrap`, `dsh-util-file-operations`, `dsh-client-ui-react`, `dsh-client-ui-environment`, `dsh-client-ui-im-connector`, `dsh-im-connector`, `dsh-im-connector-lark`, `dsh-im-connector-qq`, `dsh-im-telegram-store`, 16 packages in total.
- Installer: the Windows x64 and arm64 NSIS single-file installers are rebuilt against the new runtime; the eight-language UI, following the Windows display language, closing running programs before install and uninstall, and reusing the existing install directory on upgrade all keep their previous behavior.
- Fixed: agent presets failed with `agent-preset/invalid` in new sessions after installation. The runtime closure carried two byte-identical copies of the same package (`@deepseek-ai/dsh-agent-preset` hoisted to `node_modules/@deepseek-ai/` and nested under `@deepseek-ai/dsh/node_modules/@deepseek-ai/`), the preset’s skills filesystem resolved to the copy inside the archive, and the archive view answers `stat` with plain numbers, so the guard rejected it. The packaging closure now deduplicates by content digest (a nested copy identical to the hoisted one reuses the latter), and archive views mirror in-archive paths to the physical files under `app.asar.unpacked`; the packaged file list drops from 47,487 to 36,905 entries and the installer shrinks accordingly.

## 2.3.6 — 2026-11-30

A kernel-follow release that moves the desktop shells and bundled components onto the new runtime:

- Runtime: DSH raised to `0.2.3-alpha.3`, upstream pin moved to `841f76d3c51966375ebed9b25512ebce4ac02079`, and the vendored runtime re-packed as 420 packages (25 added, 3 retired); every `@deepseek-ai/dsh*` dependency in both desktop workspaces is pinned to that version.
- Build: all 24 desktop patches rebase line by line onto `@0.2.3-alpha.3` and pass forward apply plus reverse verification; client bundles keep multi-line output.
- Toolchain: `@deepseek-ai/cordis` 4.2.0-alpha.2, `@deepseek-ai/schemastery` 3.20.0-alpha.2 and `cosmokit` 1.10.0-alpha.2 follow the peer ranges the kernel declares, and `dsh-community-fabric` adopts the same `>=24.22.3` engine floor.
- Bundled components: `dshmarket` raised to 1.85.1 with its desktop patch migrated to the new inventory context (an update check no longer changes identity when the host fills proxy or region preferences), and the AA phone-remote bridge is rebuilt for the alpha.3 peers as `2.2.0-desktop.caa12e7a2c181.ra5308528`.
- Kernel surface: the shells now carry the new IM, document-tool, read-aloud and text-to-speech, SSH-environment, shared-texture and native/PTC tool-registry packages, drop the retired `dsh-tool-executor-*` and `dsh-tool-office`, and the desktop host process answers the new shared-texture IPC request with an explicit unavailable error instead of failing.
- Installers: the Windows x64 and arm64 single-file NSIS installers are rebuilt on the new runtime, keeping the eight-language UI, the Windows-display-language default, closing a running app before install and uninstall, and reusing the existing install directory on upgrade.
- Fix: a desktop Host start that passes 60 s no longer fails into Recovery on that fact alone. The watchdog now decides by whether the process is still talking: a start that keeps reporting progress may continue (hard ceiling 300 s), and 60 s is only recorded as a slow start (`host.start.slow`); past that mark, 90 s of complete silence counts as stuck, while a child that exits or reports an error still fails immediately.
- Fix: when a window comes back from sleep or a long idle with only its frame painted, the shell now detects the dead painting surface and repaints it in place; only if that leaves the client area empty does it reload once, and a still-blank document is reported so Recovery can take over.
- Fix: the desktop Host's platform-login watcher treats a missing `attempt` as absent on the new kernel, so it no longer stops with `TypeError` while reading `phase`.
- **Setup** The bundled-plugins install page is removed: the wizard is back to five steps (Welcome, Plugin market, Remote control, Computer Use, Recovery), and finishing it no longer installs plugins from the installer or reports partial failures.
- **Installer** The `plugin/` directory and its preinstall path (the manifest the wizard read, install progress reporting, three-platform `extraResources`) are gone, so installers carry no plugin copies; install plugins from the market instead.
- **Maintenance** The `plugins:update`, `build-plugin-manifest`, `check-plugin-updates` and `plugin-pins` scripts are removed, `check:layout` no longer validates a plugin manifest, and the tracked `plugin/*.tgz` files leave the repository.

- **Onboarding** The setup wizard portals to the document body again and carries the `data-desktop-onboarding-surface` marker, so it stays visible while `#root` is hidden and a first install no longer shows only a dark empty window.
- **First frame** The main window paints its `#0f1115` backdrop as soon as it is created and shows the branded boot page (NONEAD DEEPSEEK HARNESS + progress bar) while loading, so it is never blank.
- **Reporting** The bootstrap script registers `error` / `unhandledrejection` first and reports to the main process through the desktop bridge before the app mounts, opening the recovery assistant instead of failing silently.
- **Diagnostics** A 120-second boot deadline, per-second `boot-trace` samples and all bootstrap console output now go to the log; a hidden `#root` with no visible wizard records `onboarding-surface-hidden` and self-heals once.
- Fixes: a missing or damaged interface now shows a dark failure page with a reinstall hint instead of the system's white page; Windows 10 disables GPU compositing and the window keeps painting while occluded, which together with the dark first frame removes the startup flash; the splash copy follows the interface language.

## 2.3.4 — 2026-11-26

A kernel-follow release that moves the desktop shells and bundled components onto the new runtime:

- Runtime: DSH raised to `0.2.3-alpha.2`, upstream pin moved to `4b399c39a6d1479cd84ca591b4d7c88e24d38a96`, and the vendored runtime re-packed as 398 packages; every `@deepseek-ai/dsh*` dependency in both desktop workspaces is pinned to that version.
- Build: client bundles now stay multi-line (upstream whitespace minification is disabled), so all 24 desktop patches rebase line by line onto `@0.2.3-alpha.2` and pass both forward apply and reverse verification.
- Toolchain: the Node.js requirement is raised to `>=24.22.3` (the kernel declared floor), and `@deepseek-ai/cordis` 4.2.0-alpha.1 / `@deepseek-ai/schemastery` 3.20.0-alpha.1 are aligned with the peer ranges the kernel declares.
- Bundled components: `dshmarket` raised to 1.84.1 (its desktop patch replays cleanly), and the AA phone-remote bridge is rebuilt for the alpha.2 peers as `r7d47d227`.
- Installers: the Windows x64 and arm64 single-file NSIS installers are rebuilt on the new runtime, keeping the 2.3.2 behaviour for installer languages, closing a running app, and reusing the existing install directory on upgrade.

## 2.3.2 — 2026-11-24

A release that carries a substantial runtime upgrade:

- Runtime: DSH is raised to `0.2.3-alpha.1`, the upstream pin moves to `d98f5d68519215da48f3002da2cb9c9d2068d81d`, and the vendored runtime is repacked as 398 packages. Every `@deepseek-ai/dsh*` dependency in both desktop workspaces is pinned to that version, and the cordis family follows upstream's `next` line (`@deepseek-ai/cordis` 4.2.0-alpha.1, loader/group/include 1.2.0-alpha.1, timer 1.3.0-alpha.1).
- Desktop customisation: all 24 build-output patches are rebased to `@0.2.3-alpha.1` and re-verified one by one. A new `dsh-host-authentication-token` patch exports the process-scoped launch token to the desktop shell; the `dsh-host-open-in-app` patch site is now upstream's own fix, so that patch is gone.
- Desktop shell: the shell adopts the new kernel's IPC credential handoff — the Host announces `starting` with its run identity first, the parent delivers the session secret over IPC, and browser links still come from the tokenised URL derived from `webserver/entry-url`. HTTP authorisation now uses kernel-declared route policies, while the desktop browser gate keeps its 403 wording.
- Bundled market: `dshmarket` goes from 1.73.21 to 1.80.1, with the desktop patch rebased onto the new build; the bundled market registers its settings page through `settings.section`.
- Compatibility: the bundled AA bridge is rebuilt against `0.2.3-alpha.1` peers from the same upstream commit (`2.2.0-desktop.caa12e7a2c181.r46c6025b`), and the shells pick up the newly split kernel packages (`dsh-deepseek-auth`, `dsh-client-config`, `dsh-client-script-realm`, `dsh-cua-mcp`, `dsh-timeline`, `dsh-computer-use`, `dsh-tool-executor-ptc`, `dsh-host-authentication-desktop`).
- Gates: typecheck, both test suites (94 desktop files / 758 tests, 173 beta files / 1881 tests), the builds, `verify:host`, `verify:desktop-runtime`, `verify:frontend`, `verify:safe-cleanup` and `check:vendored-runtime` all pass.
- Windows installer: the NSIS installer now carries an 8-language UI that follows the Windows display language (Simplified Chinese, English, Japanese, Spanish, French, German, Russian, Brazilian Portuguese) and only shows the picker when the language cannot be determined. Setup and the uninstaller shut a running app down first, and the "cannot close" prompts are localised instead of the hardcoded Chinese dialogs. An upgrade keeps the existing installation directory, a first install still lands in `C:\Program Files\Nonead DSH Desktop`, and the installer icon is derived from `app-icon.png`.
- Version: the product goes from 2.2.15 to **2.3.2** (both desktop workspaces move together).

## 2.2.15 — 2026-11-19

A release focused on the runtime and bundled dependencies:

- Runtime: DSH is raised to `0.2.2-rc.5`, the upstream pin moves to `9c2670d3bce5275e0d1610272958121af87787bb`, and the vendored runtime is repacked as 375 packages. Every `@deepseek-ai/dsh*` dependency in both desktop workspaces is pinned to that version.
- Desktop customisation: all 24 build-output patches are rebased to `@0.2.2-rc.5`. rc.5 left the patch sites untouched, so each patch was re-verified against the new artifacts and regenerated directly; the `dsh-client-ui-workspace` typings still carry only the inserted line for the toast contract.
- Bundled market: `dshmarket` goes from 1.73.19 to 1.73.21. 1.73.21 consolidates update checks into `createUpdateNotificationMonitor`, so the desktop patch's `hostProvidedNpmVersions` injection moves to the monitor's single `checkUpdates` call and the cache key folds in the injected versions.
- Compatibility: the bundled AA bridge is rebuilt from upstream v2.2.0 commit `aa12e7a` with `0.2.2-rc.5` peers (`2.2.0-desktop.caa12e7a2c181.r97f2390e`); the connector patch applies to the new artifacts unchanged.
- Gates: typecheck, both test suites (94 files / 747 cases), the build, `check:layout` and `check:ci` all pass.
- Version: product 2.2.13 → **2.2.15** (both desktop workspaces in sync).

## 2.2.13 — 2026-11-14

A kernel and packaging follow-up release:

- Runtime: DSH raised to `0.2.2-rc.3`, the upstream pin moved to `38a6a5c965aa99ab525161efb7cc5cf1fe62fced`, and the vendored runtime was repacked as 375 packages. The optional package `@deepseek-ai/dsh-deepseek-chat-import` added upstream is now declared at its exact version in the installation manifest.
- Desktop customisation: all 24 build-output patches were rebased to `@0.2.2-rc.3`. Upstream only changed packaging metadata near the patch sites: the `dsh-web-frontend` entry asset was renamed by the build (`index-ghOpC9uV.js` → `index-Ciz7DZxv.js`), and the `dsh-client-ui-workspace` typings gained one inserted line for the new toast contract.
- Linux packaging: AppImage / deb / rpm dual-architecture builds are restored, and the `meshcall` router native binaries now sit outside `app.asar`, so the afterPack audit no longer fails with "native code is packed".
- Bundled market: `dshmarket` raised from 1.73.17 to 1.73.19; the self-update patch applies unchanged.
- Windows packaging: the fuses check no longer reads the CPU out of `win-arm64-unpacked`. The Windows release ships one x64 runtime payload, so inferring from the directory name asked an arm64 installer to declare an arm64 runtime it never contained; the arm64 installer passes the full verification again.
- Compatibility: the bundled AA bridge is rebuilt from upstream v2.2.0 commit `aa12e7a` (relicensed to Apache-2.0 upstream) with `0.2.2-rc.3` peers; `upstream-reference.json` keeps 35 entries after re-verification.
- Version: product 2.2.11 → **2.2.13** (both desktop workspaces in lockstep).
## 2.2.11 — 2026-11-12

A runtime-follow-up release:

- Runtime: DSH raised to `0.2.2-rc.2`, the upstream pin moved to `ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c`, and the vendored runtime was repacked from the new source (374 packages). `scripts/disable-client-minify.mjs` now turns off the whitespace minifier added upstream, so build output stays multi-line and the desktop patches remain line-addressable.
- Desktop customisation: all 24 build-output patches were rebased to `@0.2.2-rc.2`. Upstream split the CLI into a launcher plus a hashed implementation file, folded Agent Team into the core composition (`dsh-agent-team` and `dsh-client-ui-agent-team`; `dsh-experimental-agent-team-profile` is retired) and removed `plugins.bundle.hidden` from the slot contract; patches, typings and the `verify:host` assertions were rewritten against the new shape.
- Bundled market: `dshmarket` raised from 1.73.10 to 1.73.17, with the self-update patch rebased onto the new `releaseSources` channel; the market pins `zod` to 4.6.6 to match the kernel types.
- Compatibility: the bundled AA bridge (`@agents-anywhere/dsh-bridge-next`) is rebuilt from upstream commit `e8f0cb9` with `0.2.2-rc.2` peers, so it needs no version exemption any more; the exact-version exemption in `compatibility.json` is kept only as a fallback for older bridges. `dsh-skill-office` configuration is reduced to `assetRoot` and `pythonEnvironment`.
- Gates: `verify:closure` now declares 3 missing first-party peers (terminal controller, Office Kit, session projection cache); `upstream-reference.json` kept 35 entries and dropped 4 files removed upstream.
- Version: product 2.2.8 → **2.2.11** (both desktop workspaces in lockstep).

## 2.2.8 — 2026-11-04

A runtime-follow-up release; no user-facing behavior changed:

- Runtime: DSH raised to `0.2.2-rc.1`, the upstream pin moved to `66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db`, and the vendored runtime was repacked from the new source (373 packages); the 39 copied upstream file hashes in `upstream-reference.json` were re-verified and are unchanged.
- Bundled market: `dshmarket` raised from 1.73.9 to 1.73.10, with the desktop self-update patch rebased onto the new code shape.
- Desktop customisation: the 24 build-output patches were renamed to `@0.2.2-rc.1` and re-applied; their code is identical to 2.2.7 because this upstream change only bumped version numbers and left the build output otherwise unchanged.
- Version: product 2.2.7 → **2.2.8** (both desktop workspaces in lockstep).

## 2.2.7 — 2026-11-03

A release centred on following the upstream runtime:

- Runtime: DSH raised to `0.2.2-alpha.3`, the upstream pin moved to `05b1cae8db6e674c5685101494d4eec24652424a`, and the vendored runtime was repacked from the new source (373 packages); the 39 copied upstream file hashes in `upstream-reference.json` were re-verified and are unchanged.
- Bundled market: `dshmarket` raised from 1.73.1 to 1.73.9.
- Desktop customisation: all 24 build-output patches regenerated for `0.2.2-alpha.3`; the conversation title row, the settings desktop icon and the boot wordmark (`NONEAD DEEPSEEK`) were rewritten against the new code shape.
- Version: product 2.2.6 → **2.2.7** (both desktop workspaces in lockstep).

## 2.2.6 — 2026-11-02

A maintenance release focused on stability and gate strength; the feature set is unchanged.

- Long-running sessions: lifecycle evidence validated `monotonicMs` against a 24-hour ceiling, so a Desktop left open for more than a day stopped writing every event (including the host-exit evidence); the recorder now uses the host-uptime bound while single startup durations keep their limit.
- Launcher: entry-point detection is canonicalized with `realpath` plus a Windows case-insensitive fallback, so `dsh-plugin-desktop-beta` no longer exits silently when npm/pnpm installs it as a global bin symlink.
- Resource release: an unconfirmed host exit no longer skips releasing native bindings and the RPC listener, and a boot failure keeps its original cause.
- Security: log and diagnostic masking now covers base64 and JWT credentials that used to pass through in clear text; private-file reads open the inode they validated (TOCTOU), and the data-directory nesting guard no longer lets a `..cache` child escape it.
- Data safety: the desktop data operation lock verifies the record inode and reports a vanished record as the existing `busy` error; factory reset recreates the empty data directory before clearing external preferences, so a failure cannot leave the installation without one.
- Update check: non-200 responses release their body explicitly instead of leaving the connection to the garbage collector.
- Settings: the LAN confirmation dialog gains initial focus, Escape handling, Tab cycling and focus restoration.
- Plugin market: the provider page safety maximum is aligned with the published schema (200), so a schema-valid `defaultLimit: 150` source is no longer permanently unusable.
- Gates: a new release-pin check verifies the provenance record (commit, repository and the 39 upstream file hashes against the actual upstream bytes), eight-language README/CHANGELOG version parity, and third-party notice consistency (`verify:notices:check` now runs in check/CI and in all five packaging entries); the notices file is regenerated (DSH `0.2.1-rc.2` → `0.2.2-alpha.2`, market 1.73.1) and the Blue Oak license is accepted.
- Version: the product moves from 2.2.3 to **2.2.6** in both desktop workspaces.

## 2.2.3 — 2026-10-29

The desktop shell is localized into eight languages (Simplified Chinese, English, Japanese, Spanish, French, German, Russian, Brazilian Portuguese):

- Shell copy: Spanish, French, German, Russian and Brazilian Portuguese dictionaries are added, 209 entries each alongside the existing languages; native dialogs, the permissions panel, Computer Use, the settings page, plugin controls and the terminal mode label all resolve through `desktopText`, and the native menus and stored interface language follow the same eight-language set.
- Settings page: settings dictionaries in six languages (125 entries each) cover the plugin market, remote control, window, browser and local-network, and notification sections instead of falling back to English.
- Interpolated copy: eleven dialogs (Profile removal and switching, plugin enable/disable/uninstall, data directory and update state) now look up `{name}` templates and substitute the value, so they no longer fall back to English in six languages.
- Renderer: recovery feedback copy moved out of the module that imports Node built-ins, so the native-ui build no longer reports `node:fs`/`node:path`/`node:crypto` externalization warnings.
- Boundary: the recovery assistant and Profile selector live in the shared `dsh-plugin-desktop-beta` workspace and remain Chinese/English only.
- Version: the product moves from 2.2.2 to **2.2.3** in both desktop workspaces.
- Docs: README and CHANGELOG are now published in Japanese, Spanish, French, German, Russian and Brazilian Portuguese as well; the bilingual gate now accepts multi-language records (at least two documents per record).


## 2.2.2 — 2026-10-28

The runtime moves across to DSH `0.2.2-alpha.2` and the market to 1.73.1:

- Runtime upgrade: the beta channel jumps from dsh `0.2.1-rc.3` to **`0.2.2-alpha.2`** (submodule pin `1f81c047` → `f3803c96`, upstream "release(dsh): 0.2.2-alpha.2") — the runtime is repacked and re-vendored (370 packages, up from 344), and all 24 version patches are rebased. Seven packages needed semantic re-anchoring because their packed output changed: the bundle file names in `dsh`, `dsh-sandbox-windows-acl` and `dsh-web-frontend` carry new hashes; `dsh-client-ui-plugin-manager` was refactored upstream to derive `available` from `listed` but never defines it (this patch restores the desktop slots and supplies that definition); `dsh-client-ui-settings-account` moved its onboarding back icon into a module variable; `dsh-client-ui-directory-picker-browse` grew to nine locale dictionaries; `dsh-client-ui-primitives` switched wide tables to a hover-only scrollbar, which this patch turns back into an always-visible thin bar. The rc.3 runtime snapshot and patches stay as history.
- Dependency surface: `@deepseek-ai/cordis` moves to 4.0.6-alpha.1, `schemastery` to 3.18.6-alpha.1 and three cordis plugin packages each move one minor alpha, or the upstream 0.2.2-alpha.2 peer checks fail; `nonead-dsh-desktop` is aligned with the beta channel by hand because it belongs to the stable line and is outside the auto-synced workspace list.
- Market: `dshmarket` 1.70.1 → **1.73.1**, with the desktop patch (self-update entry, host-provided versions, trial-run baseline diff) rebased onto 1.73.1; upstream moved the update cache to `recheckAt` semantics, so the `checkUpdates` hunk is rewritten against the new shape.
- Agents Anywhere bridge: rebuilt for the new peer ranges (artifact `rd9c47cbc`, pin unchanged at `39b82d4`), connector patch untouched.
- Version: the product moves from 2.1.18 to **2.2.2** in both desktop workspaces.

## 2.1.18 — 2026-10-24

Upstream runtime upgrade, an Agents Anywhere source build and an experimental Windows ARM64 build (includes the 2.1.17 audit fix batch):

- Upstream runtime upgrade: the beta channel moved from dsh `0.2.1-rc.2` to **`0.2.1-rc.3`** (submodule pin `687f282e` → `1f81c047`): 24 versioned patches were rebased onto rc.3, `vendor/dsh-runtime/0.2.1-rc.3/` was vendored anew (344 packages), and the root manifests, both desktop workspaces and the Agents Anywhere bridge peer ranges follow; the superseded rc.2 runtime snapshot and patches are no longer tracked.
- Agents Anywhere bridge: now **built from source** (`39b82d4`, previously a reused artifact) with the connector patch rebased onto the new artifact — health reporting no longer blocks notification publishing, the `NO_PROXY` bare-IPv6 rewrite and the runtime-ready report are kept, and the answer-provider change superseded by upstream's `interactionPeer(connection)` refactor is dropped; Python files in the artifact are normalized to LF so the patch applies reproducibly.
- Windows ARM64 (experimental): a new `DSH_PACKAGE_ARCH=arm64` build path ships a native arm64 main process while the bundled Python / Node / Office runtimes reuse the x64 payload under Windows emulation; cross-architecture packaging skips the smokes that can only run on the host, the x64 build and its checks are unaffected, and this artifact is not yet wired into the download links or the update channel.
- Settings update card: the service-failure message now reads "Nonead-DSH-Desktop updates are temporarily unavailable. Try again later." instead of naming the retired Next product; the download progress bar moved between the "Downloading update x%" label and the release notes.

## 2.1.17 — 2026-10-24

Audit fix batch (26 fixes, itemized below):

- Recovery assistant: when the automatic diagnostics export and a user action refreshed the same document concurrently, the first navigation failed with `ERR_ABORTED`; on the non-action path that failure could be escalated by fail-loud into a full application exit. Refreshes are now serialized, a navigation aborted by window destruction is treated as a normal end, and action-path failures are only logged as diagnostics.
- Checkpoint reads and degradation: manifest and backup files are opened and then re-checked by inode (`O_NOFOLLOW` + `fstat`), so a path swapped between `lstat` and the read is no longer trusted; a damaged slot no longer fails the whole snapshot list — it is marked unreadable, stays visible but not restorable in the recovery page, and rotation reuses it as the next overwrite target.
- Settings writes: `settings.yaml` and a Profile's `pnpm-workspace.yaml` are published through a temporary file plus rename, so an interrupted write leaves either the old or the new content instead of half a YAML that loses every setting on the next start.
- Updates: response bodies are released on the size-limit and decode-failure paths; macOS arms the install handoff before the native stage starts, so quitting no longer deletes the package the local feed is still serving; choosing Quit in a recovery window the user opened is no longer reported as a startup failure (success code), while startup failures stay non-zero.
- Plugin and state stores: plugin state reads re-check the inode; stale data-lock reclamation tolerates a concurrent `ENOENT`; the damaged-state guard now checks the file it actually protects; runtime staging trees left by a crash are swept before the next publish.
- Stable shell: the tray-initiated update check dialog is owned by the main window, so it can no longer be buried and lose the answer; the Computer Use switch treats `cancelled` like `failed`; browser guest teardown is bounded (force after 1.5 s, then a 0.5 s grace), the lease is released first, and `browserRelease` no longer hangs forever.
- Community market and skin: an interrupted pagination request no longer leaves "load more" stuck in loading; the market overlay returns focus when it closes; the injected style declares `data-plugin`, so a later-loaded plugin can no longer claim it and delete it on unload; the package-name grammar matches the Host.
- Gates and CI: `upstream-command-windows` installs dependencies before `check:layout`; change classification disables rename detection so a source file renamed into a documentation path cannot skip the product gates; the inspector compatibility test anchors on the repository root.
- Packaging: the Stable shell's `verify:safe-cleanup` now points the Electron child's `TEMP` at a writable workspace directory (Electron 44 on this host is refused directory creation under `%TEMP%`), so the preflight no longer aborts before the installer is produced.

## 2.1.16 — 2026-10-22

Security hardening and gate fixes (the result of a full audit):

- CI now runs change classification and the documentation/market gates from the **pull request base side**, so the code under review can no longer weaken its own classifier to skip every product gate.
- Electron fuses tightened: both shells close the `NODE_OPTIONS` / `--inspect` injection surface; the Stable shell (`asar: true`) now loads only from `app.asar`, while the Beta channel keeps that bit off because it ships a physical directory (`asar: false`). `runAsNode` has to stay on — on Windows the Host, the CLI and the pnpm shims all launch the Electron binary with `ELECTRON_RUN_AS_NODE`. Both `verify-fuses` scripts now derive the expected value from the real layout and assert the whole set, so loosening it fails; Stable previously called `verifyElectronExecutableFuses(path, undefined, false)`, which never checked the archive bit at all.
- The renderer credential no longer travels in the Host child environment; it is injected once over a private pipe at startup, so same-user processes cannot read it from process environment or a crash dump and impersonate the renderer.
- The web access gate now **fails closed** when the credential is missing (it used to fail open); browser-class requests are no longer silently allowed.
- `dsh-desktop://` deep links are dispatched through an action allowlist; unknown actions are dropped with a single log line.
- Secret masking for diagnostics and logs now covers base64url shapes, so the renderer credential can no longer be exported.
- The directory picker route shares the loopback same-origin check used by the settings route instead of trusting a client-supplied `Origin`.

Packaging and release:

- The Stable shell `asarUnpack` contract was re-proved against app-builder-lib 26.15.7: matches are resolved against the **packaging project path**, so the three patterns must keep the `.desktop-build/payload/` prefix from `files[].from` to hit (`scripts/node-bin`, `assets` and `build` are indeed unpacked beside `app.asar`). The patterns stay as they are; a new test derives the expected prefix from `files[].from` and asserts it, failing if either side drifts — this coupling had no assertion covering it before.
- CI gained Stable-shell packaging coverage, and `verify-layout` now enforces version parity: both workspaces' `version` must match the newest `CHANGELOG` heading.
- CI no longer rewrites `dsh-plugin-desktop-beta/package.json` in place to skip AA smoke; an explicit `check:ci` script replaces that mutation, so CI and local runs match.

Repository hygiene and supply chain:

- Every third-party Action used by CI is pinned to a commit SHA (`actions/checkout`, `actions/setup-node`, `actions/cache`), with the tag kept only as a trailing comment for readability, so a moved upstream tag cannot silently change what the gates run.
- The change classifier no longer treats every file under `docs/` as documentation: non-document extensions inside `docs/` (`.js`/`.mjs`/`.json`/`.ts` and friends) now trigger the product gates, with only real documentation formats and `docs/schemas/*.schema.json` exempt.
- Six unreferenced historical tgz files (~1.7 MB) were removed from `vendor/agents-anywhere/`, keeping only the pinned one; that directory's README no longer teaches the removed `DSH_AA_SOURCE_REF=pinned` path and instead pins through `provenance.pinnedCommit`.
- The `nonead-dsh-desktop/README.md` and `README.zh.md` files no longer hard-code the product version (they said `2.1.3`); they point at `package.json`'s `version` and the newest root `CHANGELOG` entry instead.
- Docs now state that the Linux x64 AppImage and deb are built by the Beta channel only and that the stable channel ships a runnable directory on Linux; the first real check of the fuses and `onlyLoadAppFromAsar` is the CI `desktop-windows-stable` job (`package:dir:stable`), since locally only unit tests cover them.

### 2026-10-23 supplement (same version number, included in later builds)

Packaging chain:

- Fixed three Windows packaging gates that had drifted from the product's actual behaviour: junctions created by pnpm inside a Profile could not be removed recursively; `verify:host` never passed the renderer credential (32 base64url bytes, and it has to be the same one the Host received); and that script impersonated the renderer with a fixed string, which the fail-closed Web gate rejects.
- `dsh-plugin-desktop-beta` now declares `@deepseek-ai/dsh-plugin-manager` (a required peer of `dsh-plugin-market`), restoring the 318-node runtime closure.

## 2.1.15 — 2026-10-22

The version jumps from `2.1.13` straight to `2.1.15`; there is no separate `2.1.14` release commit in the history.

Runtime and dependencies:

- The DSH runtime stays on **`0.2.1-rc.2`** and `channels.beta.commit` in `upstream.json` is still `687f282e`; the Agents Anywhere bridge is still `39b82d4`.
- The plugin market `dshmarket` is bumped to `1.66.45` and the desktop patch is rebased onto it.
- The brand patch moved from `.yarn/patches/dsh-web-frontend-nonead-wordmark.patch` to `patches/dsh-web-frontend@0.2.1-rc.2.patch`, joining the other runtime patches.
- The AA connector httpx patch grew to cover the new connection path.

Updates and recovery:

- The update card can show **release notes** supplied by the version response; the Beta channel's tray menu and native dialogs also offer a "view full release notes" entry (tray labels and notification bodies are truncated by platform rules), while the stable channel's native update dialog still carries fixed copy only.
- **Skip this version** is new: the decision is persisted, so the unattended scheduled check no longer re-offers a skipped release.
- A failed install can be retried, and recovery can roll back to **any saved snapshot**, not just the latest.
- Launching the native installer now starts **before** the quit sequence, so quitting cannot take the installer down with it.
- Windows installer signing and publisher verification were introduced and then **fully reverted** in `c5896ac`; Windows installers still compare only `ProductName` / `ProductVersion` from the PE version resource.

Desktop shell:

- Window position and size are remembered; restore happens only while the window still overlaps a mounted display, so unplugging a monitor cannot put it offscreen.
- Strict layered `.env` support fills in missing variables for the Host child process without overriding the existing environment.
- `dsh-desktop://` deep links are supported (for example `dsh-desktop://settings/general`).
- A launch-at-login switch reads the effective OS state.
- Profile configuration read-modify-write cycles now run under a single writer lock, so the shell and the Host's profile manager cannot silently drop each other's updates.
- Single-instance and disposable cleanup retry budgets are fixed at three; unhandled renderer failures surface in the notice area.
- The guest browser's `.env` and runtime environment are passed through correctly.

Market and skin:

- The market previews **non-image media** and can **install a plugin by name**.
- Skipping the plugin market during onboarding is remembered, and reopening the wizard keeps the stored market setting.
- The skin's hero headline swap is scoped to the hero subtree and no longer touches other copy.

Fixes:

- The AA interaction stream keeps a live peer, and the DSH runtime stays usable while history syncs.
- Cross-platform assertions were repaired and the market bundle now ships with the package.
- CI runs the product gates when a runtime JSON Schema changes.
- The release flow derives the shipped version from the manifests.

## 2.1.13 — 2026-10-21

Runtime and dependencies:

- The DSH runtime moved from `0.2.1-alpha.5` to **`0.2.1-rc.2`**: every `@deepseek-ai/dsh*` dependency is pinned exactly to that version, `vendor/dsh-runtime/0.2.1-rc.2/` ships with the installer, and the old `alpha.5` runtime directory is gone. `upstream.json` records `channels.beta.commit` = `687f282e`.
- The plugin market `dshmarket` is bumped to `1.66.44`.
- The Agents Anywhere bridge is bumped to `2.1.0-desktop` (upstream `39b82d4`) with the `agents-anywhere-connector-httpx` patch.

Interface and experience:

- The boot screen now shows the NONEAD / DEEPSEEK HARNESS wordmark.
- The onboarding completion page now guides users to enter an API key and offers a NONEAD entry point.
- Onboarding enables the plugin market and Computer Use by default (effective from 2.1.12).

Stability:

- The AA bridge **drops events** when its queue is full instead of crashing.
- Fixed the PTC assertions broken by the rc.2 upstream refactor.
- CI now triggers on `main` instead of `master`.
- Removed the root `AGENTS.md`, `CLAUDE.md`, `PRIVACY*`, `CONTRIBUTING*` and `CODE_OF_CONDUCT*` files; repository rules now live only in `README.md` and `docs/`.

## 2.1.12 — 2026-10-19

- Onboarding enables the plugin market (`dsh-market`) and Computer Use by default, so new installations have both from the first launch.

## 2.1.11 — 2026-10-18

- Both desktop workspaces unified at `2.1.11`, with tests and documentation synchronized.
- Root manifests and documentation synchronized to DSH `0.2.1-rc.2` (after passing through `0.2.1-rc.1`).
- `aa:prepare-release` can now use a local source tree instead of a GitHub pack, which helps offline or bandwidth-constrained releases.

## 2.1.6 — 2026-10-17

- Added a compatibility patch for Profile plugins, fixing profile plugin loading under newer runtimes.
- Update download endpoints moved to `nonead.com`; the README gained Linux AppImage installation and run instructions.

## 2.0.8 — 2026-10-11

- All three channels unified at `2.0.8`, with refreshed icon assets, `dshmarket` and release documentation.
- The upstream runtime had already moved to `0.2.0-rc.2`.

## Known issues

- In-app update on Linux only checks the version and never downloads an installer; upgrade by downloading a fresh AppImage.
- Windows installers are not cryptographically verified yet: the download path supports a server `installerSha256`, but the version endpoint does not publish it, so only `ProductName` and `ProductVersion` from the PE version resource are compared.
- An uninitialised `deepseek-harness` submodule makes `corepack yarn check:layout` fail; normal builds, typecheck and tests are unaffected.

