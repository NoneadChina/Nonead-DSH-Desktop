<p align="center">
  <a href="https://www.nonead.com"><img src="https://www.nonead.com/assets/img/desktop-Nonead.jpg" alt="Nonead DSH Desktop, un cliente de escritorio de código abierto basado en DeepSeek Harness" width="100%"></a>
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
  <strong>Un cliente de escritorio de código abierto para Windows, macOS y Linux, basado en DeepSeek Harness.</strong>
</p>

<p align="center">
  Producto <code>4.1.2</code> · runtime de DSH <code>0.4.1-alpha.2</code> · Electron 44 · MIT License
</p>

<h3 align="center"><a href="https://www.nonead.com">Descarga con un clic, listo para usar.</a></h3>

<p align="center">
  Todo es un plugin, incluido el propio escritorio.
</p>

<p align="center"><sub>Un proyecto comunitario independiente de código abierto. No tiene relación de dependencia, colaboración, licencia ni respaldo con DeepSeek.<br>Actualmente ningún empleado de DeepSeek ni ningún miembro del equipo oficial upstream de DeepSeek Harness participa en este repositorio; los colaboradores upstream que aparecen en GitHub Contributors proceden del historial de commits heredado por fork y sincronización.<br><a href="README.md">中文</a> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a> · Español · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.pt.md">Português</a></sub></p>

<a id="toc"></a>

## Índice

| Sección | Contenido |
| --- | --- |
| [Qué es esto](#what) | Posicionamiento del producto y modelo de procesos |
| [Versiones y runtime](#versions) | Versiones, pin upstream, base de dependencias |
| [Descarga e instalación](#download) | Instalación en las tres plataformas |
| [Capacidades](#features) | Shell de escritorio, perfiles, mercado, actualizaciones |
| [Límites de seguridad](#security) | Credencial del renderer, LAN, verificación de actualizaciones |
| [Documentación](#docs) | Puntos de entrada para usuarios y desarrolladores |
| [Estructura del repositorio](#layout) | Directorios y los cuatro espacios de trabajo |
| [Compilación desde el código fuente](#dev) | Entorno, comandos, puertas de verificación |
| [Publicación y actualizaciones](#release) | Protocolo de canales y flujo de publicación |
| [Ecosistema de plugins](#plugins) | Por qué todo es un plugin |
| [Relación con upstream](#upstream) | Límites y reparto del trabajo |
| [Registro de cambios](#changelog) | Historial de versiones |
| [Limitaciones conocidas](#limits) | Comportamientos que conviene conocer de antemano |
| [Comunidad](#community) | Grupo de QQ y comunidad |
| [Enlaces](#links) | Proyectos del ecosistema |
| [Licencia](#license) | Licencia y avisos |

<a id="what"></a>

## Qué es esto

Nonead DSH Desktop lleva la interfaz web local, el servicio Host y el sistema de plugins de [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) a una aplicación de escritorio nativa. El código upstream se ejecuta **sin modificaciones** y está fijado a una versión concreta; el shell de escritorio se ocupa de las ventanas, la bandeja del sistema, la terminal, la actualización automática, varias configuraciones de trabajo (perfiles) y el empaquetado, y **él mismo se monta como un plugin de DSH** mediante el mismo mecanismo de composición que usan los plugins de terceros.

El producto no es una reimplementación del cliente, sino un host Electron ligero más un runtime de DSH completo:

| Capa | Ubicación | Responsabilidad |
| --- | --- | --- |
| Shell de escritorio | Proceso principal de Electron | Bloqueo de instancia única, ventanas y materiales, bandeja y menús, permisos, terminal, actualizaciones, directorio de datos, estado de los perfiles |
| Host | Proceso hijo en modo Node | Carga la capa de parches del perfil, arranca el boot del perfil upstream, sirve el transporte web y aloja los plugins Host de terceros |
| Transporte web | HTTP + WebSocket en loopback | Sirve la interfaz web oficial (puerto efímero por defecto) |
| Renderer | BrowserWindow en sandbox | Carga la interfaz web oficial y se identifica mediante una cabecera de credencial nativa |

El shell y el Host se comunican por un único canal IPC de proceso hijo. Cambiar de perfil o de modo descarta toda la generación del Host y lanza un proceso hijo nuevo; ningún estado se conserva entre generaciones. El renderer nunca recibe las API de Electron: recibe la interfaz web oficial más una credencial de acceso generada por el shell.

<a id="versions"></a>

## Versiones y runtime

| Elemento | Valor |
| --- | --- |
| Versión del producto | `4.1.2` (`nonead-dsh-desktop` y `dsh-plugin-desktop-beta` sincronizados) |
| Espacio de trabajo del canal estable | `nonead-dsh-desktop` (los scripts de la raíz usan el sufijo `:stable`) |
| Espacio de trabajo del canal Beta | `dsh-plugin-desktop-beta` (los scripts de la raíz usan el sufijo `:beta`) |
| Runtime de DSH | `0.4.1-alpha.2`, todas las dependencias `@deepseek-ai/dsh*` fijadas con pin exacto y el runtime vendored en el repositorio |
| Runtime vendored | `vendor/dsh-runtime/0.4.1-alpha.2/` (se conservan varios directorios de versiones anteriores) |
| Pin upstream | `361c7c02f1cdfd9afb63042cbbdf7f909d127754` (`channels.beta` en `upstream.json`; `nonead-dsh-desktop/upstream-reference.json` registra la misma línea base `361c7c02…` para la procedencia de los parches) |
| Electron / empaquetador | Electron `44.0.0` / electron-builder `26.17.0` (`app-builder-lib` con parche) |
| Node / Yarn | Node `^24.24.0` o `>=26.13.1`; Yarn `4.18.0` mediante Corepack (`nodeLinker: node-modules`) |
| Mercado de plugins | `dshmarket` `1.89.4`, más el `dsh-community-market` `0.1.0-dev.0` de este repositorio |
| Conexión Agents Anywhere | `@agents-anywhere/dsh-agent-bridge` `1.2.1` (incluye el conector AA 3.0); plugin opcional común gestionado en la página oficial de Plugins; desactivado por defecto en perfiles nuevos y disponible desde la página Control remoto del asistente o la página oficial de Plugins (requiere Agents Anywhere 3.0.1 o posterior); los perfiles que activaron el puente antiguo migran automáticamente conservando su estado |
| Skin de marca | `dsh-nonead-client-skin` (se distribuye en el instalador y se monta por perfil) |

`upstream.json` registra dos líneas de runtime vendored: `stable` corresponde al upstream `0.4.1-alpha.2` y `beta` al upstream `0.4.1-alpha.2`. Lo que realmente se incluye en un instalador es la línea que el espacio de trabajo fija con pin exacto; actualmente ambos espacios de escritorio fijan `0.4.1-alpha.2`. **Los nombres de canal describen líneas de runtime, no el canal de publicación que consulta un espacio de trabajo.**

<a id="download"></a>

## Descarga e instalación

Los instaladores oficiales cubren Windows x64, Windows ARM64, macOS (Universal, con Intel y Apple Silicon) y Linux x64 (AppImage). No hace falta ningún entorno adicional. Los instaladores de Windows x64 y Windows ARM64 se generan con `corepack yarn dist:win:stable` y `corepack yarn dist:win:arm64:stable` respectivamente, e incluyen runtimes nativos para su arquitectura. El AppImage y el deb de Linux x64 los genera el canal Beta; en Linux, el canal estable solo produce un directorio ejecutable, no un instalador.

| Plataforma | Descarga | Instalación |
| --- | --- | --- |
| Windows x64 / ARM64 | [Descargar el instalador](https://www.nonead.com/software/ndsh-desktop/downloads/windows) | Ejecuta el instalador NSIS de tu arquitectura (`Nonead-DSH-Desktop-*-x64-Setup.exe` o `*-arm64-Setup.exe`) y sigue las indicaciones |
| macOS Universal | [Descargar el DMG](https://www.nonead.com/software/ndsh-desktop/downloads/mac) | Abre el DMG y arrastra Nonead DSH Desktop a la carpeta Aplicaciones |
| Linux x64 | [Descargar el AppImage](https://www.nonead.com/software/ndsh-desktop/downloads/linux) | Dale permisos de ejecución y ejecútalo: `chmod +x Nonead-DSH-Desktop-*.AppImage && ./Nonead-DSH-Desktop-*.AppImage` |

Notas sobre Linux: algunas distribuciones necesitan FUSE instalado, o puedes ejecutarlo con `--appimage-extract-and-run`. La actualización desde la aplicación en Linux **solo comprueba la versión y nunca descarga un instalador**; para actualizar, descarga un AppImage nuevo. Usa el canal Beta cuando necesites un instalador de Linux: en Linux, el canal estable solo produce un directorio ejecutable.

El instalador de Windows ARM64 incluye un shell y unos runtimes de Python / Node / Office nativos arm64, y se genera con `corepack yarn dist:win:arm64:stable`. Compilarlo en un host x64 es una compilación cruzada que omite las pruebas de humo que solo pueden ejecutarse en este host; esta versión aún no se ha ejecutado en hardware ARM.

Los pasos detallados de uso, los perfiles y los comandos de plugins están en la [guía de usuario](docs/user-guide.en.md); las dudas sobre plataformas y alcance se responden en las [preguntas frecuentes](docs/faq.en.md).

<a id="features"></a>

## Capacidades

| Capacidad | Descripción |
| --- | --- |
| Shell de escritorio nativo | Bloqueo de instancia única, ventanas y menús nativos, bandeja del sistema, icono del Dock; los materiales de ventana están sujetos a la capacidad de cada plataforma (macOS acepta `off`/`transparent` y usa `transparent` por defecto, Linux acepta ambos pero siempre resuelve a `off`, Windows solo `off`) |
| Gestión del Host local | El shell lanza el proceso hijo del Host y gestiona su ciclo de vida: primero pide un cierre ordenado, `SIGTERM` a los 10 s y `SIGKILL` 5 s después; las actualizaciones del instalador exigen un cierre ordenado y se rechazan en caso contrario |
| Interfaz web oficial | Se enlaza solo a `127.0.0.1`, con puerto efímero por defecto; el shell genera una credencial aleatoria de 32 bytes por cada generación del Host y la entrega mediante `x-dsh-desktop-renderer` |
| Perfiles y configuración inicial | Los perfiles se guardan en `$DSH_HOME/profiles/<name>`; un perfil sin inicializar muestra primero el asistente de Desktop de seis pasos (Bienvenida, Mercado de plugins, Uso del equipo, Plugins incluidos, Control remoto y Recuperación), localizado en ocho idiomas y ajustado al idioma del instalador. `@agents-anywhere/dsh-agent-bridge` es un plugin opcional común desactivado por defecto en perfiles nuevos; se activa con el interruptor de Control remoto (requiere Agents Anywhere 3.0.1 o posterior), después lo gestiona la página oficial de Plugins y al desactivar el interruptor también se desactiva el plugin. Los perfiles que activaron el puente antiguo migran conservando su estado. Plugins incluidos instala allí mismo los 21 plugins suministrados con progreso real; Omitir no instala nada y pasa directamente a Recuperación. Al terminar o saltar se inicia el Host y continúa la guía oficial de la cuenta, cuya página de configuración completada muestra el carrusel conmutable de Flujo de colaboración y Consejos de uso; al terminar el asistente también se activa por defecto el plugin experimental Búsqueda de sesión (grupo Experimental en la página Plugins), y los perfiles nuevos activan por defecto el Modo chat y el Modo clásico |
| Acceso desde el navegador y la LAN | «Abrir en el navegador» solo decide si se lanza el navegador del sistema y no cambia la exposición; el acceso a la LAN es una opción independiente que además muestra la URL de LAN actual |
| Mercado de plugins integrado | DSH Community Market ofrece las vistas de descubrimiento / instalables / instalados / fuentes, con fuentes de catálogo ampliables y adaptadores revisados |
| Skin de marca | `dsh-nonead-client-skin` se distribuye con el instalador y el Perfil lo monta en todos los perfiles, sin instalación aparte |
| Actualización automática | Comprobación de versión fija contra `https://www.nonead.com/software/ndsh-desktop/version` con la versión actual, el canal y un identificador de instalación aleatorio; Windows y macOS descargan e instalan, Linux solo comprueba |
| Experiencia de actualización | La tarjeta de actualización muestra las notas de la versión que envía la respuesta de versión, y el menú de la bandeja y los diálogos nativos del canal Beta añaden una entrada «ver notas completas»; en cuanto cualquier comprobación (al iniciar, la comprobación en segundo plano cada 6 horas, la bandeja o una manual) encuentra una versión nueva, el instalador empieza a descargarse en silencio — no hace falta pulsar «Descargar actualización» primero —, las descargas admiten la continuación del servidor (una descarga interrumpida, incluido cerrar y reabrir la app, continúa desde el archivo parcial conservado) y, cuando se verifica, la tarjeta espera en «Instalar y reiniciar» hasta que el usuario pulsa; «omitir esta versión» se conserva, así que una comprobación programada sin supervisión no la vuelve a ofrecer; una instalación fallida se puede reintentar y revertir a cualquier instantánea guardada |
| Estado de ventana y sesión | Recuerda la posición y el tamaño de la ventana; una posición guardada solo se restaura mientras siga solapando una pantalla conectada, así que desenchufar un monitor no puede restaurar la ventana fuera de pantalla |
| Enlaces profundos y elemento de inicio | Se admiten enlaces `dsh-desktop://`, por ejemplo `dsh-desktop://settings/general` abre la configuración directamente; el interruptor de abrir al iniciar sesión lee el estado real del sistema operativo |
| Archivo de entorno | Compatibilidad estricta con `.env` por capas: rellena las variables que faltan para el proceso hijo del Host y nunca sobrescribe el entorno existente |
| Mejoras del mercado | El mercado de plugins previsualiza medios que no son imágenes y puede instalar un plugin por su nombre |
| Terminal y directorio de trabajo | El shell expone las capacidades de terminal y de directorio de trabajo como servicios de Desktop para los plugins |
| Capacidades experimentales | Computer Use (uso del ordenador) viene integrado en el núcleo de dsh y el asistente inicial solo lo presenta; está disponible tras conceder el permiso; voz, traducción, Agent Team y Ralph vienen con el runtime |

<a id="security"></a>

## Límites de seguridad

| Límite | Comportamiento real |
| --- | --- |
| Identidad del renderer | Solo las solicitudes que llevan la credencial de la generación actual (`x-dsh-desktop-renderer`) cuentan como el renderer de Electron; con el acceso desde el navegador desactivado, cualquier otra solicitud recibe 403 y los WebSocket de navegador existentes se cierran |
| Transporte de la credencial del renderer | La credencial solo vive en la memoria del proceso principal y del Host; el Host recibe una línea por su **stdin privado** al arrancar y el canal se cierra de inmediato, así que nunca entra en el entorno del proceso hijo, en argv ni en ningún archivo (la implementación anterior usaba una variable de entorno, que procesos del mismo usuario podían leer del entorno del proceso o de un volcado de fallo para suplantar el renderer) |
| Puerta del acceso web | Cuando el Host no tiene credencial **falla en cerrado** para las solicitudes de tipo navegador y registra un único aviso en lugar de permitirlas; el intercambio de inicio de sesión de `/connect` y las solicitudes de solo lectura están exentos en el código, y las rutas del mercado necesitan credencial de conexión incluso para leer |
| Acceso a la LAN | **Sin autenticación**: cualquiera en la misma red que pueda alcanzar el puerto puede abrir DSH y operar este equipo. Actívalo solo en redes plenamente confiables |
| Verificación del instalador | La ruta de descarga admite un `installerSha256` publicado por el servidor y lo aplica como puerta estricta, pero el endpoint de versión aún no publica ese campo; mientras no lo haga, Windows solo verifica `ProductName` y `ProductVersion` del recurso de versión PE, mientras que macOS verifica la identidad del bundle, el manifiesto embebido, la firma de código y el Team Identifier; esa comprobación de identidad solo existe en el shell estable, mientras que la ruta de descarga del shell Beta solo comprueba los bytes mágicos y el tamaño del instalador antes de ejecutarlo |
| Configuración incorrecta de plugins | Un `id` de parche que no coincide con nada registra `entry not found` y se omite; un `name` que no coincide registra `name mismatch ... skipping`; pero un nombre de servicio `inject` equivocado **no da error**: el plugin queda pendiente para siempre y la interfaz solo muestra un 4xx HTTP sin explicación |

<a id="docs"></a>

## Documentación

Los usuarios habituales pueden empezar por la [guía de usuario](docs/user-guide.en.md); la documentación para desarrolladores solo importa al ampliar o mantener el proyecto. El índice completo está en el [índice de documentación](docs/README.en.md).

### Documentación para usuarios

| Objetivo | Punto de entrada |
| --- | --- |
| Instalar, perfiles, modos, terminal, comandos de plugins y actualizaciones | [Guía de usuario](docs/user-guide.en.md) |
| Respuestas directas sobre plataformas, entorno incluido, datos, plugins y actualizaciones | [Preguntas frecuentes](docs/faq.en.md) |
| Entender por qué existe el proyecto | [Por qué Nonead DSH Desktop](docs/why-desktop.en.md) |
| Consultar el historial de versiones | [Registro de cambios](CHANGELOG.es.md) |

### Documentación para desarrolladores y mantenedores

| Objetivo | Punto de entrada |
| --- | --- |
| Shell, proceso hijo Host, transporte web y empaquetado | [Arquitectura](docs/architecture.en.md) |
| Escribir plugins normales o de Desktop | [Desarrollo de plugins](docs/plugin-development.en.md) |
| Leer la propuesta del ecosistema de plugins | [Propuesta de ecosistema de plugins de DSH](docs/plugin-ecosystem.en.md) |
| Usar `desktopProfiles` / `desktopPnpm` y otros servicios de Desktop | [Servicios de plugins de Desktop](dsh-plugin-desktop-beta/docs/plugin-services.md) |
| Participar en la discusión del contrato unificado de plugins | [DSH Community Fabric Draft](dsh-community-fabric/README.md) |
| Leer el diseño de producto y de seguridad del mercado | [DSH Community Market](dsh-community-market/README.md) |
| Compilación, publicación y limitaciones conocidas a nivel de paquete | [`dsh-plugin-desktop-beta/README.md`](dsh-plugin-desktop-beta/README.md) |
| El espacio de trabajo del shell del canal estable | [`nonead-dsh-desktop/README.md`](nonead-dsh-desktop/README.md) |
| El plugin de skin de marca | [`dsh-nonead-client-skin/README.md`](dsh-nonead-client-skin/README.md) |

<a id="layout"></a>

## Estructura del repositorio

La raíz es un espacio de trabajo de Yarn `4.18.0` (`nodeLinker: node-modules`) con los siguientes miembros y responsabilidades:

| Ruta | Responsabilidad |
| --- | --- |
| `nonead-dsh-desktop/` | Espacio de trabajo de escritorio del canal estable: su propio shell (perfiles y recuperación, controles de ventana, configuración inicial), el puente Agents Anywhere y los adaptadores de Community Market, el arranque de Electron y el empaquetado |
| `dsh-plugin-desktop-beta/` | Espacio de trabajo de escritorio del canal Beta: doble cara Host / Client, arranque de Electron, empaquetado y pruebas de publicación |
| `dsh-community-market/` | Diseño de producto y de seguridad del mercado de plugins integrado, contrato de proveedor de catálogo, pruebas y compilación |
| `dsh-community-fabric/` | RFC de interoperabilidad comunitaria: Manifest/Capability, Runtime/Presentation, composición de servicios y diagnóstico de procedencia |
| `dsh-nonead-client-skin/` | Skin de marca distribuida con el instalador, incorporada mediante una dependencia `file:` y fuera de la lista del espacio de trabajo raíz |
| `vendor/dsh-runtime/<version>/` | Paquetes del runtime de DSH vendored por canal y `manifest.json` |
| `vendor/agents-anywhere/` | Paquetes vendored del puente de Agents Anywhere |
| `patches/` | Parches de Yarn para el empaquetador de Electron, pnpm, `open`, `fs-ext`, el subproceso de DSH y más |
| `scripts/` | Scripts de la raíz de verificación y publicación (documentación bilingüe, dirección de dependencias del mercado, runtime vendored, iconos, layout, publicación de AA) |
| `docs/` | Documentación del producto; `docs/evidence/` conserva registros medidos de publicación e instaladores |
| `deepseek-harness/` | Submódulo upstream de solo lectura, fijado a `channels.beta.commit` en `upstream.json` |

**El submódulo no es necesario para el desarrollo diario.** El runtime está vendored, así que `corepack yarn install`, `build`, `typecheck`, `test`, `dev:*` y `dist:*` no lo necesitan; solo los scripts `upstream:*` (recompilar y reempaquetar el runtime) lo requieren. `corepack yarn check:layout` sí verifica el commit y el árbol de trabajo del submódulo, por lo que falla necesariamente en un clon sin inicializar: es lo esperado.

<a id="dev"></a>

## Compilación desde el código fuente

### Repositorios

El mismo código se replica en cuatro repositorios; cualquiera sirve para clonar, abrir issues y consultar el historial de versiones.

| Repositorio | URL |
| --- | --- |
| GitLab interno (principal) | http://git.corp.nonead.com/tonyke/nonead-dsh-desktop |
| GitHub | https://github.com/NoneadChina/Nonead-DSH-Desktop |
| GitCode | https://gitcode.com/nonead/Nonead-DSH-Desktop |
| Gitee | https://gitee.com/nonead/nonead-dsh-desktop |

### Requisitos

- Node.js `^24.24.0` o `>=26.13.1`
- Yarn `4.18.0` en la raíz mediante Corepack (no instales las dependencias de la raíz con pnpm ni con npm)
- Git; solo es necesario para inicializar el submódulo upstream al recompilar el runtime

```sh
git clone https://github.com/NoneadChina/Nonead-DSH-Desktop.git
cd Nonead-DSH-Desktop
corepack yarn install
corepack yarn dev:beta     # espacio de trabajo Beta
# corepack yarn dev:stable # espacio de trabajo del canal estable (nonead-dsh-desktop)
```

Los hooks de commit (guarda de la lista de remotos) necesitan un cableado único: `git config core.hooksPath .githooks`.

Cuando realmente necesites el código upstream:

```sh
git submodule update --init --recursive
```

### Comandos habituales

| Comando | Propósito |
| --- | --- |
| `corepack yarn dev:beta` / `dev:stable` | Inicia el flujo de desarrollo del espacio de trabajo correspondiente (verifica el `dshmarket` fijado, prepara los artefactos de AA y compila el mercado primero) |
| `corepack yarn build` | Compila el mercado, el espacio de trabajo Beta y el del canal estable (también verifica antes el `dshmarket` fijado) |
| `corepack yarn typecheck` | Comprobación de tipos de los tres espacios de trabajo |
| `corepack yarn test` | Pruebas unitarias de los tres espacios de trabajo |
| `corepack yarn check` | Puerta headless completa: layout, dirección de la arquitectura, runtime vendored, documentación bilingüe, conector de AA y las comprobaciones de cada espacio de trabajo |
| `corepack yarn check:ci` | La cadena que ejecuta realmente la CI: igual que `check`, pero el espacio de trabajo Beta usa `check:ci` (omite `verify:aa`, que upstream tiene en pausa) en lugar de reescribir el manifiesto dentro de la CI |
| `corepack yarn check:layout` | Topología de espacios de trabajo, pins exactos, submódulo, runtime vendored, iconos y puertas de layout |
| `corepack yarn check:bilingual-docs` | Verifica que los hashes de blob de Git registrados en `*.i18n.yaml` coinciden con los documentos |
| `corepack yarn check:vendored-runtime` | Verifica `vendor/dsh-runtime/` contra `upstream.json` |
| `corepack yarn market:prepare` / `market:check` | `market:prepare` mueve `dshmarket` a npm `latest` (solo las `resolutions`/dependencias de los dos espacios de escritorio y `yarn.lock`); `market:check` es la comprobación de consistencia offline que ejecuta cada compilación, y solo `--latest` accede a la red |
| `corepack yarn aa:prepare-release` / `aa:check` | Compila o verifica los artefactos de publicación de Agents Anywhere |
| `corepack yarn package:dir:beta` | Genera un directorio de aplicación sin empaquetar |
| `corepack yarn dist:win:beta` / `dist:mac:beta` / `dist:win-portable:beta` | Genera los artefactos de publicación de cada plataforma |
| `corepack yarn dist:win:stable` / `corepack yarn dist:win:arm64:stable` | Generan los instaladores estables de Windows x64 y Windows ARM64 respectivamente (una compilación cruzada omite las pruebas de humo que solo pueden ejecutarse en este host) |

Convenciones:

- `build`, `dev:*` y `dist:*` de la raíz ejecutan primero `corepack yarn market:check`: verifica offline que la versión de `dshmarket` registrada en el repositorio, el lockfile y el parche de compatibilidad coinciden, sin acceder a la red ni reescribir manifiestos. Mover el pin exige que una persona ejecute `corepack yarn market:prepare` y confirme juntos la versión, el lockfile y el parche.
- `nonead-dsh-desktop` y `dsh-plugin-desktop-beta` son **espacios de trabajo separados**: los cambios compartidos deben llegar a ambos respetando las diferencias declaradas; ejecuta `corepack yarn check` y la comprobación de cada espacio de trabajo antes de publicar.
- Tras editar `README*.md` o `CHANGELOG*.md` en cualquier idioma, actualiza los hashes de blob de Git del `*.i18n.yaml` correspondiente (tómalos con `git hash-object`); de lo contrario, `check:bilingual-docs` falla.
- `corepack yarn check:layout` necesita un submódulo inicializado; en un entorno puramente headless, valida el código de negocio con `typecheck` / `test` / el `check` de cada espacio de trabajo.
- **La CI no debe dejar que el código revisado decida qué se ejecuta**: el trabajo `changes` restaura `scripts/` desde la **base de la pull request** antes de ejecutar el clasificador y las puertas de documentación y mercado (los documentos siguen viniendo del árbol de trabajo); `workflow_dispatch` no tiene base, así que recurre a la copia del head con un aviso. La CI ejecuta `corepack yarn check:ci` (= el `check` local sin `verify:aa`) en lugar de reescribir `dsh-plugin-desktop-beta/package.json` en tiempo de ejecución.
- **La paridad de versiones forma parte de la puerta**: `scripts/verify-layout.mjs` exige que el `version` de ambos espacios de trabajo sea igual al encabezado `## <version> — <date>` más reciente de `CHANGELOG.md`, así que olvidar cualquiera de los dos lados en una publicación falla.

<a id="release"></a>

## Publicación y actualizaciones

- **Dos líneas de producto**: las generan los dos espacios de trabajo de escritorio. Los instaladores Beta y estable difieren en el id del bundle, el prefijo del artefacto y el canal de actualización, y no deben mezclarse.
- **Protocolo de canal**: la comprobación de versión solicita `https://www.nonead.com/software/ndsh-desktop/version`, informando la versión actual en `X-DSH-Desktop-Version`, `stable` / `beta` en `X-DSH-Desktop-Channel` y un UUID aleatorio generado y persistido localmente en `X-DSH-Desktop-Installation-Id`. Las descargas del instalador llevan `channel` y `X-DSH-Desktop-Target-Version`, pero nunca el identificador de instalación ni la versión actual.
- **Aplicación del canal**: la respuesta del servidor debe devolver el canal; el canal estable solo acepta SemVer simple y el canal Beta solo `-beta.N`, y el cliente nunca descarga entre canales de forma silenciosa.
- **Consistencia de versiones**: el artefacto subido, la correspondencia versión → archivo de la URL de descarga directa y la versión que informa el endpoint deben coincidir; una discrepancia se manifiesta como 404 en lugar de una instalación incorrecta.
- **Requisitos previos de publicación**: ejecuta primero `corepack yarn aa:prepare-release`; si esta publicación incluye un `dshmarket` nuevo, una persona debe ejecutar también `corepack yarn market:prepare` y confirmarlo. Los comandos de distribución de Windows verifican además los artefactos de AA con `--verify-release`.

<a id="plugins"></a>

## Ecosistema de plugins

Los plugins amplían DSH: los modelos, las herramientas, la interfaz y los flujos de trabajo son plugins que se combinan como piezas de construcción. Nonead DSH Desktop no modifica el código upstream y no es un shell con todo cableado: el upstream fijado se ejecuta tal cual, y el propio shell de escritorio se conecta mediante la misma regla de «todo es un plugin».

Quien escribe plugins solo necesita tres cosas:

1. **Los plugins DSH normales** se desarrollan exactamente igual que en cualquier entorno DSH; consulta [desarrollo de plugins](docs/plugin-development.en.md).
2. **Los servicios de Desktop** (`desktopProfiles`, `desktopPnpm`, …) permiten a los plugins inspeccionar o cambiar perfiles e instalar, actualizar o eliminar plugins; consulta [servicios de plugins de Desktop](dsh-plugin-desktop-beta/docs/plugin-services.md).
3. **Composición y parches**: un perfil se compone apilando capas de parches, donde `id` coincide con una fila existente e `insert` añade filas nuevas; ten en cuenta los tres modos de fallo «silenciosamente inertes» de [Límites de seguridad](#security).

La visión y los tres principios están en la [propuesta de ecosistema de plugins de DSH](docs/plugin-ecosystem.en.md); la propuesta comunitaria de un contrato unificado de plugins es [Community Fabric](dsh-community-fabric/README.md).

<a id="upstream"></a>

## Relación con upstream

Nonead DSH Desktop es un proyecto comunitario independiente construido sobre [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) y el modelo de plugins de Cordis, desarrollado y mantenido por **Nonead Corporation**.

El upstream aporta las capacidades centrales del agente, el sistema de plugins, la interfaz web y los paquetes del runtime. Este repositorio se encarga de:

- Empaquetado de la aplicación de escritorio (proceso principal de Electron, ventanas, bandeja, menús, materiales)
- Arrancar, detener y recuperar el servicio Host local, incluidas las alternativas ante fallos
- Perfiles y capas de parches, el asistente de primera ejecución, el control de acceso desde el navegador y la LAN
- Distribuir el skin de marca dentro del instalador; los plugins se instalan desde el mercado
- Compilaciones de Windows / macOS / Linux, firma y flujo de publicación, y actualización automática

Si solo quieres usar DeepSeek Harness desde la línea de comandos, o trabajar en su núcleo, ve al repositorio upstream.

<a id="changelog"></a>

## Registro de cambios

El historial completo está en el [registro de cambios](CHANGELOG.es.md) ([中文](CHANGELOG.md)). Versiones recientes:

| Versión | Fecha | Aspectos destacados |
| --- | --- | --- |
| `4.1.2` | 2027-01-02 | Actualización del kernel a DSH `0.4.1-alpha.2` (upstream `361c7c02`, 453 paquetes — un `dsh-file-lock` de bloqueo de archivos nuevo respecto a alpha.1); los 24 parches de escritorio re-basados y verificados — 16 portados limpiamente, 5 bundles minificados mediante fusiones three-way a nivel de carácter, `dsh-app-boot`/`dsh-hmr` mediante fusión three-way, `dsh-web-frontend` remapeado tras el renombrado de assets upstream; la ventana de retención de vendor aposenta `0.4.0-alpha.1` y conserva `rc.2`/`rc.1`/`alpha.1` como la ventana histórica N=3; la familia cordis sube a alpha.3 (`cordis` `4.3.1-alpha.3`, group/include/loader `1.3.1-alpha.3`, timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3`, `cosmokit` `1.11.1-alpha.3`), la shell de escritorio se adapta en paralelo a los cambios de API (`on()` devuelve `Disposable<void>`, `reflect.get()` pasa a un solo parámetro, etc.) y el typecheck de beta junto con 1876 pruebas quedan en verde; el plugin incluido `dsh-cost-meter` sube a `1.9.156` y los otros 20 quedan confirmados como npm latest; el bridge AA se re-staging contra los peers alpha.2 (`2.2.0-desktop.cad2a92726e35.rc4268111`, sigue fijado a Agents Anywhere v3.0.1); `upstream-reference.json` actualizado a la nueva línea base; ambos workspaces de escritorio sincronizan a `4.1.2`; README, changelog y el manual de usuario en nueve idiomas actualizados en consecuencia |
| `4.1.1` | 2027-01-01 | Actualización del kernel a DSH `0.4.1-alpha.1` (upstream `c66d0951`, 452 paquetes — tres más que rc.2, pues la jerarquía del ejecutor de shell se separó en `dsh-shell-local`); los 24 parches de escritorio re-based y verificados — 16 portados limpiamente, `dsh-web-frontend` y `dsh` portados tras renombrados de chunk upstream, 5 bundles minificados de una línea mediante fusiones three-way con líneas estrechadas y chunks; la ventana de retención de vendor aposenta `0.3.0-rc.5` y conserva `0.4.0-rc.2`/`rc.1`/`alpha.1` como la ventana histórica N=3; ambos espacios añaden el peer `dsh-shell-local` y se recalculan los 36 resúmenes de procedencia de `upstream-reference.json`; los plugins incluidos se re-basan a 21 — el refresco del 12-31 primero sube 4 a npm latest, después se eliminan 8 plugins incluidos (los archivos de `plugin/` bajan a 20 con ellos) y luego se actualizan 5 más — `dsh-genui` `0.3.7` sustituido por `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — y se añade `@furongjun1999/dsh-memory` `0.12.1` (grafo cognitivo Lingshu), y la tabla de compatibilidad gana `0.4.1-alpha.1`; el mercado incluido `dshmarket` `1.89.4` con su parche `dshmarket-desktop` re-basado; terminar el asistente activa por defecto el plugin experimental Búsqueda de sesión y los perfiles nuevos activan por defecto el Modo chat y el Modo clásico; el pie de la barra lateral gana un guard de línea en blanco (margen exterior del launcher a cero, filas de coste vacías plegadas); el bridge AA sigue fijado a Agents Anywhere v3.0.1 y se re-staging contra peers alpha.1; nueva pre-descarga silenciosa — cualquier comprobación que encuentre una versión nueva descarga el instalador automáticamente (con continuación del servidor) y espera en «Instalar y reiniciar»; ambos workspaces de escritorio sincronizan a `4.1.1` |
| `4.0.3` | 2026-12-30 | Actualización del kernel a DSH `0.4.0-rc.2` (upstream `29eacede`, 449 paquetes); los 24 parches de escritorio re-baseados y verificados — tres bundles minificados de una línea (settings-account/general, sidebar) portados mediante fusiones three-way a nivel de carácter, el parche `dsh-web-frontend` portado tras un renombrado de chunk upstream; el bridge AA sigue fijado a Agents Anywhere v3.0.1 y se re-staging con los peers rc.2 (`2.2.0-desktop.cad2a92726e35.r376cbd87`), `dsh-agent-bridge` 1.2.1 sin cambios; el refresco de plugins del 12-30 sube 16 a npm latest (task-board `0.4.43`, cost-meter `1.9.143`, prime-memory `0.38.0`, remotion `0.15.0`, hyperframes `0.15.5`, ffmpeg `0.7.26`, excel-chat `0.48.1`, config-manager `0.20.0`, dsh-context `0.101.3`, find-plugins `0.3.2`, skill-harbor `0.9.102`, session-manager `0.8.7`, mcp-connector `0.2.137`, agency-agents `1.6.6`, archive-manager `1.12.3`, code-review `1.0.27`), los 28 archivos superan el escaneo de compatibilidad rc.2; la ventana de retención de vendor retira `0.3.0-rc.4`; ambos workspaces de escritorio sincronizan a `4.0.3`; cierre de la app antes de instalar/desinstalar, avisos en ocho idiomas, adopción del directorio y logo sin cambios |
| `4.0.2` | 2026-12-28 | Runtime actualizado a DSH `0.4.0-rc.1` (upstream `a27af8b2`, 449 paquetes) y los 24 parches de escritorio rebasados; el puente AA se recompila contra Agents Anywhere 3.0.1 y se adapta al nuevo kernel, con `dsh-agent-bridge` 1.2.1 compatible con Agents Anywhere 3.0.1 y superiores; tras las rondas de actualización del 26-12, 27-12 y 28-12, `plugin/` incluye 28 archivos — 12 elevados (task-board `0.4.41`, code-review `1.0.26`, config-manager `0.19.1`, cost-meter `1.9.131`, prompt-rewind `0.7.0`, ursim `0.4.3`, session-manager `0.8.5`, mcp-connector `0.2.136`, hyperframes `0.15.3`, agency-agents `1.6.5`, archive-manager `1.12.2`, superpower `8.2.0`) y 4 reescrituras de compatibilidad (excel-chat `0.47.2`, find-plugins `0.3.1`, prime-memory `0.37.0`, skill-harbor `0.9.101`); la ronda del 28-12 eleva 6 más (dsh-better-sidebar `0.37.0`, dsh-config-manager `0.19.3`, dsh-context `0.101.1`, dsh-cost-meter `1.9.136`, dsh-excel-chat `0.48.0`, dsh-prime-memory `0.37.1`) — todos pasan el escaneo de compatibilidad rc.1; la remediación de la revisión cierra la limpieza de la ventana de retención de vendor, las guardas de scripts, la corrección del hash multiplataforma del bloqueo `file:` de skin, la puerta win-arm64 y el cableado de la CI stable; la entrada principal se modulariza con una base de revisión de deriva; los hooks pre-commit fijan los scripts rastreados y la cadena de puertas `check:ci` se endurece; `yarn.lock` normalizado a LF; ambos espacios de escritorio se sincronizan con `4.0.2`; el cierre antes de instalar/desinstalar, el texto en ocho idiomas, la reutilización del directorio y el logotipo se mantienen |
| `4.0.1` | 2026-12-24 | Núcleo actualizado a DSH `0.4.0-alpha.1` (upstream `e018ed8b`, 442 paquetes), con parches de escritorio y clientes oficiales adaptados a las nuevas ranuras; el mercado incluido `dshmarket` sube a `1.88.11`, los mercados oficiales instalados en el Profile se actualizan de forma compatible mediante `dsh-market-upgrade` y la migración de instalación asar queda corregida; los 28 plugins incluidos en `plugin/` se actualizan a sus últimas versiones npm compatibles (once plugins refrescados en dos rondas de este ciclo; la ronda más reciente, del 26-12, actualizó siete: `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`); el 26-12 añade además el plugin `dsh-session-manager` `0.8.4` (gestión de sesiones y espacios de trabajo); la verificación de tipos y todas las pruebas de los espacios de trabajo pasan, y README, registro de cambios y manual de usuario se sincronizan con `4.0.1` |
| `3.0.9` | 2026-12-24 | Runtime actualizado a DSH `0.3.0-rc.5` (upstream `42235f12`, 444 paquetes) y los 27 parches de escritorio rebasados; los 27 plugins incluidos de `plugin/` se actualizan a su última versión y se verifican uno a uno mediante instalación real en rc.5; la aplicación y los instaladores los siguen incluyendo y la configuración inicial conserva la página de Plugins incluidos; el texto en ocho idiomas, el cierre antes de instalar/desinstalar, la reutilización del directorio y el logotipo se mantienen |
| `3.0.5` | 2026-12-18 | Runtime elevado a DSH `0.3.0-rc.4` (upstream `22a53e17`, 444 paquetes); los 26 parches de escritorio rebasados y validados; 5 plugins preinstalados actualizados a sus últimas versiones y validados en rc.4; puente AA reconstruido como `rc8cd0f3c`; cierre de procesos en instalador/desinstalador, interfaz y mensajes en 8 idiomas, reutilización del directorio de instalación y comportamiento del logo sin cambios |
| `3.0.3` | 2026-12-17 | Runtime actualizado a DSH `0.3.0-rc.3` (upstream `181d6850`, 444 paquetes); los 26 parches de escritorio rebasados y validados; `dshmarket` pasa a 1.88.3; plugins preinstalados actualizados y validados; puente AA `r943e2da9`; Computer Use pasa al kernel; se eliminan el selector de mercado y las entradas antiguas; el asistente de 6 páginas se localiza en 8 idiomas (se restaura la página de plugins preinstalados con instalación en el propio asistente, progreso y presentaciones localizadas por plugin; Omitir pasa a recuperación sin instalar); se corrigen el cierre de procesos y la selección de 8 idiomas del instalador/desinstalador; además incluye el puente AA opcional `1.2.1`, el asistente inicial habilita `dshmarket` y `ui-cua` por defecto y corrige la página de plugins en blanco y la extracción de la configuración del asistente CUA |
| `2.3.8` | 2026-12-06 | Runtime elevado a DSH `0.2.3-alpha.4` (upstream `da0d9842`, 436 paquetes); los 25 parches de escritorio se rebasan línea por línea y se validan hacia delante; `cordis`, `schemastery` y la familia de plugins de cordis pasan a alpha.3 para coincidir con los rangos del núcleo; `dshmarket` empaquetado sube a 1.86.1 con el parche migrado al nuevo contexto de manifiesto; el puente AA se reconstruye para los peers de alpha.4 como `r19879698`; se corrige que los presets de agente informaran `agent-preset/invalid` tras la instalación — las copias duplicadas del cierre de ejecución se deduplican por digest y las vistas de archivo recurren a la copia física |
| `2.3.6` | 2026-11-30 | Runtime elevado a DSH `0.2.3-alpha.3` (origen `841f76d3c5`, 420 paquetes) con los 24 parches rebasados y verificados en ambos sentidos; `dshmarket` sube a 1.85.1 con su contexto de actualización migrado; puente AA reconstruido para los peers de alpha.3 como `ra5308528`; corrige la ventana vacía en la primera instalación (sin `.dsh`): el documento vacío se recarga una vez y luego pasa a Recuperación, y el vigilante de inicio de sesión ya no falla por un `attempt` ausente, y se eliminan la página de plugins integrados del asistente, el directorio de plugins incluidos y cuatro scripts de manifiesto; los plugins ahora se instalan desde el mercado ; las correcciones del primer arranque se integran en esta versión: el asistente vuelve al portal del body, la ventana principal pinta su primer fotograma oscuro con la página de arranque de marca, los errores de arranque llegan antes al proceso principal y se añade un plazo de 120 s con diagnósticos `boot-trace`; si falta la interfaz se muestra una página de error oscura, Windows 10 desactiva la composición GPU y sigue dibujando aunque esté oculta, y el texto de inicio sigue el idioma |
| `2.3.4` | 2026-11-26 | Runtime actualizado a DSH `0.2.3-alpha.2` (upstream `4b399c39a6`, 398 paquetes) con los 24 parches de escritorio rebasados línea por línea; requisito de Node.js subido a 24.22.3; `dshmarket` incluido sube a 1.84.1; puente AA reconstruido para los peers de alpha.2 |
| `2.3.2` | 2026-11-24 | Runtime actualizado a DSH `0.2.3-alpha.1` (upstream `d98f5d6851`, 398 paquetes), los 24 parches de escritorio rebasados y el shell pasa al traspaso de credenciales por IPC; `dshmarket` incluido sube a 1.80.1; puente AA reconstruido con los nuevos peers |
| `2.2.11` | 2026-11-12 | Runtime actualizado a DSH `0.2.2-rc.2` (upstream `ddac96760b`, 374 paquetes), los 24 parches de escritorio rebasados y el minificador de espacios upstream desactivado; mercado incluido `dshmarket` a 1.73.17; el puente AA gana una excepción de versión exacta |
| `2.2.8` | 2026-11-04 | Runtime actualizado a DSH `0.2.2-rc.1` (upstream `66491b05`) con el runtime incluido reempaquetado (373 paquetes); mercado incluido `dshmarket` a 1.73.10 y los 24 parches de personalización renombrados y reaplicados |
| `2.2.7` | 2026-11-03 | Runtime actualizado a DSH `0.2.2-alpha.3` (upstream `05b1cae8`), mercado incluido `dshmarket` en 1.73.9 y los 24 parches de personalización regenerados sobre la nueva compilación |
| `2.2.6` | 2026-11-02 | Mantenimiento de estabilidad y compuertas: se corrige la detención de la evidencia del ciclo de vida tras un día de actividad, la salida silenciosa del lanzador desde un bin global de npm/pnpm, la falta de verificación de inodo en archivos privados y en el bloqueo de operaciones de datos, el reinicio de fábrica sin directorio de datos, la falta de gestión de foco del diálogo LAN y el límite de página del mercado frente a su esquema; se añaden compuertas de pines de versión, paridad de ocho idiomas y avisos de terceros |
| `2.2.3` | 2026-10-29 | El shell de escritorio está totalmente localizado en ocho idiomas (chino, inglés, japonés, español, francés, alemán, ruso y portugués de Brasil): cinco diccionarios nuevos del shell más diccionarios de la página de ajustes en seis idiomas, búsquedas basadas en plantillas para los diálogos con interpolación, y el espacio de nombres de idioma del cliente y los menús nativos siguen el mismo conjunto |
| `2.2.2` | 2026-10-28 | El runtime pasa a DSH `0.2.2-alpha.2` (370 paquetes re-vendored, 24 parches de versión y el parche del mercado rebasados), dshmarket pasa a 1.73.1 y el puente de Agents Anywhere se reconstruye para los nuevos rangos de peer |
| `2.1.18` | 2026-10-24 | El runtime pasa a DSH `0.2.2-alpha.2` (344 paquetes re-vendored, 24 parches rebasados), el puente de Agents Anywhere se compila desde el código fuente con un parche de conector rebasado, llega una compilación experimental de Windows ARM64 y se corrigen el texto de la tarjeta de actualización y la posición del progreso; incluye el lote de correcciones de auditoría de la 2.1.17 |
| `2.1.17` | 2026-10-24 | Lote de correcciones de auditoría: carrera al refrescar la recuperación, recomprobación de inodos de los puntos de control y degradación a una sola ranura, escritura atómica de ajustes, liberación en la ruta de fallo de actualización, limpieza del estado de plugins y del staging, propiedad de los diálogos de la bandeja, paginación del mercado y declaración del skin, correcciones de las puertas de CI |
| `2.1.16` | 2026-10-22 | Correcciones de seguridad y de puertas: las puertas de CI ejecutan el clasificador del lado base, fuses de Electron más estrictos (`NODE_OPTIONS`/`--inspect` cerrados, el shell estable carga solo desde `app.asar`; `runAsNode` se mantiene porque los shims de Host/CLI/pnpm lo necesitan y ahora está fijado por aserciones derivadas del layout), credencial del renderer inyectada por una tubería privada, la puerta web falla en cerrado, lista de acciones permitidas para enlaces profundos, enmascarado de secretos con base64url; el acoplamiento `asarUnpack` / `files[].from` del shell estable ahora está fijado por una prueba que deriva el prefijo (los patrones existentes se verificaron correctos), se añadió CI de empaquetado del shell estable y `verify-layout` ahora exige la paridad de versiones |
| `2.1.15` | 2026-10-22 | Notas de la versión en la tarjeta de actualización, la bandeja y los diálogos nativos, omisión de una versión, reintento de instalación y reversión a instantáneas; estado de ventana recordado, `.env` por capas, enlaces profundos `dsh-desktop://` y abrir al iniciar sesión; previsualización de medios del mercado e instalación por nombre; `dshmarket` `1.66.45` |
| `2.1.13` | 2026-10-21 | El runtime pasa a DSH `0.2.1-rc.2`, `dshmarket` `1.66.44`, puente de AA `39b82d4`, nuevo wordmark de arranque y guía sobre la clave de API en la configuración inicial, el desbordamiento de la cola de AA descarta eventos en lugar de fallar |

<a id="limits"></a>

## Limitaciones conocidas

- **La actualización desde la aplicación en Linux solo comprueba la versión** y nunca descarga un instalador; para actualizar, descarga un AppImage nuevo.
- **Se ofrecen instaladores para Windows x64 y ARM64**: `dist:win:stable` genera x64 y `corepack yarn dist:win:arm64:stable` genera arm64; el shell y los runtimes incluidos son compilaciones nativas para su arquitectura. Compilar ARM64 en un host x64 es una compilación cruzada que omite las pruebas de humo que solo pueden ejecutarse en este host, y esta versión aún no se ha ejecutado en hardware ARM. El canal de actualización actualmente solo lleva un artefacto `windows`, así que no puede distribuir x64 y arm64 automáticamente a la vez.
- **Los instaladores de Windows aún no se verifican criptográficamente**: la ruta de descarga admite un `installerSha256` del servidor, pero el endpoint de versión no lo publica, así que por ahora solo se comparan `ProductName` / `ProductVersion` (solo en el shell estable; el shell Beta comprueba únicamente los bytes mágicos y el tamaño del instalador y luego lo ejecuta).
- **El acceso a la LAN no tiene autenticación**: entrega el DSH de este equipo a cualquiera en el mismo segmento de red.
- **Un nombre de servicio `inject` equivocado en un plugin falla en silencio** y queda como un plugin pendiente para siempre, visible solo como un 4xx HTTP.
- Un `yarn install` local puede reescribir la huella de contenido de `dsh-nonead-client-skin` en `yarn.lock` (no reproducible entre máquinas); **no confirmes esos cambios locales del lockfile**.

<a id="community"></a>

## Comunidad

Grupo de QQ: **902640851** — escanea el código para unirte.

![Código QR del grupo de QQ de la comunidad Nonead DeepSeek](docs/assets/qq-group.jpg)

<a id="links"></a>

## Enlaces

Proyectos del ecosistema de DeepSeek Harness y herramientas para desarrolladores:

| Proyecto | Descripción | Enlace |
| --- | --- | --- |
| dshfind | Comunidad de aprendizaje e intercambio sobre DeepSeek Harness (DSH). | [GitHub](https://github.com/hikariming/dshfind) · [Sitio web](https://dshfind.com) |
| DSH 1024Store | Catálogo comunitario de plugins para DSH, con un mercado de código abierto, una canalización de catálogo y una API pública de consulta. | [GitHub](https://github.com/imsai-sh/awesome-deepseek-harness-plugins) |
| Awesome DSH Plugin | Lista seleccionada de plugins de DeepSeek Harness. | [GitHub](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) |
| dsh-market | Mercado visual de plugins dentro de DSH, con navegación, búsqueda e instalación con un clic. | [GitHub](https://github.com/dsh-market/dsh-market) |
| ModLens | OCR, maquetación y reconocimiento semántico para DSH y para agentes de código de solo texto. | [GitHub](https://github.com/liustack/modlens) |
| DeepSeek Harness orange book | Manual comunitario de práctica medida de DeepSeek Harness. | [GitHub](https://github.com/alchaincyf/deepseek-harness-orange-book) |
| dsh-web-ui | Colección de plugins y skins de la interfaz web de DeepSeek Harness. | [GitHub](https://github.com/zhu1090093659/dsh-web-ui) |
| dsh-TUI | Interfaz de terminal interactiva a pantalla completa para DeepSeek Harness. | [GitHub](https://github.com/ccch1mneyyy/dsh-TUI) |
| dsh-context | Panel de contexto para DSH: cuadro de mando, comando `/context` y navegador. | [GitHub](https://github.com/bowenliang123/dsh-context) |
| Agents-Anywhere | Controla desde el teléfono un agente de código en tu ordenador. | [GitHub](https://github.com/anywhere-labs/Agents-Anywhere) |
| DSH-better-sidebar | Espacio de trabajo de barra lateral para DSH que integra archivos, terminal, Git y subagentes. | [GitHub](https://github.com/omdsh-dev/DSH-better-sidebar) |
| Awesome DeepSeek Harness | Lista seleccionada de plugins, herramientas e infraestructura de DSH. | [GitHub](https://github.com/0xsline/awesome-deepseek-harness) |

<a id="license"></a>

## Licencia

Copyright © 2026 **Nonead Corporation**. Distribuido bajo la [licencia MIT](LICENSE).

> «DeepSeek Harness» es una marca registrada de DeepSeek. El nombre se usa solo para describir con precisión la compatibilidad, la procedencia técnica y la relación con el software upstream.

> Este proyecto es completamente gratuito y de código abierto. Si alguien te vende este software de cualquier forma, rechaza la transacción.

> Nonead DSH Desktop es un proyecto comunitario independiente y no tiene relación de dependencia, colaboración, licencia ni respaldo con DeepSeek.

