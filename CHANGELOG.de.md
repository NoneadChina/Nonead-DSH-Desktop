<p align="center">
  <strong>Nonead DSH Desktop · Änderungsprotokoll</strong><br>
  <sub><a href="CHANGELOG.md">中文</a> · <a href="CHANGELOG.en.md">English</a> · <a href="CHANGELOG.ja.md">日本語</a> · <a href="CHANGELOG.es.md">Español</a> · <a href="CHANGELOG.fr.md">Français</a> · Deutsch · <a href="CHANGELOG.ru.md">Русский</a> · <a href="CHANGELOG.pt.md">Português</a></sub>
</p>

# Änderungsprotokoll

Diese Datei dokumentiert die für Nutzer sichtbaren Änderungen an Nonead DSH Desktop. Jede Version hebt die Versionsnummer in beiden Desktop-Workspaces (`nonead-dsh-desktop` und `dsh-plugin-desktop-beta`) gemeinsam an; die Versionsnummer erscheint außerdem in den Dateinamen der Installationspakete, in der Antwort des Update-Endpunkts und im Mapping der direkten Download-URLs, und alle drei müssen übereinstimmen.

Konventionen für die Pflege:

- Jede Veröffentlichung ergänzt einen Eintrag je Sprache (`CHANGELOG.md`, `CHANGELOG.en.md` sowie die Versionen ja/es/fr/de/ru/pt) und aktualisiert die in `CHANGELOG.i18n.yaml` hinterlegten Git-Blob-Hashes; andernfalls schlägt `corepack yarn check:bilingual-docs` fehl.
- Einträge halten ausschließlich Änderungen fest, die Nutzer wahrnehmen können, sowie Grenzänderungen, die Maintainer kennen müssen; reine Refactorings erhalten keinen eigenen Eintrag.
- Die frühere Historie findet sich in den Git-Tags (`v1.7.3`, `v2.0.7`, `v2.0.8`, `v2.1.3`, `v2.1.4`, `v2.1.5`, `v2.3.8`) und in der Commit-Historie.

## 4.1.2 — 2027-01-02

Kernel-Upgrade-Release nach 4.1.1: Der Kernel wechselt auf DSH 0.4.1-alpha.2, alle 24 Desktop-Patches werden re-based, die Cordis-Familie geht auf alpha.3 und passt sich den Desktop-Shell-APIs an, die AA-Brücke wird gegen die neuen Kernel-Peers re-staged und das mitgelieferte Plugin dsh-cost-meter wird aktualisiert; das Vendor-Beibehaltungsfenster verschiebt sich. Keine weiteren neuen UI-Funktionen.

- Kernel: Das Runtime wechselt auf DSH `0.4.1-alpha.2` (Upstream `361c7c02`, 453 Tarballs im official profile — ein Paket mehr als alpha.1, nämlich das neue Datei-Lock-Paket `dsh-file-lock`, das die Sitzungspersistenz jetzt für Datei-Locks einsetzt); `upstream.json` pinnt beide Kanäle synchronous neu; `vendor/dsh-runtime/0.4.1-alpha.2` landet im Baum, die Root-`resolutions` und alle `@deepseek-ai/dsh*`-Abhängigkeitsfamilien in beiden Desktop-Workspaces werden damit umgeschrieben.
- Patch-Re-Base: Alle 24 Desktop-Patches wurden auf `0.4.1-alpha.2` portiert und bestehen die Anwendungsprüfung einzeln — 16 sauber portiert; fünf einzeilige minifizierte Bundles (plugin-manager, primitives, settings-account, settings-general, sidebar) über Zeichen-Drei-Wege-Merges portiert, wobei settings-account sowohl die Desktop-`DSH_CLIENT_VERSION`-Überlagerung als auch die Onboarding-Slot-Registrierung behält; `dsh-app-boot` und `dsh-hmr` über Drei-Wege-Merges portiert (die Nonead-Semantik der unmount root inclusion und des public-loader-embedding-Monitorings koexistiert mit dem Upstream-shutting-down-Marker); `dsh-web-frontend` über die Upstream-Asset-Renames remappt (das Boot-Wordmark „NONEAD DEEPSEEK HARNESS" wird in den neuen Chunk geschrieben).
- Beibehaltungsfenster: Das `0.4.0-alpha.1`-Runtime-Verzeichnis und seine Patch-Gruppe werden retired; `0.4.0-rc.2`, `0.4.0-rc.1` und `0.4.1-alpha.1` bleiben als N=3-Historienfenster erhalten.
- Cordis-Familien-Upgrade: `cordis` `4.3.1-alpha.3`, cordis-plugin-group/include/loader `1.3.1-alpha.3`, cordis-plugin-timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3`, `cosmokit` `1.11.1-alpha.3` — die Root-`resolutions` erhalten 14 neue Schlüssel, die Peer-/Dev-Ketten beider Shells und des Markts werden synchronisiert; die Desktop-Shells passen sich den Upstream-API-Änderungen an (`ctx.on()` gibt jetzt `Disposable<void>` zurück, `reflect.get()` nimmt einen einzelnen Parameter), das `desktop-office`-Plugin erklärt `inject: ['tools']` zur Behebung der Loader-Planung (damit verschachtelte `ctx.use` nicht auf einen pending Fiber wartet), und die betroffenen Tests werden mit aktualisiert; alle beta-Prüfungen (typecheck + vitest mit 1876 Tests) bestehen.
- AA-Brücke: `dsh-bridge-next` bleibt auf Agents Anywhere v3.0.1 gepinnt (Commit `ad2a9272`) und wird gegen die `0.4.1-alpha.2`-Kernel-Peers als `2.2.0-desktop.cad2a92726e35.rc4268111` re-staged; `dsh-agent-bridge` `1.2.1` unverändert; `aa:check` besteht.
- Mitgelieferte Plugins: `dsh-cost-meter` `1.9.152` → `1.9.156`, Manifest und integrity werden damit neu gebaut; die übrigen 20 werden von `plugins:check-updates` als npm latest bestätigt (das gepinnte `dsh-ppt-master` `6.1.0` bleibt unverändert); `THIRD_PARTY_NOTICES.md` wird gegen den neuen Abhängigkeitsgraphen neu erzeugt.
- Provenienz: `nonead-dsh-desktop/upstream-reference.json` wird auf die Baseline `361c7c02` / `0.4.1-alpha.2` aktualisiert.
- Versionssync: `nonead-dsh-desktop` und `dsh-plugin-desktop-beta` wechseln gemeinsam auf `4.1.2`; README, Changelog und das neunsprachige Benutzerhandbuch entsprechend aktualisiert.

## 4.1.1 — 2027-01-01

Kernel-Upgrade-Release nach 4.0.3: Der Kernel wechselt auf DSH 0.4.1-alpha.1, alle 24 Desktop-Patches werden re-based, die mitgelieferten Plugins auf 21 re-basiert werden und die Standard-Aktivierungen von Assistent und Profilen landen (Sitzungssuche, Chatmodus, Klassischer Modus), die AA-Brücke wird gegen die neuen Kernel-Peers re-staged und das Vendor-Beibehaltungsfenster verschiebt sich; die App-Updates-Karte erhält das stille Vorherladen. Keine weiteren neuen UI-Funktionen.

- Kernel: Das Runtime wechselt auf DSH `0.4.1-alpha.1` (Upstream `c66d0951`, 452 Tarballs im official profile — drei Pakete mehr als rc.2, weil die Shell-Executor-Hierarchie als `dsh-shell-local` herausgelöst wurde); `upstream.json` pinnt beide Kanäle synchronous neu; `vendor/dsh-runtime/0.4.1-alpha.1` landet im Baum, die Root-`resolutions` und alle `@deepseek-ai/dsh*`-Abhängigkeitsfamilien in beiden Desktop-Workspaces werden damit umgeschrieben. Der Harness-Quellbaum wurde Datei für Datei gegen Git-Blob-SHAs geprüft (27228 Dateien, 0 fehlend, 0 abweichend), 11 verwaiste Dateien aus älteren Batches entfernt und ein clean rebuild behob die falschen Inkremental-Compile-Fehler durch alte rc.2-Build-Artefakte.
- Patch-Re-Base: Alle 24 Desktop-Patches wurden auf `0.4.1-alpha.1` portiert und bestehen die Anwendungsprüfung einzeln — 16 sauber portiert; `dsh-web-frontend` und `dsh` über die Upstream-Chunk-Renames portiert (index-B4LutSwI → index-v44a7eEM, neue bin/profile-boot-Chunk-Namen); fünf einzeilige minifizierte Bundles (plugin-manager, primitives, settings-account, settings-general, sidebar) über verengte und chunk-geteilte Zeichen-Drei-Wege-Merges portiert, wobei settings-account sowohl die Upstream-Versionsänderung als auch die Desktop-`DSH_CLIENT_VERSION`-Überlagerung und die Onboarding-Slot-Registrierung behält; util-file-operations: zwei Hunks sauber angewandt, die Hunks an der Publish-Aufrufstelle wurden von einer Upstream-Umstrukturierung absorbiert und die restliche BigInt-Mode-Stelle mit dem `modeBits`-Äquivalent geschlossen.
- Beibehaltungsfenster: Das `0.3.0-rc.5`-Runtime-Verzeichnis und seine 27 Patches werden retired; `0.4.0-rc.2`, `0.4.0-rc.1` und `0.4.0-alpha.1` bleiben als N=3-Historienfenster erhalten.
- Desktop-Workspace-Anpassung: Beide Workspaces ergänzen die Peer-Abhängigkeit `@deepseek-ai/dsh-shell-local` (nach der Executor-Hierarchie-Separation für die `SandboxPwshExecutor`-Basisklassen-Kette nötig); die 36 Provenienz-Digeste in `nonead-dsh-desktop/upstream-reference.json` werden gegen den neuen Baum neu berechnet; die Referenzversion in PLAN.md wird mitgezogen.
- Mitgelieferte Plugins (auf 21 re-basiert): der 12-31-Refresh hob zuerst 4 Plugins auf npm latest — `task-board` `0.4.45`, `agency-agents` `1.6.7`, `archive-manager` `1.12.4`, `client-auto-continue` `0.24.3`; der Commit `0d19c8bd` entfernte danach 8 mitgelieferte Plugins — `dsh-client-auto-continue`, `dsh-excel-chat`, `dsh-find-plugins`, `dsh-github-skills`, `dsh-prime-memory`, `dsh-skill-harbor`, `@linxin666/dsh-client-ui-git-graph`, `@linxin666/dsh-client-ui-task-board` — womit `plugin/` auf 20 Archive sinkt; der letzte Durchgang aktualisierte 5 weitere — `dsh-genui` `0.3.7` ersetzt durch `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — und fügte `@furongjun1999/dsh-memory` `0.12.1` (Lingshu-Kognitionsgraph) hinzu, insgesamt 21; `dsh-ppt-master` bleibt auf dem lokal gepflegten `6.1.0` gepinnt; die Kompatibilitäts-Runtime-Tabelle gewinnt `0.4.1-alpha.1`, Manifest und integrity werden damit neu gebaut.
- Mitgelieferter Markt: `dshmarket` `1.88.11` → `1.89.4` (synchron in beiden Desktop-Workspaces); der Patch `.yarn/patches/dshmarket-desktop.patch` wird re-basiert und `THIRD_PARTY_NOTICES.md` mitgezogen; die `ajv`-Abhängigkeit von `dsh-community-market` geht von `^8.20.0` auf `^8.21.0`.
- Standard-Aktivierungen von Assistent und Profilen: Der Abschluss des Ersteinrichtungs-Assistenten hängt `@deepseek-ai/dsh-experimental-session-search` an die Experiment-Bundle-Liste (`ONBOARDING_EXPERIMENTAL_BUNDLES`, jetzt 14 Einträge) und schreibt es in die Profil-Bundles — das Plugin „Sitzungssuche“ ist in der Gruppe „Experimentell“ auf der Plugins-Seite standardmäßig aktiv, die Abhängigkeit ist bereits im `0.4.1-alpha.1`-Kernel enthalten; neue Profile aktivieren außerdem standardmäßig Chatmodus (Zeile `ui-agent-preset`, Modul `@deepseek-ai/dsh-client-ui-agent-preset`) und Klassischer Modus (Zeile `agent-preset-registry`, Modul `@deepseek-ai/dsh-agent-preset-registry`) über User-Patch-Zeilen-Overrides — derselbe Mechanismus wie der vorhandene Computersteuerung-Standard.
- AA-Brücke: `dsh-bridge-next` bleibt auf Agents Anywhere v3.0.1 gepinnt (Commit `ad2a9272`) und wird gegen die `0.4.1-alpha.1`-Kernel-Peers als `2.2.0-desktop.cad2a92726e35.reee905de` re-staged; `dsh-agent-bridge` `1.2.1` unverändert.
- Stilles Vorherladen von App-Updates: In Einstellungen → Desktop-Einstellungen → App-Updates beginnt der Installer, sobald IRGEND eine Prüfung (Start, die Hintergrundprüfung alle 6 Stunden, das Tray oder eine manuelle) eine neue Version findet, automatisch still herunterzuladen — ein Klick auf „Update herunterladen“ vorher ist nicht nötig; Downloads unterstützen die Server-Fortsetzung (Range/206): Ein unterbrochener Download — auch nach Beenden und Neustarten der App — setzt an der erhaltenen Teildatei fort statt von vorn; nach dem geprüften Download bleibt die Karte bei „Installieren und neu starten“ stehen, bis der Nutzer klickt. Versionsüberspringen, Release-Hinweise und der erneute Versuch nach einer fehlgeschlagenen Installation bleiben wie bisher.
- Node-Runtime: die primäre Runtime geht von `24.22.3` auf `24.24.0` — die Runtime-SHA-Sechs-Plattformen (Harness-Lock, Packaging-Gate, CI-Matrix, `setup-dsh`-Action), die engines beider Shells und alle gebündelten Runtimes werden gemeinsam neu gepackt und neu verifiziert.
- Umbruch der Sidebar-Fußzeile: die Fußzeilen-Aktionsreihe (Kosten, Sitzungen und Workspaces, Archiviert, MCP-Konnektoren, Markt, Einstellungen) bricht mit `flex-wrap` um statt horizontal zu scrollen — auf einer schmalen Sidebar stapeln sich die Einträge auf mehrere Zeilen und bleiben direkt klickbar; behebt außerdem den Fatal-Fehler beim Dev-Start durch doppelte Registrierung des Office-Skill-Anbieters; die Fußzeile erhält außerdem einen Leerzeilen-Guard — der äußere Margin des Launchers wird auf null gesetzt und leere Kostenzeilen werden eingeklappt, sodass in der Sidebar keine Leerzeile mehr steht.
- Fix der falschen Update-Meldung: das Upgrade 4.0.2→4.0.3 verglich die viersegmentige ProductVersion (z. B. `4.0.3.0`) mit der dreisegmentigen Version und meldete fälschlich „Update unvollständig, bitte erneut versuchen"; der Vergleich kürzt jetzt und prüft Signatur und SHA neu, damit das stille Herunterladen und Installieren vollständig durchläuft.
- Prüfung der Desktop-Einstellungen: jede Funktion von Einstellungen → Desktop-Einstellungen (Browseröffnung, LAN HTTPS, Fenstermodus und -material, Titelleisten-Aktionen, Version/Neustart, Entwicklerwerkzeuge, Slot-Registrierung) gegen Implementierungen und die 27+10 Specs verifiziert, plus ein Live-CDP-Rundgang; null Code-Fixes.
- Cordis-Migration: 49 veraltete `ctx.plugin(`-Aufrufe in beiden Shells wandern zu `ctx.use` (cordis `4.3.1-alpha.1`); Fiber-Lifecycle und die `ctx.serial()/bail()`-Verträge verifiziert, native Module (node-pty, better-sqlite3, cua-Helper) auf Node 24.24.0 rebestätigt.
- Versionssync: `nonead-dsh-desktop` und `dsh-plugin-desktop-beta` wechseln gemeinsam auf `4.1.1`; README, Changelog und das neunsprachige Benutzerhandbuch entsprechend aktualisiert.

## 4.0.3 — 2026-12-30

Kernel-Upgrade-Release nach 4.0.2: DSH 0.4.0-rc.2, die AA-Brücke gegen die neuen Kernel-Peers re-staged, der Plugin-Refresh vom 12-30 und ein verschobenes Vendor-Beibehaltungsfenster. Keine neuen UI-Funktionen.

- Kernel: Das Runtime wechselt auf DSH `0.4.0-rc.2` (Upstream `29eacede`, 449 Tarballs in `dist/npm`); alle 24 Desktop-Patches auf rc.2 re-based und verifiziert — drei einzeilige minifizierte Bundles (settings-account, settings-general, sidebar) per Zeichen-Drei-Wege-Merges, der `dsh-web-frontend`-Patch nach dem Upstream-Chunk-Rename (index-BhM5BQUM → index-B4LutSwI) portiert. `vendor/dsh-runtime/0.4.0-rc.2` landet im Baum; das Beibehaltungsfenster retired das `0.3.0-rc.4`-Runtime-Verzeichnis und die Patch-Gruppe.
- AA-Brücke: `dsh-bridge-next` bleibt auf Agents Anywhere v3.0.1 gepinnt (Commit `ad2a9272`) und wird als `2.2.0-desktop.cad2a92726e35.r376cbd87` gegen die `0.4.0-rc.2`-Kernel-Peers re-staged; `dsh-agent-bridge` `1.2.1` (npm latest, mit dem AA-v3-Connector) unverändert.
- Mitgelieferte Plugins (Refresh 12-30): 16 Plugins auf npm latest — `task-board` `0.4.43`, `agency-agents` `1.6.6`, `archive-manager` `1.12.3`, `code-review` `1.0.27`, `config-manager` `0.20.0`, `dsh-context` `0.101.3`, `cost-meter` `1.9.143`, `excel-chat` `0.48.1`, `ffmpeg` `0.7.26`, `find-plugins` `0.3.2`, `hyperframes` `0.15.5`, `mcp-connector` `0.2.137`, `prime-memory` `0.38.0`, `remotion` `0.15.0`, `session-manager` `0.8.7`, `skill-harbor` `0.9.102`; `plugin/` behält 28 Archive, alle bestehen den rc.2-Kompatibilitätsscan (engines/peers admitted `0.4.0-rc.2`; die Kompatibilitätstabelle gewinnt dieses Runtime).
- Installer: Die Windows-x64- und ARM64-Single-File-NSIS-Installer werden auf `4.0.3` neu gebaut; das Schließen der laufenden App vor Installation/Deinstallation, die achtsprachigen Hinweise, das Folgen der Windows-Anzeigesprache, die Verzeichnisübernahme und das app-icon.png-Logo unverändert.
- Versionssync: `nonead-dsh-desktop` und `dsh-plugin-desktop-beta` wechseln gemeinsam auf `4.0.3`; README, Changelog und das neunsprachige Benutzerhandbuch entsprechend aktualisiert.

## 4.0.2 — 2026-12-28

Ein Wartungs- und Qualitätsrelease nach 4.0.1: die Laufzeit aktualisiert auf DSH 0.4.0-rc.1, die AA-Brücke an Agents Anywhere 3.0.1 angepasst, drei Aktualisierungsrunden der mitgelieferten Plugins gelandet, die Review-Nachbesserung des gesamten Projekts abgeschlossen, CI und Gates gehärtet, und die Lockdatei erhält einen Cross-Platform-Fix. Keine neuen Oberflächen-Funktionen.

- Mitgelieferte Plugins: Die Archivdateien der 7 Plugins aus der Aktualisierungsrunde vom 26-12 gehen in den mitgelieferten Satz über — `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; `dsh-session-manager` `0.8.4` (Sitzungs- und Workspace-Verwaltung) ergänzt die mitgelieferten Plugins, insgesamt 28 Archive unter `plugin/`.
- Review-Nachbesserung: Die Befunde von vier Audit-Blöcken sind abgeschlossen — Bereinigung des Vendor-Aufbewahrungsfensters (Außerbetriebnahme des `0.3.0-rc.1`-Runtime-Archivs), Konvergenz der Temp-Verzeichnis- und Existenz-Guards in den Skripten, Nicht-null-Aussagen ersetzt durch explizite Guards, Cross-Platform-Hash-Fix für den `file:`-Abhängigkeits-Lock der Skin-Toolchain sowie win-arm64-Packaging-Gates, die an die stable CI angebunden sind.
- Struktur und Gates: Der Haupteinstiegspunkt von `nonead-dsh-desktop` wird in eigenständige Module aufgeteilt und mit einer Drift-Review-Baseline versehen; Pre-Commit-Hooks fixieren verfolgte Skripte, `core.hooksPath` verdrahtet `.githooks`, Remote-Whitelists und Hygiene-Prüfungen; die `check:ci`-Gate-Kette deckt zweisprachige Dokumentation, Architektur-Gates, Plugin-Archive, die Vendor-Runtime, Inspector-Kompatibilität, Icons und Layout ab.
- Lockdatei: `yarn.lock` repositoryweit auf LF normalisiert, womit die Windows/Linux-Installations-Hash-Drift entfällt.
- Versions-Sync: `nonead-dsh-desktop` und `dsh-plugin-desktop-beta` wechseln synchron auf `4.0.2`; README, Änderungsprotokoll und das Benutzerhandbuch in neun Sprachen werden mit aktualisiert.
- Kernel-Upgrade: die Laufzeit geht auf DSH `0.4.0-rc.1` (Upstream `a27af8b2`, 449 Tarballs in `dist/npm`) über, und alle 24 Desktop-Patches werden rebasiert und verifiziert; `vendor/dsh-runtime/0.4.0-rc.1` landet, und das Aufbewahrungsfenster zieht das Runtime-Verzeichnis und die Patch-Gruppe von `0.3.0-rc.3` zurück.
- AA-Brücke: `dsh-bridge-next` wird aus dem `_deprecated/v2`-Snapshot des Agents-Anywhere-3.0.1-Quellbaums neu aufgebaut und an den `0.4.0-rc.1`-Kern angepasst (Unterstützung ab Agents Anywhere 3.0.1); `dsh-agent-bridge` `1.2.1` (npm-aktuellste, mit AA-v3-Connector) wird wortgetreu vendort, und seine Peers akzeptieren bereits rc.1.
- Mitgelieferte Plugins (Aktualisierungsrunde 27-12): 12 Plugins werden angehoben — `task-board` `0.4.41`, `code-review` `1.0.26`, `config-manager` `0.19.1`, `cost-meter` `1.9.131`, `prompt-rewind` `0.7.0`, `ursim` `0.4.3`, `session-manager` `0.8.5`, `mcp-connector` `0.2.136`, `hyperframes` `0.15.3`, `agency-agents` `1.6.5`, `archive-manager` `1.12.2`, `superpower` `8.2.0`; `excel-chat` `0.47.2`, `find-plugins` `0.3.1`, `prime-memory` `0.37.0` und `skill-harbor` `0.9.101` erhalten Kompatibilitäts-Umschreibungen; insgesamt 28 Archive unter `plugin/`, alle bestehen den rc.1-Kompatibilitätsscan.
- Mitgelieferte Plugins (Aktualisierungsrunde 28-12): 6 Plugins auf die npm-Neuestversion gehoben — `dsh-better-sidebar` `0.37.0` (neuer integrierter Bild-Pixel-Viewer), `dsh-config-manager` `0.19.3`, `dsh-context` `0.101.1`, `dsh-cost-meter` `1.9.136` (benutzerdefinierte Kontingent-Anbieter und schnelle Modell-Anbindung), `dsh-excel-chat` `0.48.0` (neue ReSheet-Tabellenwiederherstellung aus Screenshots), `dsh-prime-memory` `0.37.1`; alle 28 Archive in `plugin/` bestehen den rc.1-Kompatibilitätsscan.

- Seitenleisten-Footer: die unteren Aktionsbuttons (Kosten, MCP-Konnektor, Sitzungs- und Workspace-Paar, Markt, Einstellungen) laufen nicht mehr seitlich über das Fenster hinaus — kompakte Einträge teilen die erste Zeile, das Sitzungs-/Workspace-Paar belegt eine eigene Zeile nebeneinander.
- Inspector: die mitgelieferte Inspector-Plugin-Karte meldet beim Start nicht mehr „globalThis.fetch is an accessor“ — die fetch-Eigenschaft wird jetzt über einen Accessor beobachtet und beim Stop der ursprüngliche Deskriptor wiederhergestellt.

## 4.0.1 — 2026-12-24

Diese Version widmet sich dem Laufzeit-Upgrade und der Anpassung an den neuen Kern:

- Laufzeit: DSH wechselt auf `0.4.0-alpha.1` (Upstream `e018ed8b99eca2bef24dcd5299146e4e9ab002c4`) mit 442 Paketen in der mitgelieferten Laufzeit; Abhängigkeiten, `upstream.json` und Patch-Fixierungen beider Desktop-Workspaces werden auf den neuen Stand gebracht.
- Patches und Oberfläche: Die Desktop-Patches werden auf `0.4.0-alpha.1` rebasiert; Kontoeinstieg, ausgeblendete Einträge des Plugin-Managers, Verzeichnisnavigation und gemeinsame Primitiven werden an die neuen offiziellen Slots angepasst. Ersteinrichtung, Seite der mitgelieferten Plugins und Fernsteuerung bleiben erhalten.
- Plugins und Komponenten: Die Plugins in `plugin/`, der mitgelieferte Markt, das Desktop-Beta-Plugin und die Agents-Anywhere-Brücke verwenden ihre neuesten kompatiblen Versionen. Die Ersteinrichtung installiert weiterhin alle 28 mitgelieferten Plugins auf der zugehörigen Seite.
- Prüfung und Versionen: Typprüfung und alle Tests des Root-Workspace bestehen; beide Desktop-Workspaces wechseln auf `4.0.1`, README, Änderungsprotokoll und das Benutzerhandbuch in acht Sprachen werden aktualisiert.
- Desktop-Einrichtung: Der native Erststart-Assistent in paketierten Builds wird jetzt über das Dokument-Portal gerendert; die Konto-Onboarding-Erweiterung öffnet keinen leeren Bildschirm mehr und nach Abschluss der Einrichtung gelangt man normal in die Anwendung.
- Aktualisierung mitgelieferter Plugins: Alle 28 mitgelieferten Plugins in `plugin/` wechseln in zwei Runden dieses Zyklus auf ihre neuesten kompatiblen npm-Versionen — die erste Runde (25-12) aktualisierte `task-board` `0.4.35`, `mcp-connector` `0.2.134`, `prompt-rewind` `0.6.11`, `archive-manager` `1.11.1`, `dsh-client-auto-continue` `0.24.2`, `dsh-context` `0.100.0`, `cost-meter` `1.9.126`, `dsh-prime-memory` `0.37.0`, `ursim` `0.4.1`; die Runde vom 26-12 aktualisierte `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; `plugin.manifest.json` und `plugin.integrity.json` werden neu aufgebaut. Die Compat-Patch-Tabelle migriert mit den neuen Versionen: Der Schlüssel `dsh-prime-memory` wendet den Patch für den Bereich `0.4.0-alpha.1` auf `0.37.0` erneut an, die Schlüssel `dsh-client-auto-continue`, `dsh-nonead-ursim`, `dsh-config-manager` und `dsh-genui` entfallen, da die neuen Versionen die neue Laufzeit nativ abdecken, und der registerUpdates-Patch von `dsh-hyperframes` wird auf `0.15.1` erneut angewendet; `scripts/patch-plugin-compat.mjs` stimmt am Ende jeden sha512-Digest aller Archive mit den Dateien ab, sodass `integrity.json` nach dem Neubauen gepatchter Archive nicht mehr veraltet; das neue `scripts/plugin-archive-path.mjs` prüft, ob Plugin-Archivnamen zu ihren Plugin-Verzeichnissen passen. Die Runde vom 26-12 fügt außerdem das Plugin `dsh-session-manager` `0.8.4` hinzu (Sitzungs- und Workspace-Verwaltung: Sitzungen nach Workspace gruppieren, Sitzungen ohne Titel prüfen, verschieben, archivieren, löschen, favorisieren, später ansehen, Priorität, Tags und Notizen setzen sowie Modelle, Denkstufe und Agent-Presets stapelweise wechseln).
- Plugin-Marktplatz: Der mitgelieferte Markt `dshmarket` steigt auf `1.88.11`; der neue Mechanismus `dsh-market-upgrade` aktualisiert den im Profile bereits installierten offiziellen Markt auf eine mit dem mitgelieferten Desktop kompatible Version; die Migrationskopie bei asar-Installationen ist behoben und der Erststart-Migrations-Probe besteht gegen das gepackte `app.asar`.
- Review-Härtung: Zuverlässigkeitskorrekturen für den preinstall-plugins-Installationsablauf, Profile-Defaults und -Patches sowie update-installer und update-transport; `verify:fuses` gehört zu den x64/arm64-Packaging-Gates.

## 3.0.9 — 2026-12-24

Eine Veröffentlichung mit Laufzeit-Upgrade und aktualisierten vorinstallierten Plugins:

- Laufzeit: DSH wechselt auf `0.3.0-rc.5` (Upstream `42235f1263a2e7bd2e07617d27f498dcbb77a261`) mit 444 Paketen in der mitgelieferten Laufzeit. Alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Arbeitsbereiche, `upstream.json`, `nonead-dsh-desktop/upstream-reference.json` und die `resolutions` im Wurzelverzeichnis sind auf diese Version abgeglichen; der mitgelieferte Markt `dshmarket` steigt auf `1.88.8`.
- Patches: Alle 27 Desktop-Patches werden auf `@0.3.0-rc.5` rebasiert und vorwärts geprüft.
- Vorinstallierte Plugins: Das Repository liefert weiterhin die 27 Desktop-Plugins in `plugin/` samt Manifest, Integritätssperre sowie Skripten für Aktualisierung und Kompatibilitätspatches. Alle Plugins werden auf ihre neueste Version aktualisiert und einzeln durch eine echte Installation unter rc.5 geprüft. App und Installer enthalten diese Drittanbieter-Plugins weiterhin, und die Ersteinrichtung behält die Seite „Mitgelieferte Plugins“. Die optionale Agents-Anywhere-Brücke bleibt unverändert.
- Integrierte Komponenten: Der mitgelieferte Markt `dsh-community-market` und das Desktop-Beta-Plugin `dsh-plugin-desktop-beta` werden für rc.5 gebaut und bereitgestellt; App, Installer und Assistent bieten die aktualisierten mitgelieferten Plugins neben den offiziellen Laufzeitkomponenten an.
- Agents Anywhere: Die Brücke wird für die rc.5-Peers als `2.2.0-desktop.caa12e7a2c181.r3b1ce87d` neu gebaut; die stabile und die Beta-Desktop-Version liefern dieselbe Brücke mit. Der mitgelieferte optionale Konnektor `@agents-anywhere/dsh-agent-bridge` bleibt bei `1.2.1`.
- Desktop-Oberfläche: Die Schaltfläche „NodeJS-Diagnose und Host-CPU-Sampling“ unten rechts wird nicht mehr angezeigt und kann keine Inhalte mehr verdecken. Die zugrunde liegenden Diagnosefunktionen bleiben erhalten.
- Ersteinrichtung: Der sechsstufige Desktop-Assistent umfasst Willkommen, Plugin-Markt, Computersteuerung, Mitgelieferte Plugins, Fernsteuerung und Wiederherstellung. Er ist in vereinfachtem Chinesisch, Englisch, Japanisch, Spanisch, Französisch, Deutsch, Russisch und brasilianischem Portugiesisch lokalisiert und folgt der Installersprache. Die Seite „Mitgelieferte Plugins“ installiert die 27 mitgelieferten Plugins mit echtem Fortschritt, lokalisierten Vorstellungen je Plugin und einem Hinweis zum Überspringen; Überspringen installiert nichts und führt direkt zur Wiederherstellung. Nach Abschluss oder Überspringen startet der Host und das offizielle Konto-Onboarding übernimmt. Fernsteuerung, Wiederherstellung und das Verhalten in acht Sprachen bleiben unverändert.
- Windows-Installation und -Deinstallation: Für x64 und ARM64 (stable) werden weiterhin einteilige NSIS-Installer mit app-icon.png als Logo für Installer und Uninstaller bereitgestellt. Neue Installationen verwenden standardmäßig `C:\Program Files\Nonead DSH Desktop`; vorhandene Installationen behalten ihr Verzeichnis. Sowohl Setup als auch Deinstallation beenden zuerst ein laufendes Nonead DSH Desktop. Kann es nicht beendet werden, erscheint eine in acht Sprachen lokalisierte Meldung statt eines fest codierten chinesischen Dialogs. Der Installer folgt standardmäßig der Windows-Anzeigesprache und fragt nur dann nach einer Auswahl, wenn sie nicht erkannt werden kann.
- Dokumentation und Versionen: Beide Desktop-Arbeitsbereiche wechseln auf 3.0.9; README, Änderungsprotokoll, Dokumentation und Benutzerhandbuch wurden abgeglichen.

## 3.0.7 — 2026-12-22

Ein Release rund um die Ersteinrichtung, Fernsteuerung und die Abschlussseite:

- Ersteinrichtungsassistent: Der Assistent besteht jetzt aus sechs Schritten – Willkommen, Plugin-Markt, Computersteuerung, Mitgelieferte Plugins, Fernsteuerung und Wiederherstellung. Jeder Schritt hat eine Illustration und verständlichere Texte. Die gesamte Oberfläche ist auf Chinesisch, Englisch, Japanisch, Spanisch, Französisch, Deutsch, Russisch und Portugiesisch verfügbar und folgt der Installationssprache; lange Übersetzungen lassen Weiter und Zurück nicht mehr überlappen.
- Fernsteuerung: eine eigene Assistentenseite. In neuen Profilen ist das optionale Plugin `@agents-anywhere/dsh-agent-bridge` (enthält den AA-3.0-Konnector) standardmäßig deaktiviert. Der Schalter im Assistenten oder später auf der offiziellen Seite „Plugins“ aktiviert es als gewöhnliches optionales Plugin und setzt Agents Anywhere 3.0.1 oder neuer voraus; Ausschalten deaktiviert es ebenfalls. Profile, in denen die alte Brücke `@agents-anywhere/dsh-bridge-next` aktiv war, werden mit erhaltenem Aktivierungszustand auf die neue Brücke migriert; andere bestehende Profile werden nicht zwangsweise aktiviert. In den Desktop-Einstellungen gibt es weiterhin keinen separaten Bereich für Fernsteuerung.
- Mitgelieferte Plugins: Der Installer enthält jetzt 27 Plugins. Neu sind `dsh-genui` 0.3.6, `dsh-hyperframes` 0.15.0 und `dsh-skill-harbor` 0.9.101; entfernt wurde `@michengai/dsh-skills-manager`; aktualisiert wurden die Plugins für Aufgabenboard, Experten-Agenten, Engineering-Skills, Konfigurationsverwaltung, Kontextanalyse, MCP-Konnector und geschichtetes Gedächtnis. Die Seite „Mitgelieferte Plugins“ installiert sie direkt im Assistenten mit echtem Fortschritt und lokalisierten Beschreibungen je Plugin. „Überspringen“ installiert nichts und führt direkt zur Wiederherstellung; der Hinweis unten empfiehlt allen, die selbst auswählen möchten, auf „Überspringen“ zu klicken und danach den Plugin-Markt zu öffnen.
- Abschlussseite und Desktop-Einstellungen: Nach Abschluss oder Überspringen erscheint die neu gestaltete Seite „Desktop-Einrichtung abgeschlossen“. Die Hinweise zu NONEAD besuchen, Erkundung starten und DeepSeek-API-Schlüssel erhalten bleiben; darunter liegt ein Karussell mit den zwei Registerkarten „Zusammenarbeit“ und „Tipps“. Der Ablauf wechselt alle 8 Sekunden, die Tipps alle 10 Sekunden; Hover pausiert, Registerkarten und Pause/Fortsetzen lassen sich manuell bedienen, und bei reduzierter Bewegung werden Autoplay und Animationen ausgeschaltet. Die Desktop-Einstellungen nutzen einheitlichere abgerundete Karten und Steuerelemente und beheben den doppelten Übergang beim Sprachwechsel.
- Installer und Dokumentation: Die Installer für Windows x64 und ARM64 wurden als 3.0.7 mit DSH `0.3.0-rc.4` neu gebaut. Die Installationssprache wird weiterhin an die Desktop-Oberfläche übergeben. Beim Start werden alte Frontend-Caches entfernt und Cache-Antworten unterbunden, damit ein Upgrade nicht die bisherige Oberfläche stehen lässt. READMEs, Benutzerhandbücher, Benutzerleitfaden und Versionshinweise in allen neun Sprachen wurden aktualisiert.

## 3.0.5 — 2026-12-18

Eine Kernel-Folgeversion: Desktop-Shell und mitgelieferte Komponenten wechseln auf rc.4:

- Laufzeit: DSH steigt auf `0.3.0-rc.4` (Upstream `22a53e17f6b4c38096bfa655da76c46f2f9887b3`) mit 444 Paketen in der mitgelieferten Runtime; alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces, `upstream-reference.json` und die Wurzel-Resolutions folgen dieser Version.
- Patches: alle 26 Desktop-Patches werden auf `@0.3.0-rc.4` rebasiert und vorwärts geprüft.
- Mitgelieferte Plugins: Fünf vorinstallierte Plugins werden auf ihre neueste Version aktualisiert (`dsh-client-auto-continue` 0.24.1, `linxin666-dsh-client-ui-task-board` 0.4.31, `michengai-dsh-agency-agents` 1.6.0, `michengai-dsh-archive-manager` 1.10.3, `michengai-dsh-code-review` 1.0.23); alle 25 Plugins in `plugin/` bestehen die Kompatibilitätsprüfung mit rc.4.
- Agents Anywhere: die Brücke wird für die rc.4-Peers als `2.2.0-desktop.caa12e7a2c181.rc8cd0f3c` neu gebaut; der stabile Desktop liefert dieselbe Brücke mit.
- Installationsprogramme: die stabilen NSIS-Installer für x64/arm64 werden neu gebaut; Installer/Deinstaller beenden weiterhin laufende Desktop-Prozesse, behalten die achtsprachige Oberfläche und Meldungen, den vorhandenen Installationsordner und das Logo.

## 3.0.3 — 2026-12-17

Eine Kernel-Folgeversion, die die Desktop-Shell und die mitgelieferten Komponenten auf rc.3 hebt:

- Laufzeit: DSH steigt auf `0.3.0-rc.3` (Upstream `181d6850adc0aee018af2e4d66def7f42f23e3be`) mit 444 Paketen in der mitgelieferten Runtime; alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces, `upstream-reference.json` und die Wurzel-Resolutions folgen dieser Version.
- Toolchain: `@deepseek-ai/cordis` steigt auf 4.2.1 und `@deepseek-ai/schemastery` auf 3.20.1, während die cordis-Plugin-Familie (`-loader`, `-include`, `-group`, `-timer`) auf 1.2.1 / 1.3.1 steigt; ihre Tarballs kommen weiterhin aus `vendor/cordis/` mit Integritätsprüfung pro Paket.
- Patches: alle 26 Desktop-Patches werden auf `@0.3.0-rc.3` rebasiert und vorwärts geprüft; 25 laufen über das Skript und 1 wird von Hand auf die neuen Artefakte portiert (das `renderComponents`-Argument des Plugin-Managers und die neuen Slot-Deklarationen von rc.3).
- Mitgelieferter Markt: `dshmarket` steigt auf 1.88.3; der Desktop-Patch bleibt gültig und besteht die Prüfung.
- Mitgelieferte Plugins: alle 25 vorinstallierten Plugins in `plugin/` (einschließlich des URSim-Simulationsplugins) werden auf ihre neueste Version aktualisiert und gegen `0.3.0-rc.3` validiert.
- Assistenten-Standards: Beim Abschluss des ersten Einrichtungsassistenten wird das Seitenleisten-Layout unter Einstellungen → Kosten → Anzeige auf „Symbole“ gesetzt und 13 experimentelle Plugins werden standardmäßig aktiviert: Spracheingabe, benutzerdefinierter Plugin-Index, automatische Berechtigungsprüfung, Änderungsanfragen und Worktrees, Konnektoren, Entwicklerwerkzeuge, Zeitachse, dauerhaftes Terminal, Übersetzung der Denkprozesse, mit der Unterhaltung aktualisierte Titel, DSH-Badge-Skill, schreibgeschützte Office-Vorschau und automatische Sitzungsfortsetzung.
- Einrichtungsassistent: Die Seite „Vorinstallierte Plugins“ kehrt zwischen Computer Use und Wiederherstellung zurück (sechs Schritte). Sie installiert alle mitgelieferten Plugins direkt dort mit Fortschritt und lokalisierten Vorstellungen je Plugin; Weiter ohne Installieren führt zur Wiederherstellung. Die Überschrift des Plugin-Marktplatzes wurde neu formuliert. Die Sekundärschaltfläche auf der Kontoabschlussseite heißt jetzt „Jetzt erkunden“.
- Agents Anywhere: die Brücke wird für die rc.3-Peers als `2.2.0-desktop.caa12e7a2c181.r943e2da9` neu gebaut; der stabile Desktop liefert dieselbe Brücke mit; im Fernsteuerungs-Dialog entfallen die Schaltflächen „Beta-Gruppe beitreten“ und „Stern auf GitHub“, und das Erscheinungsbild wird aufgefrischt.
- Agents Anywhere (Nachfolge): Der Desktop enthält zusätzlich das optionale Paket `@agents-anywhere/dsh-agent-bridge` 1.2.1; Profile der alten Brücke erhalten die neue Brücke beim Laden automatisch; nach Abschluss des ersten Assistenten werden die standardmäßig aktivierten Einstellungen für `dshmarket` und `ui-cua` still geschrieben.
- Fehlerbehebungen: Die leere Plugins-Seite wurde behoben und eine Regressionprüfung für Client-Aliase ergänzt; die nicht entpackte Computer-Use-Hilfskonfiguration im Installer wurde korrigiert; Pakete schließen Plattform-Binärdateien des Claude Agent SDK aus und deklarieren die Peer-Abhängigkeiten des MCP-SDK.
- Computer Use: CUA steckt jetzt vollständig im rc.3-Kernel (über `cua.patch.yml` der Web-App). Der Desktop spritzt kein `@deepseek-ai/dsh-cua-bundle` mehr ein und speichert kein `computerUseEnabled`; alte Profil-Einträge werden beim Laden bereinigt. Die Computer-Use-Seite im Assistenten ist nur noch eine Einführung ohne Schalter.
- Plugin-Markt und Erststart-Assistent: Der Markt-Umschalter im Desktop entfällt; die Marktseite des Assistenten stellt nur `dshmarket` vor und bietet keine Aktivieren/Überspringen-Schaltflächen; „NONEAD aufrufen“ öffnet in den 8 Oberflächensprachen die passende Seite `open-source[_xx].html`; alle Assistententexte sind in 8 Sprachen lokalisiert.
- Desktop-Einstellungen: Die Überschrift lautet nun „Nonead DSH Desktop-Einstellungen“, und der Fernsteuerungsschalter zieht auf die Seite „Desktop-Einstellungen“ um.
- Installer: beendet laufende Instanzen anhand des Prozessnamens (die 32-Bit-Erkennung sieht nun 64-Bit-Electron-Prozesse), korrigiert den Deinstallationszweig, der das Beenden wegen des Namens `Un.exe` übersprang, und entfernt den nicht expandierten `%USERNAME%`-Filter aus dem `taskkill`-Fallback; die 4 Schlüssel für „App kann nicht geschlossen werden“ gibt es in allen 8 Sprachen (Schlüssel ohne Präfix fällt auf Englisch zurück); die Sprachwahl ordnet Windows-Hauptsprach-IDs zu, wird an die UAC-Inneninstanz und den Deinstaller vererbt und fragt nur, wenn sie nicht auflösbar ist (stille Installation/Deinstallation: Englisch).

## 3.0.2 — 2026-12-14

Eine Kernel-Folgeversion mit großem Sprung; Desktop-Shell und mitgelieferte Komponenten ziehen auf rc.1 um:

- Runtime: DSH steigt auf `0.3.0-rc.1` (Upstream `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`) mit 445 Paketen in der mitgelieferten Runtime; alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces, `upstream-reference.json` und die Wurzel-Resolutions folgen dieser Version.
- Toolchain: `@deepseek-ai/cordis` steigt auf 4.2.0, `@deepseek-ai/schemastery` auf 3.20.0, und die cordis-Plugin-Familie (`-loader`, `-include`, `-group`, `-timer`) landet auf den stabilen Ständen 1.2.0 / 1.3.0; die Tarballs kommen aus `vendor/cordis/` mit Integritätsprüfung je Paket, sodass die alpha-Selektoren entfallen.
- Patches: alle 25 Desktop-Patches werden auf `@0.3.0-rc.1` rebasiert und vorwärts geprüft; 23 laufen über das Skript, 2 werden von Hand auf die neuen Artefakte portiert (die immer sichtbaren Scrollbalken-Regeln breiter Tabellen und die erneute Chunk-Anbindung des Inspectors).
- Mitgelieferter Markt: `dshmarket` steigt auf 1.88.1, und sein Patch stellt die Aufrufstelle wieder her, die dem Update-Check die vom Host gelieferte Marktversion übergibt — leere wie marktlose Profile sehen Markt-Updates damit weiterhin.
- Agents Anywhere: die Brücke wird für die rc.1-Peers als `2.2.0-desktop.caa12e7a2c181.r0c34cb43` neu gebaut.
- Computer Use: der Desktop liefert keinen eigenen CUA-Treiber mehr, sondern schaltet das Kernel-Bundle (`@deepseek-ai/dsh-cua-bundle`, das unter Windows `dsh-cua-windows` und unter macOS `dsh-cua-macos` wählt); die Shell fügt diesen Eintrag in `dsh.profile.bundles` nur hinzu oder entfernt ihn, und die eigene `cordis.patch.yml` der Nutzer ist nie Teil der Entscheidung.

## 2.3.8 — 2026-12-06

Eine Kernel-Folgversion: Desktop-Shell und mitgelieferte Komponenten folgen dem neuen Kernel.

- Laufzeit: DSH wird auf `0.2.3-alpha.4` aktualisiert, der Upstream-Pin wandert auf `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`; die mitgelieferte Laufzeit umfasst nun 436 Pakete (16 neu, 0 ausgemustert), und alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces, `upstream-reference.json` sowie die Root-resolutions folgen dem neuen Pin.
- Build: die 25 Desktop-Anpassungspatches werden auf `@0.2.3-alpha.4` neu aufgesetzt und bestehen jeweils die Vorwärtsanwendung gegen die offiziellen Artefakte; `sync-vendored-runtime --write` hat alle 436 Pakete für die Kanäle stable und beta geprüft. Die Ausblend- und Übersichts-Slots der Plugin-Liste sowie die Schaltfläche „Mit Windows auswählen“ des Ordnerdialogs werden auf die Slots und die `labels`-Schnittstelle des neuen Kernels übertragen.
- Toolchain: `@deepseek-ai/cordis` geht auf 4.2.0-alpha.3, `@deepseek-ai/schemastery` auf 3.20.0-alpha.3 und `@deepseek-ai/cordis-plugin-loader`/`-include`/`-group` auf 1.2.0-alpha.3 – im Rahmen der vom Kern deklarierten Bereiche, zusammen mit `cosmokit` 1.10.0-alpha.3. Zugleich entfallen die doppelten alpha.2- und alpha.3-Kopien desselben Pakets in `node_modules` (zwei `Context`-Typen, weshalb die Typprüfung vor dem Packen fehlschlug). Die Tarballs der cordis-Familie liegen in `vendor/cordis/` und werden beim Download per Integrity geprüft.
- Mitgelieferte Komponenten: `dshmarket` geht auf 1.86.1, der Desktop-Patch wandert in den neuen Manifest-Kontext (15 Hunks in 4 Dateien) und `market:check` ist grün; die AA-Brücke für Fernsteuerung vom Telefon wird für die alpha.4-Peers als `2.2.0-desktop.caa12e7a2c181.r19879698` neu gebaut.
- Kernel-Schnittstelle: das mitgelieferte Set erhält `dsh-remote-config`, `dsh-session-store`, `dsh-session-data`, `dsh-session-data-persisted`, `dsh-session-auto-resume`, `dsh-tool-environment`, `dsh-fs-env`, `dsh-util-bwrap`, `dsh-util-file-operations`, `dsh-client-ui-react`, `dsh-client-ui-environment`, `dsh-client-ui-im-connector`, `dsh-im-connector`, `dsh-im-connector-lark`, `dsh-im-connector-qq`, `dsh-im-telegram-store`, insgesamt 16 Pakete.
- Installer: die NSIS-Einzeltdatei-Installer für Windows x64 und arm64 werden mit der neuen Laufzeit neu gebaut; die Oberfläche in acht Sprachen, das Folgen der Windows-Anzeigesprache, das Schließen laufender Programme vor Installation und Deinstallation sowie die Wiederverwendung des vorhandenen Installationsordners bei Upgrades bleiben unverändert.
- Behoben: Agent-Presets meldeten nach der Installation in neuen Sitzungen `agent-preset/invalid`. Die Laufzeit-Closure enthielt zwei byteidentische Kopien desselben Pakets (`@deepseek-ai/dsh-agent-preset` sowohl nach `node_modules/@deepseek-ai/` hochgezogen als auch unter `@deepseek-ai/dsh/node_modules/@deepseek-ai/` verschachtelt); das Skill-Dateisystem des Presets löste auf die Kopie im Archiv auf, und die Archiv-Ansicht beantwortet `stat` mit einfachen Zahlen, worauf die Prüfung ablehnte. Die Paket-Closure entdoppelt jetzt nach Inhalts-Digest (eine verschachtelte Kopie, die byteidentisch zur hochgezogenen ist, nutzt letztere), und Archiv-Ansichten spiegeln Pfade im Archiv auf die physischen Dateien unter `app.asar.unpacked`; die Dateiliste im Paket sinkt von 47.487 auf 36.905 Einträge, das Installationsprogramm wird entsprechend kleiner.

## 2.3.6 — 2026-11-30

Eine Kernel-Folgeversion, die die Desktop-Shells und mitgelieferten Komponenten auf die neue Laufzeit hebt:

- Laufzeit: DSH steigt auf `0.2.3-alpha.3`, der Upstream-Pin wandert auf `841f76d3c51966375ebed9b25512ebce4ac02079`, und die mitgelieferte Laufzeit wird als 420 Pakete neu gepackt (25 neu, 3 entfernt); alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces werden darauf festgelegt.
- Build: alle 24 Desktop-Patches werden zeilenweise auf `@0.2.3-alpha.3` rebased und bestehen Vorwärtsanwendung wie Rückwärtsprüfung; Client-Bundles bleiben mehrzeilig.
- Toolchain: `@deepseek-ai/cordis` 4.2.0-alpha.2, `@deepseek-ai/schemastery` 3.20.0-alpha.2 und `cosmokit` 1.10.0-alpha.2 folgen den vom Kern deklarierten Peer-Bereichen, und `dsh-community-fabric` übernimmt dieselbe Node-Untergrenze `>=24.22.3`.
- Mitgelieferte Komponenten: `dshmarket` steigt auf 1.85.1, sein Desktop-Patch zieht auf den neuen Inventar-Kontext um (eine Prüfung wechselt die Identität nicht mehr, wenn der Host Proxy- oder Regionseinstellungen füllt); die AA-Brücke wird für die alpha.3-Peers als `2.2.0-desktop.caa12e7a2c181.ra5308528` neu gebaut.
- Kernoberfläche: die Shells führen die neuen Pakete für IM, Dokumentwerkzeuge, Vorlesen und Sprachsynthese, SSH-Umgebungen, gemeinsame Texturen und native/PTC-Werkzeugregister mit, `dsh-tool-executor-*` und `dsh-tool-office` entfallen, und der Desktop-Host beantwortet die neue Shared-Texture-IPC-Anfrage mit einem ausdrücklichen Nicht-verfügbar-Fehler.
- Installer: die einteiligen NSIS-Installer für Windows x64 und arm64 werden neu gebaut; acht Sprachen, Standard nach Windows-Anzeigesprache, Schließen laufender Programme vor Installation und Deinstallation sowie Wiederverwendung des vorhandenen Installationsverzeichnisses bleiben erhalten.
- Fehlerbehebung: Ein Start des Desktop-Hosts, der 60 s überschreitet, schlägt nicht mehr allein deshalb fehl und landet nicht mehr in der Wiederherstellung. Der Wächter entscheidet jetzt danach, ob der Prozess noch „spricht": Ein Start, der weiter Fortschritt meldet, darf weiterlaufen (Obergrenze 300 s), und 60 s werden nur als langsamer Start vermerkt (`host.start.slow`); jenseits dieser Marke gelten erst 90 s völlige Stille als Hänger, während ein Kind, das endet oder einen Fehler meldet, weiterhin sofort fehlschlägt.
- Fehlerbehebung: Kommt ein Fenster nach dem Ruhezustand oder langer Untätigkeit mit nur gezeichnetem Rahmen zurück, erkennt die Shell nun die tote Zeichenfläche und zeichnet sie an Ort und Stelle neu; erst wenn der Clientbereich danach leer bleibt, lädt sie einmal neu, und ein weiterhin leeres Dokument wird gemeldet, damit Recovery übernehmen kann.
- Fehlerbehebung: Der Plattform-Login-Watcher des Desktop-Hosts behandelt ein fehlendes `attempt` auf dem neuen Kernel als abwesend und bricht daher beim Lesen von `phase` nicht mehr mit `TypeError` ab.
- **Assistent** Die Seite zum Installieren der „Mitgelieferten Plugins" entfällt: Der Assistent hat wieder fünf Schritte (Willkommen, Plugin-Markt, Fernsteuerung, Computer Use, Wiederherstellung) und installiert beim Abschluss keine Plugins mehr aus dem Installer; auch die Meldung über Teilfehler erscheint nicht mehr.
- **Installer** Das Verzeichnis `plugin/` und seine Vorinstallation (das vom Assistenten gelesene Manifest, Fortschrittsmeldungen, `extraResources` aller drei Plattformen) sind entfernt — der Installer enthält keine Plugin-Kopien mehr, Plugins kommen aus dem Markt.
- **Wartung** Die Skripte `plugins:update`, `build-plugin-manifest`, `check-plugin-updates` und `plugin-pins` sind entfernt, `check:layout` prüft kein Plugin-Manifest mehr, und die versionierten `plugin/*.tgz` verlassen das Repository.

- **Assistent** Der Einrichtungsassistent wird wieder per Portal an den Body gehängt und trägt die Markierung `data-desktop-onboarding-surface`; er bleibt sichtbar, während `#root` verborgen ist, und eine Erstinstallation zeigt kein leeres dunkles Fenster mehr.
- **Erstes Bild** Das Hauptfenster zeichnet sofort nach dem Erstellen den Hintergrund `#0f1115` und zeigt während des Ladens die Marken-Startseite (NONEAD DEEPSEEK HARNESS + Fortschrittsbalken) – nie mehr ein weißes Fenster.
- **Meldung** Das Bootstrap-Skript registriert zuerst `error` / `unhandledrejection` und meldet über die Desktop-Brücke an den Hauptprozess, bevor die App mountet; der Wiederherstellungsassistent öffnet sich statt eines stillen Fehlschlags.
- **Diagnose** Startfrist von 120 s, `boot-trace`-Samples pro Sekunde und die gesamte Bootstrap-Konsole landen im Log; ein verborgenes `#root` ohne sichtbaren Assistenten protokolliert `onboarding-surface-hidden` und heilt sich einmal selbst.
- Fehlerbehebungen: Fehlen oder beschädigt die Oberflächenressourcen, erscheint statt der weißen Systemseite eine dunkle Fehlerseite mit Neuinstallationshinweis; unter Windows 10 wird die GPU-Komposition abgeschaltet und das Fenster zeichnet auch verdeckt weiter, was zusammen mit dem dunklen ersten Frame den weißen Startblitz beseitigt; der Text des Startbildschirms folgt der Oberflächensprache.

## 2.3.4 — 2026-11-26

Eine Kernel-Folgeversion, die Desktop-Shells und mitgelieferte Komponenten auf den neuen Runtime-Stand bringt:

- Runtime: DSH steigt auf `0.2.3-alpha.2`, der Upstream-Pin wandert auf `4b399c39a6d1479cd84ca591b4d7c88e24d38a96`, und die mitgelieferte Runtime wird mit 398 Paketen neu gepackt; alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces sind auf diese Version festgelegt.
- Build: Client-Bundles bleiben mehrzeilig (die Whitespace-Minifizierung von Upstream ist deaktiviert), sodass alle 24 Desktop-Patches zeilenweise auf `@0.2.3-alpha.2` neu aufsetzen und sowohl Vorwärts-Anwendung als auch Rückwärts-Prüfung bestehen.
- Toolchain: Die Node.js-Anforderung steigt auf `>=24.22.3` (die vom Kernel erklärte Untergrenze); `@deepseek-ai/cordis` 4.2.0-alpha.1 und `@deepseek-ai/schemastery` 3.20.0-alpha.1 sind an die vom Kernel erklärten Peer-Bereiche angeglichen.
- Mitgelieferte Komponenten: `dshmarket` steigt auf 1.84.1 (der Desktop-Patch lässt sich darauf erneut anwenden), und die AA-Brücke für Fernsteuerung per Telefon wird für die alpha.2-Peers als `r7d47d227` neu gebaut.
- Installer: Die einteiligen NSIS-Installer für Windows x64 und arm64 werden mit der neuen Runtime neu gebaut; das Verhalten aus 2.3.2 für Installer-Sprachen, das Schließen einer laufenden Anwendung und die Wiederverwendung des vorhandenen Installationsverzeichnisses bleibt erhalten.

## 2.3.2 — 2026-11-24

Eine Version mit einer umfangreichen Runtime-Aktualisierung:

- Runtime: DSH steigt auf `0.2.3-alpha.1`, der Upstream-Pin wandert auf `d98f5d68519215da48f3002da2cb9c9d2068d81d`, und die mitgelieferte Runtime wird mit 398 Paketen neu gepackt. Alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces werden auf diese Version gepinnt, und die cordis-Familie folgt der `next`-Linie des Upstreams (`@deepseek-ai/cordis` 4.2.0-alpha.1, loader/group/include 1.2.0-alpha.1, timer 1.3.0-alpha.1).
- Desktop-Anpassungen: alle 24 Build-Output-Patches werden auf `@0.2.3-alpha.1` rebased und einzeln nachgeprüft. Ein neuer `dsh-host-authentication-token`-Patch reicht das prozessweite Start-Token an die Shell weiter; die Patch-Stelle in `dsh-host-open-in-app` ist inzwischen upstream-seitig behoben, daher entfällt dieser Patch.
- Desktop-Shell: sie übernimmt die IPC-Übergabe der Zugangsdaten des neuen Kerns — der Host meldet zuerst `starting` samt Lauf-ID, der Elternprozess übergibt das Sitzungsgeheimnis per IPC, und Browser-Links stammen weiterhin aus der tokenisierten URL aus `webserver/entry-url`. Die HTTP-Autorisierung nutzt nun kernseitig deklarierte Routen-Richtlinien, während das Desktop-Browser-Gate seinen 403-Wortlaut behält.
- Mitgelieferter Markt: `dshmarket` geht von 1.73.21 auf 1.80.1, der Desktop-Patch wird auf den neuen Build rebased; der mitgelieferte Markt registriert seine Einstellungsseite über `settings.section`.
- Kompatibilität: die mitgelieferte AA-Brücke wird gegen die Peers von `0.2.3-alpha.1` aus demselben Upstream-Commit neu gebaut (`2.2.0-desktop.caa12e7a2c181.r46c6025b`), und die Shells nehmen die neu aufgeteilten Kernpakete auf (`dsh-deepseek-auth`, `dsh-client-config`, `dsh-client-script-realm`, `dsh-cua-mcp`, `dsh-timeline`, `dsh-computer-use`, `dsh-tool-executor-ptc`, `dsh-host-authentication-desktop`).
- Gates: typecheck, beide Testsuiten (94 Dateien / 758 Fälle im Desktop, 173 Dateien / 1881 Fälle in beta), die Builds, `verify:host`, `verify:desktop-runtime`, `verify:frontend`, `verify:safe-cleanup` und `check:vendored-runtime` laufen durch.
- Windows-Installer: der NSIS-Installer bietet eine Oberfläche in 8 Sprachen, die der Anzeigesprache von Windows folgt (vereinfachtes Chinesisch, Englisch, Japanisch, Spanisch, Französisch, Deutsch, Russisch und brasilianisches Portugiesisch) und zeigt die Auswahl nur, wenn sie sich nicht ermitteln lässt. Installation und Deinstallation beenden vorher die laufende Anwendung, und die Hinweise „Anwendung lässt sich nicht schließen" sind übersetzt statt der fest auf Chinesisch verdrahteten Dialoge. Ein Update übernimmt das bereits vorhandene Installationsverzeichnis, die Erstinstallation geht weiterhin nach `C:\Program Files\Nonead DSH Desktop`, und das Installer-Symbol wird aus `app-icon.png` abgeleitet.
- Version: das Produkt geht von 2.2.15 auf **2.3.2** (beide Desktop-Workspaces gemeinsam).

## 2.2.15 — 2026-11-19

Eine Version mit Fokus auf Laufzeit- und Bündelabhängigkeiten:

- Laufzeit: DSH steigt auf `0.2.2-rc.5`, der Upstream-Pin wechselt auf `9c2670d3bce5275e0d1610272958121af87787bb`, und die vendored Laufzeit wurde mit 375 Paketen neu gepackt. Alle `@deepseek-ai/dsh*`-Abhängigkeiten beider Desktop-Workspaces sind auf diese Version gepinnt.
- Desktop-Anpassung: Alle 24 Build-Artefakt-Patches wurden auf `@0.2.2-rc.5` rebased. rc.5 hat die Patch-Stellen nicht verändert; jeder Patch wurde gegen die neuen Artefakte erneut geprüft und direkt neu erzeugt. Die Typings von `dsh-client-ui-workspace` tragen weiterhin nur die eingefügte Zeile für den Toast-Vertrag.
- Mitgelieferter Markt: `dshmarket` geht von 1.73.19 auf 1.73.21. 1.73.21 bündelt die Update-Prüfung in `createUpdateNotificationMonitor`; die `hostProvidedNpmVersions`-Injektion des Desktop-Patches wandert daher an den einzigen `checkUpdates`-Aufruf des Monitors, und der Cache-Schlüssel bezieht die injizierten Versionen ein.
- Kompatibilität: Die mitgelieferte AA-Bridge wird aus dem Upstream-Commit `aa12e7a` (v2.2.0) mit `0.2.2-rc.5`-Peers neu gebaut (`2.2.0-desktop.caa12e7a2c181.r97f2390e`); der Connector-Patch lässt sich unverändert auf die neuen Artefakte anwenden.
- Gates: Typecheck, beide Test-Suiten (94 Dateien / 747 Fälle), der Build, `check:layout` und `check:ci` laufen durch.
- Version: Produkt 2.2.13 → **2.2.15** (beide Desktop-Workspaces synchron).

## 2.2.13 — 2026-11-14

Eine Veröffentlichung zur Nachführung von Kernel und Packaging:

- Laufzeit: DSH steigt auf `0.2.2-rc.3`, der Upstream-Pin wechselt auf `38a6a5c965aa99ab525161efb7cc5cf1fe62fced`, und die vendored Laufzeit wurde mit 375 Paketen neu gepackt. Das upstream neu hinzugekommene optionale Paket `@deepseek-ai/dsh-deepseek-chat-import` ist im Installationsmanifest mit exakter Version deklariert.
- Desktop-Anpassung: Alle 24 Build-Artefakt-Patches wurden auf `@0.2.2-rc.3` rebased. Upstream änderte nur Packaging-Metadaten nahe den Patch-Stellen: Das Entry-Asset von `dsh-web-frontend` wurde vom Build umbenannt (`index-ghOpC9uV.js` → `index-Ciz7DZxv.js`), und die Typings von `dsh-client-ui-workspace` erhielten eine eingefügte Zeile für den neuen Toast-Vertrag.
- Linux-Packaging: Die Dual-Architektur-Builds für AppImage / deb / rpm sind wiederhergestellt, und die nativen Binaries des `meshcall`-Routers liegen außerhalb von `app.asar`, sodass das afterPack-Audit nicht mehr mit „native code is packed" fehlschlägt.
- Mitgelieferter Markt: `dshmarket` steigt von 1.73.17 auf 1.73.19; der Selbstupdate-Patch greift unverändert.
- Windows-Paketierung: Die Fuse-Prüfung leitet die CPU nicht mehr aus dem Verzeichnis `win-arm64-unpacked` ab. Das Windows-Release liefert nur eine x64-Runtime aus, weshalb ein arm64-Installer eine nie enthaltene arm64-Runtime deklarieren musste und scheiterte; der arm64-Installer besteht die vollständige Prüfung wieder.
- Kompatibilität: Die mitgelieferte AA-Bridge wird aus dem Upstream-Commit `aa12e7a` (v2.2.0) mit `0.2.2-rc.3`-Peers neu gebaut; upstream hat die Lizenz auf Apache-2.0 umgestellt. `upstream-reference.json` behält nach erneuter Prüfung 35 Einträge.
- Version: Produkt 2.2.11 → **2.2.13** (beide Desktop-Workspaces im Gleichschritt).
## 2.2.11 — 2026-11-12

Eine Version, die dem Upstream-Runtime folgt:

- Laufzeit: DSH steigt auf `0.2.2-rc.2`, der Upstream-Pin wandert auf `ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c`, die mitgelieferte Laufzeit wird aus dem neuen Quellstand neu gepackt (374 Pakete). `scripts/disable-client-minify.mjs` schaltet den neu hinzugekommenen Whitespace-Minifier ab, damit die Build-Ausgabe mehrzeilig bleibt und die Desktop-Patches zeilenweise anwendbar sind.
- Desktop-Anpassung: alle 24 Build-Artefakt-Patches werden auf `@0.2.2-rc.2` neu aufgesetzt. Upstream hat die CLI in einen Launcher und eine gehashte Implementierungsdatei geteilt, Agent Team in die Kernkomposition aufgenommen (`dsh-agent-team` und `dsh-client-ui-agent-team`; `dsh-experimental-agent-team-profile` entfällt) und `plugins.bundle.hidden` aus dem Slot-Vertrag entfernt; Patches, Typen und die `verify:host`-Prüfungen wurden auf die neue Struktur umgeschrieben.
- Mitgelieferter Markt: `dshmarket` steigt von 1.73.10 auf 1.73.17, der Selbstupdate-Patch wurde auf den neuen `releaseSources`-Kanal neu aufgesetzt; der Markt pinnt `zod` auf 4.6.6 passend zu den Kernel-Typen.
- Kompatibilität: Die mitgelieferte AA-Brücke (`@agents-anywhere/dsh-bridge-next`) wird aus dem Upstream-Commit `e8f0cb9` mit Peers auf `0.2.2-rc.2` neu gebaut und braucht keine Versionsausnahme mehr; die exakte Versionsausnahme in `compatibility.json` bleibt nur als Rückfall für ältere Brücken. Die `dsh-skill-office`-Konfiguration schrumpft auf `assetRoot` und `pythonEnvironment`.
- Gates: `verify:closure` deklariert nun 3 fehlende First-Party-Peers (Terminal-Controller, Office Kit, Session-Projection-Cache); `upstream-reference.json` behält 35 Einträge und verwirft 4 upstream gelöschte Dateien.
- Version: Produkt 2.2.8 → **2.2.11** (beide Desktop-Workspaces im Gleichschritt).

## 2.2.8 — 2026-11-04

Ein Release zur Laufzeit-Nachführung ohne sichtbare Verhaltensänderung:

- Laufzeit: DSH steigt auf `0.2.2-rc.1`, der Upstream-Pin wechselt auf `66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db`, und die mitgelieferte Laufzeit wird aus den neuen Quellen neu gepackt (373 Pakete); die 39 kopierten Upstream-Dateihashes in `upstream-reference.json` wurden erneut geprüft und sind unverändert.
- Mitgelieferter Markt: `dshmarket` steigt von 1.73.9 auf 1.73.10; der Desktop-Selbstupdate-Patch wird auf die neue Codestruktur neu aufgesetzt.
- Desktop-Anpassung: alle 24 Artefakt-Patches wurden auf `@0.2.2-rc.1` umbenannt und erneut angewendet; ihr Code entspricht 2.2.7, da diese Upstream-Änderung nur Versionsnummern anhebt und den Rest des Builds unverändert lässt.
- Version: Produkt 2.2.7 → **2.2.8** (beide Desktop-Workspaces im Gleichschritt).

## 2.2.7 — 2026-11-03

Ein Release, das dem Upstream-Laufzeitstand folgt:

- Laufzeit: DSH steigt auf `0.2.2-alpha.3`, der Upstream-Pin wechselt auf `05b1cae8db6e674c5685101494d4eec24652424a`, und die mitgelieferte Laufzeit wird aus den neuen Quellen neu gepackt (373 Pakete); die 39 kopierten Upstream-Dateihashes in `upstream-reference.json` wurden erneut geprüft und sind unverändert.
- Mitgelieferter Markt: `dshmarket` steigt von 1.73.1 auf 1.73.9.
- Desktop-Anpassung: alle 24 Artefakt-Patches wurden für `0.2.2-alpha.3` neu erzeugt; die Konversationstitelzeile, das Desktop-Symbol der Einstellungen und der Start-Wordmark (`NONEAD DEEPSEEK`) wurden gegen die neue Codestruktur neu geschrieben.
- Version: Produkt 2.2.6 → **2.2.7** (beide Desktop-Workspaces im Gleichschritt).

## 2.2.6 — 2026-11-02

Wartungsversion mit Fokus auf Stabilität und Prüfungsstärke; der Funktionsumfang bleibt unverändert.

- Langlaufende Sitzungen: Lebenszyklus-Nachweise prüften `monotonicMs` gegen eine 24-Stunden-Grenze, sodass ein über einen Tag geöffneter Desktop keine Ereignisse mehr schrieb (auch nicht den Host-Austritt); jetzt gilt die Host-Laufzeitgrenze, die Grenze für einzelne Startvorgänge bleibt.
- Launcher: Die Erkennung des Einstiegspunkts wird über `realpath` normalisiert und unter Windows ohne Beachtung der Groß-/Kleinschreibung verglichen, sodass `dsh-plugin-desktop-beta` aus einem globalen npm/pnpm-Bin nicht mehr stillschweigend endet.
- Ressourcenfreigabe: Ein nicht bestätigter Host-Austritt überspringt die Freigabe nativer Bindungen und des RPC-Listeners nicht mehr, und ein Startfehler behält seine ursprüngliche Ursache.
- Sicherheit: Die Maskierung von Protokollen und Diagnosen deckt base64- und JWT-Anmeldedaten ab; private Dateien werden über den geprüften Inode gelesen (TOCTOU), und die Verschachtelungsprüfung des Datenverzeichnisses lässt sich nicht mehr über ein `..cache`-Kind umgehen.
- Datensicherheit: Die Datenoperations-Sperre prüft den Inode des Eintrags und meldet einen verschwundenen Eintrag als bestehenden `busy`-Fehler; ein Werksreset legt das leere Datenverzeichnis an, bevor externe Einstellungen gelöscht werden.
- Update-Prüfung: Antworten ungleich 200 geben ihren Body frei, statt die Verbindung dem Garbage Collector zu überlassen.
- Einstellungen: Der LAN-Bestätigungsdialog erhält Anfangsfokus, Escape-Behandlung, Tab-Zyklus und Fokuswiederherstellung.
- Markt: Das Sicherheitsmaximum der Provider-Seite entspricht wieder dem veröffentlichten Schema (200), sodass eine gültige Quelle mit `defaultLimit: 150` nicht dauerhaft unbrauchbar ist.
- Prüfungen: neue Release-Pin-Prüfung (Commit, Repository und die 39 Upstream-Dateihashes gegen die tatsächlichen Bytes), Versionsgleichheit in acht Sprachen und Konsistenz der Dritt-Hinweise (`verify:notices:check` in check/CI und in allen fünf Paketierungseingängen); die Hinweise werden neu erzeugt (DSH `0.2.1-rc.2` → `0.2.2-alpha.2`, Markt 1.73.1) und die Blue-Oak-Lizenz wird akzeptiert.
- Version: Das Produkt wechselt in beiden Desktop-Workspaces von 2.2.3 auf **2.2.6**.

## 2.2.3 — 2026-10-29

Die Desktop-Shell ist in acht Sprachen lokalisiert (vereinfachtes Chinesisch, Englisch, Japanisch, Spanisch, Französisch, Deutsch, Russisch und brasilianisches Portugiesisch):

- Shell-Texte: Für Spanisch, Französisch, Deutsch, Russisch und brasilianisches Portugiesisch kommen Wörterbücher mit je 209 Einträgen zu den bestehenden Sprachen hinzu; native Dialoge, die Berechtigungsansicht, Computer Use, die Seite Einstellungen, die Plugin-Steuerung und die Bezeichnung des Terminalmodus laufen einheitlich über `desktopText`, und die nativen Menüs sowie die gespeicherte Sprache der Oberfläche folgen demselben Satz von acht Sprachen.
- Seite Einstellungen: Einstellungswörterbücher in sechs Sprachen (je 125 Einträge) decken die gemeinsam genutzten Bereiche Plugin-Marktplatz, Fernsteuerung, Fenster, Browser und lokales Netzwerk sowie Benachrichtigungen ab, statt auf Englisch zurückzufallen.
- Interpolierte Texte: elf Dialoge mit Platzhaltern (Profil entfernen und wechseln, Plugin aktivieren/deaktivieren/deinstallieren, Datenverzeichnis und Update-Status) schlagen jetzt `{name}`-Vorlagen nach und setzen den Wert ein, sodass sie in sechs Sprachen nicht mehr auf Englisch zurückfallen.
- Renderer: Die Rückmeldungstexte der Wiederherstellung wurden aus dem Modul herausgelöst, das Node-Built-ins importiert; der native-ui-Build meldet keine Externalisierungswarnungen für `node:fs`/`node:path`/`node:crypto` mehr.
- Abgrenzung: Der Wiederherstellungsassistent und die Profilauswahl stammen aus dem gemeinsamen Workspace `dsh-plugin-desktop-beta` und bleiben ausschließlich chinesisch/englisch.
- Version: Das Produkt wechselt in beiden Desktop-Workspaces von 2.2.2 auf **2.2.3**.
- Dokumentation: README und CHANGELOG erscheinen jetzt auch auf Japanisch, Spanisch, Französisch, Deutsch, Russisch und brasilianischem Portugiesisch; das Bilingual-Gate akzeptiert jetzt mehrsprachige Datensätze (mindestens zwei Dokumente pro Datensatz).


## 2.2.2 — 2026-10-28

Die Runtime wechselt auf DSH `0.2.2-alpha.2`, der Marktplatz steigt auf 1.73.1:

- Runtime-Upgrade: Der Beta-Kanal springt von dsh `0.2.1-rc.3` auf **`0.2.2-alpha.2`** (Submodul-Pin `1f81c047` → `f3803c96`, Upstream „release(dsh): 0.2.2-alpha.2“) – die Runtime wird neu gepackt und neu vendort (370 Pakete statt 344), und alle 24 Versionspatches werden neu aufgesetzt. Sieben Pakete mussten semantisch neu verankert werden, weil sich ihre gepackte Ausgabe geändert hat: Die Bundle-Dateinamen in `dsh`, `dsh-sandbox-windows-acl` und `dsh-web-frontend` tragen neue Hashes; `dsh-client-ui-plugin-manager` wurde upstream so umgebaut, dass `available` aus `listed` abgeleitet wird, aber nie definiert ist (dieser Patch stellt die Desktop-Slots wieder her und liefert die fehlende Definition); `dsh-client-ui-settings-account` hat das Zurück-Symbol des Onboardings in eine Modulvariable verschoben; `dsh-client-ui-directory-picker-browse` ist auf neun Sprachwörterbücher gewachsen; `dsh-client-ui-primitives` hat breite Tabellen auf eine nur bei Hover sichtbare Bildlaufleiste umgestellt, die dieser Patch wieder zu einem dauerhaft sichtbaren schmalen Balken macht. Der Runtime-Snapshot von rc.3 und die zugehörigen Patches bleiben als Historie erhalten.
- Abhängigkeitsoberfläche: `@deepseek-ai/cordis` geht auf 4.0.6-alpha.1, `schemastery` auf 3.18.6-alpha.1, und drei Cordis-Plugin-Pakete steigen je eine Minor-Alpha-Stufe, sonst schlagen die Peer-Prüfungen von 0.2.2-alpha.2 fehl; `nonead-dsh-desktop` wird manuell an den Beta-Kanal angeglichen, da es zur Stable-Linie gehört und außerhalb der automatisch synchronisierten Workspace-Liste liegt.
- Marktplatz: `dshmarket` 1.70.1 → **1.73.1**, der Desktop-Patch (Selbstupdate-Eintrag, vom Host bereitgestellte Versionen, Baseline-Vergleich des Testlaufs) wird auf 1.73.1 neu aufgesetzt; upstream hat den Update-Cache auf `recheckAt`-Semantik umgestellt, deshalb ist der `checkUpdates`-Hunk gegen die neue Struktur neu geschrieben.
- Agents Anywhere bridge: für die neuen Peer-Bereiche neu gebaut (Artefakt `rd9c47cbc`, Pin unverändert bei `39b82d4`), Connector-Patch unverändert.
- Version: Das Produkt wechselt in beiden Desktop-Workspaces von 2.1.18 auf **2.2.2**.

## 2.1.18 — 2026-10-24

Upstream-Runtime-Upgrade, ein Quellbau von Agents Anywhere und ein experimenteller Windows-ARM64-Build (enthält den Audit-Fix-Batch aus 2.1.17):

- Upstream-Runtime-Upgrade: Der Beta-Kanal ist von dsh `0.2.1-rc.2` auf **`0.2.1-rc.3`** gestiegen (Submodul-Pin `687f282e` → `1f81c047`): Die 24 Versionspatches wurden auf rc.3 neu aufgesetzt, `vendor/dsh-runtime/0.2.1-rc.3/` wurde neu vendort (344 Pakete), und die Root-Manifeste, beide Desktop-Workspaces sowie die Peer-Bereiche der Agents Anywhere bridge folgen mit; die abgelösten Runtime-Snapshots und Patches von rc.2 werden nicht mehr verfolgt.
- Agents Anywhere bridge: jetzt **aus dem Quellcode gebaut** (`39b82d4`, zuvor ein wiederverwendetes Artefakt), der Connector-Patch ist auf das neue Artefakt neu aufgesetzt – das Health-Reporting blockiert das Veröffentlichen von Benachrichtigungen nicht mehr, die Umschreibung der reinen IPv6-Adresse in `NO_PROXY` und die Meldung der Betriebsbereitschaft bleiben erhalten, und die Änderung am answer-provider, die durch den Upstream-Umbau auf `interactionPeer(connection)` abgelöst wurde, entfällt; die Python-Dateien im Artefakt sind auf LF normalisiert, damit der Patch reproduzierbar anwendbar ist.
- Windows ARM64 (experimentell): Ein neuer Build-Pfad `DSH_PACKAGE_ARCH=arm64` liefert einen nativen arm64-Hauptprozess, während die gebündelten Python-/Node-/Office-Runtimes die x64-Payload unter Windows-Emulation weiterverwenden; das architekturübergreifende Packen überspringt die Smoke-Tests, die nur auf dem Host laufen können, der x64-Build und seine Prüfungen bleiben unberührt, und dieses Artefakt ist noch nicht mit den Download-Links oder dem Update-Kanal verbunden.
- Update-Karte der Seite Einstellungen: Die Meldung bei Dienstausfall lautet jetzt „Updates für Nonead-DSH-Desktop sind vorübergehend nicht verfügbar. Versuchen Sie es später erneut.“, statt den ausgemusterten Produktnamen Next zu nennen; der Fortschrittsbalken des Downloads steht nun zwischen der Beschriftung „Update wird heruntergeladen: x %“ und den Versionshinweisen.

## 2.1.17 — 2026-10-24

Audit-Fix-Batch (26 Korrekturen, im Einzelnen unten):

- Wiederherstellungsassistent: Wenn der automatische Diagnose-Export und eine Benutzeraktion dasselbe Dokument gleichzeitig aktualisierten, schlug die vorangehende Navigation mit `ERR_ABORTED` fehl; auf dem Pfad ohne Benutzeraktion konnte dieser Fehler durch fail-loud zu einem vollständigen Beenden der Anwendung eskalieren. Aktualisierungen sind jetzt serialisiert, eine durch Fensterzerstörung abgebrochene Navigation gilt als normales Ende, und Fehler auf dem Aktionspfad werden nur als Diagnose protokolliert.
- Checkpoint-Lesen und Degradierung: Manifest- und Sicherungsdateien werden nach dem Öffnen per Inode erneut geprüft (`O_NOFOLLOW` + `fstat`), sodass ein zwischen `lstat` und dem Lesen ausgetauschter Pfad nicht mehr vertrauenswürdig ist; ein beschädigter Slot lässt die gesamte Snapshot-Liste nicht mehr scheitern, sondern wird als „nicht lesbar“ markiert, bleibt auf der Wiederherstellungsseite sichtbar, ist dort aber nicht bedienbar, und die Rotation verwendet ihn als nächstes Überschreibziel.
- Einstellungen schreiben: `settings.yaml` und die `pnpm-workspace.yaml` eines Profils werden über eine temporäre Datei plus rename veröffentlicht, sodass ein unterbrochener Schreibvorgang entweder den alten oder den neuen Inhalt hinterlässt statt eines halben YAML, das beim nächsten Start alle Einstellungen verliert.
- Updates: Antwortkörper werden auf den Pfaden für Größenüberschreitung und Dekodierfehler freigegeben; macOS bereitet die Übergabe an die Installation vor, bevor die native Phase startet, sodass ein Beenden nicht mehr das Paket löscht, das der lokale Feed noch ausliefert; die vom Benutzer in einem selbst geöffneten Wiederherstellungsfenster gewählte Option „Beenden“ wird nicht mehr als Startfehler gemeldet (Erfolgscode), während Startfehler weiterhin ungleich null bleiben.
- Plugin- und Zustandsspeicher: Das Lesen des Plugin-Zustands prüft den Inode erneut; die Rückgewinnung veralteter Daten-Locks toleriert ein gleichzeitiges `ENOENT`; die Absicherung gegen beschädigten Zustand prüft jetzt die Datei, die sie tatsächlich schützt; Runtime-Staging-Verzeichnisse, die ein Absturz hinterlassen hat, werden vor der nächsten Veröffentlichung aufgeräumt.
- Stable-Shell: Der vom Tray ausgelöste Dialog mit dem Ergebnis der Update-Prüfung gehört jetzt zum Hauptfenster, sodass er nicht mehr verdeckt werden und die Antwort verlieren kann; der Computer-Use-Schalter behandelt `cancelled` wie `failed`; das Beenden eines Browser-Gasts ist zeitlich begrenzt (nach 1,5 s erzwungen, danach 0,5 s Nachfrist), die Lease wird zuerst freigegeben, und `browserRelease` hängt nicht mehr endlos.
- Community-Marktplatz und Skin: Eine unterbrochene Paginierungsanfrage lässt „Mehr laden“ nicht mehr dauerhaft im Ladezustand; das Marktplatz-Overlay gibt den Fokus zurück, wenn es geschlossen wird; das injizierte Stylesheet deklariert `data-plugin`, sodass ein später geladenes Plugin es nicht mehr beanspruchen und beim Entladen löschen kann; die Grammatik der Paketnamen entspricht dem Host.
- Gates und CI: `upstream-command-windows` installiert die Abhängigkeiten vor `check:layout`; die Änderungsklassifizierung deaktiviert die Umbenennungserkennung, sodass eine in einen Dokumentationspfad umbenannte Quelldatei die Produkt-Gates nicht mehr überspringen kann; der Kompatibilitätstest des Inspectors ist auf dem Repository-Root verankert.
- Paketierung: `verify:safe-cleanup` der Stable-Shell richtet `TEMP` des Electron-Kindprozesses jetzt auf ein beschreibbares Verzeichnis im Workspace (Electron 44 wird auf diesem Host das Anlegen von Verzeichnissen unter `%TEMP%` verweigert), sodass die Vorprüfung nicht mehr abbricht, bevor das Installationspaket erzeugt ist.

## 2.1.16 — 2026-10-22

Sicherheitshärtung und Gate-Korrekturen (Ergebnis eines vollständigen Audits):

- CI führt die Änderungsklassifizierung und die Dokumentations-/Marktplatz-Gates jetzt **mit den Skripten der PR-Basisseite** aus, sodass der geprüfte Code seinen eigenen Klassifizierer nicht mehr abschwächen kann, um alle Produkt-Gates zu überspringen.
- Electron-Fuses verschärft: Beide Shells schließen die Injektionsfläche von `NODE_OPTIONS` und `--inspect`; die Stable-Shell (`asar: true`) lädt nur noch aus `app.asar`, während der Beta-Kanal dieses Bit ausgeschaltet lässt, weil er als physisches Verzeichnis ausgeliefert wird (`asar: false`). `runAsNode` muss eingeschaltet bleiben – unter Windows starten Host, CLI und die pnpm-Shims die Electron-Binary alle mit `ELECTRON_RUN_AS_NODE`. Beide `verify-fuses`-Skripte leiten den erwarteten Wert jetzt aus dem tatsächlichen Layout ab und prüfen die ganze Menge, sodass eine Lockerung fehlschlägt; die Stable-Shell rief zuvor `verifyElectronExecutableFuses(path, undefined, false)` auf und prüfte das Archiv-Bit damit überhaupt nicht.
- Die Renderer-Anmeldedaten laufen nicht mehr über die Umgebung des Host-Kindprozesses, sondern werden beim Start einmalig über eine private Pipe injiziert, sodass Prozesse desselben Benutzers sie nicht mehr aus der Prozessumgebung oder einem Absturzdump lesen und sich als Renderer ausgeben können.
- Das Web-Zugriffsgate **schlägt bei fehlenden Anmeldedaten geschlossen fehl** (zuvor fail-open); Anfragen der Browser-Klasse werden nicht mehr stillschweigend durchgelassen.
- Deep Links mit `dsh-desktop://` werden über eine Aktions-Allowlist verteilt; unbekannte Aktionen werden verworfen und mit einer einzelnen Logzeile protokolliert.
- Die Maskierung von Geheimnissen in Diagnosen und Logs deckt jetzt auch base64url-Formen ab, sodass die Renderer-Anmeldedaten nicht mehr exportiert werden können.
- Die Route des Verzeichnisauswahl-Dialogs nutzt dieselbe Loopback-Same-Origin-Prüfung wie die Einstellungsroute, statt einem vom Client gelieferten `Origin` zu vertrauen.

Paketierung und Veröffentlichung:

- Der `asarUnpack`-Vertrag der Stable-Shell wurde gegen app-builder-lib 26.15.7 neu belegt: Weil Treffer gegen den **Pfad des Paketierungsprojekts** aufgelöst werden, müssen die drei Patterns das Präfix `.desktop-build/payload/` aus `files[].from` behalten, um zu greifen (`scripts/node-bin`, `assets` und `build` werden tatsächlich neben `app.asar` entpackt). Die Patterns bleiben unverändert; ein neuer Test leitet das erwartete Präfix aus `files[].from` ab und prüft es, sodass eine Abweichung auf einer der beiden Seiten fehlschlägt – diese Kopplung war zuvor durch keine Assertion abgedeckt.
- CI hat nun eine Paketierungsabdeckung für die Stable-Shell, und `verify-layout` erzwingt die Versionsgleichheit: Das `version` beider Workspaces muss mit der neuesten `CHANGELOG`-Überschrift übereinstimmen.
- CI schreibt `dsh-plugin-desktop-beta/package.json` nicht mehr an Ort und Stelle um, um den AA-Smoke zu überspringen; ein explizites `check:ci`-Skript ersetzt diese Mutation, sodass CI und lokale Läufe übereinstimmen.

Repository-Hygiene und Lieferkette:

- Jede von der CI verwendete Drittanbieter-Action ist auf einen Commit-SHA festgelegt (`actions/checkout`, `actions/setup-node`, `actions/cache`); der Tag bleibt nur als nachgestellter Kommentar für die Lesbarkeit erhalten, damit ein verschobener Upstream-Tag nicht stillschweigend ändert, was die Gates ausführen.
- Der Änderungsklassifizierer behandelt nicht mehr jede Datei unter `docs/` als Dokumentation: Nicht-Dokument-Endungen in `docs/` (`.js`/`.mjs`/`.json`/`.ts` und Verwandte) lösen jetzt die Produkt-Gates aus, ausgenommen sind nur echte Dokumentationsformate und `docs/schemas/*.schema.json`.
- Sechs unreferenzierte historische tgz-Dateien (rund 1,7 MB) wurden aus `vendor/agents-anywhere/` entfernt, sodass nur die gepinnte übrig bleibt; die README dieses Verzeichnisses lehrt nicht mehr den entfernten Pfad `DSH_AA_SOURCE_REF=pinned`, sondern pinnt über `provenance.pinnedCommit`.
- Die Dateien `nonead-dsh-desktop/README.md` und `README.zh.md` schreiben die Produktversion nicht mehr fest (sie nannten `2.1.3`), sondern verweisen auf `version` in `package.json` und den neuesten Eintrag im Root-`CHANGELOG`.
- Die Dokumentation stellt jetzt klar, dass AppImage und deb für Linux x64 nur vom Beta-Kanal gebaut werden und der Stable-Kanal unter Linux ein lauffähiges Verzeichnis ausliefert; die erste echte Prüfung der Fuses und von `onlyLoadAppFromAsar` ist der CI-Job `desktop-windows-stable` (`package:dir:stable`), lokal decken sie nur Unit-Tests ab.

### Ergänzung vom 2026-10-23 (gleiche Versionsnummer, in späteren Builds enthalten)

Paketierungskette:

- Drei Windows-Paketierungsgates korrigiert, die vom tatsächlichen Verhalten des Produkts abgewichen waren: Von pnpm in einem Profil angelegte Junctions ließen sich nicht rekursiv entfernen; `verify:host` übergab die Renderer-Anmeldedaten nicht (32 base64url-Bytes, und es müssen dieselben sein, die der Host erhalten hat); und dasselbe Skript gab sich mit einer festen Zeichenkette als Renderer aus, was das geschlossen fehlschlagende Web-Gate zurückweist.
- `dsh-plugin-desktop-beta` deklariert jetzt `@deepseek-ai/dsh-plugin-manager` (ein erforderlicher Peer von `dsh-plugin-market`) und stellt damit den 318-Knoten-Closure der Runtime wieder her.

## 2.1.15 — 2026-10-22

Die Version springt von `2.1.13` direkt auf `2.1.15`; ein eigener Release-Commit für `2.1.14` existiert in der Historie nicht.

Runtime und Abhängigkeiten:

- Die DSH-Runtime bleibt auf **`0.2.1-rc.2`**, und `channels.beta.commit` in `upstream.json` ist weiterhin `687f282e`; die Agents Anywhere bridge ist weiterhin `39b82d4`.
- Der Plugin-Marktplatz `dshmarket` steigt auf `1.66.45`, und der Desktop-Patch wird darauf neu aufgesetzt.
- Der Marken-Patch ist von `.yarn/patches/dsh-web-frontend-nonead-wordmark.patch` zu `patches/dsh-web-frontend@0.2.1-rc.2.patch` gewandert und liegt damit bei den übrigen Runtime-Patches.
- Der httpx-Patch des AA-Connectors wurde erweitert und deckt den neuen Verbindungspfad ab.

Updates und Wiederherstellung:

- Die Update-Karte kann **Versionshinweise** anzeigen, die die Versionsantwort mitliefert; das Tray-Menü und die nativen Dialoge des Beta-Kanals bieten zusätzlich einen Eintrag „Vollständige Versionshinweise anzeigen“ (Tray-Beschriftungen und Benachrichtigungstexte werden nach Plattformregeln gekürzt), während der native Update-Dialog des Stable-Kanals weiterhin nur feste Texte enthält.
- **Diese Version überspringen** ist neu: Die Entscheidung wird gespeichert, sodass die unbeaufsichtigte geplante Prüfung eine übersprungene Version nicht erneut anbietet.
- Eine fehlgeschlagene Installation lässt sich wiederholen, und die Wiederherstellung kann auf **jeden gespeicherten Snapshot** zurücksetzen, nicht nur auf den neuesten.
- Das Starten des nativen Installers beginnt jetzt **vor** dem Beenden, sodass das Beenden den Installer nicht mitreißen kann.
- Die Signierung von Windows-Installationspaketen und die Herausgeberprüfung wurden eingeführt und anschließend in `c5896ac` **vollständig zurückgenommen**; Windows-Installationspakete vergleichen weiterhin nur `ProductName` / `ProductVersion` aus der PE-Versionsressource.

Desktop-Shell:

- Fensterposition und -größe werden gemerkt; die Wiederherstellung erfolgt nur, solange das Fenster noch einen angeschlossenen Bildschirm überlappt, sodass das Abziehen eines Monitors es nicht außerhalb des Bildschirms platziert.
- Strenge geschichtete `.env`-Dateien werden unterstützt: Fehlende Variablen für den Host-Kindprozess werden ergänzt, ohne die bestehende Umgebung zu überschreiben.
- Deep Links mit `dsh-desktop://` werden unterstützt (zum Beispiel `dsh-desktop://settings/general`).
- Ein Schalter für den Start bei der Anmeldung liest den tatsächlichen Zustand des Betriebssystems.
- Lese-Ändere-Schreibe-Zyklen der Profilkonfiguration laufen jetzt unter einer einzigen Schreiber-Sperre, sodass die Shell und der Profilmanager des Hosts ihre Aktualisierungen nicht mehr stillschweigend gegenseitig verwerfen.
- Die Wiederholungsbudgets für die Einzelinstanz- und die Disposable-Bereinigung sind auf drei festgelegt; unbehandelte Renderer-Fehler erscheinen im Benachrichtigungsbereich.
- `.env` und Runtime-Umgebung des Gastbrowsers werden korrekt durchgereicht.

Marktplatz und Skin:

- Der Marktplatz zeigt Vorschauen für **Medien, die keine Bilder sind**, und kann **ein Plugin anhand seines Namens installieren**.
- Das Überspringen des Plugin-Marktplatzes im Onboarding wird gemerkt, und beim erneuten Öffnen des Assistenten bleibt die gespeicherte Marktplatz-Einstellung erhalten.
- Der Austausch der Hero-Überschrift im Marken-Skin ist auf den Hero-Teilbaum begrenzt und berührt keine anderen Texte mehr.

Korrekturen:

- Der AA-Interaktionsstream hält einen lebenden Peer, und die DSH-Runtime bleibt während der Verlaufssynchronisierung nutzbar.
- Plattformübergreifende Assertions wurden repariert, und das Marktplatz-Bundle wird jetzt mit dem Paket ausgeliefert.
- CI führt die Produkt-Gates auch dann aus, wenn sich ein Runtime-JSON-Schema ändert.
- Der Release-Ablauf leitet die ausgelieferte Version aus den Manifesten ab.

## 2.1.13 — 2026-10-21

Runtime und Abhängigkeiten:

- Die DSH-Runtime ist von `0.2.1-alpha.5` auf **`0.2.1-rc.2`** gewechselt: Alle `@deepseek-ai/dsh*`-Abhängigkeiten sind exakt auf diese Version gepinnt, `vendor/dsh-runtime/0.2.1-rc.2/` wird mit dem Installationspaket ausgeliefert, und das alte Runtime-Verzeichnis `alpha.5` ist verschwunden. `channels.beta.commit` in `upstream.json` ist `687f282e`.
- Der Plugin-Marktplatz `dshmarket` steigt auf `1.66.44`.
- Die Agents Anywhere bridge steigt auf `2.1.0-desktop` (Upstream `39b82d4`) und bringt den Patch `agents-anywhere-connector-httpx` mit.

Oberfläche und Bedienung:

- Der Startbildschirm zeigt jetzt das neue Wortzeichen NONEAD / DEEPSEEK HARNESS.
- Die Abschlussseite des Onboardings leitet jetzt zum Eintragen eines API Key an und bietet einen Einstieg zu NONEAD.
- Das Onboarding aktiviert den Plugin-Marktplatz und Computer Use standardmäßig (wirksam ab 2.1.12).

Stabilität:

- Die AA bridge **verwirft Ereignisse**, wenn ihre Warteschlange voll ist, statt abzustürzen.
- Die durch den Upstream-Umbau in rc.2 gebrochenen PTC-Assertions wurden korrigiert.
- CI wird jetzt von `main` statt von `master` ausgelöst.
- Die Dateien `AGENTS.md`, `CLAUDE.md`, `PRIVACY*`, `CONTRIBUTING*` und `CODE_OF_CONDUCT*` im Root wurden entfernt; die Repository-Regeln stehen jetzt nur noch in `README.md` und `docs/`.

## 2.1.12 — 2026-10-19

- Das Onboarding aktiviert den Plugin-Marktplatz (`dsh-market`) und Computer Use standardmäßig, sodass neue Installationen beides ab dem ersten Start haben.

## 2.1.11 — 2026-10-18

- Beide Desktop-Workspaces sind auf `2.1.11` vereinheitlicht, Tests und Dokumentation sind mitgezogen.
- Root-Manifeste und Dokumentation sind auf DSH `0.2.1-rc.2` nachgezogen (zuvor über `0.2.1-rc.1`).
- `aa:prepare-release` kann jetzt einen lokalen Quellbaum statt eines GitHub-Packs verwenden, was Releases offline oder bei knapper Bandbreite erleichtert.

## 2.1.6 — 2026-10-17

- Ein Kompatibilitätspatch für Profil-Plugins behebt, dass profilbezogene Plugins unter neueren Runtimes nicht geladen wurden.
- Die Download-Endpunkte für Updates sind auf `nonead.com` umgezogen; die README enthält nun Anweisungen zum Installieren und Starten des Linux-AppImage.

## 2.0.8 — 2026-10-11

- Alle drei Kanäle sind auf `2.0.8` vereinheitlicht, mit aufgefrischten Icon-Ressourcen, `dshmarket` und aktualisierter Release-Dokumentation.
- Die Upstream-Runtime war bereits zuvor auf `0.2.0-rc.2` gestiegen.

## Bekannte Probleme

- Das In-App-Update unter Linux prüft nur die Version und lädt nie ein Installationspaket herunter; zum Aktualisieren laden Sie ein frisches AppImage herunter.
- Windows-Installationspakete werden noch nicht kryptografisch per Digest geprüft: Der Downloadpfad unterstützt ein serverseitiges `installerSha256`, der Versionsendpunkt veröffentlicht dieses Feld jedoch nicht, sodass nur `ProductName` und `ProductVersion` aus der PE-Versionsressource verglichen werden.
- Ein nicht initialisiertes `deepseek-harness`-Submodul lässt `corepack yarn check:layout` fehlschlagen; normale Builds, der Typecheck und die Tests sind davon nicht betroffen.

