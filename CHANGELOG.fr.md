<p align="center">
  <strong>Nonead DSH Desktop · Journal des modifications</strong><br>
  <sub><a href="CHANGELOG.md">中文</a> · <a href="CHANGELOG.en.md">English</a> · <a href="CHANGELOG.ja.md">日本語</a> · <a href="CHANGELOG.es.md">Español</a> · Français · <a href="CHANGELOG.de.md">Deutsch</a> · <a href="CHANGELOG.ru.md">Русский</a> · <a href="CHANGELOG.pt.md">Português</a></sub>
</p>

# Journal des modifications

Ce fichier consigne les changements de Nonead DSH Desktop visibles par l’utilisateur. Chaque version élève de concert le numéro de version dans les deux espaces de travail de bureau (`nonead-dsh-desktop` et `dsh-plugin-desktop-beta`) ; ce numéro apparaît aussi dans le nom des fichiers d’installation, dans la réponse du point d’accès de mise à jour et dans l’association de l’URL de téléchargement directe, et les trois doivent concorder.

Conventions de maintenance :

- Chaque version ajoute une entrée par langue (`CHANGELOG.md`, `CHANGELOG.en.md` et les versions ja/es/fr/de/ru/pt) et rafraîchit les hachages de blob Git enregistrés dans `CHANGELOG.i18n.yaml`, sans quoi `corepack yarn check:bilingual-docs` échoue.
- Les entrées ne décrivent que les changements perceptibles par l’utilisateur et les changements de limite que les responsables de maintenance doivent connaître ; les refactorisations pures ne font pas l’objet d’une entrée.
- L’historique plus ancien se trouve dans les étiquettes Git (`v1.7.3`, `v2.0.7`, `v2.0.8`, `v2.1.3`, `v2.1.4`, `v2.1.5`, `v2.3.8`) et dans le journal des commits.

## 4.1.2 — 2027-01-02

Sortie de mise à niveau du noyau après 4.1.1 : le noyau passe à DSH 0.4.1-alpha.2, les 24 correctifs de bureau sont re-basés, la famille cordis passe en alpha.3 avec la shell de bureau adaptée à ses API, le bridge AA est re-stagé avec les nouveaux peers du noyau et le plugin inclus dsh-cost-meter est mis à jour ; la fenêtre de rétention vendor est déplacée. Aucune autre nouvelle fonctionnalité d’interface.

- Noyau : le runtime passe à DSH `0.4.1-alpha.2` (upstream `361c7c02`, 453 tarballs de l’official profile — un paquet de verrouillage de fichiers `dsh-file-lock` de plus qu’alpha.1, dont la persistance de sessions se sert désormais comme verrou de fichier) ; `upstream.json` re-pine les deux canaux d’un coup ; `vendor/dsh-runtime/0.4.1-alpha.2` entre dans l’arbre, et les `resolutions` de la racine ainsi que toute la famille de dépendances `@deepseek-ai/dsh*` des deux espaces de travail de bureau sont réécrites avec lui.
- Re-base des correctifs : les 24 correctifs de bureau sont portés tous sur `0.4.1-alpha.2` et passent la vérification d’application un par un — 16 portés proprement ; cinq bundles minifiés sur une ligne (plugin-manager, primitives, settings-account, settings-general, sidebar) portés via des fusions à trois voies au niveau du caractère, et settings-account conserve à la fois la superposition `DSH_CLIENT_VERSION` du bureau et l’enregistrement de la fente d’onboarding ; `dsh-app-boot` et `dsh-hmr` portés via fusion à trois voies (la sémantique Nonead d’inclusion de la racine de unmount et de surveillance du public-loader embedding cohabite avec la marque shutting-down upstream) ; `dsh-web-frontend` remappé après le renommage d’assets upstream (le wordmark de boot « NONEAD DEEPSEEK HARNESS » est réécrit dans le chunk nouveau).
- Fenêtre de rétention : le répertoire runtime `0.4.0-alpha.1` et son groupe de correctifs sont retirés ; `0.4.0-rc.2`, `0.4.0-rc.1` et `0.4.1-alpha.1` sont conservés comme la fenêtre historique N=3.
- Famille Cordis élevée : `cordis` `4.3.1-alpha.3`, cordis-plugin-group/include/loader `1.3.1-alpha.3`, cordis-plugin-timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3` et `cosmokit` `1.11.1-alpha.3` — les `resolutions` de la racine gagnent 14 clés et les chaînes peer/dev des deux shells et du marché sont synchronisées ; la shell de bureau s’adapte aux changements d’API upstream (`ctx.on()` renvoie désormais `Disposable<void>`, `reflect.get()` passe à un seul paramètre), le plugin `desktop-office` déclare `inject: ['tools']` pour corriger l’ordonnancement du loader (évitant qu’un `ctx.use` imbriqué attende un fiber pending) et les tests associés sont mis à jour avec lui ; toutes les vérifications beta (typecheck + 1876 cas vitest) passent.
- Bridge AA : `dsh-bridge-next` reste épinglé sur Agents Anywhere v3.0.1 (commit `ad2a9272`) et est re-stagé avec les peers du noyau `0.4.1-alpha.2` comme `2.2.0-desktop.cad2a92726e35.rc4268111` ; `dsh-agent-bridge` `1.2.1` inchangé ; `aa:check` passe.
- Plugins inclus : `dsh-cost-meter` `1.9.152` → `1.9.156`, avec le manifeste et l’integrity reconstruits avec lui ; `plugins:check-updates` confirme que les 20 autres sont déjà en npm latest (l’épinglé `dsh-ppt-master` `6.1.0` inchangé) ; `THIRD_PARTY_NOTICES.md` est régénéré contre le nouveau graphe de dépendances.
- Provenance : `nonead-dsh-desktop/upstream-reference.json` est mis à jour vers la référence `361c7c02` / `0.4.1-alpha.2`.
- Synchronisation des versions : `nonead-dsh-desktop` et `dsh-plugin-desktop-beta` passent à `4.1.2` ensemble ; README, changelog et le manuel utilisateur en neuf langues mis à jour en conséquence.

## 4.1.1 — 2027-01-01

Sortie de mise à niveau du noyau après 4.0.3 : le noyau passe à DSH 0.4.1-alpha.1, les 24 correctifs de bureau sont re-basés, les plugins inclus sont re-basés à 21 et les activations par défaut de l’assistant et des profils atterrissent (Recherche de sessions, Mode discussion, Mode classique), le bridge AA est re-stagé avec les nouveaux peers du noyau et la fenêtre de rétention vendor est déplacée ; la carte Mises à jour de l'application gagne le pré-téléchargement silencieux. Aucune autre nouvelle fonctionnalité d'interface.

- Noyau : le runtime passe à DSH `0.4.1-alpha.1` (upstream `c66d0951`, 452 tarballs de l'official profile — trois paquets de plus que rc.2, la hiérarchie de l'exécuteur de shell s'étant séparée dans `dsh-shell-local`) ; `upstream.json` re-pine les deux canaux d'un coup ; `vendor/dsh-runtime/0.4.1-alpha.1` entre dans l'arbre, et les `resolutions` de la racine ainsi que toute la famille de dépendances `@deepseek-ai/dsh*` des deux espaces de travail de bureau sont réécrites avec lui. L'arbre de code du harness a été vérifié fichier par fichier contre les SHA de Git blob (27228 fichiers, zéro manquant, zéro différence), onze fichiers orphelins laissés par d'anciens lots ont été supprimés et une reconstruction propre a corrigé les fausses erreurs de compilation incrémentale causées par de vieux artefacts rc.2.
- Re-base des correctifs : les 24 correctifs de bureau sont portés tous sur `0.4.1-alpha.1` et passent la vérification d'application un par un — 16 portés proprement ; `dsh-web-frontend` et `dsh` portés après les renommages de chunk upstream (index-B4LutSwI → index-v44a7eEM, nouveaux noms de chunk bin/profile-boot) ; cinq bundles minifiés sur une ligne (plugin-manager, primitives, settings-account, settings-general, sidebar) portés via des fusions à trois voies au niveau du caractère avec lignes rétrécies et chunks, et settings-account conserve à la fois le changement de chaîne de version upstream et la superposition `DSH_CLIENT_VERSION` du bureau ainsi que l'enregistrement de la fente d'onboarding ; util-file-operations a vu deux hunks appliqués proprement, les hunks du site de publish absorbés par une restructuration upstream et le dernier site de mode BigInt bouclé avec l'équivalent `modeBits`.
- Fenêtre de rétention : le répertoire runtime `0.3.0-rc.5` et ses 27 correctifs sont retirés ; `0.4.0-rc.2`, `0.4.0-rc.1` et `0.4.0-alpha.1` sont conservés comme la fenêtre historique N=3.
- Adaptation des espaces de travail de bureau : les deux espaces ajoutent la dépendance peer `@deepseek-ai/dsh-shell-local` (requise par la chaîne de classes de base `SandboxPwshExecutor` après la séparation de la hiérarchie de l'exécuteur) ; les 36 résumés de provenance de `nonead-dsh-desktop/upstream-reference.json` sont recalculés contre l'arbre nouveau ; la version de référence de PLAN.md est synchronisée.
- Plugins inclus (re-basés vers 21) : le rafraîchissement du 12-31 a d’abord fait passer 4 plugins en npm latest — `task-board` `0.4.45`, `agency-agents` `1.6.7`, `archive-manager` `1.12.4`, `client-auto-continue` `0.24.3` ; le commit `0d19c8bd` a ensuite supprimé 8 plugins inclus — `dsh-client-auto-continue`, `dsh-excel-chat`, `dsh-find-plugins`, `dsh-github-skills`, `dsh-prime-memory`, `dsh-skill-harbor`, `@linxin666/dsh-client-ui-git-graph`, `@linxin666/dsh-client-ui-task-board` — portant `plugin/` à 20 archives ; la touche finale a mis à jour 5 de plus — `dsh-genui` `0.3.7` remplacé par `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — et ajouté `@furongjun1999/dsh-memory` `0.12.1` (graphe cognitif Lingshu), soit 21 au total ; `dsh-ppt-master` reste épinglé sur le `6.1.0` maintenu localement ; la table des runtimes de compatibilité gagne `0.4.1-alpha.1`, et le manifeste ainsi que l’integrity sont reconstruits avec lui.
- Marché inclus : `dshmarket` `1.88.11` → `1.89.4` (synchronisé dans les deux espaces de travail de bureau) ; le correctif `.yarn/patches/dshmarket-desktop.patch` est re-basé et `THIRD_PARTY_NOTICES.md` synchronisé avec lui ; la dépendance `ajv` de `dsh-community-market` passe de `^8.20.0` à `^8.21.0`.
- Activations par défaut de l’assistant et des profils : terminer l’assistant de configuration initiale ajoute `@deepseek-ai/dsh-experimental-session-search` à la liste des bundles expérimentaux (`ONBOARDING_EXPERIMENTAL_BUNDLES`, désormais 14 entrées) et l’écrit dans les bundles du profil — le plugin Recherche de sessions est activé par défaut dans le groupe Expérimental de la page Plugins, sa dépendance étant déjà embarquée avec le noyau `0.4.1-alpha.1` ; les nouveaux profils activent aussi par défaut le Mode discussion (ligne `ui-agent-preset`, module `@deepseek-ai/dsh-client-ui-agent-preset`) et le Mode classique (ligne `agent-preset-registry`, module `@deepseek-ai/dsh-agent-preset-registry`) via des remplacements de ligne en user-patch, le même mécanisme que l’activation par défaut de l’Utilisation de l’ordinateur.
- Bridge AA : `dsh-bridge-next` reste épinglé sur Agents Anywhere v3.0.1 (commit `ad2a9272`) et est re-stagé avec les peers du noyau `0.4.1-alpha.1` comme `2.2.0-desktop.cad2a92726e35.reee905de` ; `dsh-agent-bridge` `1.2.1` inchangé.
- Pré-téléchargement silencieux des mises à jour : dans Réglages → Réglages du bureau → Mises à jour de l'application, dès qu'une vérification (au démarrage, la vérification en arrière-plan toutes les 6 heures, la barre des tâches ou manuelle) trouve une nouvelle version, l'installeur se télécharge tout seul — inutile de cliquer d'abord sur « Télécharger la mise à jour » ; les téléchargements reprennent côté serveur (Range/206) : une interruption, y compris une fermeture/redémarrage de l'application, continue depuis le fichier partiel conservé au lieu de recommencer ; une fois le téléchargement vérifié, la carte attend sur « Installer et redémarrer » que l'utilisateur clique. Ignorer une version, les notes de version et le nouvel essai après un échec d'installation restent inchangés.
- Runtime Node : le runtime primaire passe de `24.22.3` à `24.24.0` — les SHA des six plateformes (lock du harness, porte d'emballage, matrice CI, action `setup-dsh`), les engines des deux shells et tous les runtimes embarqués sont reconditionnés et revérifiés ensemble.
- Retour à la ligne du pied de la barre latérale : la rangée d'actions du pied (coût, sessions et espaces, archivées, connecteurs MCP, marché, réglages) passe du défilement horizontal à `flex-wrap` — sur une barre latérale étroite les entrées s'empilent sur plusieurs lignes et restent cliquables ; corrige aussi l'erreur fatale au démarrage en dev due à un double enregistrement du fournisseur de skills office ; le pied gagne aussi un garde de ligne vide — la marge extérieure du launcher est mise à zéro et les lignes de coût vides se replient, pour qu’aucune ligne blanche ne subsiste en bas de la barre latérale.
- Correction du faux rapport de mise à jour : la mise à jour 4.0.2→4.0.3 comparait le ProductVersion à quatre segments (p. ex. `4.0.3.0`) à la version à trois et échouait sur « mise à jour inachevée, réessayez » ; la comparaison recoure désormais et revérifie signature et SHA, si bien que le téléchargement silencieux et l'installation se complètent.
- Vérification des réglages du bureau : chaque fonction de Réglages → Réglages du bureau (ouverture navigateur, LAN HTTPS, mode et matériau de fenêtre, actions de la barre de titre, version/redémarrage, outils de développement, enregistrement des slots) vérifiée contre les implémentations et les 27+10 specs, plus un parcours CDP en direct ; zéro correction de code.
- Migration Cordis : 49 appels obsolètes `ctx.plugin(` dans les deux shells passent à `ctx.use` (cordis `4.3.1-alpha.1`) ; le cycle de vie de Fiber et les contrats `ctx.serial()/bail()` vérifiés, et les modules natifs (node-pty, better-sqlite3, helper cua) reconfirmés sur Node 24.24.0.
- Synchronisation des versions : `nonead-dsh-desktop` et `dsh-plugin-desktop-beta` passent à `4.1.1` ensemble ; README, changelog et le manuel utilisateur en neuf langues mis à jour en conséquence.

## 4.0.3 — 2026-12-30

Sortie de mise à niveau du noyau après 4.0.2 : DSH 0.4.0-rc.2, le bridge AA re-stagé avec les nouveaux peers du noyau, le rafraîchissement de plugins du 12-30 et une fenêtre de rétention vendor déplacée. Aucune nouvelle fonctionnalité d'interface.

- Noyau : le runtime passe à DSH `0.4.0-rc.2` (upstream `29eacede`, 449 tarballs dans `dist/npm`) ; les 24 correctifs de bureau re-basés sur rc.2 et vérifiés — trois bundles minifiés sur une ligne (settings-account, settings-general, sidebar) via des fusions à trois voies au niveau du caractère, et le correctif `dsh-web-frontend` porté après le renommage de chunk upstream (index-BhM5BQUM → index-B4LutSwI). `vendor/dsh-runtime/0.4.0-rc.2` entre dans l'arbre ; la fenêtre de rétention retire le répertoire runtime et le groupe de correctifs `0.3.0-rc.4`.
- Bridge AA : `dsh-bridge-next` reste épinglé sur Agents Anywhere v3.0.1 (commit `ad2a9272`) et est re-stagé en `2.2.0-desktop.cad2a92726e35.r376cbd87` avec les peers du noyau `0.4.0-rc.2` ; `dsh-agent-bridge` `1.2.1` (npm latest, avec le connecteur AA v3) inchangé.
- Plugins inclus (rafraîchissement 12-30) : 16 plugins passent en npm latest — `task-board` `0.4.43`, `agency-agents` `1.6.6`, `archive-manager` `1.12.3`, `code-review` `1.0.27`, `config-manager` `0.20.0`, `dsh-context` `0.101.3`, `cost-meter` `1.9.143`, `excel-chat` `0.48.1`, `ffmpeg` `0.7.26`, `find-plugins` `0.3.2`, `hyperframes` `0.15.5`, `mcp-connector` `0.2.137`, `prime-memory` `0.38.0`, `remotion` `0.15.0`, `session-manager` `0.8.7`, `skill-harbor` `0.9.102` ; `plugin/` conserve 28 archives, toutes passant le scan de compatibilité rc.2 (engines/peers admettent tous `0.4.0-rc.2` ; la table de compatibilité gagne ce runtime).
- Installateur : les installateurs NSIS single-file Windows x64 et ARM64 sont reconstruits en `4.0.3` ; la fermeture de l'app en cours avant installation/désinstallation, les avis en huit langues, le suivi de la langue d'affichage Windows, l'adoption du répertoire d'installation et le logo app-icon.png inchangés.
- Synchronisation des versions : `nonead-dsh-desktop` et `dsh-plugin-desktop-beta` passent à `4.0.3` ensemble ; README, changelog et le manuel utilisateur en neuf langues mis à jour en conséquence.

## 4.0.2 — 2026-12-28

Publication de maintenance et de qualité après 4.0.1 : le runtime passe à DSH 0.4.0-rc.1, le pont AA s’adapte à Agents Anywhere 3.0.1, trois rondes d’actualisation des plugins inclus atterrissent, la remédiation de la revue de tout le projet est bouclée, la CI et les portes sont renforcées, et le fichier de verrou reçoit un correctif multiplateforme. Aucune nouvelle fonctionnalité d’interface.

- Plugins inclus : les archives des 7 plugins de la série d’actualisation du 26-12 rejoignent l’ensemble embarqué — `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135` ; `dsh-session-manager` `0.8.4` (gestion des sessions et des espaces de travail) rejoint les plugins embarqués, soit 28 archives au total sous `plugin/`.
- Remédiation de la revue : les constats de quatre lots d’audit sont bouclés — nettoyage de la fenêtre de rétention vendor (retrait de l’archive runtime `0.3.0-rc.1`), convergence des gardes de répertoire temporaire et d’existence des scripts, assertions non nulles remplacées par des gardes explicites, correction du hash multiplateforme du verrou de dépendances `file:` de la chaîne d’outils skin, et portes d’empaquetage win-arm64 câblées à la CI stable.
- Structure et portes : l’entrée principale de `nonead-dsh-desktop` est divisée en modules indépendants avec une base de revue de dérive ; les hooks pre-commit épinglent les scripts suivis, `core.hooksPath` branche `.githooks`, listes blanches de distants et contrôles d’hygiène ; la chaîne de portes `check:ci` couvre la documentation bilingue, les portes d’architecture, les archives de plugins, le runtime vendor, la compatibilité de l’inspector, les icônes et la mise en page.
- Fichier de verrou : `yarn.lock` normalisé en LF dans tout le dépôt, éliminant la dérive de hashes d’installation entre Windows et Linux.
- Synchronisation des versions : `nonead-dsh-desktop` et `dsh-plugin-desktop-beta` passent à `4.0.2` de conserve ; README, journal des modifications et le manuel utilisateur en neuf langues sont mis à jour ensemble.
- Mise à niveau du noyau : le runtime passe à DSH `0.4.0-rc.1` (amont `a27af8b2`, 449 tarballs dans `dist/npm`) et les 24 correctifs de bureau sont rebasés et vérifiés ; `vendor/dsh-runtime/0.4.0-rc.1` atterrit et la fenêtre de rétention retire le répertoire runtime et le groupe de correctifs de `0.3.0-rc.3`.
- Pont AA : `dsh-bridge-next` est reconstruit à partir du snapshot `_deprecated/v2` de l’arborescence source d’Agents Anywhere 3.0.1 et adapté au noyau `0.4.0-rc.1`, avec prise en charge d’Agents Anywhere 3.0.1 et au-delà ; `dsh-agent-bridge` `1.2.1` (le plus récent de npm, avec le connecteur AA v3 inclus) est intégré verbatim, et ses peers acceptent déjà rc.1.
- Plugins inclus (ronde d’actualisation du 27-12) : 12 plugins voient leur version élevée — `task-board` `0.4.41`, `code-review` `1.0.26`, `config-manager` `0.19.1`, `cost-meter` `1.9.131`, `prompt-rewind` `0.7.0`, `ursim` `0.4.3`, `session-manager` `0.8.5`, `mcp-connector` `0.2.136`, `hyperframes` `0.15.3`, `agency-agents` `1.6.5`, `archive-manager` `1.12.2`, `superpower` `8.2.0` ; `excel-chat` `0.47.2`, `find-plugins` `0.3.1`, `prime-memory` `0.37.0` et `skill-harbor` `0.9.101` reçoivent des réécritures de compatibilité ; 28 archives au total sous `plugin/`, toutes passant le scan de compatibilité rc.1.
- Plugins inclus (ronda d’actualisation du 28-12) : 6 plugins passent en version npm la plus récente — `dsh-better-sidebar` `0.37.0` (nouveau visionneur d’images pixelisé intégré), `dsh-config-manager` `0.19.3`, `dsh-context` `0.101.1`, `dsh-cost-meter` `1.9.136` (fournisseurs de quotas personnalisés et connexion rapide de modèles), `dsh-excel-chat` `0.48.0` (nouvelle restauration de tableau depuis une capture avec ReSheet), `dsh-prime-memory` `0.37.1` ; les 28 archives de `plugin/` passent toutes le scan de compatibilité rc.1.

- Pied de la barre latérale : les boutons d’action du bas (coût, connecteur MCP, paire session & espace de travail, marché, paramètres) ne débordent plus horizontalement de la fenêtre — les entrées compactes partagent la première ligne et la paire session/espace de travail occupe sa propre ligne côte à côte.
- Inspector : corrigé la carte du plugin inspector intégré qui échouait au démarrage avec « globalThis.fetch is an accessor » — la propriété fetch est désormais observée via un accessor et le descripteur original est restauré à l’arrêt.

## 4.0.1 — 2026-12-24

Cette version est consacrée à la mise à niveau du noyau et à son adaptation :

- Runtime : DSH passe à `0.4.0-alpha.1` (amont `e018ed8b99eca2bef24dcd5299146e4e9ab002c4`) avec 442 paquets dans le runtime embarqué ; les dépendances, `upstream.json` et les épinglages de correctifs des deux espaces de travail sont synchronisés avec la nouvelle version.
- Correctifs et interface : les correctifs de bureau sont rebasés sur `0.4.0-alpha.1` ; l’accueil du compte, les entrées masquées du gestionnaire de plugins, la navigation dans les répertoires et les primitives partagées s’adaptent aux nouveaux emplacements officiels, tout en conservant la configuration initiale, la page des plugins inclus et le contrôle à distance.
- Plugins et composants : les plugins de `plugin/`, la boutique embarquée, le plugin Beta de bureau et le pont Agents Anywhere utilisent leurs dernières versions compatibles. La configuration initiale installe toujours les 28 plugins inclus depuis leur page dédiée.
- Vérification et versions : la vérification de types et tous les tests de l’espace racine passent ; les deux espaces de bureau passent à `4.0.1`, avec README, journal des modifications et manuel utilisateur en huit langues mis à jour.
- Configuration du bureau : l’assistant natif de premier démarrage des versions empaquetées est désormais rendu via le portail du document ; l’extension d’intégration du compte n’ouvre plus un écran vide et l’application s’ouvre normalement une fois la configuration terminée.
- Rafraîchissement des plugins inclus : les 28 plugins inclus de `plugin/` passent à leurs dernières versions npm compatibles en deux séries ce cycle — la première (25-12) a mis à jour `task-board` `0.4.35`, `mcp-connector` `0.2.134`, `prompt-rewind` `0.6.11`, `archive-manager` `1.11.1`, `dsh-client-auto-continue` `0.24.2`, `dsh-context` `0.100.0`, `cost-meter` `1.9.126`, `dsh-prime-memory` `0.37.0`, `ursim` `0.4.1` ; la série du 26-12 a mis à jour `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135` ; `plugin.manifest.json` et `plugin.integrity.json` sont reconstruits. La table de correctifs de compatibilité migre avec les nouvelles versions : la clé `dsh-prime-memory` réapplique le correctif de plage `0.4.0-alpha.1` sur `0.37.0`, les clés `dsh-client-auto-continue`, `dsh-nonead-ursim`, `dsh-config-manager` et `dsh-genui` sont retirées car les nouvelles versions couvrent nativement le nouveau runtime, et le correctif registerUpdates de `dsh-hyperframes` est réappliqué sur `0.15.1` ; `scripts/patch-plugin-compat.mjs` réconcilie désormais le digest sha512 de toutes les archives à la fin, si bien que `integrity.json` ne devient plus obsolète après la réécriture des archives corrigées ; le nouveau `scripts/plugin-archive-path.mjs` vérifie que les noms d'archives de plugins correspondent à leurs répertoires. La série du 26-12 ajoute aussi le plugin `dsh-session-manager` `0.8.4` (gestion des sessions et des espaces de travail : regrouper les sessions par espace, vérifier les sessions sans titre, déplacer, archiver, supprimer, favoris, à revoir, priorité, étiquettes et notes, et changer en lot modèles, niveau de réflexion et presets d'agent).
- Marché de plugins : la boutique embarquée `dshmarket` passe à `1.88.11` ; le nouveau mécanisme `dsh-market-upgrade` met à niveau la boutique officielle déjà installée dans le Profile vers une version compatible avec le Desktop embarqué ; la copie de migration des installations asar est corrigée et la sonde de migration du premier démarrage passe sur l'`app.asar` empaqueté.
- Durcissement après revue : correctifs de fiabilité du flux d'installation preinstall-plugins, des valeurs par défaut et des correctifs du Profile, d'update-installer et d'update-transport ; `verify:fuses` rejoint les portes d'empaquetage x64/arm64.

## 3.0.9 — 2026-12-24

Une version de mise à niveau du noyau et des plugins préinstallés :

- Runtime : DSH passe à `0.3.0-rc.5` (amont `42235f1263a2e7bd2e07617d27f498dcbb77a261`) avec 444 paquets dans le runtime embarqué ; toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de bureau, `upstream.json`, `nonead-dsh-desktop/upstream-reference.json` et les `resolutions` racine sont synchronisés sur cette version, et la boutique embarquée `dshmarket` passe à `1.88.8`.
- Correctifs : les 27 correctifs de bureau sont rebasés sur `@0.3.0-rc.5` et validés en application directe.
- Plugins préinstallés : le dépôt continue de fournir les 27 plugins de bureau de `plugin/`, avec leur manifeste, leur verrou d’intégrité et leurs scripts de mise à jour et de correctifs de compatibilité. Tous sont mis à jour vers leur dernière version et vérifiés un par un par une installation réelle sur rc.5. L’application et les installateurs conservent ces plugins tiers, et la configuration initiale garde la page « Plugins inclus ». Le pont facultatif Agents Anywhere reste inchangé.
- Composants intégrés : la boutique embarquée `dsh-community-market` et le plugin bêta de bureau `dsh-plugin-desktop-beta` sont construits et fournis pour rc.5 ; l’application, les installateurs et l’assistant proposent les plugins inclus actualisés avec les composants officiels du runtime.
- Agents Anywhere : le pont est reconstruit pour les peers rc.5 en `2.2.0-desktop.caa12e7a2c181.r3b1ce87d` ; les bureaux stable et bêta embarquent le même pont. Le connecteur facultatif embarqué `@agents-anywhere/dsh-agent-bridge` reste en `1.2.1`.
- Interface de bureau : le bouton « Diagnostics NodeJS et échantillonnage CPU du Host » en bas à droite n’est plus affiché, afin qu’il ne masque plus le contenu. Les diagnostics sous-jacents restent disponibles.
- Configuration initiale : l’assistant Desktop en six étapes couvre Bienvenue, Boutique de plugins, Utilisation de l’ordinateur, Plugins inclus, Contrôle à distance et Récupération, traduit en chinois simplifié, anglais, japonais, espagnol, français, allemand, russe et portugais du Brésil et suivant la langue de l’installateur. La page « Plugins inclus » installe les 27 plugins fournis avec une progression réelle, des présentations localisées par plugin et l’indication Passer ; Passer n’installe rien et mène directement à Récupération. À la fin ou après Passer, le Host démarre puis l’onboarding officiel du compte prend le relais. Le contrôle à distance, la Récupération et les huit langues restent inchangés.
- Installation et désinstallation sous Windows : des programmes NSIS monolingues sont toujours fournis pour x64 et ARM64 (stable), avec app-icon.png comme logo de l’installateur et du désinstalleur. Une nouvelle installation utilise `C:\Program Files\Nonead DSH Desktop` ; une installation existante conserve son dossier. L’installation comme la désinstallation ferment d’abord toute instance de Nonead DSH Desktop en cours d’exécution. Si elle ne peut pas être fermée, un message localisé en huit langues s’affiche au lieu d’une boîte de dialogue codée en dur en chinois. L’installateur suit la langue d’affichage de Windows par défaut et ne propose un choix que s’il ne peut pas la déterminer.
- Documentation et versions : les deux espaces de bureau passent à 3.0.9, avec README, journal des modifications, documentation et manuel utilisateur synchronisés.

## 3.0.7 — 2026-12-22

Une version consacrée à l’assistant de premier démarrage, au contrôle à distance et à l’écran de fin :

- Assistant initial : il comporte désormais six étapes — Bienvenue, Boutique de plugins, Utilisation de l’ordinateur, Plugins inclus, Contrôle à distance et Récupération. Chaque étape bénéficie d’une illustration et de textes plus clairs. Toute l’interface est traduite en chinois, anglais, japonais, espagnol, français, allemand, russe et portugais et suit la langue de l’installateur ; les traductions longues ne font plus se chevaucher Continuer et Retour.
- Contrôle à distance : une page dédiée dans l’assistant. Les nouveaux profils laissent désactivé par défaut le plugin facultatif `@agents-anywhere/dsh-agent-bridge` (qui fournit le connecteur AA 3.0). Activer son interrupteur dans l’assistant, ou plus tard sur la page officielle Plugins, l’active comme tout plugin facultatif et exige Agents Anywhere 3.0.1 ou ultérieur ; le désactiver désactive aussi le plugin. Les profils ayant activé l’ancien `@agents-anywhere/dsh-bridge-next` migrent vers le nouveau pont en conservant leur état actif ; les autres profils existants ne sont pas activés de force. Les réglages du bureau n’ont toujours pas de rubrique distincte de contrôle à distance.
- Plugins inclus : l’installateur embarque désormais 27 plugins. Ajout de `dsh-genui` 0.3.6, `dsh-hyperframes` 0.15.0 et `dsh-skill-harbor` 0.9.101 ; suppression de `@michengai/dsh-skills-manager` ; mise à jour des plugins de tableau de tâches, d’agents experts, de compétences d’ingénierie, de gestion de configuration, d’analyse de contexte, de connecteur MCP et de mémoire à niveaux. La page des plugins inclus les installe sur place avec une progression réelle et une présentation localisée de chaque plugin. Passer n’installe rien et mène directement à Récupération ; l’indication en bas invite ceux qui préfèrent choisir eux-mêmes à cliquer sur Passer puis à se rendre dans la boutique de plugins.
- Écran de fin et réglages du bureau : après avoir terminé ou ignoré l’assistant, la nouvelle page « Configuration du bureau terminée » conserve les accès pour visiter NONEAD, commencer à explorer et obtenir une clé API DeepSeek. Elle ajoute en dessous un carrousel à deux onglets, Flux de collaboration et Conseils d’utilisation. Le flux défile toutes les 8 secondes et les conseils toutes les 10 secondes ; le survol met en pause, les onglets et le bouton pause/lecture restent manuels, et le mode mouvement réduit coupe le défilement automatique et les animations. Les réglages du bureau adoptent des cartes arrondies et des contrôles plus cohérents, et corrigent la double transition lors du changement de langue.
- Installateurs et documentation : les installateurs Windows x64 et ARM64 ont été reconstruits en 3.0.7 avec DSH `0.3.0-rc.4`. La langue de l’installateur continue de s’appliquer à l’interface du bureau. Au démarrage, les anciens caches du frontend sont supprimés et les réponses mises en cache désactivées afin qu’une mise à jour ne conserve pas l’ancienne interface. Les README, manuels d’utilisation, guides utilisateur et notes de version dans les neuf langues ont été mis à jour.

## 3.0.5 — 2026-12-18

Une version de suivi du noyau : le bureau et les composants embarqués passent à rc.4 :

- Runtime : DSH passe à `0.3.0-rc.4` (amont `22a53e17f6b4c38096bfa655da76c46f2f9887b3`) avec 444 paquets dans le runtime embarqué ; toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail, `upstream-reference.json` et les resolutions racine suivent cette version.
- Correctifs : les 26 correctifs de bureau sont rebasés sur `@0.3.0-rc.4` et validés en application directe.
- Plugins embarqués : cinq plugins préinstallés sont mis à jour vers leur dernière version (`dsh-client-auto-continue` 0.24.1, `linxin666-dsh-client-ui-task-board` 0.4.31, `michengai-dsh-agency-agents` 1.6.0, `michengai-dsh-archive-manager` 1.10.3, `michengai-dsh-code-review` 1.0.23) ; les 25 plugins de `plugin/` réussissent la validation de compatibilité avec rc.4.
- Agents Anywhere : le pont est reconstruit pour les peers rc.4 en `2.2.0-desktop.caa12e7a2c181.rc8cd0f3c` ; le bureau stable embarque le même pont.
- Installateurs : les installateurs NSIS x64/arm64 stables sont reconstruits ; l'installateur/désinstalleur ferme toujours les processus du bureau en cours d'exécution, conserve son interface et ses messages en huit langues, préserve le répertoire d'installation existant et le logo.

## 3.0.3 — 2026-12-17

Une version de suivi du noyau qui amène le shell de bureau et les composants embarqués à rc.3 :

- Runtime : DSH passe à `0.3.0-rc.3` (amont `181d6850adc0aee018af2e4d66def7f42f23e3be`) avec 444 paquets dans le runtime embarqué ; toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail, `upstream-reference.json` et les resolutions racine suivent cette version.
- Chaîne d’outils : `@deepseek-ai/cordis` passe à 4.2.1 et `@deepseek-ai/schemastery` à 3.20.1, tandis que la famille de plugins cordis (`-loader`, `-include`, `-group`, `-timer`) passe à 1.2.1 / 1.3.1 ; leurs tarballs viennent toujours de `vendor/cordis/` avec vérification d’intégrité par paquet.
- Correctifs : les 26 correctifs de bureau sont rebasés sur `@0.3.0-rc.3` et validés en application directe ; 25 sont rejoués par le script et 1 est porté à la main sur les nouveaux artefacts (l’argument `renderComponents` du gestionnaire de plugins et les nouvelles déclarations d’emplacements de rc.3).
- Marché embarqué : `dshmarket` passe à 1.88.3 ; le correctif de bureau est conservé et passe la validation.
- Plugins embarqués : les 25 plugins préinstallés de `plugin/` (dont le plugin de simulation URSim) sont mis à jour vers leur dernière version et validés sur `0.3.0-rc.3`.
- Valeurs par défaut de l'assistant : à la fin du premier assistant de configuration, la mise en page de la barre latérale est réglée sur Icônes (Paramètres → Coût → Affichage) et 13 plugins expérimentaux sont activés par défaut : saisie vocale, index de plugins personnalisé, vérification automatique des autorisations, demandes de modification et worktrees, connecteurs, outils pour développeurs, chronologie, terminal persistant, traduction de la chaîne de pensée, titres mis à jour avec la conversation, compétence de badge DSH, aperçu Office en lecture seule et reprise automatique des sessions.
- Assistant de configuration : la page « Plugins préinstallés » revient entre Computer Use et la récupération (six étapes). Elle installe tous les plugins fournis directement sur cette page avec progression et présentations localisées par plugin ; « Passer » mène à la récupération sans installer. Le titre du marché de plugins a été reformulé. Le bouton secondaire de la page de fin de compte s’intitule désormais « Commencer l’exploration ».
- Agents Anywhere : le pont est reconstruit pour les peers rc.3 en `2.2.0-desktop.caa12e7a2c181.r943e2da9` ; le bureau stable embarque le même pont ; la fenêtre de contrôle à distance retire les boutons « Rejoindre le groupe bêta » et « Étoile sur GitHub » et bénéficie d'un nouveau style.
- Agents Anywhere (complément) : le bureau embarque aussi le paquet facultatif `@agents-anywhere/dsh-agent-bridge` 1.2.1 ; les profils de l'ancien pont reçoivent automatiquement le nouveau pont au chargement ; à la fin de l'assistant initial, les valeurs par défaut activant `dshmarket` et `ui-cua` sont écrites silencieusement.
- Corrections : correction de la page de plugins vide et ajout d'un contrôle de régression des alias client ; correction de la configuration de l'assistant Computer Use qui n'était pas extraite dans l'installateur ; les paquets excluent les binaires de plateforme du Claude Agent SDK et déclarent les dépendances peer du SDK MCP.
- Computer Use : CUA est désormais entièrement fourni par le noyau rc.3 (ajouté par le `cua.patch.yml` de web-app). Le bureau n'injecte plus `@deepseek-ai/dsh-cua-bundle` ni ne stocke `computerUseEnabled`, et nettoie les anciennes entrées du profil au chargement ; la page Computer Use de l'assistant de configuration est purement informative, sans interrupteur.
- Marché de plugins et assistant initial : le sélecteur de marché du bureau est supprimé ; la page du marché de l'assistant présente seulement `dshmarket`, sans boutons activer/passer ; « Accéder à NONEAD » ouvre la page `open-source[_xx].html` correspondant dans les 8 langues de l'interface ; tous les textes de l'assistant sont traduits dans 8 langues.
- Paramètres du bureau : le titre devient « Paramètres de Nonead DSH Desktop » et l'interrupteur de contrôle à distance est déplacé sur la page des paramètres du bureau.
- Installateur : ferme les instances en cours par nom de processus (la détection 32 bits voit maintenant les processus Electron 64 bits), corrige la branche du désinstalleur qui sautait la fermeture parce qu'il s'appelle `Un.exe`, et retire le filtre `%USERNAME%` non développé du repli `taskkill` ; les 4 clés « impossible de fermer l'application » sont fournies dans les 8 langues (la clé sans préfixe retombe sur l'anglais) ; le choix de langue correspond aux ID de langue principale de Windows, est hérité par l'instance UAC et le désinstalleur, et ne demande qu'en cas d'échec (installation/désinstallation silencieuse : anglais).

## 3.0.2 — 2026-12-14

Une version de suivi du noyau majeur ; la coque de bureau et les composants embarqués passent à rc.1 :

- Runtime : DSH passe à `0.3.0-rc.1` (amont `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`) avec 445 paquets dans le runtime embarqué ; toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail, `upstream-reference.json` et les resolutions racine suivent cette version.
- Chaîne d’outils : `@deepseek-ai/cordis` passe à 4.2.0 et `@deepseek-ai/schemastery` à 3.20.0, tandis que la famille de plugins cordis (`-loader`, `-include`, `-group`, `-timer`) s’établit sur les versions stables 1.2.0 / 1.3.0 ; leurs tarballs proviennent de `vendor/cordis/` avec vérification d’intégrité paquet par paquet, donc les sélecteurs alpha disparaissent.
- Correctifs : les 25 correctifs de bureau sont rebasés sur `@0.3.0-rc.1` et validés en application directe ; 23 sont rejoués par le script et 2 sont portés à la main sur les nouveaux artefacts (les règles de barre de défilement toujours visible des tableaux larges et le rattachement du chunk de l’inspecteur).
- Marché embarqué : `dshmarket` passe à 1.88.1 et son correctif rétablit le point d’appel qui transmet la version de marché fournie par l’hôte à la vérification des mises à jour, si bien que les profils vides comme ceux sans marché voient toujours les mises à jour.
- Agents Anywhere : le pont est reconstruit pour les peers de rc.1 en `2.2.0-desktop.caa12e7a2c181.r0c34cb43`.
- Computer Use : le bureau n’embarque plus son propre pilote CUA et bascule désormais le bundle du noyau (`@deepseek-ai/dsh-cua-bundle`, qui choisit `dsh-cua-windows` sous Windows et `dsh-cua-macos` sous macOS) ; la coque ne fait qu’ajouter ou retirer cette entrée dans `dsh.profile.bundles`, et le `cordis.patch.yml` de l’utilisateur n’entre jamais dans la décision.

## 2.3.8 — 2026-12-06

Une version de suivi du noyau : l'enveloppe de bureau et les composants embarqués passent au nouveau noyau.

- Exécution : DSH passe à `0.2.3-alpha.4` et l'épinglage amont à `da0d9842537f4ce472691d53ad9467eaa5a0b0a8` ; l'exécution embarquée réunit 436 paquets (16 ajoutés, 0 retiré), et toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail de bureau, `upstream-reference.json` ainsi que les resolutions racine suivent ce nouvel épinglage.
- Compilation : les 25 correctifs de personnalisation du bureau sont réappliqués sur `@0.2.3-alpha.4` et chacun passe la vérification d'application directe sur les artefacts officiels ; `sync-vendored-runtime --write` a validé les 436 paquets sur les canaux stable et beta. Les emplacements de masquage et de synthèse de la liste des extensions, ainsi que le bouton « Choisir avec Windows » du sélecteur de dossier, sont réappliqués sur les emplacements et l'interface `labels` du nouveau noyau.
- Chaîne d’outils : `@deepseek-ai/cordis` passe à 4.2.0-alpha.3, `@deepseek-ai/schemastery` à 3.20.0-alpha.3 et `@deepseek-ai/cordis-plugin-loader`/`-include`/`-group` à 1.2.0-alpha.3, en phase avec les plages déclarées par le noyau et `cosmokit` 1.10.0-alpha.3. Les copies alpha.2 et alpha.3 d’un même paquet qui coexistaient dans `node_modules` (deux types `Context`, échec de la vérification de types avant empaquetage) disparaissent. Les tarballs de la famille cordis proviennent de `vendor/cordis/` et chaque téléchargement est vérifié par integrity.
- Composants embarqués : `dshmarket` passe à 1.86.1, le correctif de bureau migre vers le nouveau contexte de manifeste (15 hunks sur 4 fichiers) et `market:check` est au vert ; le pont AA de contrôle à distance depuis le téléphone est reconstruit pour les peers d'alpha.4 en `2.2.0-desktop.caa12e7a2c181.r19879698`.
- Interface du noyau : l'ensemble embarqué accueille `dsh-remote-config`, `dsh-session-store`, `dsh-session-data`, `dsh-session-data-persisted`, `dsh-session-auto-resume`, `dsh-tool-environment`, `dsh-fs-env`, `dsh-util-bwrap`, `dsh-util-file-operations`, `dsh-client-ui-react`, `dsh-client-ui-environment`, `dsh-client-ui-im-connector`, `dsh-im-connector`, `dsh-im-connector-lark`, `dsh-im-connector-qq`, `dsh-im-telegram-store`, soit 16 paquets au total.
- Programme d'installation : les programmes NSIS mono-fichier Windows x64 et arm64 sont reconstruits avec la nouvelle exécution ; l'interface en huit langues, le suivi de la langue d'affichage de Windows, la fermeture des programmes en cours avant installation et désinstallation, ainsi que la réutilisation du dossier existant lors d'une mise à niveau restent inchangés.
- Correction : les presets d’agent échouaient avec `agent-preset/invalid` dans les nouvelles sessions après l’installation. La fermeture d’exécution contenait deux copies identiques octet pour octet du même paquet (`@deepseek-ai/dsh-agent-preset` à la fois remonté dans `node_modules/@deepseek-ai/` et imbriqué sous `@deepseek-ai/dsh/node_modules/@deepseek-ai/`) ; le système de fichiers des skills du preset résolvait vers la copie située dans l’archive, et la vue d’archive répond à `stat` avec de simples nombres, si bien que la vérification refusait. La fermeture d’empaquetage déduplique désormais par empreinte de contenu (une copie imbriquée identique à la copie remontée réutilise celle-ci), et les vues d’archive redirigent les chemins internes vers les fichiers physiques de `app.asar.unpacked` ; la liste des fichiers empaquetés passe de 47 487 à 36 905 entrées et l’installateur diminue d’autant.

## 2.3.6 — 2026-11-30

Une version de suivi du noyau qui aligne les shells de bureau et les composants embarqués sur le nouveau runtime :

- Runtime : DSH passe à `0.2.3-alpha.3`, le pin amont devient `841f76d3c51966375ebed9b25512ebce4ac02079` et le runtime embarqué est reconditionné en 420 paquets (25 ajoutés, 3 retirés) ; toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail sont épinglées à cette version.
- Build : les 24 correctifs de bureau sont rebasés ligne par ligne sur `@0.2.3-alpha.3` et passent l’application directe puis la vérification inverse ; les bundles client restent multilignes.
- Chaîne d’outils : `@deepseek-ai/cordis` 4.2.0-alpha.2, `@deepseek-ai/schemastery` 3.20.0-alpha.2 et `cosmokit` 1.10.0-alpha.2 suivent les plages peer déclarées par le noyau, et `dsh-community-fabric` adopte le même plancher `>=24.22.3`.
- Composants embarqués : `dshmarket` passe à 1.85.1 avec son correctif migré vers le nouveau contexte d’inventaire (une vérification ne change plus d’identité lorsque l’hôte renseigne des préférences de proxy ou de région), et le pont AA est reconstruit pour les peers alpha.3 en `2.2.0-desktop.caa12e7a2c181.ra5308528`.
- Surface du noyau : les shells embarquent les nouveaux paquets IM, outils documentaires, lecture audio et synthèse vocale, environnements SSH, textures partagées et registres d’outils natifs/PTC, retirent `dsh-tool-executor-*` et `dsh-tool-office`, et le processus Host répond à la nouvelle requête IPC de texture partagée par une erreur explicite d’indisponibilité.
- Installateurs : les NSIS mono-fichier Windows x64 et arm64 sont reconstruits, en conservant l’interface en huit langues, la langue d’affichage de Windows par défaut, la fermeture de l’application en cours avant installation et désinstallation, et la réutilisation du répertoire existant.
- Correctif : un démarrage du Host de bureau qui dépasse 60 s n'échoue plus et n'ouvre plus Récupération pour cette seule raison. Le chien de garde décide désormais selon que le processus « parle » encore : un démarrage qui continue de signaler sa progression peut se poursuivre (plafond de 300 s) et 60 s n'est plus qu'enregistré comme démarrage lent (`host.start.slow`) ; au-delà de ce seuil, seul un silence total de 90 s compte comme blocage, tandis qu'un enfant qui se termine ou signale une erreur échoue toujours immédiatement.
- Correctif : lorsqu'une fenêtre revient de veille ou d'une longue inactivité avec seulement son cadre peint, elle détecte désormais la surface de dessin morte et la repeint sur place ; ce n'est que si la zone cliente reste vide qu'elle recharge une fois, et un document toujours blanc est signalé pour que Recovery prenne le relais.
- Correctif : le guetteur de connexion à la plateforme du Host de bureau traite un `attempt` manquant comme absent sur le nouveau noyau, il ne s'arrête donc plus sur `TypeError` en lisant `phase`.
- **Assistant** La page d'installation « Plugins intégrés » disparaît : l'assistant revient à cinq étapes (Bienvenue, Marché des plugins, Contrôle à distance, Computer Use, Récupération) et, à la fin, n'installe plus de plugins depuis le programme d'installation et ne signale plus d'échecs partiels.
- **Programme d'installation** Le dossier `plugin/` et son mécanisme de préinstallation (le manifeste lu par l'assistant, la progression de l'installation, les `extraResources` des trois plateformes) sont supprimés : l'installateur n'embarque plus de copies de plugins, à installer depuis le marché.
- **Maintenance** Les scripts `plugins:update`, `build-plugin-manifest`, `check-plugin-updates` et `plugin-pins` sont retirés, `check:layout` ne valide plus de manifeste de plugins et les fichiers `plugin/*.tgz` suivis quittent le dépôt.

- **Assistant** L'assistant de configuration repasse par un portail vers le body et porte le marqueur `data-desktop-onboarding-surface` ; il reste visible pendant que `#root` est masqué et une première installation n'affiche plus une fenêtre sombre vide.
- **Première image** La fenêtre principale peint son fond `#0f1115` dès sa création et affiche la page de démarrage de marque (NONEAD DEEPSEEK HARNESS + barre de progression) pendant le chargement : plus jamais d’écran blanc.
- **Signalement** Le script d'amorçage enregistre d'abord `error` / `unhandledrejection` et le signale au processus principal via le pont de bureau avant le montage de l'application, en ouvrant l'assistant de récupération au lieu d'échouer en silence.
- **Diagnostic** Délai de démarrage de 120 s, échantillons `boot-trace` chaque seconde et toute la console d’amorçage vont au journal ; un `#root` masqué sans assistant visible note `onboarding-surface-hidden` et s’auto-répare une fois.
- Correctifs : si les ressources de l'interface manquent ou sont endommagées, une page d'échec sombre invitant à réinstaller s'affiche au lieu de la page blanche du système ; sous Windows 10, la composition GPU est désactivée et la fenêtre continue de se dessiner même masquée, ce qui, avec la première image sombre, supprime le flash blanc au démarrage ; le texte de l'écran de démarrage suit la langue de l'interface.

## 2.3.4 — 2026-11-26

Une version de suivi du noyau qui aligne les shells de bureau et les composants embarqués sur le nouveau runtime :

- Runtime : DSH passe à `0.2.3-alpha.2`, le pin amont à `4b399c39a6d1479cd84ca591b4d7c88e24d38a96`, et le runtime embarqué est réempaqueté en 398 paquets ; toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail de bureau sont épinglées sur cette version.
- Compilation : les bundles client restent multilignes (la minification d espaces d amont est désactivée), ce qui permet aux 24 patchs de bureau de se rebaser ligne par ligne sur `@0.2.3-alpha.2` et de passer l application directe comme la vérification inverse.
- Outillage : l exigence Node.js passe à `>=24.22.3` (plancher déclaré par le noyau), et `@deepseek-ai/cordis` 4.2.0-alpha.1 / `@deepseek-ai/schemastery` 3.20.0-alpha.1 sont alignés sur les plages de peers déclarées par le noyau.
- Composants embarqués : `dshmarket` passe à 1.84.1 (son patch de bureau se rejoue sans conflit) et le pont AA de contrôle à distance par téléphone est reconstruit pour les peers d alpha.2 sous l identifiant `r7d47d227`.
- Programmes d installation : les programmes NSIS monofichiers Windows x64 et arm64 sont reconstruits sur le nouveau runtime, en conservant le comportement 2.3.2 pour les langues, la fermeture de l application en cours et la réutilisation du répertoire d installation lors d une mise à jour.

## 2.3.2 — 2026-11-24

Une version qui embarque une mise à niveau profonde du runtime :

- Runtime : DSH passe à `0.2.3-alpha.1`, le pin amont passe à `d98f5d68519215da48f3002da2cb9c9d2068d81d` et le runtime embarqué est reconstruit en 398 paquets. Toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail de bureau sont épinglées à cette version, et la famille cordis suit la ligne `next` de l'amont (`@deepseek-ai/cordis` 4.2.0-alpha.1, loader/group/include 1.2.0-alpha.1, timer 1.3.0-alpha.1).
- Personnalisation de bureau : les 24 patchs d'artefacts sont rebasés sur `@0.2.3-alpha.1` et revérifiés un par un. Un nouveau patch `dsh-host-authentication-token` expose au shell le jeton de lancement du processus ; le point de patch de `dsh-host-open-in-app` est désormais corrigé en amont, donc ce patch disparaît.
- Shell de bureau : il adopte la remise d'identifiants par IPC du nouveau noyau — l'Hôte annonce d'abord `starting` avec son identité d'exécution, le processus parent transmet le secret de session par IPC, et les liens navigateur proviennent toujours de l'URL à jeton dérivée de `webserver/entry-url`. L'autorisation HTTP passe aux politiques de route déclarées par le noyau, la porte navigateur de bureau conservant son texte 403.
- Marché embarqué : `dshmarket` passe de 1.73.21 à 1.80.1, avec le patch de bureau rebasé sur le nouvel artefact ; le marché embarqué enregistre sa page de réglages via `settings.section`.
- Compatibilité : le pont AA embarqué est reconstruit contre les peers de `0.2.3-alpha.1` depuis le même commit amont (`2.2.0-desktop.caa12e7a2c181.r46c6025b`), et les shells récupèrent les paquets du noyau récemment scindés (`dsh-deepseek-auth`, `dsh-client-config`, `dsh-client-script-realm`, `dsh-cua-mcp`, `dsh-timeline`, `dsh-computer-use`, `dsh-tool-executor-ptc`, `dsh-host-authentication-desktop`).
- Portes : typecheck, les deux suites (94 fichiers / 758 cas côté bureau, 173 fichiers / 1881 cas côté beta), les builds, `verify:host`, `verify:desktop-runtime`, `verify:frontend`, `verify:safe-cleanup` et `check:vendored-runtime` passent.
- Programme d'installation Windows : l'installateur NSIS propose une interface en 8 langues qui suit la langue d'affichage de Windows (chinois simplifié, anglais, japonais, espagnol, français, allemand, russe et portugais du Brésil) et n'affiche le sélecteur que lorsqu'il ne peut pas la déterminer. L'installation comme la désinstallation ferment d'abord l'application en cours d'exécution, et les messages « impossible de fermer » sont désormais traduits au lieu des boîtes de dialogue figées en chinois. Une mise à jour conserve le répertoire déjà installé, la première installation va toujours dans `C:\Program Files\Nonead DSH Desktop` et l'icône de l'installateur est dérivée de `app-icon.png`.
- Version : le produit passe de 2.2.15 à **2.3.2** (les deux espaces de travail de bureau avancent ensemble).

## 2.2.15 — 2026-11-19

Une version centrée sur le suivi du runtime et des dépendances embarquées :

- Runtime : DSH passe à `0.2.2-rc.5`, le pin upstream à `9c2670d3bce5275e0d1610272958121af87787bb`, et le runtime embarqué est reconstruit avec 375 paquets. Toutes les dépendances `@deepseek-ai/dsh*` des deux espaces de travail de bureau sont épinglées à cette version.
- Personnalisation de bureau : les 24 patchs d'artefacts de build sont rebasés sur `@0.2.2-rc.5`. rc.5 n'a pas touché les zones patchées ; chaque patch a donc été revérifié contre les nouveaux artefacts puis régénéré directement ; les typages de `dsh-client-ui-workspace` ne portent toujours que la ligne insérée pour le contrat toast.
- Marché embarqué : `dshmarket` passe de 1.73.19 à 1.73.21. 1.73.21 regroupe la vérification des mises à jour dans `createUpdateNotificationMonitor`, l'injection de `hostProvidedNpmVersions` du patch de bureau se déplace donc vers l'unique appel à `checkUpdates` du monitor, et la clé de cache intègre les versions injectées.
- Compatibilité : le pont AA embarqué est reconstruit depuis le commit upstream v2.2.0 `aa12e7a` avec des peers `0.2.2-rc.5` (`2.2.0-desktop.caa12e7a2c181.r97f2390e`) ; le patch du connector s'applique aux nouveaux artefacts sans modification.
- Portes : typecheck, les deux suites de tests (94 fichiers / 747 cas), le build, `check:layout` et `check:ci` passent.
- Version : produit 2.2.13 → **2.2.15** (les deux espaces de travail de bureau sont synchronisés).

## 2.2.13 — 2026-11-14

Une version centrée sur le suivi du noyau et du packaging :

- Runtime : DSH passe à `0.2.2-rc.3`, le pin upstream à `38a6a5c965aa99ab525161efb7cc5cf1fe62fced`, et le runtime embarqué est reconstruit avec 375 paquets. Le paquet optionnel `@deepseek-ai/dsh-deepseek-chat-import`, ajouté upstream, est désormais déclaré à sa version exacte dans le manifeste d'installation.
- Personnalisation de bureau : les 24 patchs d'artefacts de build sont rebasés sur `@0.2.2-rc.3`. Upstream n'a modifié que des métadonnées de packaging autour des zones patchées : l'asset d'entrée de `dsh-web-frontend` a été renommé par le build (`index-ghOpC9uV.js` → `index-Ciz7DZxv.js`) et les typages de `dsh-client-ui-workspace` ont gagné une ligne insérée pour le nouveau contrat toast.
- Packaging Linux : les builds double architecture AppImage / deb / rpm sont rétablis et les binaires natifs du routeur `meshcall` sortent de `app.asar`, si bien que l'audit afterPack n'échoue plus avec « native code is packed ».
- Marché embarqué : `dshmarket` passe de 1.73.17 à 1.73.19 ; le patch d'auto-mise à jour s'applique sans modification.
- Empaquetage Windows : la vérification des fuses ne déduit plus le processeur du répertoire `win-arm64-unpacked`. La version Windows ne livre qu'une runtime x64, si bien déduire le processeur du nom de dossier imposait à l'installeur arm64 de déclarer une runtime arm64 absente ; l'installeur arm64 repasse la vérification complète.
- Compatibilité : le pont AA embarqué est reconstruit depuis le commit upstream v2.2.0 `aa12e7a` (licence passée à Apache-2.0 en amont) avec des peers `0.2.2-rc.3` ; `upstream-reference.json` conserve 35 entrées après vérification.
- Version : produit 2.2.11 → **2.2.13** (les deux espaces de travail de bureau restent synchronisés).
## 2.2.11 — 2026-11-12

Une version centrée sur le suivi du runtime :

- Runtime : DSH passe à `0.2.2-rc.2`, le pin amont à `ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c` et le runtime embarqué est reconstruit depuis les nouvelles sources (374 paquets). `scripts/disable-client-minify.mjs` désactive le minifieur d'espaces ajouté en amont afin que la sortie reste multiligne et que les correctifs bureau restent applicables ligne par ligne.
- Personnalisation bureau : les 24 correctifs d'artefacts sont rebasés sur `@0.2.2-rc.2`. L'amont a scindé le CLI en un lanceur et un fichier d'implémentation haché, intégré Agent Team à la composition centrale (`dsh-agent-team` et `dsh-client-ui-agent-team` ; `dsh-experimental-agent-team-profile` est retiré) et supprimé `plugins.bundle.hidden` du contrat de slots ; les correctifs, les types et les assertions de `verify:host` ont été réécrits pour la nouvelle structure.
- Marché embarqué : `dshmarket` passe de 1.73.10 à 1.73.17, le correctif d'auto-mise à jour étant rebasé sur le nouveau canal `releaseSources` ; le marché fixe `zod` à 4.6.6 pour s'aligner sur les types du noyau.
- Compatibilité : le pont AA embarqué (`@agents-anywhere/dsh-bridge-next`) est reconstruit depuis le commit amont `e8f0cb9` avec des peers `0.2.2-rc.2`, il n'a donc plus besoin d'exemption de version ; l'exemption de version exacte dans `compatibility.json` ne reste qu'en secours pour les anciens ponts. La configuration de `dsh-skill-office` se réduit à `assetRoot` et `pythonEnvironment`.
- Garde-fous : `verify:closure` déclare 3 peers internes manquants (contrôleur de terminal, Office Kit, cache de projection de session) ; `upstream-reference.json` conserve 35 entrées et abandonne 4 fichiers supprimés en amont.
- Version : produit 2.2.8 → **2.2.11** (les deux espaces de travail de bureau avancent ensemble).

## 2.2.8 — 2026-11-04

Une publication centrée sur le suivi du runtime, sans changement visible :

- Runtime : DSH passe à `0.2.2-rc.1`, le pin amont passe à `66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db` et le runtime embarqué est reconstruit depuis les nouvelles sources (373 paquets) ; les 39 empreintes de fichiers copiés de `upstream-reference.json` ont été revérifiées et sont inchangées.
- Marché embarqué : `dshmarket` passe de 1.73.9 à 1.73.10, le correctif d’auto-mise à jour étant rebasé sur la nouvelle structure du code.
- Personnalisation de bureau : les 24 correctifs ont été renommés en `@0.2.2-rc.1` et réappliqués ; leur code est identique à 2.2.7 car cette mise à jour amont ne modifie que les numéros de version et laisse le reste de la compilation inchangé.
- Version : produit 2.2.7 → **2.2.8** (les deux espaces de travail de bureau avancent ensemble).

## 2.2.7 — 2026-11-03

Une version centrée sur le suivi du runtime amont :

- Runtime : DSH passe à `0.2.2-alpha.3`, le pin amont passe à `05b1cae8db6e674c5685101494d4eec24652424a` et le runtime embarqué est reconstruit depuis les nouvelles sources (373 paquets) ; les 39 empreintes de fichiers copiés de `upstream-reference.json` ont été revérifiées et sont inchangées.
- Marché embarqué : `dshmarket` passe de 1.73.1 à 1.73.9.
- Personnalisation de bureau : les 24 correctifs ont été régénérés pour `0.2.2-alpha.3` ; la ligne de titre de conversation, l icône bureau des réglages et le wordmark de démarrage (`NONEAD DEEPSEEK`) ont été réécrits selon la nouvelle structure du code.
- Version : produit 2.2.6 → **2.2.7** (les deux espaces de travail de bureau avancent ensemble).

## 2.2.6 — 2026-11-02

Version de maintenance axée sur la stabilité et la solidité des garde-fous ; le périmètre fonctionnel est inchangé.

- Exécution prolongée : les preuves de cycle de vie validaient `monotonicMs` avec un plafond de 24 heures, si bien qu'un bureau laissé ouvert plus d'un jour cessait d'écrire tous les événements (y compris la sortie de l'hôte) ; il utilise désormais la limite de disponibilité de l'hôte et ne garde le plafond que pour la durée d'un démarrage.
- Lanceur : la détection du point d'entrée passe par `realpath` avec un repli insensible à la casse sous Windows, donc `dsh-plugin-desktop-beta` ne se termine plus silencieusement depuis un bin global npm/pnpm.
- Libération des ressources : une sortie d'hôte non confirmée ne saute plus la libération des liaisons natives ni du listener RPC, et un échec de démarrage conserve sa cause d'origine.
- Sécurité : le masquage des journaux et diagnostics couvre les identifiants base64 et JWT ; la lecture des fichiers privés ouvre l'inode validé (TOCTOU) et le garde-fou d'imbrication du répertoire de données n'est plus contourné par un enfant `..cache`.
- Sécurité des données : le verrou d'opérations de données vérifie l'inode de l'enregistrement et traite un enregistrement disparu comme l'erreur `busy` existante ; la réinitialisation d'usine recrée le répertoire de données vide avant d'effacer les préférences externes.
- Vérification des mises à jour : les réponses autres que 200 libèrent leur body au lieu de laisser la connexion au ramasse-miettes.
- Paramètres : la boîte de confirmation LAN reçoit un focus initial, la gestion d'Échap, le cycle de tabulation et la restitution du focus.
- Marché : la limite de page du provider est alignée sur le schéma publié (200), une source valide avec `defaultLimit: 150` n'étant plus définitivement inutilisable.
- Garde-fous : nouvelle vérification des pins de version (commit, dépôt et les 39 empreintes de fichiers amont comparées aux octets réels), parité de version dans huit langues et cohérence des mentions de tiers (`verify:notices:check` dans check/CI et les cinq entrées d'empaquetage) ; les mentions sont régénérées (DSH `0.2.1-rc.2` → `0.2.2-alpha.2`, marché 1.73.1) et la licence Blue Oak est acceptée.
- Version : le produit passe de 2.2.3 à **2.2.6** dans les deux espaces de travail.

## 2.2.3 — 2026-10-29

La coque de bureau est désormais localisée en huit langues (chinois simplifié, anglais, japonais, espagnol, français, allemand, russe et portugais du Brésil) :

- Textes de la coque : des dictionnaires espagnol, français, allemand, russe et portugais du Brésil sont ajoutés, 209 entrées chacun aux côtés des langues existantes ; les boîtes de dialogue natives, le panneau des autorisations, Computer Use, la page des paramètres, les contrôles de plugins et le libellé du mode terminal passent tous par `desktopText`, et les menus natifs ainsi que la langue d’interface enregistrée suivent le même ensemble de huit langues.
- Page des paramètres : des dictionnaires de paramètres en six langues (125 entrées chacun) couvrent les sections partagées — marché de plugins, contrôle à distance, fenêtre, navigateur et réseau local, notifications — au lieu de retomber sur l’anglais.
- Textes interpolés : onze boîtes de dialogue (suppression et changement de Profil, activation/désactivation/désinstallation de plugin, répertoire de données et état de mise à jour) consultent désormais des gabarits `{name}` et substituent la valeur, si bien qu’elles ne retombent plus sur l’anglais dans six langues.
- Processus de rendu : les textes de retour de la récupération ont été sortis du module qui importe les modules intégrés de Node, si bien que la compilation native-ui n’émet plus d’avertissements d’externalisation de `node:fs`/`node:path`/`node:crypto`.
- Limite : l’assistant de récupération et le sélecteur de Profil proviennent de l’espace de travail partagé `dsh-plugin-desktop-beta` et restent en chinois et en anglais uniquement.
- Version : le produit passe de 2.2.2 à **2.2.3** dans les deux espaces de travail de bureau.
- Documentation : le README et le CHANGELOG sont désormais aussi publiés en japonais, espagnol, français, allemand, russe et portugais du Brésil ; la porte bilingue accepte désormais des enregistrements multilingues (au moins deux documents par enregistrement).


## 2.2.2 — 2026-10-28

Le runtime passe à DSH `0.2.2-alpha.2` et le marché à 1.73.1 :

- Mise à niveau du runtime upstream : le canal beta passe de dsh `0.2.1-rc.3` à **`0.2.2-alpha.2`** (pin du sous-module `1f81c047` → `f3803c96`, commit upstream « release(dsh): 0.2.2-alpha.2 ») — le runtime est réempaqueté et revendorisé (370 paquets, contre 344), et les 24 correctifs de version sont tous rebasés. Sept paquets ont exigé un réancrage sémantique parce que leur sortie empaquetée a changé : les noms de fichier de bundle dans `dsh`, `dsh-sandbox-windows-acl` et `dsh-web-frontend` portent de nouveaux hachages ; `dsh-client-ui-plugin-manager` a été refactorisé en amont pour dériver `available` de `listed` sans jamais le définir (ce correctif restaure les emplacements de bureau et fournit cette définition) ; `dsh-client-ui-settings-account` a déplacé son icône de retour d’onboarding dans une variable de module ; `dsh-client-ui-directory-picker-browse` est passé à neuf dictionnaires de langue ; `dsh-client-ui-primitives` a basculé les tableaux larges vers une barre de défilement visible au survol seulement, que ce correctif rétablit en barre fine toujours visible. L’instantané du runtime rc.3 et ses correctifs restent conservés comme historique.
- Surface de dépendances : `@deepseek-ai/cordis` passe à 4.0.6-alpha.1, `schemastery` à 3.18.6-alpha.1 et trois paquets de plugins Cordis gagnent chacun une version alpha mineure, faute de quoi les contrôles de peer de l’upstream 0.2.2-alpha.2 échouent ; `nonead-dsh-desktop` est aligné à la main sur le canal beta parce qu’il relève de la ligne stable et reste hors de la liste des espaces de travail synchronisés automatiquement.
- Marché : `dshmarket` 1.70.1 → **1.73.1**, le correctif de bureau (entrée d’auto-mise à jour, versions fournies par l’hôte, comparaison de base de l’exécution d’essai) étant rebasé sur 1.73.1 ; l’upstream a fait passer le cache de mise à jour à la sémantique `recheckAt`, si bien que le fragment de `checkUpdates` est réécrit selon la nouvelle structure.
- Pont Agents Anywhere : reconstruit pour les nouvelles plages de peer (artefact `rd9c47cbc`, pin inchangé à `39b82d4`), correctif du connecteur intact.
- Version : le produit passe de 2.1.18 à **2.2.2** dans les deux espaces de travail de bureau.

## 2.1.18 — 2026-10-24

Mise à niveau du runtime upstream, une compilation depuis les sources d’Agents Anywhere et une compilation Windows ARM64 expérimentale (comprenant le lot de correctifs d’audit 2.1.17) :

- Mise à niveau du runtime upstream : le canal beta est passé de dsh `0.2.1-rc.2` à **`0.2.1-rc.3`** (pin du sous-module `687f282e` → `1f81c047`) : 24 correctifs versionnés ont été rebasés sur rc.3, `vendor/dsh-runtime/0.2.1-rc.3/` a été vendorisé à nouveau (344 paquets), et les manifestes racine, les deux espaces de travail de bureau ainsi que les plages de peer du pont Agents Anywhere suivent ; l’instantané du runtime rc.2 supplanté et ses correctifs ne sont plus suivis.
- Pont Agents Anywhere : désormais **construit depuis les sources** (`39b82d4`, auparavant un artefact réutilisé), avec le correctif du connecteur rebasé sur le nouvel artefact — la remontée d’état de santé ne bloque plus la publication des notifications, la réécriture des adresses IPv6 nues de `NO_PROXY` et la remontée de préparation du runtime sont conservées, et la modification du fournisseur de réponses supplantée par le refactor `interactionPeer(connection)` intervenu en amont est supprimée ; les fichiers Python de l’artefact sont normalisés en LF pour que le correctif s’applique de façon reproductible.
- Windows ARM64 (expérimental) : un nouveau chemin de compilation `DSH_PACKAGE_ARCH=arm64` livre un processus principal arm64 natif, tandis que les runtimes Python / Node / Office embarqués réutilisent la charge utile x64 sous l’émulation de Windows ; l’empaquetage inter-architectures saute les tests de fumée qui ne peuvent s’exécuter que sur l’hôte, la compilation x64 et ses contrôles restent inchangés, et cet artefact n’est pas encore raccordé aux liens de téléchargement ni au canal de mise à jour.
- Carte de mise à jour de la page des paramètres : en cas d’indisponibilité du service, le message indique désormais « Les mises à jour de Nonead-DSH-Desktop sont temporairement indisponibles. Réessayez plus tard. » au lieu de nommer le produit Next retiré ; la barre de progression du téléchargement s’est déplacée entre le libellé « Téléchargement de la mise à jour {progress} » et les notes de version.

## 2.1.17 — 2026-10-24

Lot de correctifs d’audit (26 corrections, détaillées ci-dessous) :

- Assistant de récupération : lorsque l’export automatique des diagnostics et une action de l’utilisateur rafraîchissaient le même document en parallèle, la première navigation échouait avec `ERR_ABORTED` ; sur le chemin sans action utilisateur, cet échec pouvait être promu par le fail-loud en une sortie complète de l’application. Les rafraîchissements sont désormais sérialisés, une navigation interrompue par la destruction de la fenêtre est traitée comme une fin normale, et les échecs du chemin d’action sont seulement consignés comme diagnostics.
- Lecture des points de contrôle et dégradation : les fichiers manifeste et de sauvegarde sont ouverts puis revérifiés par inode (`O_NOFOLLOW` + `fstat`), si bien qu’un chemin remplacé entre `lstat` et la lecture n’est plus considéré comme fiable ; un emplacement endommagé ne fait plus échouer toute la liste d’instantanés — il est marqué illisible, reste visible mais non restaurable dans la page de récupération, et la rotation le réutilise comme prochaine cible d’écrasement.
- Écriture des paramètres : `settings.yaml` et le `pnpm-workspace.yaml` d’un Profil sont publiés via un fichier temporaire puis un renommage, si bien qu’une écriture interrompue laisse soit l’ancien contenu, soit le nouveau, au lieu d’un demi-YAML qui ferait perdre tous les réglages au démarrage suivant.
- Mises à jour : les corps de réponse sont libérés sur les chemins de dépassement de limite et d’échec de décodage ; macOS arme le transfert d’installation avant le début de l’étape native, si bien que quitter ne supprime plus le paquet que le flux local est encore en train de servir ; choisir Quitter dans une fenêtre de récupération ouverte par l’utilisateur n’est plus signalé comme un échec de démarrage (code de succès), tandis que les échecs de démarrage restent non nuls.
- Magasins de plugins et d’état : les lectures d’état de plugin revérifient l’inode ; la récupération des verrous de données obsolètes tolère un `ENOENT` concurrent ; le garde d’état endommagé vérifie désormais le fichier qu’il protège réellement ; les arborescences de staging du runtime laissées par un plantage sont balayées avant la publication suivante.
- Coque stable : la boîte de dialogue de résultat du contrôle de mise à jour lancé depuis la zone de notification appartient à la fenêtre principale, elle ne peut donc plus être enterrée et faire perdre la réponse ; le commutateur Computer Use traite `cancelled` comme `failed` ; la fermeture du guest de navigateur est bornée (forcée après 1,5 s, puis 0,5 s de grâce), le bail est libéré d’abord, et `browserRelease` ne reste plus suspendu indéfiniment.
- Marché communautaire et habillage : une requête de pagination interrompue ne laisse plus le bouton « Charger plus » bloqué en chargement ; la surcouche du marché rend le focus à sa fermeture ; le style injecté déclare `data-plugin`, si bien qu’un plugin chargé plus tard ne peut plus le revendiquer ni le supprimer à son déchargement ; la grammaire des noms de paquets correspond à celle du Host.
- Portes et CI : `upstream-command-windows` installe désormais les dépendances avant `check:layout` ; la classification des changements désactive la détection de renommage, si bien qu’un fichier source renommé vers un chemin de documentation ne peut plus contourner les portes produit ; le test de compatibilité de l’inspecteur s’ancre sur la racine du dépôt.
- Chaîne d’empaquetage : le `verify:safe-cleanup` de la coque stable pointe désormais le `TEMP` du processus enfant Electron vers un répertoire inscriptible de l’espace de travail (sur cet hôte, Electron 44 se voit refuser la création de répertoire sous `%TEMP%`), si bien que le précontrôle n’avorte plus avant la production de l’installateur.

## 2.1.16 — 2026-10-22

Durcissement de la sécurité et corrections des portes (résultat d’un audit complet) :

- La CI exécute désormais la classification des changements et les portes documentation/marché depuis **le côté base de la pull request**, si bien que le code en cours de revue ne peut plus affaiblir son propre classificateur pour sauter toutes les portes produit.
- Fuses Electron resserrés : les deux coques ferment la surface d’injection `NODE_OPTIONS` / `--inspect` ; la coque stable (`asar: true`) ne charge plus que depuis `app.asar`, tandis que le canal Beta laisse ce bit désactivé parce qu’il distribue un répertoire physique (`asar: false`). `runAsNode` doit rester activé : sous Windows, le Host, la CLI et les shims pnpm lancent tous le binaire Electron avec `ELECTRON_RUN_AS_NODE`. Les deux scripts `verify-fuses` dérivent désormais la valeur attendue de la disposition réelle et vérifient l’ensemble des bits, si bien qu’un relâchement échoue ; la coque stable appelait auparavant `verifyElectronExecutableFuses(path, undefined, false)`, ce qui ne contrôlait jamais le bit d’archive.
- L’identifiant du renderer ne circule plus dans l’environnement du processus enfant Host ; il est injecté une seule fois au démarrage via un canal privé, si bien qu’un processus du même utilisateur ne peut plus le lire dans l’environnement du processus ou dans un vidage de crash pour usurper le renderer.
- La porte d’accès Web **refuse par défaut** lorsque l’identifiant manque (elle laissait passer auparavant), et les requêtes de la classe navigateur ne sont plus autorisées silencieusement.
- Les liens profonds `dsh-desktop://` sont distribués via une liste blanche d’actions ; les actions inconnues sont rejetées avec une seule ligne de journal.
- Le masquage des secrets pour les diagnostics et les journaux couvre désormais les formes base64url, si bien que l’identifiant du renderer ne peut plus être exporté.
- La route du sélecteur de répertoire partage le contrôle d’origine identique en loopback utilisé par la route des paramètres, au lieu de faire confiance à un `Origin` fourni par le client.

Empaquetage et publication :

- Le contrat `asarUnpack` de la coque stable a été revérifié face à app-builder-lib 26.15.7 : les correspondances sont résolues par rapport au **chemin du projet d’empaquetage**, si bien que les trois motifs doivent conserver le préfixe `.desktop-build/payload/` de `files[].from` pour correspondre (`scripts/node-bin`, `assets` et `build` sont bien déballés à côté de `app.asar`). Les motifs restent tels quels ; un nouveau test dérive le préfixe attendu de `files[].from` et le vérifie, échouant si l’un des deux côtés dérive — ce couplage n’était couvert par aucune assertion auparavant.
- La CI couvre désormais l’empaquetage de la coque stable, et `verify-layout` impose la parité de version : le champ `version` des deux espaces de travail doit correspondre au plus récent titre de `CHANGELOG`.
- La CI ne réécrit plus `dsh-plugin-desktop-beta/package.json` sur place pour sauter le smoke AA ; un script `check:ci` explicite remplace cette mutation, si bien que la CI et les exécutions locales concordent.

Hygiène du dépôt et chaîne d’approvisionnement :

- Chaque Action tierce utilisée par la CI est épinglée à un SHA de commit (`actions/checkout`, `actions/setup-node`, `actions/cache`), l’étiquette n’étant conservée qu’en commentaire de fin pour la lisibilité, afin qu’une étiquette amont déplacée ne puisse pas modifier silencieusement ce que les portes exécutent.
- Le classificateur de changements ne traite plus chaque fichier de `docs/` comme de la documentation : les extensions non documentaires dans `docs/` (`.js`/`.mjs`/`.json`/`.ts` et assimilées) déclenchent désormais les portes produit, seuls les vrais formats de documentation et `docs/schemas/*.schema.json` étant exemptés.
- Six fichiers tgz historiques non référencés (~1,7 Mo) ont été retirés de `vendor/agents-anywhere/`, seul l’épinglé étant conservé ; le README de ce répertoire n’enseigne plus le chemin `DSH_AA_SOURCE_REF=pinned` supprimé et épingle désormais via `provenance.pinnedCommit`.
- Les fichiers `nonead-dsh-desktop/README.md` et `README.zh.md` ne codent plus en dur la version du produit (ils indiquaient `2.1.3`) ; ils renvoient à la propriété `version` de `package.json` et à l’entrée la plus récente du `CHANGELOG` racine.
- La documentation précise désormais que l’AppImage et le deb Linux x64 ne sont construits que par le canal Beta et que le canal stable ne livre sous Linux qu’un répertoire exécutable ; le premier contrôle réel des fuses et de `onlyLoadAppFromAsar` est la tâche CI `desktop-windows-stable` (`package:dir:stable`), puisque localement seuls des tests unitaires les couvrent.

### Complément du 2026-10-23 (même numéro de version, inclus dans les compilations ultérieures)

Chaîne d’empaquetage :

- Correction de trois portes d’empaquetage Windows qui s’étaient écartées du comportement réel du produit : les jonctions créées par pnpm dans un Profil ne pouvaient pas être supprimées récursivement ; `verify:host` ne transmettait jamais l’identifiant du renderer (32 octets base64url, et il doit être le même que celui reçu par le Host) ; et ce script usurpait le renderer avec une chaîne fixe, que la porte Web à refus par défaut rejette.
- `dsh-plugin-desktop-beta` déclare désormais `@deepseek-ai/dsh-plugin-manager` (un peer obligatoire de `dsh-plugin-market`), ce qui rétablit la fermeture de runtime de 318 nœuds.

## 2.1.15 — 2026-10-22

La version passe directement de `2.1.13` à `2.1.15` ; il n’existe pas de commit de publication `2.1.14` distinct dans l’historique.

Runtime et dépendances :

- Le runtime DSH reste sur **`0.2.1-rc.2`** et `channels.beta.commit` dans `upstream.json` vaut toujours `687f282e` ; le pont Agents Anywhere est toujours `39b82d4`.
- Le marché de plugins `dshmarket` passe à `1.66.45` et le correctif de bureau est rebasé dessus.
- Le correctif de marque est passé de `.yarn/patches/dsh-web-frontend-nonead-wordmark.patch` à `patches/dsh-web-frontend@0.2.1-rc.2.patch`, rejoignant les autres correctifs du runtime.
- Le correctif httpx du connecteur AA s’est élargi pour couvrir le nouveau chemin de connexion.

Mises à jour et récupération :

- La carte de mise à jour peut afficher les **notes de version** fournies par la réponse de version ; le menu de la zone de notification et les boîtes de dialogue natives du canal Beta offrent en plus une entrée « Afficher les notes de version complètes » (les libellés de la zone de notification et le corps des notifications sont tronqués selon les règles de la plateforme), tandis que la boîte de dialogue native de mise à jour du canal stable ne porte toujours qu’un texte fixe.
- La fonction **Ignorer cette version** est nouvelle : la décision est persistée, si bien que le contrôle planifié sans surveillance ne repropose plus une version ignorée.
- Une installation échouée peut être relancée, et la récupération peut revenir à **n’importe quel instantané enregistré**, pas seulement au plus récent.
- Le lancement de l’installateur natif commence désormais **avant** la séquence de fermeture, si bien que quitter ne peut plus entraîner l’installateur avec lui.
- La signature des installateurs Windows et la vérification de l’éditeur ont été introduites puis **entièrement annulées** dans `c5896ac` ; les installateurs Windows ne comparent toujours que `ProductName` / `ProductVersion` de la ressource de version PE.

Coque de bureau :

- La position et la taille de la fenêtre sont mémorisées ; la restauration n’a lieu que si la fenêtre chevauche encore un écran raccordé, si bien que débrancher un moniteur ne peut pas la placer hors écran.
- La prise en charge stricte et étagée des fichiers `.env` complète les variables manquantes du processus enfant Host sans écraser l’environnement existant.
- Les liens profonds `dsh-desktop://` sont pris en charge (par exemple `dsh-desktop://settings/general`).
- Un commutateur de lancement à l’ouverture de session lit l’état réel du système d’exploitation.
- Les cycles de lecture-modification-écriture de la configuration d’un Profil s’exécutent désormais sous un verrou d’écrivain unique, si bien que la coque et le gestionnaire de profils du Host ne peuvent plus perdre silencieusement les mises à jour de l’autre.
- Les budgets de nouvelle tentative de l’instance unique et du nettoyage des ressources jetables sont fixés à trois ; les échecs non traités du renderer apparaissent dans la zone de notification.
- Le `.env` et l’environnement d’exécution du navigateur invité sont transmis correctement.

Marché de plugins et habillage :

- Le marché prévisualise les **médias non image** et peut **installer un plugin par son nom**.
- Le fait d’ignorer le marché de plugins pendant l’onboarding est mémorisé, et rouvrir l’assistant conserve le réglage de marché enregistré.
- Le remplacement du titre héros de l’habillage est limité au sous-arbre héros et ne touche plus les autres textes.

Corrections :

- Le flux d’interaction AA conserve un pair vivant, et le runtime DSH reste utilisable pendant la synchronisation de l’historique.
- Les assertions inter-plateformes ont été réparées et le bundle du marché est désormais livré avec le paquet.
- La CI exécute les portes produit lorsqu’un schéma JSON du runtime change.
- Le flux de publication dérive la version livrée à partir des manifestes.

## 2.1.13 — 2026-10-21

Runtime et dépendances :

- Le runtime DSH est passé de `0.2.1-alpha.5` à **`0.2.1-rc.2`** : chaque dépendance `@deepseek-ai/dsh*` est épinglée exactement sur cette version, `vendor/dsh-runtime/0.2.1-rc.2/` est livré avec l’installateur, et l’ancien répertoire de runtime `alpha.5` a disparu. `upstream.json` enregistre `channels.beta.commit` = `687f282e`.
- Le marché de plugins `dshmarket` passe à `1.66.44`.
- Le pont Agents Anywhere passe à `2.1.0-desktop` (upstream `39b82d4`) avec le correctif `agents-anywhere-connector-httpx`.

Interface et expérience :

- L’écran de démarrage affiche désormais le logotype NONEAD / DEEPSEEK HARNESS.
- La page finale de l’onboarding guide désormais l’utilisateur vers la saisie d’une clé API et propose un point d’entrée NONEAD.
- L’onboarding active par défaut le marché de plugins et Computer Use (effectif depuis 2.1.12).

Stabilité :

- Le pont AA **abandonne des événements** lorsque sa file est pleine au lieu de planter.
- Correction des assertions PTC cassées par le refactor upstream de rc.2.
- La CI se déclenche désormais sur `main` au lieu de `master`.
- Suppression des fichiers `AGENTS.md`, `CLAUDE.md`, `PRIVACY*`, `CONTRIBUTING*` et `CODE_OF_CONDUCT*` à la racine ; les règles du dépôt ne vivent plus que dans `README.md` et `docs/`.

## 2.1.12 — 2026-10-19

- L’onboarding active par défaut le marché de plugins (`dsh-market`) et Computer Use, si bien que les nouvelles installations disposent des deux dès le premier lancement.

## 2.1.11 — 2026-10-18

- Les deux espaces de travail de bureau sont unifiés à `2.1.11`, avec tests et documentation synchronisés.
- Les manifestes racine et la documentation sont synchronisés sur DSH `0.2.1-rc.2` (après être passés par `0.2.1-rc.1`).
- `aa:prepare-release` peut désormais utiliser une arborescence de sources locale au lieu d’un pack GitHub, ce qui aide les publications hors ligne ou à bande passante limitée.

## 2.1.6 — 2026-10-17

- Ajout d’un correctif de compatibilité pour les plugins de Profil, qui répare le chargement des plugins de profil sous les runtimes plus récents.
- Les points d’accès de téléchargement des mises à jour passent à `nonead.com` ; le README gagne les instructions d’installation et d’exécution de l’AppImage Linux.

## 2.0.8 — 2026-10-11

- Les trois canaux sont unifiés à `2.0.8`, avec des ressources d’icônes, `dshmarket` et une documentation de publication rafraîchis.
- Le runtime upstream était déjà passé à `0.2.0-rc.2`.

## Problèmes connus

- La mise à jour intégrée sous Linux ne vérifie que la version et ne télécharge jamais d’installateur ; pour mettre à niveau, téléchargez un AppImage neuf.
- Les installateurs Windows ne sont pas encore vérifiés cryptographiquement : le chemin de téléchargement accepte un `installerSha256` fourni par le serveur, mais le point d’accès de version ne le publie pas, si bien que seuls `ProductName` et `ProductVersion` de la ressource de version PE sont comparés.
- Un sous-module `deepseek-harness` non initialisé fait échouer `corepack yarn check:layout` ; les compilations normales, la vérification de types et les tests ne sont pas affectés.

