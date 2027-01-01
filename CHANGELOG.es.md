<p align="center">
  <strong>Nonead DSH Desktop · Registro de cambios</strong><br>
  <sub><a href="CHANGELOG.md">中文</a> · <a href="CHANGELOG.en.md">English</a> · <a href="CHANGELOG.ja.md">日本語</a> · Español · <a href="CHANGELOG.fr.md">Français</a> · <a href="CHANGELOG.de.md">Deutsch</a> · <a href="CHANGELOG.ru.md">Русский</a> · <a href="CHANGELOG.pt.md">Português</a></sub>
</p>

# Registro de cambios

Este archivo recoge los cambios de Nonead DSH Desktop que afectan al usuario. Cada versión eleva a la vez el número de versión en los dos espacios de trabajo de escritorio (`nonead-dsh-desktop` y `dsh-plugin-desktop-beta`); ese número aparece también en los nombres de archivo del instalador, en la respuesta del punto de actualización y en la asignación de la URL de descarga directa, y los tres deben coincidir.

Convenciones de mantenimiento:

- Cada versión añade una entrada por idioma (`CHANGELOG.md`, `CHANGELOG.en.md` y las versiones ja/es/fr/de/ru/pt) y refresca los hashes de blob de Git registrados en `CHANGELOG.i18n.yaml`; de lo contrario, `corepack yarn check:bilingual-docs` falla.
- Las entradas solo recogen los cambios que el usuario puede percibir y los cambios de límites que los mantenedores deben conocer; las refactorizaciones puras no tienen entrada propia.
- El historial anterior está en las etiquetas de Git (`v1.7.3`, `v2.0.7`, `v2.0.8`, `v2.1.3`, `v2.1.4`, `v2.1.5`, `v2.3.8`) y en el registro de confirmaciones.

## 4.1.2 — 2027-01-02

Lanzamiento de actualización del kernel posterior a 4.1.1: el kernel pasa a DSH 0.4.1-alpha.2, los 24 parches de escritorio se re-basan, la familia cordis sube a alpha.3 con la shell de escritorio adaptada a sus API, el bridge AA se re-staging contra los nuevos peers del kernel y el plugin incluido dsh-cost-meter se actualiza; la ventana de retención de vendor se mueve. Sin otras funciones nuevas de interfaz.

- Kernel: el runtime pasa a DSH `0.4.1-alpha.2` (upstream `361c7c02`, 453 tarballs del official profile — un paquete de bloqueo de archivos `dsh-file-lock` nuevo respecto a alpha.1, del que la persistencia de sesiones usa ahora su ceradura de archivo); `upstream.json` vuelve a pinar los dos canales a la vez; `vendor/dsh-runtime/0.4.1-alpha.2` entra en el árbol y las `resolutions` de la raíz junto con toda la familia de dependencias `@deepseek-ai/dsh*` de los dos espacios de trabajo de escritorio se reescriben con él.
- Re-base de parches: los 24 parches de escritorio se portan todos a `0.4.1-alpha.2` y pasan la verificación de aplicación uno a uno — 16 se portaron limpiamente; cinco bundles minificados de una línea (plugin-manager, primitives, settings-account, settings-general, sidebar) se portaron mediante fusiones three-way a nivel de carácter, y settings-account conserva tanto la superposición `DSH_CLIENT_VERSION` del escritorio como el registro de la ranura de onboarding; `dsh-app-boot` y `dsh-hmr` se portaron mediante fusión three-way (la semántica de Nonead de inclusión de la raíz de unmount y de vigilancia del public-loader embedding convive con la marca shutting-down upstream); `dsh-web-frontend` se remapea tras el renombrado de assets upstream (el wordmark de boot «NONEAD DEEPSEEK HARNESS» se reescribe en el chunk nuevo).
- Ventana de retención: se aposenta el directorio de runtime `0.4.0-alpha.1` y su grupo de parches; `0.4.0-rc.2`, `0.4.0-rc.1` y `0.4.1-alpha.1` se conservan como la ventana histórica N=3.
- Familia Cordis elevada: `cordis` `4.3.1-alpha.3`, cordis-plugin-group/include/loader `1.3.1-alpha.3`, cordis-plugin-timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3` y `cosmokit` `1.11.1-alpha.3` — las `resolutions` de la raíz ganan 14 claves y las cadenas peer/dev de ambas shells y del mercado se sincronizan; la shell de escritorio se adapta a los cambios de API upstream (`ctx.on()` pasa a devolver `Disposable<void>`, `reflect.get()` pasa a un solo parámetro), el plugin `desktop-office` declara ahora `inject: ['tools']` para corregir la programación del loader (evitando que un `ctx.use` anidado espere un fiber pendiente) y las pruebas relacionadas se actualizan con ello; todas las comprobaciones de beta (typecheck + 1876 casos de vitest) pasan.
- Bridge AA: `dsh-bridge-next` sigue fijado a Agents Anywhere v3.0.1 (commit `ad2a9272`) y se re-staging contra los peers del kernel `0.4.1-alpha.2` como `2.2.0-desktop.cad2a92726e35.rc4268111`; `dsh-agent-bridge` `1.2.1` sin cambios; `aa:check` pasa.
- Plugins incluidos: `dsh-cost-meter` `1.9.152` → `1.9.156`, con el manifest y la integrity reconstruidos con ello; `plugins:check-updates` confirma que los otros 20 ya son npm latest (el fijado `dsh-ppt-master` `6.1.0` sin cambios); `THIRD_PARTY_NOTICES.md` se regenera contra el nuevo grafo de dependencias.
- Procedencia: `nonead-dsh-desktop/upstream-reference.json` se actualiza a la línea base `361c7c02` / `0.4.1-alpha.2`.
- Sincronización de versiones: `nonead-dsh-desktop` y `dsh-plugin-desktop-beta` pasan a `4.1.2` juntos; README, changelog y el manual de usuario en nueve idiomas actualizados en consecuencia.

## 4.1.1 — 2027-01-01

Lanzamiento de actualización del kernel posterior a 4.0.3: el kernel pasa a DSH 0.4.1-alpha.1, los 24 parches de escritorio se re-basan, aterriza el re-base de los plugins incluidos a 21 y las activaciones por defecto del asistente y de los perfiles (Búsqueda de sesión, Modo chat, Modo clásico), el bridge AA se re-staging contra los nuevos peers del kernel y la ventana de retención de vendor se mueve; la tarjeta de Actualizaciones de la app gana la pre-descarga silenciosa. Sin otras funciones nuevas de interfaz.

- Kernel: el runtime pasa a DSH `0.4.1-alpha.1` (upstream `c66d0951`, 452 tarballs del official profile — tres paquetes más que rc.2, porque la jerarquía del ejecutor de shell se separó en `dsh-shell-local`); `upstream.json` vuelve a pinar los dos canales a la vez; `vendor/dsh-runtime/0.4.1-alpha.1` entra en el árbol y las `resolutions` de la raíz junto con toda la familia de dependencias `@deepseek-ai/dsh*` de los dos espacios de trabajo de escritorio se reescriben con él. El árbol de código del harness se verificó archivo a archivo contra los SHA de Git blob (27228 archivos, cero faltantes, cero diferencias), se eliminaron once archivos huérfanos sobrantes de lotes anteriores y una reconstrucción limpia corrigió los falsos errores de compilación incremental causados por artefactos obsoletos de rc.2.
- Re-base de parches: los 24 parches de escritorio se portan todos a `0.4.1-alpha.1` y pasan la verificación de aplicación uno a uno — 16 se portaron limpiamente; `dsh-web-frontend` y `dsh` se portaron tras los renombrados de chunk upstream (index-B4LutSwI → index-v44a7eEM, nuevos nombres de chunk bin/profile-boot); cinco bundles minificados de una línea (plugin-manager, primitives, settings-account, settings-general, sidebar) se portaron mediante fusiones three-way a nivel de carácter con líneas estrechadas y chunks, y settings-account conserva tanto el cambio de la cadena de versión upstream como la superposición `DSH_CLIENT_VERSION` del escritorio y el registro de la ranura de onboarding; util-file-operations aplicó limpiamente dos hunks, los hunks del sitio de publish fueron absorbidos por una reestructuración upstream y el último sitio de modo BigInt se cerró con el equivalente `modeBits`.
- Ventana de retención: se aposenta el directorio de runtime `0.3.0-rc.5` y sus 27 parches; `0.4.0-rc.2`, `0.4.0-rc.1` y `0.4.0-alpha.1` se conservan como la ventana histórica N=3.
- Adaptación de los espacios de trabajo de escritorio: ambos espacios añaden la dependencia peer `@deepseek-ai/dsh-shell-local` (necesaria por la cadena de clases base `SandboxPwshExecutor` tras la separación de la jerarquía del ejecutor); los 36 resúmenes de procedencia de `nonead-dsh-desktop/upstream-reference.json` se recalculan contra el árbol nuevo; la versión de referencia de PLAN.md se sincroniza.
- Plugins incluidos (re-basados a 21): el refresco del 12-31 primero pasó 4 plugins a npm latest — `task-board` `0.4.45`, `agency-agents` `1.6.7`, `archive-manager` `1.12.4`, `client-auto-continue` `0.24.3`; el commit `0d19c8bd` eliminó después 8 plugins incluidos — `dsh-client-auto-continue`, `dsh-excel-chat`, `dsh-find-plugins`, `dsh-github-skills`, `dsh-prime-memory`, `dsh-skill-harbor`, `@linxin666/dsh-client-ui-git-graph`, `@linxin666/dsh-client-ui-task-board` — dejando `plugin/` en 20 archivos; la recta final actualizó además 5 — `dsh-genui` `0.3.7` sustituido por `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — y añadió `@furongjun1999/dsh-memory` `0.12.1` (grafo cognitivo Lingshu), 21 en total; `dsh-ppt-master` sigue fijado en el `6.1.0` mantenido localmente; la tabla de runtimes de compatibilidad gana `0.4.1-alpha.1`, y el manifest y la integrity se reconstruyen con ello.
- Mercado incluido: `dshmarket` `1.88.11` → `1.89.4` (sincronizado en los dos espacios de trabajo de escritorio); el parche `.yarn/patches/dshmarket-desktop.patch` se re-basa y `THIRD_PARTY_NOTICES.md` se sincroniza con él; la dependencia `ajv` de `dsh-community-market` pasa de `^8.20.0` a `^8.21.0`.
- Activaciones por defecto del asistente y de los perfiles: terminar el asistente de configuración inicial añade `@deepseek-ai/dsh-experimental-session-search` a la lista de bundles experimentales (`ONBOARDING_EXPERIMENTAL_BUNDLES`, ahora 14 entradas) y lo escribe en los bundles del perfil — el plugin Búsqueda de sesión queda activado por defecto en el grupo Experimental de la página Plugins, con su dependencia ya incluida en el kernel `0.4.1-alpha.1`; los perfiles nuevos también activan por defecto el Modo chat (fila `ui-agent-preset`, módulo `@deepseek-ai/dsh-client-ui-agent-preset`) y el Modo clásico (fila `agent-preset-registry`, módulo `@deepseek-ai/dsh-agent-preset-registry`) mediante anulaciones de fila en user-patch, el mismo mecanismo que la activación por defecto de Uso del equipo.
- Bridge AA: `dsh-bridge-next` sigue fijado a Agents Anywhere v3.0.1 (commit `ad2a9272`) y se re-staging contra los peers del kernel `0.4.1-alpha.1` como `2.2.0-desktop.cad2a92726e35.reee905de`; `dsh-agent-bridge` `1.2.1` sin cambios.
- Pre-descarga silenciosa de actualizaciones: en Ajustes → Ajustes del escritorio → Actualizaciones de la app, en cuanto cualquier comprobación (al iniciar, la comprobación en segundo plano cada 6 horas, la bandeja o una manual) encuentra una versión nueva, el instalador empieza a descargarse automáticamente — no hace falta pulsar primero «Descargar actualización»; las descargas admiten la continuación del servidor (Range/206): una descarga interrumpida — incluido cerrar y reabrir la app — continúa desde el archivo parcial conservado en vez de empezar de cero; cuando la descarga se verifica, la tarjeta espera en «Instalar y reiniciar» hasta que el usuario pulsa. Omitir versiones, las notas de la versión y el reintento tras un fallo de instalación siguen igual.
- Runtime Node: el runtime primario pasa de `24.22.3` a `24.24.0` — los SHA de seis plataformas (lock del harness, puerta de empaquetado, matriz de CI, acción `setup-dsh`), los engines de ambas shells y todos los runtimes empacotados se reprocesan y reverifican juntos.
- Envoltura del pie de la barra lateral: la fila de acciones del pie (coste, sesiones y espacios, archivadas, conectores MCP, mercado, ajustes) pasa de scroll horizontal a `flex-wrap` — en una barra lateral estrecha las entradas se apilan en más líneas y siguen siendo clicables; también corrige el error fatal al arrancar en dev por registrar dos veces el proveedor de skills de office; el pie también gana un guard de línea en blanco — el margen exterior del launcher se pone a cero y las filas de coste vacías se pliegan, de modo que no queda ninguna línea en blanco en la base de la barra lateral.
- Corrección del falso informe de actualización: al actualizar 4.0.2→4.0.3 se comparaba el ProductVersion de cuatro segmentos (p. ej. `4.0.3.0`) contra la versión de tres y fallaba con «actualización sin terminar, reintenta»; la comparación ahora recorta y reverifica firma y SHA, de modo que la descarga silenciosa y la instalación se completan.
- Revisión de ajustes de escritorio: cada función de Ajustes → Ajustes de escritorio (abrir en navegador, LAN HTTPS, modo y material de ventana, acciones de la barra de título, versión/reinicio, herramientas de desarrollador, registro de slots) verificada contra las implementaciones y las 27+10 specs, más un recorrido CDP en vivo; cero correcciones de código.
- Migración Cordis: 49 llamadas obsoletas `ctx.plugin(` en ambas shells pasan a `ctx.use` (cordis `4.3.1-alpha.1`); el ciclo de vida de Fiber y los contratos `ctx.serial()/bail()` verificados, y los módulos nativos (node-pty, better-sqlite3, helper cua) reconfirmados en Node 24.24.0.
- Sincronización de versiones: `nonead-dsh-desktop` y `dsh-plugin-desktop-beta` pasan a `4.1.1` juntos; README, changelog y el manual de usuario en nueve idiomas actualizados en consecuencia.

## 4.0.3 — 2026-12-30

Lanzamiento de actualización del kernel posterior a 4.0.2: DSH 0.4.0-rc.2, el bridge AA re-staged con los nuevos peers del kernel, el refresco de plugins del 12-30 y una ventana de retención de vendor movida. Sin nuevas funciones de interfaz.

- Kernel: el runtime pasa a DSH `0.4.0-rc.2` (upstream `29eacede`, 449 tarballs en `dist/npm`); los 24 parches de escritorio re-basados a rc.2 y verificados — tres bundles minificados de una línea (settings-account, settings-general, sidebar) mediante fusiones three-way a nivel de carácter, y el parche `dsh-web-frontend` portado tras el renombrado de chunk upstream (index-BhM5BQUM → index-B4LutSwI). `vendor/dsh-runtime/0.4.0-rc.2` entra en el árbol; la ventana de retención aposenta el directorio de runtime y el grupo de parches `0.3.0-rc.4`.
- Bridge AA: `dsh-bridge-next` sigue fijado a Agents Anywhere v3.0.1 (commit `ad2a9272`) y se re-staging como `2.2.0-desktop.cad2a92726e35.r376cbd87` con los peers del kernel `0.4.0-rc.2`; `dsh-agent-bridge` `1.2.1` (npm latest, con el conector AA v3) sin cambios.
- Plugins Incluidos (refresco 12-30): 16 plugins pasan a npm latest — `task-board` `0.4.43`, `agency-agents` `1.6.6`, `archive-manager` `1.12.3`, `code-review` `1.0.27`, `config-manager` `0.20.0`, `dsh-context` `0.101.3`, `cost-meter` `1.9.143`, `excel-chat` `0.48.1`, `ffmpeg` `0.7.26`, `find-plugins` `0.3.2`, `hyperframes` `0.15.5`, `mcp-connector` `0.2.137`, `prime-memory` `0.38.0`, `remotion` `0.15.0`, `session-manager` `0.8.7`, `skill-harbor` `0.9.102`; `plugin/` mantiene 28 archivos, todos pasando el escaneo de compatibilidad rc.2 (engines/peers admiten todos `0.4.0-rc.2`; la tabla de compatibilidad gana ese runtime).
- Instalador: los instaladores NSIS single-file de Windows x64 y ARM64 se reconstruyen en `4.0.3`; el cierre de la app en ejecución antes de instalar/desinstalar, los avisos en ocho idiomas, el seguimiento del idioma de Windows, la adopción del directorio de instalación y el logo app-icon.png sin cambios.
- Sincronización de versiones: `nonead-dsh-desktop` y `dsh-plugin-desktop-beta` pasan a `4.0.3` juntos; README, changelog y el manual de usuario en nueve idiomas actualizados en consecuencia.

## 4.0.2 — 2026-12-28

Publicación de mantenimiento y calidad posterior a 4.0.1: el runtime se actualiza a DSH 0.4.0-rc.1, el puente AA se adapta a Agents Anywhere 3.0.1, tres rondas de actualización de plugins incluidos aterrizan, se cierra la remediación de la revisión de todo el proyecto, se endurecen la CI y las puertas, y el archivo de bloqueo recibe una corrección multiplataforma. Sin nuevas funciones de interfaz.

- Plugins incluidos: los archivos de los 7 plugins de la ronda de actualización del 26-12 entran al conjunto incluido — `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; `dsh-session-manager` `0.8.4` (gestión de sesiones y espacios de trabajo) se suma a los plugins incluidos, con 28 archivos en total bajo `plugin/`.
- Remediación de la revisión: se cierran los hallazgos de cuatro lotes de auditoría — limpieza de la ventana de retención de vendor (retirando el archivo de runtime `0.3.0-rc.1`), convergencia de las guardas de directorio temporal y de existencia en los scripts, aserciones no nulas reemplazadas por guardas explícitas, corrección del hash multiplataforma del bloqueo de dependencias `file:` de la cadena de herramientas de skin, y puertas de empaquetado win-arm64 cableadas a la CI stable.
- Estructura y puertas: la entrada principal de `nonead-dsh-desktop` se divide en módulos independientes con una base de revisión de deriva; los hooks pre-commit fijan los scripts rastreados, `core.hooksPath` conecta `.githooks`, listas blancas de remotos y comprobaciones de higiene; la cadena de puertas `check:ci` cubre documentación bilingüe, puertas de arquitectura, archivos de plugins, el runtime vendor, compatibilidad del inspector, iconos y diseño.
- Archivo de bloqueo: `yarn.lock` normalizado a LF en todo el repositorio, eliminando la deriva de hashes de instalación entre Windows y Linux.
- Sincronización de versiones: `nonead-dsh-desktop` y `dsh-plugin-desktop-beta` suben a `4.0.2` en paralelo; README, registro de cambios y el manual de usuario en nueve idiomas se actualizan junto.
- Actualización del kernel: el runtime pasa a DSH `0.4.0-rc.1` (upstream `a27af8b2`, 449 tarballs en `dist/npm`) y los 24 parches de escritorio se rebasan y verifican; aterriza `vendor/dsh-runtime/0.4.0-rc.1` y la ventana de retención retira el directorio de runtime y el grupo de parches de `0.3.0-rc.3`.
- Puente AA: `dsh-bridge-next` se recompila desde el snapshot `_deprecated/v2` del árbol de fuentes de Agents Anywhere 3.0.1 y se adapta al kernel `0.4.0-rc.1`, con soporte de Agents Anywhere 3.0.1 en adelante; `dsh-agent-bridge` `1.2.1` (el más reciente de npm, con el conector AA v3 incluido) se vendoriza verbatim y sus peers ya aceptan rc.1.
- Plugins incluidos (ronda de actualización del 27-12): 12 plugins elevan versión — `task-board` `0.4.41`, `code-review` `1.0.26`, `config-manager` `0.19.1`, `cost-meter` `1.9.131`, `prompt-rewind` `0.7.0`, `ursim` `0.4.3`, `session-manager` `0.8.5`, `mcp-connector` `0.2.136`, `hyperframes` `0.15.3`, `agency-agents` `1.6.5`, `archive-manager` `1.12.2`, `superpower` `8.2.0`; `excel-chat` `0.47.2`, `find-plugins` `0.3.1`, `prime-memory` `0.37.0` y `skill-harbor` `0.9.101` reciben reescrituras de compatibilidad; 28 archivos en total bajo `plugin/`, todos pasan el escaneo de compatibilidad rc.1.
- Plugins incluidos (ronda de actualización del 28-12): 6 plugins pasan a la última versión de npm — `dsh-better-sidebar` `0.37.0` (nuevo visor de píxeles de imágenes integrado), `dsh-config-manager` `0.19.3`, `dsh-context` `0.101.1`, `dsh-cost-meter` `1.9.136` (proveedores de cuotas personalizados y conexión rápida de modelos), `dsh-excel-chat` `0.48.0` (nueva restauración de tablas desde capturas con ReSheet), `dsh-prime-memory` `0.37.1`; los 28 archivos de `plugin/` pasan todos el escaneo de compatibilidad rc.1.

- Pie de la barra lateral: los botones de acción inferiores (coste, conector MCP, par de sesión y espacio de trabajo, mercado, ajustes) ya no desbordan la ventana en horizontal — las entradas compactas comparten la primera fila y el par de sesión/espacio ocupa su propia fila en paralelo.
- Inspector: corregido el tarjetero del plugin inspector integrado que fallaba al arrancar con «globalThis.fetch is an accessor» — la propiedad fetch se observa ahora mediante un accessor y el descriptor original se restaura al detener.

## 4.0.1 — 2026-12-24

Esta versión se centra en la actualización del núcleo y su adaptación:

- Runtime: DSH pasa a `0.4.0-alpha.1` (upstream `e018ed8b99eca2bef24dcd5299146e4e9ab002c4`), con 442 paquetes en el runtime incluido; las dependencias, `upstream.json` y las fijaciones de parches de ambos espacios de escritorio se sincronizan con la nueva versión.
- Parches e interfaz: los parches de escritorio se rebasan sobre `0.4.0-alpha.1`; la bienvenida de cuenta, las entradas ocultas del gestor de plugins, la exploración de directorios y los primitivos compartidos se adaptan a las nuevas ranuras oficiales, conservando la configuración inicial, la página de plugins incluidos y el control remoto.
- Plugins y componentes: los plugins de `plugin/`, el mercado incluido, el plugin Beta de escritorio y el puente Agents Anywhere usan sus últimas versiones compatibles. La configuración inicial sigue instalando los 28 plugins incluidos desde su página.
- Verificación y versiones: la comprobación de tipos y todas las pruebas de los espacios de trabajo raíz pasan; ambos espacios de escritorio suben a `4.0.1` y se actualizan README, registro de cambios y manual de usuario en ocho idiomas.
- Configuración de escritorio: el asistente nativo de primera ejecución de las compilaciones empaquetadas ahora se renderiza mediante el portal del documento; la extensión de incorporación de cuenta ya no abre una pantalla en blanco y, al completar la configuración, se entra normalmente en la aplicación.
- Actualización de plugins incluidos: los 28 plugins incluidos en `plugin/` pasan a sus últimas versiones npm compatibles en dos rondas de este ciclo — la primera (25-12) actualizó `task-board` `0.4.35`, `mcp-connector` `0.2.134`, `prompt-rewind` `0.6.11`, `archive-manager` `1.11.1`, `dsh-client-auto-continue` `0.24.2`, `dsh-context` `0.100.0`, `cost-meter` `1.9.126`, `dsh-prime-memory` `0.37.0`, `ursim` `0.4.1`; la ronda del 26-12 actualizó `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; se reconstruyen `plugin.manifest.json` y `plugin.integrity.json`. La tabla de parches de compatibilidad migra con las nuevas versiones: la clave `dsh-prime-memory` reaplica el parche del rango `0.4.0-alpha.1` sobre `0.37.0`, las claves `dsh-client-auto-continue`, `dsh-nonead-ursim`, `dsh-config-manager` y `dsh-genui` se retiran porque las nuevas versiones cubren el nuevo runtime de forma nativa, y el parche registerUpdates de `dsh-hyperframes` se reaplica sobre `0.15.1`; `scripts/patch-plugin-compat.mjs` ahora concilia el digest sha512 de todos los archivos al final, de modo que `integrity.json` ya no queda obsoleto tras reescribirse los archivos parcheados; el nuevo `scripts/plugin-archive-path.mjs` valida que los nombres de los archivos de plugins coincidan con sus directorios. La ronda del 26-12 añade además el plugin `dsh-session-manager` `0.8.4` (gestión de sesiones y espacios de trabajo: agrupar sesiones por espacio, revisar sesiones sin título, mover, archivar, eliminar, destacar, posponer, prioridad, etiquetas y notas, y cambiar modelos, nivel de razonamiento y presets de agente en lote).
- Mercado de plugins: el mercado incluido `dshmarket` sube a `1.88.11`; el nuevo mecanismo `dsh-market-upgrade` actualiza el mercado oficial ya instalado en el Profile a una versión compatible con el Desktop incluido; queda corregida la copia de migración en instalaciones asar y la sonda de migración del primer arranque pasa contra el `app.asar` empaquetado.
- Endurecimiento tras la revisión: correcciones de fiabilidad del flujo de instalación de preinstall-plugins, los valores y parches del Profile, update-installer y update-transport; `verify:fuses` se suma a las puertas de empaquetado x64/arm64.

## 3.0.9 — 2026-12-24

Una versión de actualización del núcleo y de los plugins preinstalados:

- Runtime: DSH pasa a `0.3.0-rc.5` (upstream `42235f1263a2e7bd2e07617d27f498dcbb77a261`) con 444 paquetes en el runtime incluido; todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de escritorio, `upstream.json`, `nonead-dsh-desktop/upstream-reference.json` y los `resolutions` raíz se sincronizan con esta versión, y el mercado incluido `dshmarket` sube a `1.88.8`.
- Parches: los 27 parches de escritorio se rebasan sobre `@0.3.0-rc.5` y se validan en aplicación directa.
- Plugins preinstalados: el repositorio sigue incluyendo los 27 plugins de escritorio de `plugin/`, junto con su manifiesto, bloqueo de integridad y scripts de actualización y parches de compatibilidad. Todos se actualizan a su versión más reciente y se verifican individualmente mediante instalación real en rc.5. La aplicación y los instaladores siguen incluyendo estos plugins de terceros, y la configuración inicial conserva la página de Plugins incluidos. El puente opcional Agents Anywhere no cambia.
- Componentes integrados: el mercado incluido `dsh-community-market` y el plugin Beta de escritorio `dsh-plugin-desktop-beta` se compilan y suministran para rc.5; la aplicación, los instaladores y el asistente ofrecen los plugins incluidos actualizados junto a los componentes oficiales del runtime.
- Agents Anywhere: el puente se reconstruye para los peers de rc.5 como `2.2.0-desktop.caa12e7a2c181.r3b1ce87d`; los escritorios estable y Beta incluyen el mismo puente. El conector opcional incluido `@agents-anywhere/dsh-agent-bridge` se mantiene en `1.2.1`.
- Interfaz de escritorio: ya no se muestra en la esquina inferior derecha el acceso «Diagnóstico de NodeJS y muestreo de CPU del Host», que podía tapar contenido. Las funciones de diagnóstico subyacentes siguen disponibles.
- Configuración inicial: el asistente de seis pasos de Desktop cubre Bienvenida, Mercado de plugins, Uso del equipo, Plugins incluidos, Control remoto y Recuperación, localizado en chino simplificado, inglés, japonés, español, francés, alemán, ruso y portugués de Brasil y siguiendo el idioma del instalador. La página Plugins incluidos instala los 27 plugins suministrados con progreso real, presentaciones localizadas por plugin y un aviso de Omitir; Omitir no instala nada y pasa directamente a Recuperación. Al terminar o omitir se inicia el Host y toma el relevo la guía oficial de la cuenta. El Control remoto, el modo Recuperación y el comportamiento en ocho idiomas se mantienen.
- Instalación y desinstalación en Windows: se siguen ofreciendo instaladores NSIS de archivo único para x64 y ARM64 (stable), con app-icon.png como logotipo del instalador y del desinstalador. Las instalaciones nuevas usan `C:\Program Files\Nonead DSH Desktop`; las existentes conservan su carpeta. Tanto la instalación como la desinstalación cierran primero cualquier Nonead DSH Desktop en ejecución. Si no puede cerrarse, muestran un mensaje localizado en ocho idiomas en lugar de un diálogo fijo en chino. El instalador sigue el idioma de Windows de forma predeterminada y solo pide elegir uno cuando no puede determinarlo.
- Documentación y versiones: ambos espacios de escritorio pasan a 3.0.9, con README, registro de cambios, documentación y manual de usuario actualizados.

## 3.0.7 — 2026-12-22

Una versión centrada en la configuración inicial, el control remoto y la pantalla de finalización:

- Asistente inicial: ahora consta de seis pasos: Bienvenida, Mercado de plugins, Uso del equipo, Plugins incluidos, Control remoto y Recuperación. Cada paso incorpora una ilustración y textos más claros. Toda la interfaz está traducida al chino, inglés, japonés, español, francés, alemán, ruso y portugués, y sigue el idioma del instalador; las traducciones largas ya no hacen que Siguiente y Atrás se superpongan.
- Control remoto: nueva página dedicada en el asistente. Los perfiles nuevos dejan desactivado por defecto el plugin opcional `@agents-anywhere/dsh-agent-bridge` (incluye el conector AA 3.0). Al activar su interruptor en el asistente, o más tarde en la página oficial de Plugins, se habilita como cualquier plugin opcional y requiere Agents Anywhere 3.0.1 o posterior; al desactivarlo también se desactiva el plugin. Los perfiles que tenían activado el antiguo `@agents-anywhere/dsh-bridge-next` migran al nuevo puente conservando su estado; los demás perfiles existentes no se activan a la fuerza. La configuración de escritorio sigue sin una sección independiente de control remoto.
- Plugins incluidos: el instalador incluye ahora 27 plugins. Se añadieron `dsh-genui` 0.3.6, `dsh-hyperframes` 0.15.0 y `dsh-skill-harbor` 0.9.101; se eliminó `@michengai/dsh-skills-manager`; y se actualizaron los plugins de tablero de tareas, agentes expertos, habilidades de ingeniería, gestión de configuración, contexto, conector MCP y memoria por niveles. La página de plugins incluidos los instala allí mismo, con progreso real y descripciones localizadas por plugin. Omitir no instala nada y pasa directamente a Recuperación; la pista inferior indica a quien prefiera elegir por su cuenta que pulse Omitir y luego acuda al mercado de plugins.
- Finalización y configuración de escritorio: al terminar o saltar el asistente se muestra el rediseñado panel «Configuración del escritorio completada». Conserva los accesos para visitar NONEAD, empezar a explorar y obtener la clave API de DeepSeek, y añade debajo un carrusel de dos pestañas para Flujo de colaboración y Consejos de uso. El flujo avanza cada 8 segundos y los consejos cada 10; al pasar el cursor se pausa y se puede cambiar de pestaña o pausar manualmente. Con movimiento reducido se desactivan el cambio automático y las animaciones. La configuración de escritorio usa tarjetas redondeadas y controles más coherentes, y corrige la transición duplicada al cambiar de idioma.
- Instaladores y documentación: los instaladores de Windows x64 y ARM64 se recompilaron como 3.0.7 con DSH `0.3.0-rc.4`. El idioma del instalador sigue aplicándose a la interfaz de escritorio. Al iniciar se limpian las cachés antiguas del frontend y se impiden las respuestas en caché para que una actualización no conserve la interfaz anterior. Se actualizaron los README, manuales de usuario, guía de usuario y notas de versión en los nueve idiomas.

## 3.0.5 — 2026-12-18

Una versión de seguimiento del kernel: el escritorio y los componentes incluidos pasan a rc.4:

- Runtime: DSH sube a `0.3.0-rc.4` (upstream `22a53e17f6b4c38096bfa655da76c46f2f9887b3`) con 444 paquetes en el runtime incluido; todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo, `upstream-reference.json` y las resolutions de la raíz siguen esa versión.
- Parches: los 26 parches de escritorio se rebasan sobre `@0.3.0-rc.4` y se validan en aplicación directa.
- Complementos empaquetados: cinco complementos preinstalados se actualizan a su última versión (`dsh-client-auto-continue` 0.24.1, `linxin666-dsh-client-ui-task-board` 0.4.31, `michengai-dsh-agency-agents` 1.6.0, `michengai-dsh-archive-manager` 1.10.3, `michengai-dsh-code-review` 1.0.23); los 25 complementos de `plugin/` pasan la validación de compatibilidad con rc.4.
- Agents Anywhere: el puente se reconstruye para los peers de rc.4 como `2.2.0-desktop.caa12e7a2c181.rc8cd0f3c`; el escritorio estable incluye el mismo puente.
- Instaladores: los instaladores NSIS x64/arm64 estables se reconstruyen; el instalador/desinstalador sigue cerrando los procesos del escritorio en ejecución, mantiene la interfaz y los mensajes en ocho idiomas, conserva el directorio de instalación existente y el logo.

## 3.0.3 — 2026-12-17

Una versión de seguimiento del kernel que lleva el shell de escritorio y los componentes incluidos a rc.3:

- Runtime: DSH sube a `0.3.0-rc.3` (upstream `181d6850adc0aee018af2e4d66def7f42f23e3be`) con 444 paquetes en el runtime incluido; todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo, `upstream-reference.json` y las resolutions de la raíz siguen esa versión.
- Cadena de herramientas: `@deepseek-ai/cordis` pasa a 4.2.1 y `@deepseek-ai/schemastery` a 3.20.1, mientras que la familia de plugins cordis (`-loader`, `-include`, `-group`, `-timer`) pasa a 1.2.1 / 1.3.1; sus tarballs siguen viniendo de `vendor/cordis/` con comprobación de integridad por paquete.
- Parches: los 26 parches de escritorio se rebasan sobre `@0.3.0-rc.3` y se validan en aplicación directa; 25 se reproducen con el script y 1 se porta a mano sobre los nuevos artefactos (el argumento `renderComponents` del gestor de plugins y las nuevas declaraciones de slots de rc.3).
- Mercado empaquetado: `dshmarket` pasa a 1.88.3; el parche de escritorio se mantiene y pasa la validación.
- Complementos empaquetados: los 25 complementos preinstalados de `plugin/` (incluido el complemento de simulación URSim) se actualizan a su última versión y se validan con `0.3.0-rc.3`.
- Valores predeterminados del asistente: al completar el primer asistente de configuración se fija el diseño de la barra lateral en Iconos (Configuración → Coste → Pantalla) y se habilitan por defecto 13 plugins experimentales: entrada de voz, índice de plugins personalizado, revisión automática de autorizaciones, solicitudes de cambio y worktrees, conectores, herramientas para desarrolladores, línea de tiempo, terminal persistente, traducción de la cadena de pensamiento, títulos actualizados con la conversación, habilidad de distintivo DSH, vista previa de Office de solo lectura y reanudación automática de sesiones.
- Asistente de configuración: la página «Plugins preinstalados» vuelve entre Computer Use y recuperación (seis pasos). Instala todos los plugins incluidos en esa página con progreso y presentaciones localizadas por plugin; Omitir pasa a recuperación sin instalar. El título del mercado de plugins tiene un texto nuevo. El botón secundario de la página de finalización de la cuenta ahora dice «Empezar a explorar».
- Agents Anywhere: el puente se reconstruye para los peers de rc.3 como `2.2.0-desktop.caa12e7a2c181.r943e2da9`; el escritorio estable incluye el mismo puente; la ventana de control remoto elimina los botones «Unirse al grupo beta» y «Estrella en GitHub» y renueva su aspecto.
- Agents Anywhere (seguimiento): el escritorio también incluye el paquete opcional `@agents-anywhere/dsh-agent-bridge` 1.2.1; los perfiles del puente anterior reciben automáticamente el nuevo puente al cargarse; al completar el asistente inicial se escriben silenciosamente los valores predeterminados que habilitan `dshmarket` y `ui-cua`.
- Correcciones: se corrige la página de plugins en blanco y se añade una comprobación de regresión de alias del cliente; se corrige la configuración del asistente de Computer Use que no se desempaquetaba en el instalador; los paquetes excluyen los binarios de plataforma de Claude Agent SDK y declaran las dependencias peer del SDK de MCP.
- Computer Use: CUA ahora viene íntegramente en el kernel rc.3 (añadido por el `cua.patch.yml` de web-app). El escritorio ya no inyecta `@deepseek-ai/dsh-cua-bundle` ni guarda `computerUseEnabled`, y limpia las entradas antiguas del perfil al cargar; la página del asistente de Computer Use es solo informativa, sin interruptor.
- Mercado de complementos y asistente inicial: se elimina el selector de mercado del escritorio; la página del mercado en el asistente solo presenta `dshmarket` y no ofrece botones de activar/omitir; «Acceder a NONEAD» abre la página `open-source[_xx].html` correspondiente en los 8 idiomas de la interfaz; todos los textos del asistente están localizados en 8 idiomas.
- Ajustes de escritorio: el título pasa a «Ajustes de Nonead DSH Desktop» y el interruptor de control remoto se traslada a la página de ajustes de escritorio.
- Instalador: cierra las instancias en ejecución por nombre de proceso (la detección de 32 bits ahora ve los procesos Electron de 64 bits), corrige la rama del desinstalador que omitía el cierre por llamarse `Un.exe` y quita el filtro `%USERNAME%` que no se expande en el respaldo de `taskkill`; las 4 claves de «no se pudo cerrar la app» se incluyen en los 8 idiomas (la clave sin prefijo cae a inglés); la selección de idioma usa el ID de idioma principal de Windows, se hereda en la instancia UAC y el desinstalador, y solo pregunta cuando no se puede resolver (instalación/desinstalación silenciosa cae a inglés).

## 3.0.2 — 2026-12-14

Una versión de seguimiento del kernel importante; el shell de escritorio y los componentes empaquetados pasan a rc.1:

- Runtime: DSH sube a `0.3.0-rc.1` (upstream `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`) con 445 paquetes en el runtime incluido; todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo, `upstream-reference.json` y las resolutions de la raíz siguen esa versión.
- Cadena de herramientas: `@deepseek-ai/cordis` pasa a 4.2.0 y `@deepseek-ai/schemastery` a 3.20.0, y la familia de plugins de cordis (`-loader`, `-include`, `-group`, `-timer`) se asienta en las versiones estables 1.2.0 / 1.3.0; sus tarballs vienen de `vendor/cordis/` con verificación de integridad por paquete, así que desaparecen los selectores alpha.
- Parches: los 25 parches de escritorio se rebasan sobre `@0.3.0-rc.1` y se validan en aplicación directa; 23 se reproducen con el script y 2 se portan a mano sobre los nuevos artefactos (las reglas de barra de desplazamiento siempre visible de tablas anchas y la re-sujeción del chunk del inspector).
- Mercado empaquetado: `dshmarket` pasa a 1.88.1 y su parche restaura el punto de llamada que entrega la versión de mercado provista por el host a la comprobación de actualizaciones, de modo que tanto los perfiles vacíos como los que no tienen mercado siguen viendo actualizaciones.
- Agents Anywhere: el puente se reconstruye para los peers de rc.1 como `2.2.0-desktop.caa12e7a2c181.r0c34cb43`.
- Computer Use: el escritorio ya no incluye su propio driver CUA y en su lugar activa el bundle del kernel (`@deepseek-ai/dsh-cua-bundle`, que elige `dsh-cua-windows` en Windows y `dsh-cua-macos` en macOS); el shell solo agrega o quita esa entrada en `dsh.profile.bundles`, y el `cordis.patch.yml` del usuario nunca forma parte de la decisión.

## 2.3.8 — 2026-12-06

Una versión de seguimiento del núcleo: el shell de escritorio y los componentes incluidos pasan al nuevo núcleo.

- Entorno de ejecución: DSH se actualiza a `0.2.3-alpha.4` y el pin de origen pasa a `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`; el entorno de ejecución incluido reúne 436 paquetes (16 nuevos, 0 retirados), y todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo de escritorio, `upstream-reference.json` y las resolutions de la raíz siguen el nuevo pin.
- Compilación: los 25 parches de personalización de escritorio se reajustan a `@0.2.3-alpha.4` y cada uno supera la comprobación de aplicación hacia delante sobre los artefactos oficiales; `sync-vendored-runtime --write` verificó los 436 paquetes en los canales stable y beta. Las ranuras de ocultación y resumen de la lista de complementos y el botón «Elegir con Windows» del selector de carpetas se reaplican sobre las ranuras y la interfaz `labels` del nuevo núcleo.
- Cadena de herramientas: `@deepseek-ai/cordis` pasa a 4.2.0-alpha.3, `@deepseek-ai/schemastery` a 3.20.0-alpha.3 y `@deepseek-ai/cordis-plugin-loader`/`-include`/`-group` a 1.2.0-alpha.3, alineados con los rangos que declara el núcleo junto a `cosmokit` 1.10.0-alpha.3. También desaparecen las copias duplicadas alpha.2 y alpha.3 del mismo paquete en `node_modules`, que producían dos tipos `Context` y hacían fallar la comprobación de tipos previa al empaquetado. Los tarballs de la familia cordis se sirven desde `vendor/cordis/` y cada descarga se verifica con integrity.
- Componentes incluidos: `dshmarket` pasa a 1.86.1 con el parche de escritorio migrado al nuevo contexto del manifiesto (15 hunks en 4 archivos) y `market:check` en verde; el puente AA de control remoto desde el móvil se reconstruye para los peers de alpha.4 como `2.2.0-desktop.caa12e7a2c181.r19879698`.
- Interfaz del núcleo: el conjunto incluido incorpora `dsh-remote-config`, `dsh-session-store`, `dsh-session-data`, `dsh-session-data-persisted`, `dsh-session-auto-resume`, `dsh-tool-environment`, `dsh-fs-env`, `dsh-util-bwrap`, `dsh-util-file-operations`, `dsh-client-ui-react`, `dsh-client-ui-environment`, `dsh-client-ui-im-connector`, `dsh-im-connector`, `dsh-im-connector-lark`, `dsh-im-connector-qq`, `dsh-im-telegram-store`, 16 paquetes en total.
- Instalador: los instaladores NSIS de archivo único para Windows x64 y arm64 se reconstruyen con el nuevo entorno; la interfaz en ocho idiomas, el seguimiento del idioma de Windows, el cierre de programas en ejecución antes de instalar y desinstalar, y la reutilización del directorio existente al actualizar mantienen su comportamiento anterior.
- Corrección: los presets de agente fallaban con `agent-preset/invalid` en sesiones nuevas tras la instalación. El cierre de ejecución llevaba dos copias idénticas byte a byte del mismo paquete (`@deepseek-ai/dsh-agent-preset` elevado a `node_modules/@deepseek-ai/` y anidado en `@deepseek-ai/dsh/node_modules/@deepseek-ai/`); el sistema de archivos de skills del preset resolvía a la copia dentro del archivo, y la vista de archivo responde `stat` con números simples, por lo que la comprobación lo rechazaba. El cierre de empaquetado ahora deduplica por digest de contenido (una copia anidada idéntica a la elevada reutiliza esta) y las vistas de archivo redirigen las rutas internas a los archivos físicos de `app.asar.unpacked`; la lista de archivos empaquetados baja de 47.487 a 36.905 entradas y el instalador se reduce en consecuencia.

## 2.3.6 — 2026-11-30

Una versión de seguimiento del núcleo que lleva los shells de escritorio y los componentes incluidos al nuevo runtime:

- Runtime: DSH sube a `0.2.3-alpha.3`, el pin de origen pasa a `841f76d3c51966375ebed9b25512ebce4ac02079` y el runtime incluido se reempaqueta en 420 paquetes (25 nuevos, 3 retirados); todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo quedan fijadas a esa versión.
- Compilación: los 24 parches de escritorio se rebasan línea por línea a `@0.2.3-alpha.3` y superan la aplicación directa y la verificación inversa; los paquetes de cliente siguen en varias líneas.
- Cadena de herramientas: `@deepseek-ai/cordis` 4.2.0-alpha.2, `@deepseek-ai/schemastery` 3.20.0-alpha.2 y `cosmokit` 1.10.0-alpha.2 siguen los rangos peer declarados por el núcleo, y `dsh-community-fabric` adopta el mismo mínimo `>=24.22.3`.
- Componentes incluidos: `dshmarket` sube a 1.85.1 con su parche migrado al nuevo contexto de inventario (una comprobación deja de cambiar de identidad cuando el host rellena preferencias de proxy o región), y el puente AA se reconstruye para los peers de alpha.3 como `2.2.0-desktop.caa12e7a2c181.ra5308528`.
- Superficie del núcleo: los shells incorporan los nuevos paquetes de IM, herramientas de documentos, lectura en voz alta y síntesis de voz, entornos SSH, texturas compartidas y registros de herramientas nativas/PTC, retiran `dsh-tool-executor-*` y `dsh-tool-office`, y el proceso Host responde a la nueva petición IPC de textura compartida con un error explícito de no disponible.
- Instaladores: se reconstruyen los NSIS de archivo único para Windows x64 y arm64, manteniendo la interfaz en ocho idiomas, el idioma de Windows por defecto, el cierre de la aplicación en ejecución antes de instalar y desinstalar, y la reutilización del directorio existente.
- Corrección: un arranque del Host de escritorio que pase de 60 s ya no falla y entra en Recuperación solo por ese hecho. El vigilante decide ahora según si el proceso sigue «hablando»: un arranque que sigue informando de progreso puede continuar (techo de 300 s) y los 60 s solo se registran como arranque lento (`host.start.slow`); pasada esa marca, 90 s de silencio total cuentan como bloqueo, mientras que un hijo que termina o informa de un error sigue fallando de inmediato.
- Corrección: cuando una ventana vuelve de la suspensión o de un periodo largo de inactividad con solo el marco pintado, ahora detecta la superficie de dibujo inactiva y la repinta en el sitio; solo si la zona de cliente sigue vacía recarga una vez, y un documento aún en blanco se notifica para que Recovery lo retome.
- Corrección: el vigía de inicio de sesión de plataforma del Host de escritorio trata un `attempt` ausente como vacío en el nuevo kernel, por lo que ya no se detiene con `TypeError` al leer `phase`.
- **Asistente** Se elimina la página de instalación de «Plugins incluidos»: el asistente vuelve a cinco pasos (Bienvenida, Mercado de plugins, Control remoto, Computer Use, Recuperación) y, al terminar, ya no instala plugins desde el instalador ni informa de fallos parciales.
- **Instalador** Se eliminan el directorio `plugin/` y su mecanismo de preinstalación (el manifiesto que leía el asistente, el progreso de instalación y las `extraResources` de las tres plataformas), así que el instalador ya no incluye copias de plugins; los plugins se instalan desde el mercado.
- **Mantenimiento** Desaparecen los scripts `plugins:update`, `build-plugin-manifest`, `check-plugin-updates` y `plugin-pins`, `check:layout` ya no valida un manifiesto de plugins y los archivos `plugin/*.tgz` rastreados salen del repositorio.

- **Asistente** El asistente de configuración vuelve a usar un portal al body y lleva la marca `data-desktop-onboarding-surface`, así sigue visible mientras `#root` está oculto y una primera instalación ya no muestra solo una ventana oscura vacía.
- **Primer fotograma** La ventana principal pinta su fondo `#0f1115` en cuanto se crea y muestra la página de arranque de marca (NONEAD DEEPSEEK HARNESS + barra de progreso) durante la carga, de modo que nunca queda en blanco.
- **Notificación** El script de arranque registra primero `error` / `unhandledrejection` y lo reporta al proceso principal por el puente de escritorio antes de montar la app, abriendo el asistente de recuperación en lugar de fallar en silencio.
- **Diagnóstico** Un plazo de arranque de 120 s, muestras `boot-trace` cada segundo y toda la consola del arranque van al registro; un `#root` oculto sin asistente visible anota `onboarding-surface-hidden` y se autorrepara una vez.
- Correcciones: si faltan o están dañados los recursos de la interfaz, se muestra una página de error oscura con la indicación de reinstalar en lugar de la página blanca del sistema; en Windows 10 se desactiva la composición por GPU y la ventana sigue dibujándose aunque esté oculta, lo que junto con el primer fotograma oscuro elimina el destello blanco del arranque; el texto de la pantalla de inicio sigue el idioma de la interfaz.

## 2.3.4 — 2026-11-26

Una versión de seguimiento del kernel que lleva las shells de escritorio y los componentes incluidos al nuevo runtime:

- Runtime: DSH sube a `0.2.3-alpha.2`, el pin upstream pasa a `4b399c39a6d1479cd84ca591b4d7c88e24d38a96` y el runtime incluido se reempaqueta con 398 paquetes; todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo de escritorio quedan fijadas a esa versión.
- Compilación: los bundles de cliente se mantienen en varias líneas (se desactiva la minificación de espacios de upstream), de modo que los 24 parches de escritorio se rebasan línea por línea sobre `@0.2.3-alpha.2` y pasan tanto la aplicación directa como la verificación inversa.
- Entorno: el requisito de Node.js sube a `>=24.22.3` (el mínimo que declara el kernel) y `@deepseek-ai/cordis` 4.2.0-alpha.1 / `@deepseek-ai/schemastery` 3.20.0-alpha.1 se alinean con los rangos de peers que declara el kernel.
- Componentes incluidos: `dshmarket` sube a 1.84.1 (su parche de escritorio se reaplica sin conflictos) y el puente AA de control remoto por móvil se reconstruye para los peers de alpha.2 como `r7d47d227`.
- Instaladores: los instaladores NSIS de archivo único para Windows x64 y arm64 se reconstruyen con el nuevo runtime, manteniendo el comportamiento de 2.3.2 en idiomas del instalador, cierre de la aplicación en ejecución y reutilización del directorio de instalación existente al actualizar.

## 2.3.2 — 2026-11-24

Una versión con una actualización profunda del runtime:

- Runtime: DSH sube a `0.2.3-alpha.1`, el pin de upstream pasa a `d98f5d68519215da48f3002da2cb9c9d2068d81d` y el runtime empaquetado se reconstruye con 398 paquetes. Todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo de escritorio quedan fijadas a esa versión, y la familia cordis sigue la línea `next` de upstream (`@deepseek-ai/cordis` 4.2.0-alpha.1, loader/group/include 1.2.0-alpha.1, timer 1.3.0-alpha.1).
- Personalización de escritorio: los 24 parches de artefactos se rebasan a `@0.2.3-alpha.1` y se verifican uno a uno. Un parche nuevo de `dsh-host-authentication-token` expone al shell el token de inicio del proceso; el punto de parcheo de `dsh-host-open-in-app` ya lo resolvió upstream, así que ese parche desaparece.
- Shell de escritorio: adopta el traspaso de credenciales por IPC del nuevo kernel — el Host anuncia primero `starting` con su identidad de ejecución, el proceso padre entrega el secreto de sesión por IPC y los enlaces de navegador siguen saliendo de la URL con token derivada de `webserver/entry-url`. La autorización HTTP pasa a las políticas de ruta declaradas por el kernel, mientras la puerta de navegador de escritorio conserva su texto 403.
- Mercado incluido: `dshmarket` pasa de 1.73.21 a 1.80.1, con el parche de escritorio rebasado sobre el nuevo artefacto; el mercado incluido registra su página de ajustes mediante `settings.section`.
- Compatibilidad: el puente AA incluido se reconstruye contra los peers de `0.2.3-alpha.1` desde el mismo commit de upstream (`2.2.0-desktop.caa12e7a2c181.r46c6025b`), y los shells incorporan los paquetes del kernel recién divididos (`dsh-deepseek-auth`, `dsh-client-config`, `dsh-client-script-realm`, `dsh-cua-mcp`, `dsh-timeline`, `dsh-computer-use`, `dsh-tool-executor-ptc`, `dsh-host-authentication-desktop`).
- Puertas: typecheck, las dos suites (94 archivos / 758 casos en escritorio, 173 archivos / 1881 casos en beta), las compilaciones, `verify:host`, `verify:desktop-runtime`, `verify:frontend`, `verify:safe-cleanup` y `check:vendored-runtime` pasan.
- Instalador de Windows: el instalador NSIS ofrece una interfaz en 8 idiomas que sigue el idioma de presentación de Windows (chino simplificado, inglés, japonés, español, francés, alemán, ruso y portugués de Brasil) y solo muestra el selector cuando no puede determinarlo. Tanto la instalación como la desinstalación cierran antes la aplicación en ejecución, y los avisos de "no se pudo cerrar" están traducidos en lugar de los diálogos fijos en chino. Una actualización conserva el directorio ya instalado, la primera instalación sigue yendo a `C:\Program Files\Nonead DSH Desktop` y el icono del instalador se deriva de `app-icon.png`.
- Versión: el producto pasa de 2.2.15 a **2.3.2** (ambos espacios de trabajo de escritorio a la vez).

## 2.2.15 — 2026-11-19

Una versión centrada en el seguimiento del runtime y de las dependencias incluidas:

- Tiempo de ejecución: DSH sube a `0.2.2-rc.5`, el pin del upstream pasa a `9c2670d3bce5275e0d1610272958121af87787bb` y el tiempo de ejecución empaquetado se reconstruye con 375 paquetes. Todas las dependencias `@deepseek-ai/dsh*` de ambos espacios de trabajo de escritorio quedan fijadas a esa versión.
- Personalización de escritorio: los 24 parches de artefactos de compilación se rebasan a `@0.2.2-rc.5`. rc.5 no tocó los puntos parcheados, por lo que cada parche se verificó de nuevo contra los artefactos y se regeneró directamente; las tipificaciones de `dsh-client-ui-workspace` siguen llevando solo la línea insertada del contrato toast.
- Mercado incluido: `dshmarket` pasa de 1.73.19 a 1.73.21. 1.73.21 concentra la comprobación de actualizaciones en `createUpdateNotificationMonitor`, así que la inyección de `hostProvidedNpmVersions` del parche de escritorio se traslada a la única llamada a `checkUpdates` del monitor y la clave de caché incorpora las versiones inyectadas.
- Compatibilidad: el puente AA incluido se reconstruye desde el commit upstream v2.2.0 `aa12e7a` con peers `0.2.2-rc.5` (`2.2.0-desktop.caa12e7a2c181.r97f2390e`); el parche del connector se aplica a los nuevos artefactos sin cambios.
- Puertas: typecheck, las dos suites de pruebas (94 archivos / 747 casos), la compilación, `check:layout` y `check:ci` pasan.
- Versión: producto 2.2.13 → **2.2.15** (ambos espacios de trabajo de escritorio sincronizados).

## 2.2.13 — 2026-11-14

Una versión centrada en seguir el núcleo y el empaquetado:

- Tiempo de ejecución: DSH sube a `0.2.2-rc.3`, el pin del upstream pasa a `38a6a5c965aa99ab525161efb7cc5cf1fe62fced` y el tiempo de ejecución empaquetado se reconstruyó con 375 paquetes. El paquete opcional `@deepseek-ai/dsh-deepseek-chat-import`, añadido upstream, queda declarado con su versión exacta en el manifiesto de instalación.
- Personalización de escritorio: los 24 parches de artefactos de compilación se rebasaron a `@0.2.2-rc.3`. Upstream solo cambió metadatos de empaquetado cerca de los puntos parcheados: el recurso de entrada de `dsh-web-frontend` cambió de nombre con la compilación (`index-ghOpC9uV.js` → `index-Ciz7DZxv.js`) y las tipificaciones de `dsh-client-ui-workspace` ganaron una línea insertada por el nuevo contrato toast.
- Empaquetado Linux: se restauran las compilaciones de doble arquitectura AppImage / deb / rpm y los binarios nativos del router `meshcall` quedan fuera de `app.asar`, de modo que la auditoría afterPack ya no falla con «native code is packed».
- Mercado incluido: `dshmarket` sube de 1.73.17 a 1.73.19; el parche de autoactualización se aplica sin cambios.
- Empaquetado de Windows: la comprobación de fuses ya no deduce la CPU del directorio `win-arm64-unpacked`. La versión de Windows incluye una única runtime x64, así que inferirla del nombre del directorio obligaba al instalador arm64 a declarar una runtime arm64 inexistente; el instalador arm64 vuelve a superar la verificación completa.
- Compatibilidad: el puente AA incluido se reconstruye desde el commit `aa12e7a` (licencia cambiada a Apache-2.0 en upstream) de upstream v2.2.0 con peers `0.2.2-rc.3`; `upstream-reference.json` conserva 35 entradas tras la revisión.
- Versión: producto 2.2.11 → **2.2.13** (ambos espacios de trabajo de escritorio sincronizados).
## 2.2.11 — 2026-11-12

Una versión centrada en seguir el runtime:

- Runtime: DSH sube a `0.2.2-rc.2`, el pin de upstream pasa a `ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c` y el runtime incluido se reempaqueta desde el código nuevo (374 paquetes). `scripts/disable-client-minify.mjs` desactiva el minificador de espacios añadido upstream para que la salida siga en varias líneas y los parches de escritorio se puedan aplicar por línea.
- Personalización de escritorio: los 24 parches de artefactos se rebasan a `@0.2.2-rc.2`. Upstream dividió el CLI en un lanzador y un archivo de implementación con hash, integró Agent Team en la composición central (`dsh-agent-team` y `dsh-client-ui-agent-team`; `dsh-experimental-agent-team-profile` queda retirado) y quitó `plugins.bundle.hidden` del contrato de slots; los parches, los tipos y las comprobaciones de `verify:host` se reescribieron para la nueva estructura.
- Mercado incluido: `dshmarket` pasa de 1.73.10 a 1.73.17, con el parche de autoactualización rebasado sobre el nuevo canal `releaseSources`; el mercado fija `zod` en 4.6.6 para coincidir con los tipos del kernel.
- Compatibilidad: el puente AA incluido (`@agents-anywhere/dsh-bridge-next`) se reconstruye desde el commit upstream `e8f0cb9` con peers `0.2.2-rc.2`, así que ya no necesita excepción de versión; la excepción de versión exacta en `compatibility.json` se mantiene solo como respaldo para puentes antiguos. La configuración de `dsh-skill-office` se reduce a `assetRoot` y `pythonEnvironment`.
- Puertas: `verify:closure` declara ahora 3 peers propios que faltaban (controlador de terminal, Office Kit y caché de proyección de sesión); `upstream-reference.json` conserva 35 entradas y descarta 4 archivos eliminados upstream.
- Versión: producto 2.2.8 → **2.2.11** (ambos espacios de trabajo de escritorio sincronizados).

## 2.2.8 — 2026-11-04

Una publicación centrada en seguir el runtime, sin cambios visibles para el usuario:

- Runtime: DSH sube a `0.2.2-rc.1`, el pin upstream pasa a `66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db` y el runtime incluido se reempaqueta desde el nuevo código (373 paquetes); los 39 hashes de archivos copiados en `upstream-reference.json` se revalidaron y no cambiaron.
- Mercado incluido: `dshmarket` pasa de 1.73.9 a 1.73.10, con el parche de autoactualización de escritorio reajustado a la nueva estructura del código.
- Personalización de escritorio: los 24 parches de artefactos se renombraron a `@0.2.2-rc.1` y se volvieron a aplicar; su código es idéntico al de 2.2.7 porque este cambio upstream solo elevó los números de versión y no alteró el resto de la compilación.
- Versión: producto 2.2.7 → **2.2.8** (ambos espacios de trabajo de escritorio sincronizados).

## 2.2.7 — 2026-11-03

Una versión centrada en seguir el runtime upstream:

- Runtime: DSH sube a `0.2.2-alpha.3`, el pin upstream pasa a `05b1cae8db6e674c5685101494d4eec24652424a` y el runtime incluido se reempaquetó desde el nuevo código (373 paquetes); los 39 hashes de archivos copiados en `upstream-reference.json` se revalidaron y no cambiaron.
- Mercado incluido: `dshmarket` pasa de 1.73.1 a 1.73.9.
- Personalización de escritorio: los 24 parches de artefactos se regeneraron para `0.2.2-alpha.3`; la fila de título de conversación, el icono de escritorio de ajustes y el wordmark de arranque (`NONEAD DEEPSEEK`) se reescribieron según la nueva estructura del código.
- Versión: producto 2.2.6 → **2.2.7** (ambos espacios de trabajo de escritorio sincronizados).

## 2.2.6 — 2026-11-02

Versión de mantenimiento centrada en la estabilidad y en la firmeza de las compuertas; el conjunto de funciones no cambia.

- Ejecución prolongada: la evidencia del ciclo de vida validaba `monotonicMs` con un límite de 24 horas, por lo que un escritorio abierto más de un día dejaba de escribir todos los eventos (incluida la salida del host); ahora usa el límite de actividad del host y mantiene el límite sólo para la duración de un arranque.
- Lanzador: la detección del punto de entrada se normaliza con `realpath` y una alternativa sin distinción de mayúsculas en Windows, así que `dsh-plugin-desktop-beta` ya no termina en silencio desde un bin global de npm/pnpm.
- Liberación de recursos: una salida no confirmada del host ya no omite la liberación de los enlaces nativos ni del listener RPC, y un fallo de arranque conserva su causa original.
- Seguridad: el enmascarado de registros y diagnósticos cubre credenciales base64 y JWT; la lectura de archivos privados abre el inodo validado (TOCTOU) y la compuerta de anidamiento del directorio de datos ya no se evade con un hijo `..cache`.
- Seguridad de datos: el bloqueo de operaciones de datos verifica el inodo del registro y trata un registro desaparecido como el error `busy` existente; el restablecimiento de fábrica recrea el directorio de datos vacío antes de borrar preferencias externas.
- Comprobación de actualizaciones: las respuestas distintas de 200 liberan su body en lugar de dejar la conexión al recolector.
- Ajustes: el diálogo de confirmación LAN recibe foco inicial, manejo de Escape, ciclo de Tab y restauración del foco.
- Mercado: el máximo de página del provider se alinea con el esquema publicado (200), de modo que una fuente válida con `defaultLimit: 150` deja de ser inutilizable.
- Compuertas: nueva verificación de pins de versión (commit, repositorio y los 39 hashes de archivos upstream contra los bytes reales), paridad de versión en ocho idiomas y consistencia de avisos de terceros (`verify:notices:check` en check/CI y en las cinco entradas de empaquetado); se regeneran los avisos (DSH `0.2.1-rc.2` → `0.2.2-alpha.2`, mercado 1.73.1) y se acepta la licencia Blue Oak.
- Versión: el producto pasa de 2.2.3 a **2.2.6** en ambos espacios de trabajo.

## 2.2.3 — 2026-10-29

El shell de escritorio queda localizado en ocho idiomas (chino simplificado, inglés, japonés, español, francés, alemán, ruso y portugués de Brasil):

- Texto del shell: se añaden diccionarios de español, francés, alemán, ruso y portugués de Brasil, con 209 entradas cada uno junto a los idiomas existentes; los diálogos nativos, el panel de permisos, Computer Use, la página de configuración, los controles de plugins y la etiqueta del modo de terminal se resuelven todos mediante `desktopText`, y los menús nativos y el idioma de interfaz almacenado siguen el mismo conjunto de ocho idiomas.
- Página de configuración: los diccionarios de configuración en seis idiomas (125 entradas cada uno) cubren las secciones del mercado de plugins, el control remoto, la ventana, el navegador y la red local, y las notificaciones, en lugar de recurrir al inglés.
- Texto interpolado: once diálogos (eliminación y cambio de Perfil, activación, desactivación y desinstalación de plugins, directorio de datos y estado de actualización) ahora consultan las plantillas `{name}` y sustituyen el valor, así que ya no recurren al inglés en seis idiomas.
- Renderizador: el texto de respuesta de recuperación se ha sacado del módulo que importa módulos nativos de Node, de modo que la compilación de native-ui ya no muestra advertencias de externalización de `node:fs`/`node:path`/`node:crypto`.
- Límite: el asistente de recuperación y el selector de Perfil viven en el espacio de trabajo compartido `dsh-plugin-desktop-beta` y siguen solo en chino e inglés.
- Versión: el producto pasa de 2.2.2 a **2.2.3** en los dos espacios de trabajo de escritorio.
- Documentación: el README y el CHANGELOG también se publican en japonés, español, francés, alemán, ruso y portugués de Brasil; la puerta bilingüe ahora acepta registros multilingües (al menos dos documentos por registro).


## 2.2.2 — 2026-10-28

El runtime pasa a DSH `0.2.2-alpha.2` y el mercado a 1.73.1:

- Actualización del runtime: el canal beta salta de dsh `0.2.1-rc.3` a **`0.2.2-alpha.2`** (pin del submódulo `1f81c047` → `f3803c96`, confirmación upstream «release(dsh): 0.2.2-alpha.2»): el runtime se vuelve a empaquetar y a vendorizar (370 paquetes, frente a 344), y los 24 parches de versión se reajustan sobre la nueva base. Siete paquetes necesitaron un reanclaje semántico porque su salida empaquetada cambió: los nombres de archivo del bundle en `dsh`, `dsh-sandbox-windows-acl` y `dsh-web-frontend` llevan hashes nuevos; `dsh-client-ui-plugin-manager` se refactorizó upstream para derivar `available` de `listed` pero nunca lo define (este parche restaura las ranuras de escritorio y aporta esa definición); `dsh-client-ui-settings-account` movió su icono de vuelta del onboarding a una variable de módulo; `dsh-client-ui-directory-picker-browse` creció hasta nueve diccionarios de idioma; `dsh-client-ui-primitives` cambió las tablas anchas a una barra de desplazamiento visible solo al pasar el ratón, que este parche devuelve a barra fina siempre visible. La instantánea del runtime rc.3 y sus parches se conservan como historial.
- Superficie de dependencias: `@deepseek-ai/cordis` pasa a 4.0.6-alpha.1, `schemastery` a 3.18.6-alpha.1 y tres paquetes de plugins de cordis suben cada uno un alfa menor, o fallan las comprobaciones de peer del upstream 0.2.2-alpha.2; `nonead-dsh-desktop` se alinea a mano con el canal beta porque pertenece a la línea estable y queda fuera de la lista de espacios de trabajo sincronizados automáticamente.
- Mercado: `dshmarket` 1.70.1 → **1.73.1**, con el parche de escritorio (entrada de autoactualización, versiones proporcionadas por el host, comparación de línea base de la ejecución de prueba) reajustado sobre 1.73.1; upstream trasladó la caché de actualizaciones a la semántica `recheckAt`, así que el fragmento de `checkUpdates` se reescribe con la nueva forma.
- Puente de Agents Anywhere: reconstruido para los nuevos rangos de peer (artefacto `rd9c47cbc`, pin sin cambios en `39b82d4`), parche del conector intacto.
- Versión: el producto pasa de 2.1.18 a **2.2.2** en los dos espacios de trabajo de escritorio.

## 2.1.18 — 2026-10-24

Actualización del runtime upstream, una compilación desde el código fuente de Agents Anywhere y una compilación experimental para Windows ARM64 (incluye el lote de correcciones de auditoría de 2.1.17):

- Actualización del runtime upstream: el canal beta pasó de dsh `0.2.1-rc.2` a **`0.2.1-rc.3`** (pin del submódulo `687f282e` → `1f81c047`): 24 parches versionados se reajustaron sobre rc.3, `vendor/dsh-runtime/0.2.1-rc.3/` se vendorizó de nuevo (344 paquetes), y los manifiestos raíz, los dos espacios de trabajo de escritorio y los rangos de peer del puente de Agents Anywhere quedan alineados; la instantánea del runtime rc.2 sustituida y sus parches dejan de rastrearse.
- Puente de Agents Anywhere: ahora **se compila desde el código fuente** (`39b82d4`, antes un artefacto reutilizado), con el parche del conector reajustado sobre el nuevo artefacto: el informe de estado ya no bloquea la publicación de notificaciones, se conservan la conversión de IPv6 sin corchetes en `NO_PROXY` y el informe de runtime listo, y se descarta el cambio de proveedor de respuestas que upstream sustituyó con su refactor `interactionPeer(connection)`; los archivos Python del artefacto se normalizan a LF para que el parche se aplique de forma reproducible.
- Windows ARM64 (experimental): una nueva ruta de compilación `DSH_PACKAGE_ARCH=arm64` entrega un proceso principal arm64 nativo mientras los runtimes de Python / Node / Office incluidos reutilizan la carga útil x64 bajo la emulación de Windows; el empaquetado entre arquitecturas omite las pruebas de humo que solo pueden ejecutarse en el host, la compilación x64 y sus comprobaciones no se ven afectadas, y este artefacto todavía no está conectado a los enlaces de descarga ni al canal de actualizaciones.
- Tarjeta de actualización de la configuración: el mensaje de fallo del servicio ahora dice «Las actualizaciones de Nonead-DSH-Desktop no están disponibles temporalmente. Inténtalo de nuevo más tarde.» en lugar de nombrar el producto Next retirado; la barra de progreso de descarga se movió entre la etiqueta «Descargando la actualización x %» y las notas de la versión.

## 2.1.17 — 2026-10-24

Lote de correcciones de auditoría (26 correcciones, detalladas a continuación):

- Asistente de recuperación: cuando la exportación automática de diagnósticos y una acción del usuario refrescaban el mismo documento a la vez, la primera navegación fallaba con `ERR_ABORTED`; en la ruta que no es una acción del usuario, ese fallo podía escalarse mediante fail-loud hasta cerrar toda la aplicación. Los refrescos ahora se serializan, una navegación abortada por la destrucción de la ventana se trata como un final normal, y los fallos de la ruta de acción solo se registran como diagnóstico.
- Lectura de puntos de control y degradación: los archivos de manifiesto y de copia de seguridad se abren y se vuelven a comprobar por inodo (`O_NOFOLLOW` + `fstat`), así que una ruta sustituida entre `lstat` y la lectura ya no es de confianza; una ranura dañada ya no hace fallar toda la lista de instantáneas: se marca como ilegible, sigue visible pero no se puede restaurar en la página de recuperación, y la rotación la reutiliza como siguiente objetivo de sobrescritura.
- Escrituras de configuración: `settings.yaml` y el `pnpm-workspace.yaml` de un Perfil se publican mediante un archivo temporal más un rename, de modo que una escritura interrumpida deja o bien el contenido antiguo o bien el nuevo, en lugar de un YAML a medias que perdería todos los ajustes en el siguiente arranque.
- Actualizaciones: los cuerpos de respuesta se liberan en las rutas de límite de tamaño y de fallo de decodificación; macOS prepara el traspaso de la instalación antes de que empiece la etapa nativa, así que salir ya no elimina el paquete que la fuente local sigue sirviendo; elegir Salir en una ventana de recuperación abierta por el usuario ya no se informa como fallo de arranque (código de éxito), mientras que los fallos de arranque siguen siendo distintos de cero.
- Almacenes de plugins y de estado: las lecturas del estado de los plugins vuelven a comprobar el inodo; la recuperación de bloqueos de datos obsoletos tolera un `ENOENT` concurrente; la protección contra estados dañados ahora comprueba el archivo que realmente protege; los árboles de preparación del runtime que deja un fallo se barren antes de la siguiente publicación.
- Shell estable: el diálogo con el resultado de la comprobación de actualizaciones iniciado desde la bandeja pertenece a la ventana principal, así que ya no puede quedar enterrado y perder la respuesta; el interruptor de Computer Use trata `cancelled` igual que `failed`; el cierre del invitado del navegador está acotado (forzar tras 1,5 s y luego 0,5 s de margen), el lease se libera primero y `browserRelease` ya no se queda colgado para siempre.
- Mercado comunitario y skin: una solicitud de paginación interrumpida ya no deja «cargar más» atascado en carga; la capa del mercado devuelve el foco al cerrarse; el estilo inyectado declara `data-plugin`, así que un plugin cargado después ya no puede reclamarlo y eliminarlo al descargarse; la gramática de nombres de paquete coincide con la del Host.
- Puertas y CI: `upstream-command-windows` instala las dependencias antes de `check:layout`; la clasificación de cambios desactiva la detección de renombrados para que un archivo de código renombrado a una ruta de documentación no pueda saltarse las puertas del producto; la prueba de compatibilidad del inspector se ancla en la raíz del repositorio.
- Empaquetado: el `verify:safe-cleanup` del shell estable ahora apunta el `TEMP` del proceso hijo de Electron a un directorio escribible del espacio de trabajo (Electron 44 en este host rechaza crear directorios bajo `%TEMP%`), así que la comprobación previa ya no se aborta antes de generar el instalador.

## 2.1.16 — 2026-10-22

Endurecimiento de seguridad y correcciones de puertas (resultado de una auditoría completa):

- CI ejecuta ahora la clasificación de cambios y las puertas de documentación y mercado desde el **lado base de la solicitud de cambios**, de modo que el código revisado ya no puede debilitar su propio clasificador para saltarse todas las puertas del producto.
- Fuses de Electron reforzados: ambos shells cierran la superficie de inyección de `NODE_OPTIONS` / `--inspect`; el shell estable (`asar: true`) ahora carga solo desde `app.asar`, mientras que el canal Beta mantiene ese bit desactivado porque distribuye un directorio físico (`asar: false`). `runAsNode` tiene que seguir activado: en Windows, el Host, la CLI y los shims de pnpm inician el binario de Electron con `ELECTRON_RUN_AS_NODE`. Ambos scripts `verify-fuses` derivan ahora el valor esperado del diseño real y comprueban todo el conjunto, así que aflojarlo falla; antes, el shell estable llamaba a `verifyElectronExecutableFuses(path, undefined, false)`, que nunca comprobaba el bit de archivo.
- La credencial del renderizador ya no viaja en el entorno del proceso hijo del Host; se inyecta una vez por una tubería privada al arrancar, así que los procesos del mismo usuario no pueden leerla desde el entorno del proceso ni desde un volcado de fallo para suplantar al renderizador.
- La puerta de acceso web ahora **rechaza cuando falta la credencial** (antes dejaba pasar); las solicitudes de clase navegador ya no se permiten en silencio.
- Los enlaces profundos `dsh-desktop://` se distribuyen mediante una lista de acciones permitidas; las acciones desconocidas se descartan con una sola línea de registro.
- El enmascaramiento de secretos para diagnósticos y registros ahora cubre las formas base64url, así que la credencial del renderizador ya no puede exportarse.
- La ruta del selector de directorios comparte la comprobación de mismo origen por loopback que usa la ruta de configuración, en lugar de confiar en un `Origin` proporcionado por el cliente.

Empaquetado y publicación:

- El contrato `asarUnpack` del shell estable se volvió a comprobar contra app-builder-lib 26.15.7: las coincidencias se resuelven contra la **ruta del proyecto de empaquetado**, así que los tres patrones deben conservar el prefijo `.desktop-build/payload/` de `files[].from` para acertar (`scripts/node-bin`, `assets` y `build` sí se descomprimen junto a `app.asar`). Los patrones se mantienen tal cual; una prueba nueva deriva el prefijo esperado de `files[].from` y lo comprueba, fallando si cualquiera de los dos lados se desvía: antes no había ninguna comprobación que cubriera este acoplamiento.
- CI gana cobertura de empaquetado del shell estable, y `verify-layout` ahora exige paridad de versión: el `version` de los dos espacios de trabajo debe coincidir con el encabezado más reciente de `CHANGELOG`.
- CI ya no reescribe `dsh-plugin-desktop-beta/package.json` in situ para saltarse el smoke de AA; un script `check:ci` explícito sustituye esa mutación, de modo que CI y las ejecuciones locales coinciden.

Higiene del repositorio y cadena de suministro:

- Todas las Actions de terceros que usa CI están fijadas a un SHA de commit (`actions/checkout`, `actions/setup-node`, `actions/cache`), con la etiqueta conservada solo como comentario final para facilitar la lectura, de modo que una etiqueta upstream movida no pueda cambiar en silencio lo que ejecutan las puertas.
- El clasificador de cambios ya no trata cualquier archivo bajo `docs/` como documentación: las extensiones que no son de documentación dentro de `docs/` (`.js`/`.mjs`/`.json`/`.ts` y similares) ahora activan las puertas del producto, y solo quedan exentos los formatos de documentación reales y `docs/schemas/*.schema.json`.
- Se eliminaron seis archivos tgz históricos sin referencias (unos 1,7 MB) de `vendor/agents-anywhere/`, conservando solo el fijado; el README de ese directorio ya no enseña la ruta retirada `DSH_AA_SOURCE_REF=pinned` y en su lugar fija mediante `provenance.pinnedCommit`.
- Los archivos `nonead-dsh-desktop/README.md` y `README.zh.md` ya no codifican la versión del producto (decían `2.1.3`); apuntan al `version` de `package.json` y a la entrada más reciente del `CHANGELOG` raíz.
- La documentación ahora indica que el AppImage y el deb de Linux x64 los compila solo el canal Beta y que el canal estable entrega un directorio ejecutable en Linux; la primera comprobación real de los fuses y de `onlyLoadAppFromAsar` es el trabajo `desktop-windows-stable` de CI (`package:dir:stable`), ya que en local solo los cubren las pruebas unitarias.

### Suplemento del 2026-10-23 (mismo número de versión, incluido en las compilaciones posteriores)

Cadena de empaquetado:

- Se corrigieron tres puertas de empaquetado de Windows que se habían desviado del comportamiento real del producto: las uniones creadas por pnpm dentro de un Perfil no se podían eliminar de forma recursiva; `verify:host` nunca pasaba la credencial del renderizador (32 bytes en base64url, y tiene que ser la misma que recibió el Host); y ese script suplantaba al renderizador con una cadena fija, que la puerta Web de rechazo por defecto rechaza.
- `dsh-plugin-desktop-beta` ahora declara `@deepseek-ai/dsh-plugin-manager` (un peer necesario de `dsh-plugin-market`), lo que restaura el cierre de runtime de 318 nodos.

## 2.1.15 — 2026-10-22

La versión salta de `2.1.13` directamente a `2.1.15`; en el historial no hay una confirmación de publicación separada para `2.1.14`.

Runtime y dependencias:

- El runtime de DSH se mantiene en **`0.2.1-rc.2`** y `channels.beta.commit` de `upstream.json` sigue siendo `687f282e`; el puente de Agents Anywhere sigue siendo `39b82d4`.
- El mercado de plugins `dshmarket` pasa a `1.66.45` y el parche de escritorio se reajusta sobre él.
- El parche de marca pasó de `.yarn/patches/dsh-web-frontend-nonead-wordmark.patch` a `patches/dsh-web-frontend@0.2.1-rc.2.patch`, uniéndose a los demás parches del runtime.
- El parche httpx del conector de AA creció para cubrir la nueva ruta de conexión.

Actualizaciones y recuperación:

- La tarjeta de actualización puede mostrar **notas de la versión** proporcionadas por la respuesta de versión; el menú de la bandeja y los diálogos nativos del canal Beta ofrecen además una entrada «ver notas completas de la versión» (las etiquetas de la bandeja y los cuerpos de las notificaciones se truncan según las reglas de la plataforma), mientras que el diálogo nativo de actualización del canal estable sigue llevando solo texto fijo.
- **Omitir esta versión** es nuevo: la decisión se guarda en disco, así que la comprobación programada desatendida ya no vuelve a ofrecer una versión omitida.
- Una instalación fallida se puede reintentar, y la recuperación puede volver a **cualquier instantánea guardada**, no solo a la más reciente.
- Iniciar el instalador nativo ahora comienza **antes** de la secuencia de salida, así que salir no puede llevarse el instalador consigo.
- La firma de instaladores de Windows y la verificación del editor se introdujeron y luego se **revirtieron por completo** en `c5896ac`; los instaladores de Windows siguen comparando solo `ProductName` / `ProductVersion` del recurso de versión del PE.

Shell de escritorio:

- Se recuerdan la posición y el tamaño de la ventana; la restauración solo ocurre mientras la ventana sigue solapando una pantalla montada, así que desconectar un monitor no puede dejarla fuera de pantalla.
- La compatibilidad estricta con archivos `.env` por capas rellena las variables que faltan para el proceso hijo del Host sin sobrescribir el entorno existente.
- Se admiten enlaces profundos `dsh-desktop://` (por ejemplo `dsh-desktop://settings/general`).
- Un interruptor de inicio al iniciar sesión lee el estado efectivo del sistema operativo.
- Los ciclos de lectura, modificación y escritura de la configuración de Perfil ahora se ejecutan bajo un único bloqueo de escritor, así que el shell y el gestor de perfiles del Host no pueden descartar en silencio las actualizaciones del otro.
- Los presupuestos de reintento de instancia única y de limpieza de desechables se fijan en tres; los fallos no gestionados del renderizador aparecen en el área de avisos.
- El `.env` y el entorno de runtime del navegador invitado se pasan correctamente.

Mercado y skin:

- El mercado previsualiza **medios que no son imágenes** y puede **instalar un plugin por nombre**.
- Omitir el mercado de plugins durante la configuración inicial se recuerda, y volver a abrir el asistente conserva el ajuste de mercado guardado.
- La sustitución del titular del hero de la skin está limitada al subárbol del hero y ya no toca otros textos.

Correcciones:

- El flujo de interacción de AA mantiene un peer activo, y el runtime de DSH sigue siendo utilizable mientras se sincroniza el historial.
- Se repararon las aserciones multiplataforma y el bundle del mercado ahora se distribuye con el paquete.
- CI ejecuta las puertas del producto cuando cambia un esquema JSON de runtime.
- El flujo de publicación deriva la versión distribuida de los manifiestos.

## 2.1.13 — 2026-10-21

Runtime y dependencias:

- El runtime de DSH pasó de `0.2.1-alpha.5` a **`0.2.1-rc.2`**: todas las dependencias `@deepseek-ai/dsh*` se fijan exactamente a esa versión, `vendor/dsh-runtime/0.2.1-rc.2/` se distribuye con el instalador y el antiguo directorio de runtime `alpha.5` desaparece. `upstream.json` registra `channels.beta.commit` = `687f282e`.
- El mercado de plugins `dshmarket` pasa a `1.66.44`.
- El puente de Agents Anywhere pasa a `2.1.0-desktop` (upstream `39b82d4`) con el parche `agents-anywhere-connector-httpx`.

Interfaz y experiencia:

- La pantalla de arranque muestra ahora el logotipo de NONEAD / DEEPSEEK HARNESS.
- La página de finalización de la configuración inicial ahora guía al usuario para introducir una clave de API y ofrece un punto de entrada de NONEAD.
- La configuración inicial activa el mercado de plugins y Computer Use por defecto (efectivo desde 2.1.12).

Estabilidad:

- El puente de AA **descarta eventos** cuando su cola está llena en lugar de fallar.
- Se corrigieron las aserciones de PTC que rompió la refactorización de rc.2 upstream.
- CI ahora se activa en `main` en lugar de `master`.
- Se eliminaron los archivos `AGENTS.md`, `CLAUDE.md`, `PRIVACY*`, `CONTRIBUTING*` y `CODE_OF_CONDUCT*` de la raíz; las reglas del repositorio ahora viven solo en `README.md` y `docs/`.

## 2.1.12 — 2026-10-19

- La configuración inicial activa el mercado de plugins (`dsh-market`) y Computer Use por defecto, así que las instalaciones nuevas tienen ambos desde el primer arranque.

## 2.1.11 — 2026-10-18

- Los dos espacios de trabajo de escritorio se unifican en `2.1.11`, con las pruebas y la documentación sincronizadas.
- Los manifiestos raíz y la documentación se sincronizan con DSH `0.2.1-rc.2` (tras pasar por `0.2.1-rc.1`).
- `aa:prepare-release` ahora puede usar un árbol de código fuente local en lugar de un paquete de GitHub, lo que ayuda en publicaciones sin conexión o con ancho de banda limitado.

## 2.1.6 — 2026-10-17

- Se añadió un parche de compatibilidad para los plugins de Perfil, que corrige la carga de plugins de perfil en runtimes más recientes.
- Los puntos de descarga de actualizaciones se trasladaron a `nonead.com`; el README incorporó instrucciones de instalación y ejecución del AppImage de Linux.

## 2.0.8 — 2026-10-11

- Los tres canales se unifican en `2.0.8`, con los recursos de iconos, `dshmarket` y la documentación de publicación actualizados.
- El runtime upstream ya había pasado a `0.2.0-rc.2`.

## Problemas conocidos

- La actualización dentro de la aplicación en Linux solo comprueba la versión y nunca descarga un instalador; para actualizar, descarga un AppImage nuevo.
- Los instaladores de Windows aún no se verifican criptográficamente: la ruta de descarga admite un `installerSha256` del servidor, pero el punto de versión no lo publica, así que solo se comparan `ProductName` y `ProductVersion` del recurso de versión del PE.
- Un submódulo `deepseek-harness` sin inicializar hace que `corepack yarn check:layout` falle; las compilaciones normales, la comprobación de tipos y las pruebas no se ven afectadas.

