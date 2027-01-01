<p align="center">
  <a href="https://www.nonead.com"><img src="https://www.nonead.com/assets/img/desktop-Nonead.jpg" alt="Nonead DSH Desktop, um cliente desktop de código aberto criado sobre o DeepSeek Harness" width="100%"></a>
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
  <strong>Um cliente desktop de código aberto para Windows, macOS e Linux, criado sobre o DeepSeek Harness.</strong>
</p>

<p align="center">
  Produto <code>4.1.2</code> · runtime do DSH <code>0.4.1-alpha.2</code> · Electron 44 · Licença MIT
</p>

<h3 align="center"><a href="https://www.nonead.com">Download em um clique, pronto para usar.</a></h3>

<p align="center">
  Tudo é um plugin — inclusive o próprio desktop.
</p>

<p align="center"><sub>Um projeto de código aberto independente da comunidade. Não possui vínculo de subordinação, parceria, licenciamento ou endosso com a DeepSeek.<br>Atualmente, nenhum funcionário da DeepSeek ou membro da equipe oficial do DeepSeek Harness upstream participa deste repositório; os colaboradores upstream exibidos no GitHub Contributors vêm do histórico de commits herdado por fork e sincronização.<br><a href="README.md">中文</a> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · Português</sub></p>

<a id="toc"></a>

## Índice

| Seção | Conteúdo |
| --- | --- |
| [O que é isto](#what) | Posicionamento do produto e modelo de processos |
| [Versões e runtime](#versions) | Versões, pin upstream, linha de base de dependências |
| [Download e instalação](#download) | Instalação nas três plataformas |
| [Recursos](#features) | Shell desktop, perfis, mercado, atualizações |
| [Limites de segurança](#security) | Credencial do renderer, LAN, verificação de atualizações |
| [Documentação](#docs) | Pontos de entrada para usuários e desenvolvedores |
| [Estrutura do repositório](#layout) | Diretórios e os quatro workspaces |
| [Compilar a partir do código-fonte](#dev) | Ambiente, comandos, verificações |
| [Lançamento e atualizações](#release) | Protocolo de canais e fluxo de lançamento |
| [Ecossistema de plugins](#plugins) | Por que tudo é um plugin |
| [Relação com o upstream](#upstream) | Limites e divisão de trabalho |
| [Registro de alterações](#changelog) | Histórico de versões |
| [Limitações conhecidas](#limits) | Comportamentos que vale conhecer antes |
| [Comunidade](#community) | Grupo de QQ e comunidade |
| [Links](#links) | Projetos do ecossistema |
| [Licença](#license) | Licença e avisos |

<a id="what"></a>

## O que é isto

O Nonead DSH Desktop traz a interface Web local, o serviço Host e o sistema de plugins do [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) para um aplicativo desktop nativo. O código-fonte upstream roda **sem modificações** e fica fixado em uma versão de lançamento específica; o shell desktop é responsável por janelas, bandeja, terminal, atualização automática, múltiplos perfis de trabalho e empacotamento, e **ele mesmo é montado como um plugin do DSH** pelo mesmo mecanismo de composição usado por plugins de terceiros.

O produto não é uma reimplementação do cliente — é um host Electron enxuto mais um runtime DSH completo:

| Camada | Local | Responsabilidade |
| --- | --- | --- |
| Shell desktop | Processo principal do Electron | Bloqueio de instância única, janelas e materiais, bandeja e menus, permissões, terminal, atualizações, diretório de dados, estado do perfil |
| Host | Processo filho em modo Node | Carrega a camada de patches do perfil, inicia o boot do perfil upstream, serve o carrier Web, hospeda plugins Host de terceiros |
| Carrier Web | HTTP + WebSocket em loopback | Serve a interface Web oficial (porta efêmera por padrão) |
| Renderer | BrowserWindow em sandbox | Carrega a interface Web oficial e é identificado por um cabeçalho de credencial nativo |

Shell e Host se comunicam por exatamente um canal IPC de processo filho. Trocar um perfil ou modo descarta toda a geração do Host e cria um novo processo filho; nenhum estado é armazenado entre gerações. O renderer nunca recebe APIs do Electron — ele recebe a interface Web oficial mais uma credencial de acesso gerada pelo shell.

<a id="versions"></a>

## Versões e runtime

| Item | Valor |
| --- | --- |
| Versão do produto | `4.1.2` (`nonead-dsh-desktop` e `dsh-plugin-desktop-beta` em sincronia) |
| Workspace do canal estável | `nonead-dsh-desktop` (os scripts da raiz usam o sufixo `:stable`) |
| Workspace do canal Beta | `dsh-plugin-desktop-beta` (os scripts da raiz usam o sufixo `:beta`) |
| Runtime do DSH | `0.4.1-alpha.2`, todas as dependências `@deepseek-ai/dsh*` com pin exato, runtime vendorizado |
| Runtime vendorizado | `vendor/dsh-runtime/0.4.1-alpha.2/` (vários diretórios de versões históricas são mantidos) |
| Pin upstream | `361c7c02f1cdfd9afb63042cbbdf7f909d127754` (`channels.beta` no `upstream.json`; `nonead-dsh-desktop/upstream-reference.json` registra a mesma baseline `361c7c02…` para a proveniência dos patches) |
| Electron / empacotador | Electron `44.0.0` / electron-builder `26.17.0` (`app-builder-lib` com patch) |
| Node / Yarn | Node `^24.24.0` ou `>=26.13.1`; Yarn `4.18.0` via Corepack (`nodeLinker: node-modules`) |
| Mercado de plugins | `dshmarket` `1.89.4`, além do `dsh-community-market` `0.1.0-dev.0` deste repositório |
| Conexão Agents Anywhere | `@agents-anywhere/dsh-agent-bridge` `1.2.1` (inclui o conector AA 3.0); plugin opcional comum gerenciado na página oficial de Plugins; desativado por padrão em perfis novos e disponível na página Controle remoto do assistente ou na página oficial de Plugins (requer Agents Anywhere 3.0.1 ou superior); perfis que ativaram a ponte antiga migram automaticamente mantendo o estado ativo |
| Skin da marca | `dsh-nonead-client-skin` (distribuída no instalador, montada por perfil) |

O `upstream.json` registra duas linhas de runtime vendorizado: `stable` mapeia para o upstream `0.4.1-alpha.2` e `beta` para o upstream `0.4.1-alpha.2`. O que realmente vai dentro de um instalador é a linha que o workspace fixa exatamente — hoje os dois workspaces desktop fixam `0.4.1-alpha.2`. **Nomes de canal descrevem linhas de runtime, não o canal de lançamento que um workspace consulta.**

<a id="download"></a>

## Download e instalação

Os instaladores oficiais cobrem Windows x64, Windows ARM64, macOS (Universal, Intel e Apple Silicon) e Linux x64 (AppImage). Nenhum ambiente extra é necessário. Os instaladores para Windows x64 e Windows ARM64 são gerados por `corepack yarn dist:win:stable` e `corepack yarn dist:win:arm64:stable`, respectivamente, e incluem runtimes nativos para sua arquitetura. O AppImage e o deb para Linux x64 são gerados pelo canal Beta; o canal estável só produz um diretório executável no Linux, não um instalador.

| Plataforma | Download | Instalação |
| --- | --- | --- |
| Windows x64 / ARM64 | [Baixar o instalador](https://www.nonead.com/software/ndsh-desktop/downloads/windows) | Execute o instalador NSIS da sua arquitetura (`Nonead-DSH-Desktop-*-x64-Setup.exe` ou `*-arm64-Setup.exe`) e siga as instruções |
| macOS Universal | [Baixar o DMG](https://www.nonead.com/software/ndsh-desktop/downloads/mac) | Abra o DMG e arraste o Nonead DSH Desktop para Aplicativos |
| Linux x64 | [Baixar o AppImage](https://www.nonead.com/software/ndsh-desktop/downloads/linux) | Torne-o executável e execute: `chmod +x Nonead-DSH-Desktop-*.AppImage && ./Nonead-DSH-Desktop-*.AppImage` |

Notas para Linux: algumas distribuições precisam do FUSE instalado, ou você pode executar com `--appimage-extract-and-run`. A atualização no aplicativo no Linux **apenas verifica a versão e nunca baixa um instalador**; para atualizar, baixe um AppImage novo. Use o canal Beta quando precisar de um instalador para Linux — o canal estável só produz um diretório executável no Linux.

O instalador para Windows ARM64 inclui shell e runtimes de Python / Node / Office nativos arm64 e é gerado com `corepack yarn dist:win:arm64:stable`. Compilá-lo em um host x64 é um build de arquitetura cruzada que pula os smokes que só podem rodar neste host; esta versão ainda não foi executada em hardware ARM.

O uso passo a passo, os perfis e os comandos de plugins estão no [guia do usuário](docs/user-guide.en.md); dúvidas sobre plataformas e escopo são respondidas nas [Perguntas frequentes](docs/faq.en.md).

<a id="features"></a>

## Recursos

| Recurso | Descrição |
| --- | --- |
| Shell desktop nativo | Bloqueio de instância única, janelas e menus nativos, bandeja do sistema, ícone no Dock; os materiais da janela dependem da capacidade da plataforma (o macOS aceita `off`/`transparent` e usa `transparent` por padrão, o Linux aceita ambos mas sempre resolve para `off`, o Windows apenas `off`) |
| Gerenciamento local do Host | O shell cria o processo filho Host e controla seu ciclo de vida: encerramento gracioso primeiro, `SIGTERM` após 10 s, `SIGKILL` após mais 5; instalar atualizações exige encerramento gracioso e é recusado caso contrário |
| Interface Web oficial | Vincula apenas `127.0.0.1`, porta efêmera por padrão; o shell gera uma credencial aleatória de 32 bytes por geração do Host e a entrega via `x-dsh-desktop-renderer` |
| Perfis e configuração inicial | Os perfis ficam em `$DSH_HOME/profiles/<name>`; um perfil não inicializado mostra primeiro o assistente do Desktop em seis etapas (Boas-vindas, Mercado de plugins, Uso do computador, Plugins incluídos, Controle remoto e Recuperação), localizado em oito idiomas e alinhado ao idioma do instalador. `@agents-anywhere/dsh-agent-bridge` é um plugin opcional comum desativado por padrão em perfis novos; ative-o pelo interruptor de Controle remoto (requer Agents Anywhere 3.0.1 ou superior), depois a página oficial de Plugins passa a gerenciá-lo e desligar o interruptor também desativa o plugin. Perfis que ativaram a ponte antiga migram mantendo o estado ativo. Plugins incluídos instala ali mesmo os 21 plugins fornecidos com progresso real; Pular não instala nada e vai direto para Recuperação. Ao concluir ou pular, o Host inicia e a configuração oficial da conta assume, exibindo em sua página de conclusão o carrossel alternável Fluxo de colaboração / Dicas de uso; concluir o assistente também ativa por padrão o plugin experimental Pesquisa de sessão (grupo Experimental na página Plugins), e perfis novos ativam por padrão o Modo de conversa e o Modo clássico |
| Acesso pelo navegador e pela LAN | “Abrir no navegador” só controla se o navegador do sistema é aberto e não muda a exposição; o acesso pela LAN é uma opção separada que também mostra a URL atual da LAN |
| Mercado de plugins integrado | O DSH Community Market oferece as visualizações de descoberta / instaláveis / instalados / fontes, com fontes de catálogo extensíveis e adaptadores revisados |
| Skin da marca | `dsh-nonead-client-skin` acompanha o instalador e é montada pelo Perfil para cada perfil, sem instalação separada |
| Atualização automática | Verificação de versão fixa em `https://www.nonead.com/software/ndsh-desktop/version` com a versão atual, o canal e um id de instalação aleatório; Windows e macOS baixam e instalam, o Linux apenas verifica |
| Experiência de atualização | O cartão de atualização mostra as notas de versão fornecidas pela resposta de versão, e o menu da bandeja e os diálogos nativos do canal Beta acrescentam uma entrada "ver notas de versão completas"; assim que qualquer verificação (na inicialização, a verificação em segundo plano a cada 6 horas, a bandeja ou uma manual) encontra um novo lançamento, o instalador começa a ser transferido em silêncio e por conta própria — não é preciso clicar primeiro em "Transferir atualização" —, as transferências suportam a continuação no servidor (uma transferência interrompida, inclusive sair e reabrir a app, continua do arquivo parcial conservado) e, depois de verificada, o cartão espera em "Instalar e reiniciar" até o usuário clicar; "ignorar esta versão" é persistido para que uma verificação agendada sem supervisão não a ofereça de novo; uma instalação com falha pode ser repetida e revertida para qualquer snapshot salvo |
| Estado da janela e da sessão | Lembra a posição e o tamanho da janela; uma posição salva só é restaurada enquanto ainda se sobrepõe a um monitor conectado, então desconectar um monitor não restaura a janela fora da tela |
| Links diretos e item de login | Links `dsh-desktop://` são suportados, por exemplo `dsh-desktop://settings/general` abre as configurações diretamente; a opção de iniciar ao entrar lê o estado efetivo do sistema operacional |
| Arquivo de ambiente | O suporte estrito a `.env` em camadas preenche variáveis ausentes do processo filho Host e nunca sobrescreve o ambiente existente |
| Melhorias no mercado | O mercado de plugins pré-visualiza mídia que não é imagem e pode instalar um plugin pelo nome |
| Terminal e diretório de trabalho | O shell expõe recursos de terminal e de diretório de trabalho como serviços do Desktop para plugins |
| Recursos experimentais | O Computer Use (uso do computador) vem integrado no núcleo do dsh e o assistente inicial apenas o apresenta; fica disponível depois de conceder a permissão; fala, tradução, Agent Team e Ralph vêm com o runtime |

<a id="security"></a>

## Limites de segurança

| Limite | Comportamento real |
| --- | --- |
| Identidade do renderer | Apenas requisições que carregam a credencial da geração atual (`x-dsh-desktop-renderer`) contam como o renderer do Electron; com o acesso pelo navegador desativado, toda outra requisição recebe 403 e os WebSockets de navegador existentes são derrubados |
| Transporte da credencial do renderer | A credencial vive apenas na memória do processo principal e do Host; o Host recebe uma linha pelo seu **stdin privado** na inicialização e o pipe fecha imediatamente, então ela nunca entra no ambiente do processo filho, em argv ou em um arquivo (a implementação antiga usava uma variável de ambiente, que processos do mesmo usuário podiam ler do ambiente do processo ou de um despejo de memória para se passar pelo renderer) |
| Controle de acesso Web | Quando o Host não tem credencial, ele **nega por padrão** requisições da classe navegador e registra um aviso em vez de permiti-las; a troca de login em `/connect` e as requisições somente leitura são isentas no código, e as rotas do Market precisam de credencial de conexão mesmo para leitura |
| Acesso pela LAN | **Sem autenticação**: qualquer pessoa na mesma rede que alcance a porta pode abrir o DSH e operar esta máquina. Ative apenas em redes totalmente confiáveis |
| Verificação do instalador | O caminho de download suporta um `installerSha256` publicado pelo servidor e o aplica como verificação obrigatória, mas o endpoint de versão ainda não publica esse campo; até lá, o Windows verifica apenas `ProductName` e `ProductVersion` do recurso de versão do PE, enquanto o macOS verifica a identidade do bundle, o manifesto embutido, a assinatura de código e o Team Identifier; essa verificação de identidade só existe no shell estável, enquanto o caminho de download do shell Beta verifica apenas os bytes mágicos e o tamanho do instalador antes de executá-lo |
| Configuração incorreta de plugin | Um `id` de patch que não corresponde a nada registra `entry not found` e é ignorado; um `name` divergente registra `name mismatch ... skipping`; mas um nome de serviço `inject` errado **não gera erro** — o plugin fica pendente para sempre e a interface apenas mostra HTTP 4xx inexplicável |

<a id="docs"></a>

## Documentação

Usuários comuns podem começar pelo [guia do usuário](docs/user-guide.en.md); a documentação para desenvolvedores importa apenas ao estender ou manter o projeto. O índice completo está no [índice da documentação](docs/README.en.md).

### Documentação do usuário

| Objetivo | Ponto de entrada |
| --- | --- |
| Instalar, perfis, modos, terminal, comandos de plugins e atualizações | [Guia do usuário](docs/user-guide.en.md) |
| Respostas diretas sobre plataformas, ambiente embutido, dados, plugins e atualizações | [Perguntas frequentes](docs/faq.en.md) |
| Entender por que o projeto existe | [Por que Nonead DSH Desktop](docs/why-desktop.en.md) |
| Ler o histórico de versões | [Registro de alterações](CHANGELOG.pt.md) |

### Documentação para desenvolvedores e mantenedores

| Objetivo | Ponto de entrada |
| --- | --- |
| Shell, processo filho Host, carrier Web e empacotamento | [Arquitetura](docs/architecture.en.md) |
| Escrever plugins comuns ou plugins Desktop | [Desenvolvimento de plugins](docs/plugin-development.en.md) |
| Ler a proposta do ecossistema de plugins | [Proposta de ecossistema de plugins do DSH](docs/plugin-ecosystem.en.md) |
| Usar `desktopProfiles` / `desktopPnpm` e outros serviços do Desktop | [Serviços de plugins do Desktop](dsh-plugin-desktop-beta/docs/plugin-services.md) |
| Participar da discussão do contrato unificado de plugins | [DSH Community Fabric Draft](dsh-community-fabric/README.md) |
| Ler o design de produto e de segurança do mercado | [DSH Community Market](dsh-community-market/README.md) |
| Build, lançamento e limitações conhecidas no nível do pacote | [`dsh-plugin-desktop-beta/README.md`](dsh-plugin-desktop-beta/README.md) |
| O workspace do shell do canal estável | [`nonead-dsh-desktop/README.md`](nonead-dsh-desktop/README.md) |
| O plugin da skin da marca | [`dsh-nonead-client-skin/README.md`](dsh-nonead-client-skin/README.md) |

<a id="layout"></a>

## Estrutura do repositório

A raiz é um workspace Yarn `4.18.0` (`nodeLinker: node-modules`) com os seguintes membros e responsabilidades:

| Caminho | Responsabilidade |
| --- | --- |
| `nonead-dsh-desktop/` | Workspace desktop do canal estável: shell próprio (perfis e recuperação, controles de janela, onboarding), a ponte Agents Anywhere e os adaptadores do Community Market, bootstrap do Electron e empacotamento |
| `dsh-plugin-desktop-beta/` | Workspace desktop do canal Beta: faces duplas Host/Client, bootstrap do Electron, empacotamento e testes de lançamento |
| `dsh-community-market/` | Design de produto e de segurança do mercado de plugins integrado, contrato de provedor de catálogo, testes e build |
| `dsh-community-fabric/` | RFC de interoperabilidade da comunidade: Manifest/Capability, Runtime/Presentation, composição de serviços e diagnósticos de proveniência |
| `dsh-nonead-client-skin/` | Skin da marca distribuída com o instalador, trazida por uma dependência `file:` e fora da lista de workspaces da raiz |
| `vendor/dsh-runtime/<version>/` | Pacotes do runtime DSH vendorizados por canal e `manifest.json` |
| `vendor/agents-anywhere/` | Pacotes vendorizados da ponte Agents Anywhere |
| `patches/` | Patches do Yarn para o empacotador do Electron, pnpm, `open`, `fs-ext`, subprocesso do DSH e mais |
| `scripts/` | Scripts de verificação e de lançamento da raiz (documentos bilíngues, direção de dependências do mercado, runtime vendorizado, ícones, layout, lançamento AA) |
| `docs/` | Documentação do produto; `docs/evidence/` guarda registros medidos de lançamento e de instalador |
| `deepseek-harness/` | Submódulo upstream somente leitura, fixado em `channels.beta.commit` no `upstream.json` |

**O submódulo não é necessário para o desenvolvimento diário.** O runtime é vendorizado, então `corepack yarn install`, `build`, `typecheck`, `test`, `dev:*` e `dist:*` não precisam dele; apenas os scripts `upstream:*` (recompilar e reempacotar o runtime) precisam. Já `corepack yarn check:layout` verifica o commit e a árvore de trabalho do submódulo, então necessariamente falha em um clone não inicializado — isso é esperado.

<a id="dev"></a>

## Compilar a partir do código-fonte

### Repositórios

O mesmo código é replicado em quatro repositórios; qualquer um serve para clonar, abrir issues e consultar o histórico de versões.

| Repositório | URL |
| --- | --- |
| GitLab interno (principal) | http://git.corp.nonead.com/tonyke/nonead-dsh-desktop |
| GitHub | https://github.com/NoneadChina/Nonead-DSH-Desktop |
| GitCode | https://gitcode.com/nonead/Nonead-DSH-Desktop |
| Gitee | https://gitee.com/nonead/nonead-dsh-desktop |

### Requisitos

- Node.js `^24.24.0` ou `>=26.13.1`
- Yarn `4.18.0` na raiz via Corepack (não instale as dependências da raiz com pnpm ou npm)
- Git; necessário apenas para inicializar o submódulo upstream ao recompilar o runtime

```sh
git clone https://github.com/NoneadChina/Nonead-DSH-Desktop.git
cd Nonead-DSH-Desktop
corepack yarn install
corepack yarn dev:beta     # workspace Beta
# corepack yarn dev:stable # workspace do canal estável (nonead-dsh-desktop)
```

Os hooks de commit (guarda da lista de remotos) precisam de uma conexão única: `git config core.hooksPath .githooks`.

Quando você realmente precisar do código-fonte upstream:

```sh
git submodule update --init --recursive
```

### Comandos comuns

| Comando | Finalidade |
| --- | --- |
| `corepack yarn dev:beta` / `dev:stable` | Inicia o fluxo de desenvolvimento do workspace (verifica o `dshmarket` fixado, prepara artefatos AA e compila o mercado primeiro) |
| `corepack yarn build` | Compila o mercado, o workspace Beta e o workspace do canal estável (também verifica o `dshmarket` fixado primeiro) |
| `corepack yarn typecheck` | Verificação de tipos dos três workspaces |
| `corepack yarn test` | Testes unitários dos três workspaces |
| `corepack yarn check` | Verificação headless completa: layout, direção da arquitetura, runtime vendorizado, documentos bilíngues, conector AA, verificações por workspace |
| `corepack yarn check:ci` | A cadeia que a CI realmente executa: igual a `check`, mas o workspace Beta usa `check:ci` (descarta o `verify:aa` pausado pelo upstream) em vez de reescrever o manifesto dentro da CI |
| `corepack yarn check:layout` | Topologia de workspaces, pins exatos, submódulo, runtime vendorizado, ícones e verificações de layout |
| `corepack yarn check:bilingual-docs` | Verifica se os hashes de blob Git registrados em `*.i18n.yaml` correspondem aos documentos |
| `corepack yarn check:vendored-runtime` | Verifica `vendor/dsh-runtime/` em relação a `upstream.json` |
| `corepack yarn market:prepare` / `market:check` | `market:prepare` move o `dshmarket` para o `latest` do npm (apenas `resolutions`/dependências dos dois workspaces desktop e `yarn.lock`); `market:check` é a verificação de consistência offline que todo build executa, e só `--latest` acessa a rede |
| `corepack yarn aa:prepare-release` / `aa:check` | Gera ou verifica artefatos de lançamento do Agents Anywhere |
| `corepack yarn package:dir:beta` | Produz um diretório de aplicação não empacotado |
| `corepack yarn dist:win:beta` / `dist:mac:beta` / `dist:win-portable:beta` | Produz artefatos de lançamento da plataforma |
| `corepack yarn dist:win:stable` / `corepack yarn dist:win:arm64:stable` | Produzem os instaladores estáveis para Windows x64 e Windows ARM64, respectivamente (um build de arquitetura cruzada pula os smokes que só podem rodar neste host) |

Convenções:

- `build`, `dev:*` e `dist:*` da raiz executam `corepack yarn market:check` primeiro: ele verifica offline que a versão commitada do `dshmarket`, o lockfile e o patch de compatibilidade concordam, sem acessar a rede nem reescrever manifestos. Mover o pin exige que uma pessoa execute `corepack yarn market:prepare` e faça commit da versão, do lockfile e do patch juntos.
- `nonead-dsh-desktop` e `dsh-plugin-desktop-beta` são **workspaces separados**: mudanças compartilhadas devem entrar nos dois, preservando as diferenças declaradas; execute `corepack yarn check` e a verificação de cada workspace antes do lançamento.
- Depois de editar `README*.md` ou `CHANGELOG*.md` em qualquer idioma, atualize os hashes de blob Git no `*.i18n.yaml` correspondente (obtenha-os com `git hash-object`), caso contrário `check:bilingual-docs` falha.
- `corepack yarn check:layout` precisa de um submódulo inicializado; em um ambiente puramente headless, valide o código de negócio com `typecheck` / `test` / `check` por workspace.
- **A CI não pode deixar o código em revisão decidir o que roda**: o job `changes` restaura `scripts/` da **base do pull request** antes de executar o classificador e as verificações de documentação/mercado (os documentos ainda vêm da árvore de trabalho); `workflow_dispatch` não tem base, então recua para a cópia head com um aviso. A CI executa `corepack yarn check:ci` (= `check` local sem `verify:aa`) em vez de reescrever `dsh-plugin-desktop-beta/package.json` em tempo de execução.
- **A paridade de versão faz parte da verificação**: `scripts/verify-layout.mjs` exige que o `version` dos dois workspaces seja igual ao título mais recente `## <version> — <date>` do `CHANGELOG.md`, então esquecer qualquer lado em um lançamento falha.

<a id="release"></a>

## Lançamento e atualizações

- **Duas linhas de produto**: produzidas pelos dois workspaces desktop. Os instaladores Beta e estável diferem em bundle id, prefixo de artefato e canal de atualização e não devem ser misturados.
- **Protocolo de canal**: a verificação de versão solicita `https://www.nonead.com/software/ndsh-desktop/version`, informando a versão atual em `X-DSH-Desktop-Version`, `stable` / `beta` em `X-DSH-Desktop-Channel` e um UUID aleatório gerado e persistido localmente em `X-DSH-Desktop-Installation-Id`. Os downloads do instalador carregam `channel` e `X-DSH-Desktop-Target-Version`, mas nunca o id de instalação ou a versão atual.
- **Exigência de canal**: a resposta do servidor deve repetir o canal; o canal estável aceita apenas SemVer simples enquanto o canal Beta aceita apenas `-beta.N`, e o cliente nunca baixa silenciosamente entre canais.
- **Consistência de versão**: o artefato enviado, o mapeamento versão-para-arquivo da URL de download direta e a versão informada pelo endpoint devem coincidir — uma divergência aparece como 404 em vez de uma instalação errada.
- **Pré-requisitos de lançamento**: execute `corepack yarn aa:prepare-release` primeiro; se este lançamento trouxer um novo `dshmarket`, uma pessoa também deve executar `corepack yarn market:prepare` e fazer commit. Os comandos de distribuição para Windows ainda verificam artefatos AA com `--verify-release`.

<a id="plugins"></a>

## Ecossistema de plugins

Plugins estendem o DSH — modelos, ferramentas, interface e fluxos de trabalho são todos plugins que se compõem como peças de montar. O Nonead DSH Desktop não modifica o código-fonte upstream e não é um shell codificado: o upstream fixado roda como está, e o próprio shell desktop se conecta pela mesma regra de “tudo é um plugin”.

Para autores de plugins, bastam três coisas:

1. **Plugins DSH comuns** são desenvolvidos exatamente como em qualquer ambiente DSH — veja [desenvolvimento de plugins](docs/plugin-development.en.md).
2. **Serviços do Desktop** (`desktopProfiles`, `desktopPnpm`, …) permitem que plugins inspecionem ou troquem perfis e instalem, atualizem ou removam plugins — veja [serviços de plugins do Desktop](dsh-plugin-desktop-beta/docs/plugin-services.md).
3. **Composição e patches**: um perfil é composto empilhando camadas de patch, onde `id` corresponde a uma linha existente e `insert` acrescenta novas linhas; atenção aos três modos de falha “silenciosamente inertes” em [Limites de segurança](#security).

A visão e os três princípios estão na [proposta de ecossistema de plugins do DSH](docs/plugin-ecosystem.en.md); a proposta da comunidade para um contrato unificado de plugins é o [Community Fabric](dsh-community-fabric/README.md).

<a id="upstream"></a>

## Relação com o upstream

O Nonead DSH Desktop é um projeto independente da comunidade criado sobre o [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) e o modelo de plugins Cordis, desenvolvido e mantido pela **Nonead Corporation**.

O upstream fornece as capacidades centrais de agente, o sistema de plugins, a interface Web e os pacotes de runtime. Este repositório é responsável por:

- Empacotamento do aplicativo desktop (processo principal do Electron, janelas, bandeja, menus, materiais)
- Iniciar, parar e recuperar o serviço Host local, incluindo fallbacks para falhas
- Perfis e camadas de patch, o assistente de primeira execução, controle de acesso pelo navegador e pela LAN
- Distribuir a skin da marca dentro do instalador; os plugins são instalados pelo mercado
- Builds, assinatura e fluxo de lançamento para Windows / macOS / Linux, e atualização automática

Se você só quer usar o DeepSeek Harness pela linha de comando, ou quer trabalhar no núcleo dele, vá ao repositório upstream.

<a id="changelog"></a>

## Registro de alterações

O histórico completo está no [registro de alterações](CHANGELOG.pt.md) ([中文](CHANGELOG.md)). Lançamentos recentes:

| Versão | Data | Destaques |
| --- | --- | --- |
| `4.1.2` | 2027-01-02 | Atualização do kernel para DSH `0.4.1-alpha.2` (upstream `361c7c02`, 453 pacotes — um a mais que alpha.1: entrou o pacote de trava de arquivo `dsh-file-lock`); todos os 24 patches de desktop re-based e verificados — 16 portados limpiamente, 5 bundles minificados portados via fusões three-way ao nível do caractere, `dsh-app-boot`/`dsh-hmr` portados via fusões three-way, `dsh-web-frontend` remapeado após renames de assets upstream; a janela de retenção do vendor aposenta `0.4.0-alpha.1` e mantém `rc.2`/`rc.1`/`alpha.1` como a janela histórica N=3; a família cordis vai para alpha.3 (`cordis` `4.3.1-alpha.3`, group/include/loader `1.3.1-alpha.3`, timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3`, `cosmokit` `1.11.1-alpha.3`), as shells desktop se adaptam em sincronia às mudanças de API (`on()` retorna `Disposable<void>`, `reflect.get()` com parâmetro único etc.), typecheck da beta e os 1876 testes passam; o plugin incluído `dsh-cost-meter` atualizado para `1.9.156`, os outros 20 confirmados como npm latest; a bridge AA continua fixada no Agents Anywhere v3.0.1 e é re-staged com peers alpha.2 (`2.2.0-desktop.cad2a92726e35.rc4268111`); `upstream-reference.json` atualizado para a nova baseline; ambos os workspaces de desktop sincronizam para `4.1.2`; README, changelog e o manual do usuário em nove idiomas atualizados em consequência |
| `4.1.1` | 2027-01-01 | Atualização do kernel para DSH `0.4.1-alpha.1` (upstream `c66d0951`, 452 pacotes — três a mais que rc.2, pois a hierarquia do executor de shell se separou no `dsh-shell-local`); todos os 24 patches de desktop re-based e verificados — 16 portados limpiamente, `dsh-web-frontend` e `dsh` portados após renames de chunk upstream, 5 bundles minificados de uma linha via fusões three-way com linhas estreitadas e chunks; a janela de retenção do vendor aposenta `0.3.0-rc.5` e mantém `0.4.0-rc.2`/`rc.1`/`alpha.1` como a janela histórica N=3; ambos os workspaces acrescentam o peer `dsh-shell-local` e os 36 resumos de proveniência em `upstream-reference.json` são recalculados; os plugins incluídos são re-basados para 21 — o refresh de 12-31 primeiro eleva 4 ao npm latest, depois 8 plugins incluídos são removidos (os arquivos de `plugin/` caem para 20 com eles) e depois 5 são atualizados — `dsh-genui` `0.3.7` substituído por `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — e `@furongjun1999/dsh-memory` `0.12.1` adicionado (grafo cognitivo Lingshu), e a tabela de compatibilidade ganha `0.4.1-alpha.1`; o mercado incluído `dshmarket` `1.89.4` com seu patch `dshmarket-desktop` re-basado; concluir o assistente ativa por padrão o plugin experimental Pesquisa de sessão e perfis novos ativam por padrão o Modo de conversa e o Modo clássico; o rodapé da barra lateral ganha um guard de linha em branco (margem externa do launcher zerada, linhas de custo vazias recolhidas); a bridge AA continua fixada no Agents Anywhere v3.0.1 e é re-staged com peers alpha.1; novo pré-download silencioso — qualquer verificação que encontre um novo lançamento transfere o instalador automaticamente (com continuação no servidor) e depois espera em «Instalar e reiniciar»; ambos os workspaces de desktop sincronizam para `4.1.1` |
| `4.0.3` | 2026-12-30 | Atualização do kernel para DSH `0.4.0-rc.2` (upstream `29eacede`, 449 pacotes); todos os 24 patches de desktop re-based e verificados — três bundles minificados de uma linha (settings-account/general, sidebar) portados via fusões three-way ao nível do caractere, o patch `dsh-web-frontend` portado após um rename de chunk upstream; a bridge AA continua fixada no Agents Anywhere v3.0.1 e re-staged com os peers rc.2 (`2.2.0-desktop.cad2a92726e35.r376cbd87`), `dsh-agent-bridge` 1.2.1 inalterado; o refresh de plugins de 12-30 eleva 16 plugins ao npm latest (task-board `0.4.43`, cost-meter `1.9.143`, prime-memory `0.38.0`, remotion `0.15.0`, hyperframes `0.15.5`, ffmpeg `0.7.26`, excel-chat `0.48.1`, config-manager `0.20.0`, dsh-context `0.101.3`, find-plugins `0.3.2`, skill-harbor `0.9.102`, session-manager `0.8.7`, mcp-connector `0.2.137`, agency-agents `1.6.6`, archive-manager `1.12.3`, code-review `1.0.27`), os 28 arquivos passam no scan de compatibilidade rc.2; a janela de retenção do vendor aposenta `0.3.0-rc.4`; ambos os workspaces de desktop sincronizam para `4.0.3`; fechamento do app antes de instalar/desinstalar, avisos em oito idiomas, adoção do diretório e logo inalterados |
| `4.0.2` | 2026-12-28 | Runtime atualizado para DSH `0.4.0-rc.1` (upstream `a27af8b2`, 449 pacotes) e os 24 patches desktop rebasados; a ponte AA é reconstruída contra o Agents Anywhere 3.0.1 e adaptada ao novo kernel, com `dsh-agent-bridge` 1.2.1 suportando Agents Anywhere 3.0.1 e superiores; após as rodadas de atualização de 26-12, 27-12 e 28-12, `plugin/` traz 28 arquivos — 12 com versão elevada (task-board `0.4.41`, code-review `1.0.26`, config-manager `0.19.1`, cost-meter `1.9.131`, prompt-rewind `0.7.0`, ursim `0.4.3`, session-manager `0.8.5`, mcp-connector `0.2.136`, hyperframes `0.15.3`, agency-agents `1.6.5`, archive-manager `1.12.2`, superpower `8.2.0`) e 4 reescritas de compatibilidade (excel-chat `0.47.2`, find-plugins `0.3.1`, prime-memory `0.37.0`, skill-harbor `0.9.101`); a rodada de 28-12 eleva mais 6 (dsh-better-sidebar `0.37.0`, dsh-config-manager `0.19.3`, dsh-context `0.101.1`, dsh-cost-meter `1.9.136`, dsh-excel-chat `0.48.0`, dsh-prime-memory `0.37.1`) — todos passando na varredura de compatibilidade rc.1; a remediação da revisão fecha a limpeza da janela de retenção de vendor, as guardas de scripts, a correção do hash multiplataforma do lock `file:` do skin, o gate win-arm64 e o cabeamento da CI stable; a entrada principal é modularizada com uma baseline de revisão de drift; os hooks pre-commit prendem os scripts rastreados e a cadeia de gates `check:ci` é endurecida; `yarn.lock` normalizado para LF; os dois workspaces desktop sincronizam para `4.0.2`; fechamento antes de instalar/desinstalar, textos em oito idiomas, reutilização da pasta e logotipo permanecem |
| `4.0.1` | 2026-12-24 | Núcleo atualizado para DSH `0.4.0-alpha.1` (upstream `e018ed8b`, 442 pacotes), com patches desktop e clientes oficiais adaptados aos novos slots; o mercado incluído `dshmarket` sobe para `1.88.11`, mercados oficiais instalados no Profile são atualizados de forma compatível via `dsh-market-upgrade` e a migração de instalação asar foi corrigida; todos os 28 plugins incluídos em `plugin/` são atualizados para suas versões npm compatíveis mais recentes (onze plugins atualizados em duas rodadas deste ciclo; a rodada mais recente, de 26-12, atualizou sete: `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`); a rodada de 26-12 também adiciona o plugin `dsh-session-manager` `0.8.4` (gestão de sessões e workspaces); verificação de tipos e todos os testes dos workspaces passam, e README, changelog e manual do usuário são sincronizados com `4.0.1` |
| `3.0.9` | 2026-12-24 | Runtime atualizado para DSH `0.3.0-rc.5` (upstream `42235f12`, 444 pacotes) e os 27 patches desktop rebaseados; os 27 plugins incluídos em `plugin/` são atualizados para a versão mais recente e verificados um a um por instalação real no rc.5; o aplicativo e os instaladores continuam incluindo-os e a configuração inicial mantém a página de Plugins incluídos; textos em oito idiomas, fechamento antes de instalar/desinstalar, reutilização da pasta e logotipo permanecem |
| `3.0.5` | 2026-12-18 | Runtime elevado para DSH `0.3.0-rc.4` (upstream `22a53e17`, 444 pacotes); todos os 26 patches de desktop rebaseados e validados; 5 plugins pré-instalados atualizados para as versões mais recentes e validados no rc.4; ponte AA reconstruída como `rc8cd0f3c`; fechamento de processos pelo instalador/desinstalador, interface e mensagens em 8 idiomas, reutilização do diretório de instalação e comportamento do logo inalterados |
| `3.0.3` | 2026-12-17 | Runtime atualizado para DSH `0.3.0-rc.3` (upstream `181d6850`, 444 pacotes); os 26 patches de desktop rebaseados e validados; `dshmarket` sobe para 1.88.3; plugins pré-instalados atualizados e validados; ponte AA `r943e2da9`; Computer Use passa a vir do kernel; seletor de loja e entradas antigas do desktop removidos; o assistente de 6 páginas é traduzido em 8 idiomas (a página de plugins pré-instalados é restaurada, com instalação no assistente, progresso e apresentações localizadas por plugin; Pular avança para a recuperação sem instalar); fechamento de processos e seleção de 8 idiomas do instalador/desinstalador corrigidos; também inclui a ponte AA opcional `1.2.1`, o assistente inicial habilita `dshmarket` e `ui-cua` por padrão e corrige a página de plugins em branco e a extração da configuração do assistente CUA |
| `2.3.8` | 2026-12-06 | Runtime elevado para DSH `0.2.3-alpha.4` (upstream `da0d9842`, 436 pacotes); os 25 patches de desktop são rebaseados linha a linha e validados na aplicação direta; `cordis`, `schemastery` e a família de plugins cordis vão para alpha.3 para acompanhar as faixas declaradas pelo kernel; o `dshmarket` empacotado sobe para 1.86.1 com o patch migrado para o novo contexto de manifesto; a ponte AA é reconstruída para os peers do alpha.4 como `r19879698`; corrigido o erro `agent-preset/invalid` dos presets de agente após a instalação — as cópias duplicadas do fechamento de execução são deduplicadas por digest e as visões de arquivo recorrem à cópia física |
| `2.3.6` | 2026-11-30 | Runtime elevado a DSH `0.2.3-alpha.3` (upstream `841f76d3c5`, 420 pacotes) com os 24 patches rebaseados e verificados nos dois sentidos; `dshmarket` sobe para 1.85.1 com o contexto de atualização migrado; ponte AA reconstruída para os peers do alpha.3 como `ra5308528`; corrige a janela vazia na primeira instalação (sem `.dsh`): o documento vazio é recarregado uma vez e depois vai para Recuperação, e o observador de login não falha mais por `attempt` ausente, e são removidos a página de plugins integrados do assistente, o diretório de plugins incluídos e quatro scripts de manifesto; agora os plugins vêm do mercado ; as correções de tela em branco da primeira instalação entram nesta versão: o assistente volta ao portal do body, a janela principal pinta o primeiro quadro escuro com a página de inicialização da marca, erros de inicialização chegam antes ao processo principal, e um prazo de 120 s com diagnósticos `boot-trace` acompanha o release; se a interface faltar, uma página de falha escura é exibida, o Windows 10 desativa a composição por GPU e continua a desenhar mesmo oculta, e o texto de abertura segue o idioma |
| `2.3.4` | 2026-11-26 | Runtime elevado para DSH `0.2.3-alpha.2` (upstream `4b399c39a6`, 398 pacotes) com os 24 patches de desktop rebaseados linha a linha; requisito de Node.js elevado para 24.22.3; `dshmarket` empacotado sobe para 1.84.1; ponte AA reconstruída para os peers do alpha.2 |
| `2.3.2` | 2026-11-24 | Runtime elevado para DSH `0.2.3-alpha.1` (upstream `d98f5d6851`, 398 pacotes), os 24 patches de desktop rebaseados e o shell migrado para a entrega de credenciais por IPC; `dshmarket` empacotado sobe para 1.80.1; ponte AA reconstruída com os novos peers |
| `2.2.11` | 2026-11-12 | Runtime atualizado para DSH `0.2.2-rc.2` (upstream `ddac96760b`, 374 pacotes), os 24 patches de desktop rebaseados e o minificador de espaços do upstream desligado; mercado incluído `dshmarket` para 1.73.17; a ponte AA ganha isenção de versão exata |
| `2.2.8` | 2026-11-04 | Runtime atualizado para DSH `0.2.2-rc.1` (upstream `66491b05`) com o runtime incluído reempacotado (373 pacotes); mercado incluído `dshmarket` elevado para 1.73.10 e os 24 patches renomeados e reaplicados |
| `2.2.7` | 2026-11-03 | Runtime atualizado para DSH `0.2.2-alpha.3` (upstream `05b1cae8`), mercado incluído `dshmarket` elevado para 1.73.9 e os 24 patches de personalização regenerados sobre a nova compilação |
| `2.2.6` | 2026-11-02 | Manutenção de estabilidade e validações: corrige a parada das evidências de ciclo de vida após um dia de execução, a saída silenciosa do iniciador a partir de um bin global do npm/pnpm, a ausência de verificação de inode em arquivos privados e no bloqueio de operações de dados, a redefinição de fábrica sem diretório de dados, a falta de gestão de foco no diálogo LAN e o limite de página do mercado frente ao esquema publicado; novos portões cobrem pins de versão, paridade de oito idiomas e avisos de terceiros |
| `2.2.3` | 2026-10-29 | O shell desktop está totalmente localizado em oito idiomas (chinês, inglês, japonês, espanhol, francês, alemão, russo e português brasileiro): cinco novos dicionários do shell mais dicionários da página de configurações em seis idiomas, consultas baseadas em template para diálogos com interpolação, e o namespace de locale do cliente e os menus nativos seguem o mesmo conjunto |
| `2.2.2` | 2026-10-28 | Runtime movido para DSH `0.2.2-alpha.2` (370 pacotes re-vendorizados, 24 patches de versão e o patch do mercado rebaseados), dshmarket vai para 1.73.1, e a ponte Agents Anywhere é reconstruída para os novos intervalos de peer |
| `2.1.18` | 2026-10-24 | Runtime movido para DSH `0.2.2-alpha.2` (344 pacotes re-vendorizados, 24 patches rebaseados), a ponte Agents Anywhere é compilada do código-fonte com um patch de conector rebaseado, um build experimental para Windows ARM64 entra, e o texto do cartão de atualização e o posicionamento do progresso são corrigidos; inclui o lote de correções de auditoria 2.1.17 |
| `2.1.17` | 2026-10-24 | Lote de correções de auditoria: corrida de atualização do assistente de recuperação, reverificações de inode de checkpoint e degradação para slot único, gravações atômicas de configurações, liberação no caminho de falha de atualização, limpeza de estado de plugin e de staging, propriedade de diálogos da bandeja, paginação do mercado e declaração de skin, correções nas verificações de CI |
| `2.1.16` | 2026-10-22 | Correções de segurança e das verificações: as verificações de CI executam o classificador do lado base, fuses do Electron apertados (`NODE_OPTIONS`/`--inspect` fechados, o Stable carrega apenas de `app.asar`; `runAsNode` mantido porque os shims do Host/CLI/pnpm precisam dele, e agora fixado por asserções derivadas do layout), credencial do renderer injetada por pipe privado, controle web nega por padrão, lista de permissões de ações de link direto, mascaramento de segredo base64url; o acoplamento `asarUnpack` / `files[].from` do shell Stable agora é fixado por um teste que deriva o prefixo (os padrões existentes verificados como corretos), CI de empacotamento do Stable adicionada, e `verify-layout` agora exige paridade de versão |
| `2.1.15` | 2026-10-22 | Notas de versão no cartão de atualização, na bandeja e nos diálogos nativos, ignorar uma versão, nova tentativa de instalação e reversão por snapshot; estado de janela lembrado, `.env` em camadas, links diretos `dsh-desktop://` e iniciar ao entrar; pré-visualização de mídia no mercado e instalação pelo nome; `dshmarket` `1.66.45` |
| `2.1.13` | 2026-10-21 | Runtime movido para DSH `0.2.1-rc.2`, `dshmarket` `1.66.44`, ponte AA `39b82d4`, nova wordmark de boot e orientação de API key no onboarding, a fila AA descarta eventos em vez de travar quando transborda |

<a id="limits"></a>

## Limitações conhecidas

- **A atualização no aplicativo no Linux apenas verifica a versão** e nunca baixa um instalador; para atualizar, baixe um AppImage novo.
- **Os instaladores para Windows x64 e ARM64 estão ambos disponíveis**: `dist:win:stable` produz x64 e `corepack yarn dist:win:arm64:stable` produz arm64; o shell e os runtimes embutidos são builds nativos para sua arquitetura. Compilar ARM64 em um host x64 é um build de arquitetura cruzada que pula os smokes que só podem rodar neste host, e esta versão ainda não foi executada em hardware ARM. O canal de atualização atualmente carrega um único artefato `windows`, então não pode distribuir x64 e arm64 automaticamente ao mesmo tempo.
- **Os instaladores do Windows ainda não são verificados criptograficamente**: o caminho de download suporta um `installerSha256` do servidor, mas o endpoint de versão não o publica, então apenas `ProductName` / `ProductVersion` são comparados por enquanto (somente shell Stable; o shell Beta verifica apenas os bytes mágicos e o tamanho do instalador, depois o executa).
- **O acesso pela LAN não tem autenticação** — ele entrega o DSH desta máquina a todos no mesmo segmento de rede.
- **Um nome de serviço `inject` errado em um plugin falha silenciosamente** como um plugin permanentemente pendente, aparecendo apenas como HTTP 4xx.
- Um `yarn install` local pode reescrever a impressão digital de conteúdo do `dsh-nonead-client-skin` no `yarn.lock` (não reproduzível entre máquinas); **não faça commit dessas mudanças locais de lockfile**.

<a id="community"></a>

## Comunidade

Grupo de QQ: **902640851** — escaneie o código para entrar.

![Código QR do grupo de QQ da comunidade Nonead DeepSeek](docs/assets/qq-group.jpg)

<a id="links"></a>

## Links

Projetos do ecossistema DeepSeek Harness e ferramentas de desenvolvedor:

| Projeto | Descrição | Link |
| --- | --- | --- |
| dshfind | Comunidade de aprendizado e compartilhamento para DeepSeek Harness (DSH). | [GitHub](https://github.com/hikariming/dshfind) · [Site](https://dshfind.com) |
| DSH 1024Store | Catálogo de plugins da comunidade para o DSH, com mercado de código aberto, pipeline de catálogo e API de consulta pública. | [GitHub](https://github.com/imsai-sh/awesome-deepseek-harness-plugins) |
| Awesome DSH Plugin | Lista curada de plugins do DeepSeek Harness. | [GitHub](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) |
| dsh-market | Mercado visual de plugins dentro do DSH com navegação, busca e instalação em um clique. | [GitHub](https://github.com/dsh-market/dsh-market) |
| ModLens | OCR, layout e reconhecimento semântico para DSH e agentes de codificação apenas de texto. | [GitHub](https://github.com/liustack/modlens) |
| DeepSeek Harness orange book | Manual da comunidade sobre práticas verificadas do DeepSeek Harness. | [GitHub](https://github.com/alchaincyf/deepseek-harness-orange-book) |
| dsh-web-ui | Coleção de plugins e skins da interface Web do DeepSeek Harness. | [GitHub](https://github.com/zhu1090093659/dsh-web-ui) |
| dsh-TUI | Interface de terminal interativa em tela cheia para DeepSeek Harness. | [GitHub](https://github.com/ccch1mneyyy/dsh-TUI) |
| dsh-context | Painel de insights de contexto para DSH: dashboard, comando `/context` e navegador. | [GitHub](https://github.com/bowenliang123/dsh-context) |
| Agents-Anywhere | Controle um agente de codificação no seu computador pelo celular. | [GitHub](https://github.com/anywhere-labs/Agents-Anywhere) |
| DSH-better-sidebar | Ambiente de barra lateral do DSH que integra arquivos, terminal, Git e subagentes. | [GitHub](https://github.com/omdsh-dev/DSH-better-sidebar) |
| Awesome DeepSeek Harness | Lista curada de plugins, ferramentas e infraestrutura do DSH. | [GitHub](https://github.com/0xsline/awesome-deepseek-harness) |

<a id="license"></a>

## Licença

Copyright © 2026 **Nonead Corporation**. Distribuído sob a [Licença MIT](LICENSE).

> “DeepSeek Harness” é uma marca registrada da DeepSeek. O nome é usado apenas para descrever com precisão a compatibilidade, a origem técnica e a relação com o software upstream.

> Este projeto é completamente gratuito e de código aberto. Se alguém vender este software para você de qualquer forma, recuse a transação.

> O Nonead DSH Desktop é um projeto independente da comunidade e não possui vínculo de subordinação, parceria, licenciamento ou endosso com a DeepSeek.

