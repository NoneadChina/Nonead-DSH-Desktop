<p align="center">
  <strong>Nonead DSH Desktop · Änderungsprotokoll</strong><br>
  <sub><a href="CHANGELOG.md">中文</a> · <a href="CHANGELOG.en.md">English</a> · <a href="CHANGELOG.ja.md">日本語</a> · <a href="CHANGELOG.es.md">Español</a> · <a href="CHANGELOG.fr.md">Français</a> · Deutsch · <a href="CHANGELOG.ru.md">Русский</a> · <a href="CHANGELOG.pt.md">Português</a></sub>
</p>

# Änderungsprotokoll

Diese Datei dokumentiert die für Nutzer sichtbaren Änderungen an Nonead DSH Desktop. Jede Version hebt die Versionsnummer in beiden Desktop-Workspaces (`nonead-dsh-desktop` und `dsh-plugin-desktop-beta`) gemeinsam an; die Versionsnummer erscheint außerdem in den Dateinamen der Installationspakete, in der Antwort des Update-Endpunkts und im Mapping der direkten Download-URLs, und alle drei müssen übereinstimmen.

Konventionen für die Pflege:

- Jede Veröffentlichung ergänzt einen Eintrag je Sprache (`CHANGELOG.md`, `CHANGELOG.en.md` sowie die Versionen ja/es/fr/de/ru/pt) und aktualisiert die in `CHANGELOG.i18n.yaml` hinterlegten Git-Blob-Hashes; andernfalls schlägt `corepack yarn check:bilingual-docs` fehl.
- Einträge halten ausschließlich Änderungen fest, die Nutzer wahrnehmen können, sowie Grenzänderungen, die Maintainer kennen müssen; reine Refactorings erhalten keinen eigenen Eintrag.
- Die frühere Historie findet sich in den Git-Tags (`v1.7.3`, `v2.0.7`, `v2.0.8`, `v2.1.3`, `v2.1.4`, `v2.1.5`) und in der Commit-Historie.

## 2.3.7 — 2026-12-06

Der Kernel wechselt auf dsh 0.2.3-alpha.4 (Upstream-Commit da0d9842): die gepinnte Laufzeit wächst von 420 auf 434 Pakete, alle 25 dauerhaften Desktop-Patch-Familien werden auf die neuen Build-Artefakte neu aufgespielt, und der mitgelieferte Plugin-Markt sowie die Agents-Anywhere-Brücke werden damit neu gebaut.

- **Kernel**: `@deepseek-ai/dsh` 0.2.3-alpha.3 → 0.2.3-alpha.4; die Kanäle stable und beta pinnen nun je 434 Pakete, neu dabei sind Sitzungsspeicher (`dsh-session-store`, `dsh-session-data`, `dsh-session-auto-resume`), IM-Konnektoren (`dsh-im-connector` samt Lark- und QQ-Variante), `dsh-fs-env` und zehn weitere. Beide Hüllen und der Marktbereich wechseln auf alpha.4, und die 888 Auflösungen plus 50 Patch-Auflösungen werden neu berechnet.
- **Desktop-Anpassungen**: die 25 Patch-Familien (versteckte Slots des Plugin-Managers, die Marke, die Größenberechnung der Unterhaltung, Windows-Sandbox und Subprozess-Schutz, der native Ordnerwähler) werden Familie für Familie auf die minifizierte Ausgabe von alpha.4 neu angewendet – 24 automatisch, 1 von Hand portiert –, jede geprüft mit `git apply`, Byte-Vergleich und `node --check`.
- **Plugins und Brücke**: `billion-context` 0.1.219; der Markt wechselt auf `dshmarket` 1.86.1 mit neu aufgespieltem Desktop-Patch; die Agents-Anywhere-Brücke wird gegen alpha.4 neu bereitgestellt.
- **Dokumentation und Gates**: Architektur, FAQ, READMEs und das Handbuch in neun Sprachen tragen Laufzeitversion und Commit von alpha.4; `check:layout` ist wieder grün (inklusive `verify-layout`, `inspector-compat` und der Prüfung von 434 Paketen in beiden Kanälen).
- **Hinweise**: die `deepseek-harness`-Kopie im Repository ist kein Git-Submodul und mischt Paketversionen, lässt sich also nicht bauen; die Laufzeit stammt stattdessen aus den offiziellen npm-Artefakten `0.2.3-alpha.4` (vier alpha.3-Pakete wurden byteweise gegen das mitgelieferte Manifest geprüft). Windows hat kein ia32, die Installer bleiben x64 und arm64.

## 2.3.6 — 2026-12-06

Die mitgelieferten Plugins sind neu zusammengestellt: Das Gedächtnis wird zu „geschichtet destillierendes Gedächtnis“, Vorlesen und Medienverarbeitung kommen hinzu, automatisches Gedächtnis, Projektgedächtnis und das gepinnte Subagent-Paket entfallen.

- **Mitgelieferte Plugins** Weiterhin 26 vorinstallierte Plugins, aber andere Mischung: `@a9i5k4/dsh-auto-memory` (automatisches Gedächtnis) wird durch `dsh-prime-memory` 0.31.1 (geschichtet destillierendes Gedächtnis) ersetzt; neu sind `@memef1f1y/dsh-plugin-tts` 0.11.0 (Vorlesen, sieben Backends) und `dsh-ffmpeg` 0.7.23 (Medienverarbeitung); `@yolk_vat-y/dsh-project-memory` (Projektgedächtnis) und die gepinnte Kopie von `@deepseek-ai/dsh-tool-subagent` entfallen.
- **Grenzen** Das Werkzeug `subagent` verschwindet damit nicht: Der Kernel-Patch von `@deepseek-ai/dsh-base` lädt dieses Paket direkt, entfernt wurde nur das doppelte gepinnte Archiv im Installer. Das mitgelieferte `dsh-prime-memory` löst beim ersten Start `sqlite-vec`, `@node-rs/jieba` und `dsh-reference-session-collector` aus der Registry auf; unter Windows ARM64 gibt es kein vorkompiliertes `sqlite-vec`, daher fällt die Vektorsuche automatisch auf reine FTS zurück. `dsh-ffmpeg` hängt an `@stardustlc/dsh-updates@0.2.10`, das neben der 0.2.11 von `dsh-remotion` verschachtelt koexistiert.
- **Abhängigkeiten** Zehn Plugins folgen npm latest: `@michengai/dsh-agency-agents` 1.4.3, `@michengai/dsh-archive-manager` 1.5.3, `@michengai/dsh-skills-manager` 1.5.7, `@wenaixi/dsh-superpower` 8.1.6, `dsh-client-auto-continue` 0.22.0, `dsh-context` 0.91.0, `dsh-cost-meter` 1.9.104, `dsh-mcp-connector` 0.2.125, `dsh-remotion` 0.13.9 und `@linxin666/dsh-client-ui-task-board` 0.4.23; `dsh-ppt-master` bleibt auf `6.1.0` gepinnt (das npm-Paket gleichen Namens ist ein anderes Produkt).
- **Dokumentation** Die Plugin-Kapitel des Handbuchs in neun Sprachen wurden für das neue Set neu aufgebaut: Kartennamen, Versionen und Einsatzhinweise folgen `plugin/manifest.json`, die sechs Kategorieüberschriften tragen wieder die echten Zahlen, und der doppelte Rest nach jeder Überschrift ist entfernt.

## 2.3.5 — 2026-11-30

Behebt das weiße Hauptfenster, das nach der Installation auftreten konnte: Das Startfenster prüft jetzt sowohl „ist das Dokument fertig geladen?" als auch „wurde etwas gerendert?", statt aus einem abgeschlossenen Ladevorgang auf ein nutzbares Fenster zu schließen.

- **Fenster** Ein Hauptdokument, das nach 20 Sekunden nicht fertig geladen ist oder ohne gerenderten Inhalt in `#root` fertig wird (auch mit reinem Start-Platzhalter), wird einmal ohne Cache neu geladen. Bei einem zweiten Fehlschlag öffnet sich der Wiederherstellungsassistent und es wird eine `load-stalled`- / `blank-document`-Diagnose mit `readyState`, Anzahl der `#root`-Kinder und Textlänge, Platzhalterkennzeichen und Status fehlgeschlagener Unterressourcen geschrieben.
- **Diagnose** Jeder abgeschlossene Ladevorgang des Hauptdokuments schreibt `load-finish` mit Dauer und Versuchszahl; ein Start, der vor der Host-Bereitschaft stehen bleibt, ist damit nicht mehr nur eine einzelne Zeile.
- **Start** Ladestil und Boot-Skript werden über `<head>` bzw. `<html>` eingefügt statt über das wörtliche `<head>`-Tag; ein Index ohne Head oder mit `<HTML>` verliert sie nicht mehr still, und ein leeres Fenster zeigt zumindest den Ladezustand.
- **Laufzeit** Der Plattform-Anmeldewächter, der unter dsh `0.2.3-alpha.3` mit `undefined.phase` abbrach, ist behoben; die automatische Browser-Anmeldung endet nicht mehr nach dem ersten Start.

Behebt das leere Fenster nach der Erstinstallation: Der Setup-Assistent-Patch in alpha.3 hatte sein Body-Portal verloren, sodass der Assistent in dem `#root` gerendert wurde, das derselbe Ablauf ausblendet – übrig blieb ein dunkles, leeres Fenster.

- **Assistent** Der Setup-Assistent nutzt wieder ein Body-Portal und trägt die Markierung `data-desktop-onboarding-surface`; er bleibt sichtbar, während `#root` ausgeblendet ist.
- **Erstes Bild** Das Hauptfenster zeichnet ab der Erstellung `#0f1115` und zeigt während des Ladens eine Marken-Startseite (NONEAD DEEPSEEK HARNESS + Fortschrittsbalken); es ist nie mehr weiß.
- **Meldung** Das Startskript registriert zuerst `error` / `unhandledrejection` und meldet vor dem Mounten über die Desktop-Brücke an den Hauptprozess; ein Startabsturz öffnet den Wiederherstellungsassistenten.
- **Diagnose** 120-Sekunden-Startfrist, `boot-trace`-Proben pro Sekunde und alle Konsolenausgaben während des Starts; ein ausgeblendetes `#root` ohne sichtbaren Assistenten erfasst `onboarding-surface-hidden` und heilt sich einmal selbst.
- **Absicherung** Nach Resume oder Tray-Verweilen wird ein Screenshot auf ein einfarbiges Bild geprüft, neu gezeichnet und bei Bedarf neu geladen.


Der Kern steigt auf dsh `0.2.3-alpha.3` (`841f76d3`) – zusammen mit der mitgelieferten Laufzeit, den Desktop-Patches, der Abhängigkeitsfamilie und den mitgelieferten Plugins.

- **Laufzeit** dsh `0.2.3-alpha.3` (`841f76d3`); die mitgelieferte Laufzeit wurde mit 420 Paketen neu zusammengestellt: 25 neu (IM, Vorlesen und Sprache, SSH-Umgebungen, Frame-Forwarding, Shared-Texture, Tool-Registry), `tool-executor-native`, `tool-executor-ptc` und `tool-office` entfallen.
- **Abhängigkeiten** die cordis-Familie auf `4.2.0-alpha.2` / `1.2.0-alpha.2` / `1.3.0-alpha.2`, schemastery auf `3.20.0-alpha.2`; pnpm auf `11.28.5`, electron-builder und app-builder-lib auf `26.17.0`, `@earendil-works/pi-ai` auf `1.3.0`, jeweils mit neu aufgelegten Patches.
- **Desktop** alle 24 Desktop-Patches wurden gegen die veröffentlichten alpha.3-Artefakte neu geschrieben und tragen die native Ordnerauswahl, den Plugin-Manager, die Einstellungsseiten und die Gesprächskopfzeile in die neuen Bundles.
- **Brücke** die Agents-Anywhere-Brücke wurde für den alpha.3-Peer-Bereich neu gebaut; die Upstream-Quelle bleibt unverändert.
- **Mitgelieferte Plugins** 26 Plugins gegen npm geprüft (13 aktualisiert); der Release-Commit entfernt `@changfenhuang/dsh-genui` und hebt `dsh-remotion` auf `0.13.7`; `@deepseek-ai/dsh-tool-subagent` folgt dem Kern auf `0.2.3-alpha.3`.
- **Plugin-Markt** dshmarket auf `1.85.1` mit neu aufgelegtem Desktop-Patch.
- **Installer** weiterhin eine Datei pro Architektur und acht Sprachen; das Manifest ist langpfadfähig, und ein altes Deinstallationsprogramm mit Rückgabewert 2 setzt die nicht-atomare Ersetzung an Ort und Stelle fort.
- **Wiederherstellung** Ein erster Start, der sein Datenverzeichnis oder Profil nicht vorbereiten kann, überspringt den Assistenten nicht mehr still: Der Erststart-Assistent bleibt aktiv, und wenn der Wiederherstellungsassistent nicht geöffnet werden kann, erscheint ein nativer Fehler.

- Korrektur: Fehlen oder beschädigte Schnittstellenressourcen werden nun als dunkle Fehlerseite mit Neuinstallationshinweis statt als weiße Systemseite gezeigt; unter Windows 10 wird die GPU-Komposition deaktiviert und das Fenster zeichnet auch verdeckt weiter, was zusammen mit dem dunklen ersten Frame den weißen Startbildschirm beseitigt; der Startbildschirmtext folgt der Oberflächensprache.

## 2.3.3 — 2026-11-25

Die Laufzeit wechselt auf dsh `0.2.3-alpha.2` (`4b399c39`); mitgelieferte Komponenten und vorinstallierte Plugins werden auf die aktuell übernehmbaren Versionen gebracht.

- **Laufzeit** dsh `0.2.3-alpha.2` (`4b399c39`); `engines.node` verlangt nun `^24.22.3 || >=26.13.1`, die verwaltete Laufzeit pinnt Node `24.22.3`.
- **Abhängigkeiten** die cordis-Familie steigt auf `4.2.0-alpha.1` / `1.2.0-alpha.1` / `1.3.0-alpha.1`, schemastery auf `3.20.0-alpha.1`; loader und include kommen zurück zu den offiziellen npm-Paketen, nur cordis bleibt ein lokaler Build.
- **Desktop** der Zugangsdaten-Austausch des Elternprozesses behält das neue Protokoll; `/api` RPC und `/api/remote.mux` reichen den Peer über alle vier Argumente weiter, eine abgebrochene Verbindung wird also nicht mehr mit `1001` geschlossen.
- **Brücke** die Agents-Anywhere-Brücke wird gegen die Laufzeit neu gebaut (`aa12e7a2c181`), alle drei Peers stehen auf `0.2.3-alpha.2`.
- **Mitgelieferte Plugins** alle 27 vorinstallierten Plugins werden auf ihre aktuellen npm-Versionen gebracht (12 Aktualisierungen); `@deepseek-ai/dsh-tool-subagent` folgt der Laufzeit auf `0.2.3-alpha.2`.
- **Plugin-Markt** dshmarket bleibt bei `1.83.3`: `1.84.1` ist veröffentlicht, liegt aber noch im 24-Stunden-Fenster, daher übernimmt die Supply-Chain-Regel des Repositories es noch nicht.
- **Installer** Einzeldatei für zwei Architekturen, acht Sprachen, laufende Instanzen werden vor Installation und Deinstallation beendet, Standardpfad `C:\Program Files\Nonead DSH Desktop` und vorhandener Pfad werden weiterverwendet, alles unverändert.

## 2.3.1 — 2026-11-24

Runtime auf DSH 0.2.3-alpha.1 angehoben: das gesamte Desktop-Projekt wurde darauf neu aufgebaut, einschließlich der Anpassung an die inkompatiblen Kernel-Änderungen:

- Runtime: mitgelieferter DeepSeek Harness von 0.2.2-rc.5 auf **0.2.3-alpha.1** (Upstream-Commit `d98f5d685`, 398 Pakete neu vendored, alle 24 Desktop-Patches auf die neuen Artefakte rebased).
- Desktop-Authentifizierung: der Kernel übergibt dem Host nun pro Start ein zufälliges Geheimnis über eine private `desktop-auth`-IPC-Nachricht; die Shell registriert deshalb den Authentifizierungs-Provider, bevor sie ihre normale URL veröffentlicht. Der alte Token-URL-gegen-Cookie-Austausch entfällt mit dem Kernel.
- Bridge: die Agents-Anywhere-Bridge wird für den neuen Peer-Bereich des Kernels (`0.2.3-alpha.1`) aus demselben Upstream-Commit neu gepackt.
- Mitgelieferte Plugins: alle 27 wurden gegen npm latest geprüft, 18 aktualisiert (`@a9i5k4/dsh-auto-memory` 3.4.4, `dsh-cost-meter` 1.9.87, `dsh-mcp-connector` 0.2.120, `dsh-context` 0.87.1, `dsh-excel-chat` 0.45.0 und weitere); `@deepseek-ai/dsh-tool-subagent` folgt dem Kernel auf **0.2.3-alpha.1**.
- Plugin-Markt: `dshmarket` 1.73.21 → **1.83.3**.
- Installer: der Windows-Installer wird pro Architektur als eine ausführbare Datei ausgeliefert (x64 und arm64); er beendet eine laufende App vor Installation oder Deinstallation und erklärt bei Bedarf in der Systemsprache, warum das nicht möglich war – Vereinfachtes Chinesisch, Englisch, Japanisch, Spanisch, Französisch, Deutsch, Russisch oder brasilianisches Portugiesisch. Die Sprache folgt der Windows-Anzeigesprache und wird nur abgefragt, wenn sie nicht erkannt werden kann.
- Version: Produkt 2.2.14 → **2.3.1** (beide Desktop-Workspaces im Gleichschritt).

## 2.2.14 — 2026-11-19

Runtime auf DSH 0.2.2-rc.5 angehoben, Bridge und mitgelieferte Abhängigkeiten neu gebaut:

- Runtime: mitgeliefertes DeepSeek Harness von 0.2.2-rc.3 auf **0.2.2-rc.5** (Upstream-Commit `9c2670d3b`, 375 Pakete neu vendored, alle 24 Desktop-Patches auf die neuen Artefakte rebased).
- Bridge: die Agents-Anywhere-Bridge wird für den Peer-Bereich von rc.5 neu gepackt (`2.2.0-desktop.caa12e7a2c181.r97f2390e`).
- Mitgelieferte Plugins: alle 27 gegen npm latest geprüft; `dsh-context` geht auf **0.86.0**, die übrigen 26 sind aktuell.
- Plugin-Markt: `dshmarket` 1.73.20 → **1.73.21**, der Desktop-Patch ist an den neuen host-provided-Updatepfad angepasst.
- In-App-Updates: der Windows-Installer übergibt wieder den NSIS-Schalter `--updated`, ein In-Place-Upgrade landet nicht mehr im Zustand „Installer beibehalten".
- Installer-Start: Unter Windows startet das Installationsprogramm jetzt über die System-Shell statt als direkt erzeugter Prozess, sodass Windows seine Benutzerkontensteuerung anzeigt, wenn Administratorrechte nötig sind; startet der Installer gar nicht, zeigt die Update-Karte den ersten Fehlergrund, die Anzahl der Versuche und einen Knopf „Installationsprogramm manuell herunterladen".
- Version: Produkt 2.2.12 → **2.2.14** (beide Desktop-Workspaces im Gleichschritt).

## 2.2.12 — 2026-11-14

Die Laufzeit steigt auf DSH 0.2.2-rc.3, die Agents-Anywhere-Brücke zieht auf 2.2.0 nach, und die mitgelieferten Plugins werden erneut aktualisiert:

- Laufzeit: das gebündelte DeepSeek Harness geht von 0.2.2-rc.2 auf **0.2.2-rc.3** (Upstream-Commit `38a6a5c96`, 375 Pakete neu vendored, alle 24 Desktop-Patches auf die neuen Artefakte neu aufgesetzt).
- Brücke: die Agents-Anywhere-Brücke geht von 2.1.0 auf **2.2.0** (Upstream-Commit `aa12e7a2c1`) mit auf rc.3 ausgerichtetem Peer-Bereich, sodass die Fernsteuerung keine Versionsausnahme mehr schreibt; der Connector-Patch besteht nur noch aus dem SyncFeed-Überlauf-Fallback, der Rest ist upstream.
- Mitgelieferte Plugins: alle 27 wurden gegen npm latest geprüft, 14 sind aktualisiert (etwa `dsh-better-sidebar` 0.32.1 `dsh-mcp-connector` 0.2.120 `@michengai/dsh-agency-agents` 1.3.1 `@deepseek-ai/dsh-tool-subagent` folgt dem Kernel auf 0.2.2-rc.3; `dsh-ppt-master` bleibt bei 6.1.0 (das gleichnamige npm-Paket ist inzwischen ein anderes Produkt).
- Plugin-Markt: `dshmarket` 1.73.17 → 1.73.19.
- Abhängigkeiten: das von rc.3 eingeführte optionale Bundle `@deepseek-ai/dsh-deepseek-chat-import` ergänzt, dazu `@deepseek-ai/dsh-tool-web` aus dessen Laufzeitabschluss.
- Version: Produkt 2.2.10 → **2.2.12** (beide Desktop-Workspaces).

### Mitgelieferte Plugins (27)

Diese 27 Plugins werden mit dem Installer ausgeliefert; nach dem ersten Start lassen sie sich auf der Seite „Plugins“ aktivieren, deaktivieren oder entfernen. Die Zahl hinter jedem Namen ist die mitgelieferte Version.

- `@a9i5k4/dsh-auto-memory` 3.4.5 — Automatisches Gedächtnis. Erinnert vor jeder Aufgabe an frühere Entscheidungen.
- `@changfenhuang/dsh-genui` 0.17.0 — Generative Oberfläche. Zeigt Layouts, Diagramme und Formulare direkt in der Antwort.
- `@deepseek-ai/dsh-tool-subagent` 0.2.3-alpha.2 — Subagent-Delegierung. Übergibt eine eigenständige Aufgabe an ein gewähltes Backend.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Git-Graph. Wechselt Branches und zeigt die Commit-Historie als Graphen.
- `@linxin666/dsh-client-ui-task-board` 0.4.22 — Aufgabenboard. Führt Karten in echten Sitzungen aus, inklusive Cron-Zeitplan.
- `@michengai/dsh-agency-agents` 1.3.2 — Expertenbibliothek. 331 aufrufbare Spezialisten und fünf Expertenteams.
- `@michengai/dsh-archive-manager` 1.5.0 — Sitzungsarchiv. Archiviert, stellt wieder her oder löscht Sitzungen.
- `@michengai/dsh-code-review` 1.0.15 — Code-Review. Ein eigener Subagent prüft den Code und liefert einen Bericht.
- `@michengai/dsh-skills-manager` 1.5.5 — Skill-Verwaltung. Lädt und verwaltet lokale Skills sicher an einer Stelle.
- `@tt-a1i/archify-dsh` 1.2.0 — Architekturdiagramme. Erzeugt Architekturdiagramme aus einer Beschreibung.
- `@wenaixi/dsh-superpower` 8.1.3 — Engineering-Skills. Fünfzehn einzeln schaltbare Ingenieurskompetenzen.
- `@yolk_vat-y/dsh-project-memory` 0.7.2 — Projektgedächtnis. Indexiert Dokumente und Symbole und antwortet mit Quellen.
- `billion-context` 0.1.216 — Kontextkompression. Fasst lange Gespräche zusammen und spart Kontextfenster.
- `dsh-better-sidebar` 0.33.0 — Erweiterte Seitenleiste. Dateien, Editor, Änderungen und Aufgaben in einer Spalte.
- `dsh-client-auto-continue` 0.20.2 — Automatische Fortsetzung. Startet die Anfrage nach einer Unterbrechung erneut.
- `dsh-config-manager` 0.12.0 — Konfigurationsverwaltung. Sichert, stellt wieder her und synchronisiert die Konfiguration.
- `dsh-context` 0.87.1 — Kontextanalyse. Zeigt die Zusammensetzung des Kontexts und komprimiert bei Bedarf.
- `dsh-cost-meter` 1.9.92 — Kostenübersicht. Zählt Token und Ausgaben der Sitzung und der Historie.
- `dsh-excel-chat` 0.45.0 — Tabellen-Chat. Bearbeitet Tabellen in natürlicher Sprache und prüft Formeln.
- `dsh-find-plugins` 0.3.0 — Plugin-Entdeckung. Sucht in fünf Katalogen sowie live auf GitHub und npm.
- `dsh-github-skills` 0.2.1 — GitHub-Skills. GitHub-Workflows, angepasst an mehrere Anbieter.
- `dsh-markitdown` 0.2.2 — Markdown-Konvertierung. Wandelt Dokumente und Webseiten in lesbaren Text um.
- `dsh-mcp-connector` 0.2.121 — MCP-Connector. Verwaltet Verbindungen und sucht verfügbare Werkzeuge.
- `dsh-nonead-prompt-recall` 0.8.8 — Eingabeverlauf. Ruft die vorherige Anweisung mit der Pfeiltaste auf.
- `dsh-nonead-prompt-rewind` 0.6.1 — Gesprächs-Rückspulen. Kehrt zu einer früheren Nachricht zurück und stellt Dateien her.
- `dsh-ppt-master` 6.1.0 — Präsentationen. Erzeugt bearbeitbare PPTX und erweitert bestehende Foliensätze.
- `dsh-remotion` 0.13.4 — Videowerkstatt. Wandelt ein React-Projekt in Video um, mit Vorschau und MP4-Export.

## 2.2.10 — 2026-11-12

Laufzeit auf DSH 0.2.2-rc.2 angehoben, mit Anpassung an die inkompatiblen Änderungen des neuen Kerns:

- Laufzeit: gebündeltes DeepSeek Harness von 0.2.2-rc.1 auf **0.2.2-rc.2** (Upstream-Commit `ddac96760`, 374 Pakete neu vendored, 24 Desktop-Patches neu aufgesetzt). `dsh-experimental-agent-team` heißt jetzt `@deepseek-ai/dsh-agent-team`; Pakete wie `dsh-error` sind nun Peer-Abhängigkeiten, die die Anwendung explizit deklariert.
- Brücke: die Agents-Anywhere-Brücke bleibt auf der 2.1.0-Linie, deren Peer-Bereich vor rc.2 liegt; beim Aktivieren der Fernsteuerung schreibt die Anwendung eine exakte Versionsausnahme in `compatibility.json` des Profils, sodass die Brücke weiter lädt.
- Mitgelieferte Plugins: `@deepseek-ai/dsh-tool-subagent` geht auf 0.2.2-rc.2, passend zur Laufzeit-Abhängigkeitskette; das Paket sinkt von 35 auf **27**: `@linxin666/dsh-client-ui-skill-explorer`, `@weibaohui/skills-management`, `dsh-image-gen`, `dsh-nonead-ursim`, `dsh-nonead-universal-robots`, `dsh-superagent`, `dsh-univer-office` und `dshmarket` verlassen das mitgelieferte Set (der Plugin-Markt wird weiterhin mit fester Version in den Installer gebaut, nur nicht mehr vorinstalliert), sieben weitere folgen npm latest; die vollständige Liste steht unten.
- Dokumentation: die achtsprachigen READMEs und `THIRD_PARTY_NOTICES` folgen den neuen Versionsangaben.
- Version: Produkt 2.2.9 → **2.2.10** (beide Desktop-Workspaces).

### Mitgelieferte Plugins (27)

Diese 27 Plugins werden mit dem Installer ausgeliefert; nach dem ersten Start lassen sie sich auf der Seite „Plugins“ aktivieren, deaktivieren oder entfernen. Die Zahl hinter jedem Namen ist die mitgelieferte Version.

- `@a9i5k4/dsh-auto-memory` 3.4.4 — Automatisches Gedächtnis. Erinnert vor jeder Aufgabe an frühere Entscheidungen.
- `@changfenhuang/dsh-genui` 0.17.0 — Generative Oberfläche. Zeigt Layouts, Diagramme und Formulare direkt in der Antwort.
- `@deepseek-ai/dsh-tool-subagent` 0.2.3-alpha.1 — Subagent-Delegierung. Übergibt eine eigenständige Aufgabe an ein gewähltes Backend.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Git-Graph. Wechselt Branches und zeigt die Commit-Historie als Graphen.
- `@linxin666/dsh-client-ui-task-board` 0.4.21 — Aufgabenboard. Führt Karten in echten Sitzungen aus, inklusive Cron-Zeitplan.
- `@michengai/dsh-agency-agents` 1.3.1 — Expertenbibliothek. 331 aufrufbare Spezialisten und fünf Expertenteams.
- `@michengai/dsh-archive-manager` 1.4.1 — Sitzungsarchiv. Archiviert, stellt wieder her oder löscht Sitzungen.
- `@michengai/dsh-code-review` 1.0.14 — Code-Review. Ein eigener Subagent prüft den Code und liefert einen Bericht.
- `@michengai/dsh-skills-manager` 1.5.3 — Skill-Verwaltung. Lädt und verwaltet lokale Skills sicher an einer Stelle.
- `@tt-a1i/archify-dsh` 1.2.0 — Architekturdiagramme. Erzeugt Architekturdiagramme aus einer Beschreibung.
- `@wenaixi/dsh-superpower` 8.1.2 — Engineering-Skills. Fünfzehn einzeln schaltbare Ingenieurskompetenzen.
- `@yolk_vat-y/dsh-project-memory` 0.7.1 — Projektgedächtnis. Indexiert Dokumente und Symbole und antwortet mit Quellen.
- `billion-context` 0.1.216 — Kontextkompression. Fasst lange Gespräche zusammen und spart Kontextfenster.
- `dsh-better-sidebar` 0.32.1 — Erweiterte Seitenleiste. Dateien, Editor, Änderungen und Aufgaben in einer Spalte.
- `dsh-client-auto-continue` 0.20.2 — Automatische Fortsetzung. Startet die Anfrage nach einer Unterbrechung erneut.
- `dsh-config-manager` 0.12.0 — Konfigurationsverwaltung. Sichert, stellt wieder her und synchronisiert die Konfiguration.
- `dsh-context` 0.87.1 — Kontextanalyse. Zeigt die Zusammensetzung des Kontexts und komprimiert bei Bedarf.
- `dsh-cost-meter` 1.9.87 — Kostenübersicht. Zählt Token und Ausgaben der Sitzung und der Historie.
- `dsh-excel-chat` 0.45.0 — Tabellen-Chat. Bearbeitet Tabellen in natürlicher Sprache und prüft Formeln.
- `dsh-find-plugins` 0.3.0 — Plugin-Entdeckung. Sucht in fünf Katalogen sowie live auf GitHub und npm.
- `dsh-github-skills` 0.2.1 — GitHub-Skills. GitHub-Workflows, angepasst an mehrere Anbieter.
- `dsh-markitdown` 0.2.2 — Markdown-Konvertierung. Wandelt Dokumente und Webseiten in lesbaren Text um.
- `dsh-mcp-connector` 0.2.120 — MCP-Connector. Verwaltet Verbindungen und sucht verfügbare Werkzeuge.
- `dsh-nonead-prompt-recall` 0.8.8 — Eingabeverlauf. Ruft die vorherige Anweisung mit der Pfeiltaste auf.
- `dsh-nonead-prompt-rewind` 0.6.1 — Gesprächs-Rückspulen. Kehrt zu einer früheren Nachricht zurück und stellt Dateien her.
- `dsh-ppt-master` 6.1.0 — Präsentationen. Erzeugt bearbeitbare PPTX und erweitert bestehende Foliensätze.
- `dsh-remotion` 0.13.1 — Videowerkstatt. Wandelt ein React-Projekt in Video um, mit Vorschau und MP4-Export.

## 2.2.9 — 2026-11-10

Die Laufzeit wechselt auf DSH 0.2.2-rc.1, das mitgelieferte Plugin-Set erreicht 35, und der Installationsassistent erzählt das anders:

- Laufzeit: das mitgelieferte DeepSeek Harness wechselt von 0.2.2-alpha.3 auf **0.2.2-rc.1** (Upstream-Commit `66491b0`, mit der cordis-Familie auf 4.1.0 und schemastery 3.19.0). `vendor/dsh-runtime/0.2.2-rc.1` wird aus dem lokalen Upstream-Checkout als 373 Pakete neu gebaut, mit exakt demselben Paketsatz wie die vorherige Version; alle 24 Desktop-Patches werden auf die neuen Artefakte neu aufgesetzt, die `resolutions` im Wurzelverzeichnis und die DSH-Abhängigkeiten beider Desktop-Workspaces zeigen auf die neue Version, und `yarn check:vendored-runtime` läuft für beide Kanäle durch.
- Onboarding: Der Schritt „sofort einsatzbereit“ des Installationsassistenten listet nicht mehr zuerst alle Plugins auf, sondern erklärt nur nach Kategorien, was das vorinstallierte Set leisten kann; nach dem Start der Installation zeigt jedes Plugin bei seiner Runde Name, Version, Kategorie und vollständige Beschreibung und dankt seinem Autor – „Danke an X für dieses Plugin“.
- Mitgelieferte Plugins: Das Set wächst von 30 auf **35** und nimmt `@changfenhuang/dsh-genui`, `@deepseek-ai/dsh-tool-subagent`, `@linxin666/dsh-client-ui-task-board`, `@weibaohui/skills-management`, `billion-context`, `dsh-client-auto-continue`, `dsh-cost-meter`, `dsh-markitdown`, `dsh-nonead-prompt-rewind`, `dshmarket` auf; `dsh-api-client`, `dsh-design`, `dsh-doc-reader`, `dsh-rewind-plugin`, `@kenz1117/dsh-ui-usage-billing` verlassen das mitgelieferte Set.
- Plugin-Aktualisierung: `dsh-ppt-master` 6.1.0 → 6.1.0, `dsh-config-manager` 0.12.0 → 0.6.0, `@michengai/dsh-skills-manager` 1.5.3 → 1.4.0, `dsh-better-sidebar` 0.32.1 → 0.30.1, `dsh-context` 0.87.1 → 0.83.0, die übrigen folgen npm latest.
- Plugin-Manifest: `plugin/manifest.json` steigt auf v4; jeder Eintrag trägt nun eine Kategorie und einen Autor, woraus sich Gruppierung und Danksagung im Installationsassistenten ergeben.
- Version: Produkt 2.2.6 → **2.2.9** (beide Desktop-Workspaces wandern gemeinsam).
- Startwarnung: Ein Profile ohne aktivierte Fernsteuerung schreibt die Bridge-Zeile nicht mehr in seine cordis-Ebene, daher erscheint `patch: entry "agents-anywhere-bridge-next" not found` nicht mehr bei jedem Start; Profile mit aktivierter Funktion behalten die bisherige Zeile samt der Umleitungen der gepackten Installation.
- Mitgelieferte Plugins: `dsh-nonead-ursim` geht auf **0.3.15** mit einer simulationsbezogenen Beschreibung (zuvor war sie bytegleich mit dem Echtroboter-Plugin `dsh-nonead-universal-robots`, was zur Installation für Hardware-Abläufe verleitete).
- Integrierte Brücke: die Agents-Anywhere-Brücke wechselt auf die **2.1.0**-Linie (Upstream-Tag `v2.1.0`). AA verlangt, das Plugin zusammen mit einem MINOR-Sprung von Desktop/Connector zu aktualisieren, sonst bleibt die lokale Verbindung im Wartezustand. Das Artefakt ist weiterhin die selbst gebaute Desktop-Variante, deren Connector-Robustheits-Patch auf 2.1.0 neu aufgesetzt wurde.
- Plugin-Aktualisierungen: `@michengai/dsh-archive-manager` 1.4.1 `dsh-config-manager` 0.12.0 `dsh-context` 0.87.1 `dshmarket` 1.73.17.

### Mitgelieferte Plugins (35)

Diese 35 Plugins werden mit dem Installer ausgeliefert; nach dem ersten Start lassen sie sich auf der Seite „Plugins“ aktivieren, deaktivieren oder entfernen. Die Zahl hinter jedem Namen ist die mitgelieferte Version.

- `@a9i5k4/dsh-auto-memory` 3.4.4 — Automatisches Gedächtnis. Erinnert vor jeder Aufgabe an frühere Entscheidungen.
- `@changfenhuang/dsh-genui` 0.17.0 — Generative Oberfläche. Zeigt Layouts, Diagramme und Formulare direkt in der Antwort.
- `@deepseek-ai/dsh-tool-subagent` 0.2.3-alpha.1 — Subagent-Delegierung. Übergibt eine eigenständige Aufgabe an ein gewähltes Backend.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Git-Graph. Wechselt Branches und zeigt die Commit-Historie als Graphen.
- `@linxin666/dsh-client-ui-skill-explorer` 0.4.16 — Skill-Center. Durchsucht, aktiviert oder löscht geladene Skills.
- `@linxin666/dsh-client-ui-task-board` 0.4.21 — Aufgabenboard. Führt Karten in echten Sitzungen aus, inklusive Cron-Zeitplan.
- `@michengai/dsh-agency-agents` 1.3.1 — Expertenbibliothek. 331 aufrufbare Spezialisten und fünf Expertenteams.
- `@michengai/dsh-archive-manager` 1.4.1 — Sitzungsarchiv. Archiviert, stellt wieder her oder löscht Sitzungen.
- `@michengai/dsh-code-review` 1.0.14 — Code-Review. Ein eigener Subagent prüft den Code und liefert einen Bericht.
- `@michengai/dsh-skills-manager` 1.5.3 — Skill-Verwaltung. Lädt und verwaltet lokale Skills sicher an einer Stelle.
- `@tt-a1i/archify-dsh` 1.2.0 — Architekturdiagramme. Erzeugt Architekturdiagramme aus einer Beschreibung.
- `@weibaohui/skills-management` 0.9.3 — Skill-Marktplatz. Verwaltet lokale Skills und einen Katalog mit über 6600 Einträgen.
- `@wenaixi/dsh-superpower` 8.1.2 — Engineering-Skills. Fünfzehn einzeln schaltbare Ingenieurskompetenzen.
- `@yolk_vat-y/dsh-project-memory` 0.7.1 — Projektgedächtnis. Indexiert Dokumente und Symbole und antwortet mit Quellen.
- `billion-context` 0.1.216 — Kontextkompression. Fasst lange Gespräche zusammen und spart Kontextfenster.
- `dsh-better-sidebar` 0.32.1 — Erweiterte Seitenleiste. Dateien, Editor, Änderungen und Aufgaben in einer Spalte.
- `dsh-client-auto-continue` 0.20.2 — Automatische Fortsetzung. Startet die Anfrage nach einer Unterbrechung erneut.
- `dsh-config-manager` 0.12.0 — Konfigurationsverwaltung. Sichert, stellt wieder her und synchronisiert die Konfiguration.
- `dsh-context` 0.87.1 — Kontextanalyse. Zeigt die Zusammensetzung des Kontexts und komprimiert bei Bedarf.
- `dsh-cost-meter` 1.9.87 — Kostenübersicht. Zählt Token und Ausgaben der Sitzung und der Historie.
- `dsh-excel-chat` 0.45.0 — Tabellen-Chat. Bearbeitet Tabellen in natürlicher Sprache und prüft Formeln.
- `dsh-find-plugins` 0.3.0 — Plugin-Entdeckung. Sucht in fünf Katalogen sowie live auf GitHub und npm.
- `dsh-github-skills` 0.2.1 — GitHub-Skills. GitHub-Workflows, angepasst an mehrere Anbieter.
- `dsh-image-gen` 0.11.1 — Bilderzeugung. Erzeugt und bearbeitet Bilder über mehrere Anbieter.
- `dsh-markitdown` 0.2.2 — Markdown-Konvertierung. Wandelt Dokumente und Webseiten in lesbaren Text um.
- `dsh-mcp-connector` 0.2.120 — MCP-Connector. Verwaltet Verbindungen und sucht verfügbare Werkzeuge.
- `dsh-nonead-prompt-recall` 0.8.8 — Eingabeverlauf. Ruft die vorherige Anweisung mit der Pfeiltaste auf.
- `dsh-nonead-prompt-rewind` 0.6.1 — Gesprächs-Rückspulen. Kehrt zu einer früheren Nachricht zurück und stellt Dateien her.
- `dsh-nonead-universal-robots` 0.8.6 — UR-Roboterarme. Steuert Universal-Robots-Arme in natürlicher Sprache.
- `dsh-nonead-ursim` 0.3.15 — UR-Simulation. Prüft Trajektorien offline, bevor der echte Arm bewegt wird.
- `dsh-ppt-master` 6.1.0 — Präsentationen. Erzeugt bearbeitbare PPTX und erweitert bestehende Foliensätze.
- `dsh-remotion` 0.13.1 — Videowerkstatt. Wandelt ein React-Projekt in Video um, mit Vorschau und MP4-Export.
- `dsh-superagent` 0.1.0 — Proaktiver Agent. Wandelt autorisierte Anfragen in ausgeführte Tickets um.
- `dsh-univer-office` 0.4.0 — Office-Integration. Tabellen, Dokumente und Präsentationen direkt in DSH bearbeiten.
- `dshmarket` 1.73.17 — Plugin-Marktplatz. Durchsucht und installiert Community-Plugins visuell.

## 2.2.6 — 2026-11-03

Die Laufzeit wechselt auf DSH 0.2.2-alpha.3, und das mitgelieferte Plugin-Set erreicht 30:

- Laufzeit: das mitgelieferte DeepSeek Harness wechselt von 0.2.2-alpha.2 auf **0.2.2-alpha.3** (Upstream-Commit `05b1cae`, inklusive der Vendor-Aktualisierung cordis 4.0.6-alpha.2 und cosmokit 1.8.7-alpha.2). `vendor/dsh-runtime/0.2.2-alpha.3` wird aus dem lokalen Upstream-Checkout als 373 Pakete neu gebaut, und sowohl die `resolutions` im Wurzelverzeichnis als auch beide Desktop-Workspaces zeigen auf die neue Version; `yarn check:vendored-runtime` läuft für beide Kanäle durch.
- Neues Plugin: `dsh-superagent` 0.1.0 (Forschungsprototyp von DeepSeek: beobachtet GitHub und Feishu, wandelt autorisierte Anfragen in Tickets um, die in eigenen Sitzungen laufen, und ein Web-Panel bündelt, was einen Menschen braucht; gebaut aus `deepseek-ai/dsh-superagent-prototype` mit dessen offizieller Build-Kette).
- Plugin-Aktualisierung: `dsh-remotion` wechselt auf 0.10.4 und `dsh-design` ersetzt das unveröffentlichte `dsh-design-skills`; `@michengai/dsh-agency-agents` 1.3.1 `@michengai/dsh-archive-manager` 1.4.1 `@michengai/dsh-code-review` 1.0.14 `@michengai/dsh-skills-manager` 1.5.3 `dsh-config-manager` 0.12.0 `dsh-context` 0.87.1 und `dsh-rewind-plugin` 0.19.2 folgen npm latest.
- Mitgelieferter Markt: `dshmarket` wechselt auf 1.73.9.
- Werkzeuge: neues `yarn plugins:update` aktualisiert alle Archive in `plugin/` auf npm latest und baut das Manifest neu.
- Version: Produkt 2.2.5 → **2.2.6** (beide Desktop-Workspaces wandern gemeinsam).

### Mitgelieferte Plugins (30)

Diese 30 Plugins werden mit dem Installer ausgeliefert; nach dem ersten Start lassen sie sich auf der Seite „Plugins“ aktivieren, deaktivieren oder entfernen. Die Zahl hinter jedem Namen ist die mitgelieferte Version.

- `@a9i5k4/dsh-auto-memory` 3.4.4 — Automatisches Gedächtnis. Injiziert vor einer Aufgabe die relevanten früheren Arbeiten und bereits getroffenen Entscheidungen, ohne dass man danach fragen muss; der gesammelte Kontext bleibt auf diesem Rechner und ist weiterhin durchsuchbar.
- `@kenz1117/dsh-ui-usage-billing` 1.8.1 — Nutzungs- und Kostenübersicht. Bündelt Verbrauchskennzahlen und Ausgabendetails in der Seitenleiste, damit sich die Kosten jederzeit prüfen lassen.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Git-Branchgraph. Zeichnet Commit-Historie und Branch-Verlauf und erlaubt den Branchwechsel aus einer leeren Sitzung, ohne ins Terminal zurückzugehen.
- `@linxin666/dsh-client-ui-skill-explorer` 0.4.14 — Skill-Center. Durchsucht geladene Skills nach Herkunft, zeigt ihren Zweck und macht sichtbar, welche Komponente eine Fähigkeit bereitstellt.
- `@michengai/dsh-agency-agents` 1.3.1 — Expertenbibliothek. Enthält 331 aufrufbare Spezialisten aus Engineering, Design, Marketing, Recht und weiteren Bereichen; wenn eine Fachbeurteilung nötig ist, wird der passende Experte aufgerufen, statt die Hauptsitzung raten zu lassen.
- `@michengai/dsh-archive-manager` 1.4.1 — Sitzungsarchiv. Archiviert, stellt wieder her, markiert als Favorit und löscht Sitzungen endgültig und diagnostiziert beschädigte Sitzungsprotokolle, sodass das Aufräumen keine noch benötigten Aufzeichnungen vernichtet.
- `@michengai/dsh-code-review` 1.0.14 — Code-Review. Ein Review-Ablauf im Codex-Stil, ausgeführt von einem nativen, eigenständigen Sub-Agenten, mit frei wählbarem Prüfumfang (Änderungen, Commit-Bereich oder ganzes Repository).
- `@michengai/dsh-skills-manager` 1.5.3 — Skill-Verwaltung. Lädt lokale Agent-Skills an einer Stelle und verwaltet sie sicher, mit Herkunft und Aktivierungsstatus auf einen Blick.
- `@tt-a1i/archify-dsh` 1.2.0 — Architekturdiagramme. Wandelt Systemstrukturen oder Geschäftsprozesse in interaktive Architektur-, Ablauf-, Sequenz-, Datenfluss- und Zustandsdiagramme um.
- `@wenaixi/dsh-superpower` 8.1.2 — Engineering-Skill-Paket. Fünfzehn superpowers-Engineering-Skills, auf Chinesisch und Englisch nutzbar.
- `@yolk_vat-y/dsh-project-memory` 0.7.1 — Projektgedächtnis. Indexiert Dokumente (PDF, Markdown) und Codesymbole, damit spätere Fragen durch Abruf statt durch erneutes Lesen beantwortet werden.
- `dsh-api-client` 0.2.0 — API-Debugging. Sendet HTTP-Anfragen und zeigt Antworten im Editor, für die Arbeit an Schnittstellen.
- `dsh-better-sidebar` 0.32.1 — Eine bessere Seitenleiste. Fasst Dateibaum, Editor, Änderungen, Aufgaben und Seitenchat in einer Spalte zusammen, je Sitzung getrennt; außerdem stellt sie anderen Plugins einen Dienst zur Registrierung von Seitenleisten-Registern und Dateibetrachtern bereit.
- `dsh-config-manager` 0.12.0 — Konfigurationsverwaltung. Sicherung, Wiederherstellung, Export, Import, Migration und Synchronisierung der DSH-Konfiguration, damit sich die Umgebung auf einen anderen Rechner oder nach einer Neuinstallation übertragen lässt.
- `dsh-context` 0.87.1 — Kontexttransparenz und -verwaltung. Zeigt die aktuelle Kontextbelegung und komprimiert, wenn sie sich dem Limit nähert.
- `dsh-design` 0.2.0 — Designsystem-Fähigkeiten. Schränkt Designentscheidungen ein und misst mit `design_audit` Schriftskala, Kontrast, Abstände und Palettenabweichung auf gerenderten Seiten.
- `dsh-doc-reader` 0.2.0 — Dokumentenleser. Liest den Textkörper von PDF-, Word- und ähnlichen Dateien aus, damit das Modell das Dokument selbst statt nur seinen Dateinamen sieht.
- `dsh-excel-chat` 0.45.0 — Tabellen-Chat. Bearbeitet Excel-Arbeitsblätter in natürlicher Sprache, ohne Funktionen oder Zellkoordinaten auswendig zu lernen.
- `dsh-find-plugins` 0.3.0 — Plugin-Suche. Durchsucht Plugins in fünf Community-Katalogen und führt Live-Suchen auf GitHub und npm aus.
- `dsh-github-skills` 0.2.1 — GitHub-Workflow-Skills. Abgeleitet von den GitHub-Skills von OpenAI Codex.
- `dsh-image-gen` 0.10.2 — Bilderzeugung. Verbindet sich mit Gemini, OpenAI und ähnlichen Anbietern zum Erzeugen und Bearbeiten von Bildern.
- `dsh-mcp-connector` 0.2.120 — MCP-Connector. Verbindet MCP-Dienste und bietet eine einheitliche Werkzeugsuche und -ausführung über sie hinweg.
- `dsh-nonead-prompt-recall` 0.8.8 — Eingabeverlauf. Mit ↑ im leeren Eingabefeld wird die vorherige Anweisung wieder aufgerufen.
- `dsh-nonead-universal-robots` 0.8.5 — UR-Roboterarme. Steuert Universal-Robots-Arme direkt in natürlicher Sprache, ohne Skripte von Hand zu schreiben.
- `dsh-nonead-ursim` 0.3.13 — UR-Simulation. Entwickelt Armbewegungen in einem Offline-Simulator, damit sich eine Trajektorie prüfen lässt, bevor echte Hardware angefasst wird.
- `dsh-ppt-master` 6.1.0 — Präsentationserzeugung. Erzeugt Foliensätze aus den gelieferten Inhalten.
- `dsh-remotion` 0.13.1 — Videoproduktion. Rendert Video aus einem React-Projekt innerhalb von DSH.
- `dsh-rewind-plugin` 0.19.2 — Gesprächs-Rückspulen. Setzt die Unterhaltung im selben Fenster zurück und stellt dabei die Dateien des Arbeitsbereichs wieder her.
- `dsh-superagent` 0.1.0 — Superagent-Prototyp. Beobachtet GitHub und Feishu, wandelt autorisierte Anfragen in Tickets um, die in eigenen Sitzungen laufen, und ein Web-Panel bündelt, was einen Menschen braucht (Forschungsprototyp von DeepSeek, kein offizielles Produkt).
- `dsh-univer-office` 0.4.0 — Office-Dokumente. Integration von DSH und Univer für Tabellen, Dokumente und Präsentationen.

## 2.2.4 — 2026-10-31

Versionserhöhung ohne funktionale Änderungen:

- Version: Produkt 2.2.3 → **2.2.4** (beide Desktop-Arbeitsbereiche synchron).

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
