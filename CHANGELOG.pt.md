<p align="center">
  <strong>Nonead DSH Desktop · Registro de alterações</strong><br>
  <sub><a href="CHANGELOG.md">中文</a> · <a href="CHANGELOG.en.md">English</a> · <a href="CHANGELOG.ja.md">日本語</a> · <a href="CHANGELOG.es.md">Español</a> · <a href="CHANGELOG.fr.md">Français</a> · <a href="CHANGELOG.de.md">Deutsch</a> · <a href="CHANGELOG.ru.md">Русский</a> · Português</sub>
</p>

# Registro de alterações

Este arquivo registra as mudanças do Nonead DSH Desktop que afetam os usuários. Cada versão eleva o número da versão nos dois workspaces de desktop (`nonead-dsh-desktop` e `dsh-plugin-desktop-beta`) de forma sincronizada; o número da versão também aparece nos nomes dos arquivos do instalador, na resposta do endpoint de atualização e no mapeamento das URLs de download direto, e os três precisam concordar.

Convenções de manutenção:

- Cada versão adiciona uma entrada por idioma (`CHANGELOG.md`, `CHANGELOG.en.md` e as versões ja/es/fr/de/ru/pt) e atualiza os hashes de blob do Git registrados em `CHANGELOG.i18n.yaml`, caso contrário `corepack yarn check:bilingual-docs` falha.
- As entradas registram apenas mudanças que os usuários percebem e mudanças de limite que os mantenedores precisam conhecer; refatorações puras não ganham entrada própria.
- O histórico anterior está nas tags do Git (`v1.7.3`, `v2.0.7`, `v2.0.8`, `v2.1.3`, `v2.1.4`, `v2.1.5`, `v2.3.8`) e no log de commits.

## 4.1.2 — 2027-01-02

Lançamento de atualização do kernel após 4.1.1: o kernel passa a DSH 0.4.1-alpha.2, todos os 24 patches de desktop são re-based, a família cordis é atualizada para alpha.3 e se adapta às APIs da shell desktop, a bridge AA é re-staged com os novos peers do kernel e o plugin incluído dsh-cost-meter é atualizado; a janela de retenção do vendor é movida. Sem outras novas funções de interface.

- Kernel: o runtime passa a DSH `0.4.1-alpha.2` (upstream `361c7c02`, 453 tarballs do official profile — um pacote a mais que alpha.1: entrou o pacote de trava de arquivo `dsh-file-lock`, e a persistência de sessão passa a usá-lo como trava de arquivo); o `upstream.json` repina os dois canais em conjunto; `vendor/dsh-runtime/0.4.1-alpha.2` entra na árvore e as `resolutions` da raiz com toda a família de dependências `@deepseek-ai/dsh*` dos dois workspaces de desktop são reescritas com ele.
- Re-base de patches: todos os 24 patches de desktop foram portados para `0.4.1-alpha.2` e passam na verificação de aplicação um a um — 16 portados limpiamente; cinco bundles minificados de uma linha (plugin-manager, primitives, settings-account, settings-general, sidebar) portados via fusões three-way ao nível do caractere, e settings-account mantém tanto a sobreposição `DSH_CLIENT_VERSION` do desktop quanto o registro da ranura de onboarding; `dsh-app-boot` e `dsh-hmr` portados via fusões three-way (a semântica Nonead de inclusão da raiz de unmount e de monitoramento do embedding public-loader coexiste com o marcador shutting-down do upstream); `dsh-web-frontend` remapeado após os renames de assets upstream (o wordmark de boot «NONEAD DEEPSEEK HARNESS» é reescrito no novo chunk).
- Janela de retenção: o diretório de runtime `0.4.0-alpha.1` e seu grupo de patches são aposentados; `0.4.0-rc.2`, `0.4.0-rc.1` e `0.4.1-alpha.1` ficam como a janela histórica N=3.
- Atualização da família Cordis: `cordis` `4.3.1-alpha.3`, cordis-plugin-group/include/loader `1.3.1-alpha.3`, cordis-plugin-timer `1.4.1-alpha.3`, `schemastery` `3.21.1-alpha.3`, `cosmokit` `1.11.1-alpha.3` — as `resolutions` da raiz ganham 14 chaves novas, e as cadeias peer/dev das duas shells e do mercado são sincronizadas; as shells desktop se adaptam às mudanças de API do upstream (`ctx.on()` passa a retornar `Disposable<void>`, `reflect.get()` passa a tomar um único parâmetro), o plugin `desktop-office` declara `inject: ['tools']` para corrigir o agendamento do loader (evitando que um `ctx.use` aninhado espere um fiber pendente), e os testes relacionados são atualizados em sincronia; todas as verificações da beta (typecheck + vitest com 1876 casos) passam.
- Bridge AA: `dsh-bridge-next` continua fixado no Agents Anywhere v3.0.1 (commit `ad2a9272`) e é re-staged com os peers do kernel `0.4.1-alpha.2` como `2.2.0-desktop.cad2a92726e35.rc4268111`; `dsh-agent-bridge` `1.2.1` inalterado; `aa:check` passa.
- Plugins incluídos: `dsh-cost-meter` `1.9.152` → `1.9.156`, e o manifest e a integrity são reconstruídos com ele; os outros 20 são confirmados como npm latest por `plugins:check-updates` (o `dsh-ppt-master` `6.1.0` fixado permanece); o `THIRD_PARTY_NOTICES.md` é regerado contra o novo grafo de dependências.
- Proveniência: `nonead-dsh-desktop/upstream-reference.json` é atualizado para a baseline `361c7c02` / `0.4.1-alpha.2`.
- Sincronização de versões: `nonead-dsh-desktop` e `dsh-plugin-desktop-beta` passam a `4.1.2` juntos; README, changelog e o manual do usuário em nove idiomas atualizados em consequência.

## 4.1.1 — 2027-01-01

Lançamento de atualização do kernel após 4.0.3: o kernel passa a DSH 0.4.1-alpha.1, todos os 24 patches de desktop são re-based, os plugins incluídos são re-basados para 21 e as ativações por padrão do assistente e dos perfis aterram (Pesquisa de sessão, Modo de conversa, Modo clássico), a bridge AA é re-staged com os novos peers do kernel e a janela de retenção do vendor é movida; o cartão de Atualizações da app ganha o pré-download silencioso. Sem outras novas funções de interface.

- Kernel: o runtime passa a DSH `0.4.1-alpha.1` (upstream `c66d0951`, 452 tarballs do official profile — três pacotes a mais que rc.2, pois a hierarquia do executor de shell se separou no `dsh-shell-local`); o `upstream.json` repina os dois canais em conjunto; `vendor/dsh-runtime/0.4.1-alpha.1` entra na árvore e as `resolutions` da raiz com toda a família de dependências `@deepseek-ai/dsh*` dos dois workspaces de desktop são reescritas com ele. A árvore de código do harness foi conferida arquivo a arquivo contra os SHA de Git blob (27228 arquivos, zero faltando, zero diferenças), onze arquivos órfãos sobrados de lotes antigos foram removidos e uma rebuild limpa corrigiu os falsos erros de compilação incremental causados por artefatos velhos de rc.2.
- Re-base de patches: todos os 24 patches de desktop foram portados para `0.4.1-alpha.1` e passam na verificação de aplicação um a um — 16 portados limpiamente; `dsh-web-frontend` e `dsh` portados após os renames de chunk upstream (index-B4LutSwI → index-v44a7eEM, novos nomes de chunk bin/profile-boot); cinco bundles minificados de uma linha (plugin-manager, primitives, settings-account, settings-general, sidebar) portados via fusões three-way ao nível do caractere com linhas estreitadas e chunks, e settings-account mantém tanto a mudança da string de versão upstream quanto a sobreposição `DSH_CLIENT_VERSION` do desktop e o registro da ranura de onboarding; util-file-operations teve dois hunks aplicados limpiamente, os hunks do sitio de publish foram absorvidos por uma reestruturação upstream e o último sitio de modo BigInt foi fechado com o equivalente `modeBits`.
- Janela de retenção: o diretório de runtime `0.3.0-rc.5` e seus 27 patches são aposentados; `0.4.0-rc.2`, `0.4.0-rc.1` e `0.4.0-alpha.1` ficam como a janela histórica N=3.
- Adaptação dos workspaces de desktop: ambos os workspaces acrescentam a dependência peer `@deepseek-ai/dsh-shell-local` (necessária à cadeia de classes base `SandboxPwshExecutor` após a separação da hierarquia do executor); os 36 resumos de proveniência em `nonead-dsh-desktop/upstream-reference.json` são recalculados contra a árvore nova; a versão de referência do PLAN.md é sincronizada.
- Plugins incluídos (re-basados para 21): o refresh de 12-31 primeiro levou 4 plugins ao npm latest — `task-board` `0.4.45`, `agency-agents` `1.6.7`, `archive-manager` `1.12.4`, `client-auto-continue` `0.24.3`; o commit `0d19c8bd` depois removeu 8 plugins incluídos — `dsh-client-auto-continue`, `dsh-excel-chat`, `dsh-find-plugins`, `dsh-github-skills`, `dsh-prime-memory`, `dsh-skill-harbor`, `@linxin666/dsh-client-ui-git-graph`, `@linxin666/dsh-client-ui-task-board` — e `plugin/` ficou com 20 arquivos; a passada final atualizou mais 5 — `dsh-genui` `0.3.7` substituído por `@changfenhuang/dsh-genui` `0.23.2`, `dsh-config-manager` `0.21.0`, `dsh-context` `0.103.0`, `dsh-cost-meter` `1.9.152`, `@michengai/dsh-archive-manager` `1.12.5` — e adicionou `@furongjun1999/dsh-memory` `0.12.1` (grafo cognitivo Lingshu), totalizando 21; `dsh-ppt-master` continua fixado no `6.1.0` mantido localmente; a tabela de runtimes de compatibilidade ganha `0.4.1-alpha.1`, e o manifest e a integrity são reconstruídos com eles.
- Mercado incluído: `dshmarket` `1.88.11` → `1.89.4` (sincronizado nos dois workspaces de desktop); o patch `.yarn/patches/dshmarket-desktop.patch` é re-basado e o `THIRD_PARTY_NOTICES.md` sincronizado com ele; a dependência `ajv` do `dsh-community-market` passa de `^8.20.0` para `^8.21.0`.
- Ativações por padrão do assistente e dos perfis: concluir o assistente de configuração inicial acrescenta `@deepseek-ai/dsh-experimental-session-search` à lista de bundles experimentais (`ONBOARDING_EXPERIMENTAL_BUNDLES`, agora 14 entradas) e o escreve nos bundles do perfil — o plugin Pesquisa de sessão fica ativado por padrão no grupo Experimental da página Plugins, com a dependência já vinda com o kernel `0.4.1-alpha.1`; perfis novos também ativam por padrão o Modo de conversa (linha `ui-agent-preset`, módulo `@deepseek-ai/dsh-client-ui-agent-preset`) e o Modo clássico (linha `agent-preset-registry`, módulo `@deepseek-ai/dsh-agent-preset-registry`) via overrides de linha em user-patch, o mesmo mecanismo que a ativação padrão de Uso do computador.
- Bridge AA: `dsh-bridge-next` continua fixado no Agents Anywhere v3.0.1 (commit `ad2a9272`) e é re-staged com os peers do kernel `0.4.1-alpha.1` como `2.2.0-desktop.cad2a92726e35.reee905de`; `dsh-agent-bridge` `1.2.1` inalterado.
- Pré-download silencioso de atualizações: em Configurações → Configurações do desktop → Atualizações da aplicação, assim que QUALQUER verificação (na inicialização, a verificação em segundo plano a cada 6 horas, a bandeja ou uma manual) encontra um novo lançamento, o instalador começa a ser transferido automaticamente — não é preciso clicar primeiro em «Transferir atualização»; as transferências suportam a continuação no servidor (Range/206): uma transferência interrompida — inclusive sair e reabrir a aplicação — continua do arquivo parcial conservado em vez de recomeçar do zero; depois de a transferência ser verificada, o cartão espera em «Instalar e reiniciar» até o usuário clicar. Pular versões, as notas do lançamento e a nova tentativa após falha de instalação seguem como antes.
- Runtime Node: o runtime primário passa de `24.22.3` a `24.24.0` — os SHA das seis plataformas (lock do harness, porta de empacotamento, matriz de CI, ação `setup-dsh`), os engines de ambas as shells e todos os runtimes empacotados são reprocesados e reverificados juntos.
- Quebra de linha do rodapé da barra lateral: a linha de ações do rodapé (custo, sessões e espaços, arquivadas, conectores MCP, mercado, ajustes) passa de rolagem horizontal a `flex-wrap` — numa barra lateral estreita as entradas empilham em mais linhas e continuam clicáveis; também corrige o erro fatal no arranque em dev por registrar duas vezes o provedor de skills do office; o rodapé também ganha um guard de linha em branco — a margem externa do launcher é zerada e linhas de custo vazias são recolhidas, de modo que não sobra nenhuma linha em branco na base da barra lateral.
- Correção do falso relatório de atualização: ao atualizar 4.0.2→4.0.3 o ProductVersion de quatro segmentos (ex. `4.0.3.0`) era comparado com a versão de três e falhava com «atualização incompleta, tente de novo»; a comparação agora apara e reverifica assinatura e SHA, de modo que o download silencioso e a instalação se completam.
- Revisão dos ajustes do desktop: cada função de Ajustes → Ajustes do desktop (abrir no navegador, LAN HTTPS, modo e material da janela, ações da barra de título, versão/reinício, ferramentas de programador, registro de slots) verificada contra implementações e as 27+10 specs, mais um percurso CDP ao vivo; zero correções de código.
- Migração Cordis: 49 chamadas obsoletas `ctx.plugin(` em ambas as shells passam a `ctx.use` (cordis `4.3.1-alpha.1`); o ciclo de vida de Fiber e os contratos `ctx.serial()/bail()` verificados, e os módulos nativos (node-pty, better-sqlite3, helper cua) reconfirmados no Node 24.24.0.
- Sincronização de versões: `nonead-dsh-desktop` e `dsh-plugin-desktop-beta` passam a `4.1.1` juntos; README, changelog e o manual do usuário em nove idiomas atualizados em consequência.

## 4.0.3 — 2026-12-30

Lançamento de atualização do kernel após 4.0.2: DSH 0.4.0-rc.2, a bridge AA re-staged com os novos peers do kernel, o refresh de plugins de 12-30 e uma janela de retenção do vendor movida. Sem novos recursos de interface.

- Kernel: o runtime passa a DSH `0.4.0-rc.2` (upstream `29eacede`, 449 tarballs em `dist/npm`); todos os 24 patches de desktop re-based para rc.2 e verificados — três bundles minificados de uma linha (settings-account, settings-general, sidebar) via fusões three-way ao nível do caractere, e o patch `dsh-web-frontend` portado após o rename de chunk upstream (index-BhM5BQUM → index-B4LutSwI). `vendor/dsh-runtime/0.4.0-rc.2` entra na árvore; a janela de retenção aposenta o diretório de runtime e o grupo de patches `0.3.0-rc.4`.
- Bridge AA: `dsh-bridge-next` continua fixado no Agents Anywhere v3.0.1 (commit `ad2a9272`) e é re-staged como `2.2.0-desktop.cad2a92726e35.r376cbd87` com os peers do kernel `0.4.0-rc.2`; `dsh-agent-bridge` `1.2.1` (npm latest, com o conector AA v3) inalterado.
- Plugins incluídos (refresh 12-30): 16 plugins vão para o npm latest — `task-board` `0.4.43`, `agency-agents` `1.6.6`, `archive-manager` `1.12.3`, `code-review` `1.0.27`, `config-manager` `0.20.0`, `dsh-context` `0.101.3`, `cost-meter` `1.9.143`, `excel-chat` `0.48.1`, `ffmpeg` `0.7.26`, `find-plugins` `0.3.2`, `hyperframes` `0.15.5`, `mcp-connector` `0.2.137`, `prime-memory` `0.38.0`, `remotion` `0.15.0`, `session-manager` `0.8.7`, `skill-harbor` `0.9.102`; `plugin/` mantém 28 arquivos, todos passando no scan de compatibilidade rc.2 (engines/peers admitem todos `0.4.0-rc.2`; a tabela de compatibilidade ganha esse runtime).
- Instalador: os instaladores NSIS single-file de Windows x64 e ARM64 são reconstruídos em `4.0.3`; o fechamento do app em execução antes de instalar/desinstalar, os avisos em oito idiomas, o seguimento do idioma de exibição do Windows, a adoção do diretório de instalação e o logo app-icon.png inalterados.
- Sincronização de versões: `nonead-dsh-desktop` e `dsh-plugin-desktop-beta` passam a `4.0.3` juntos; README, changelog e o manual do usuário em nove idiomas atualizados em consequência.

## 4.0.2 — 2026-12-28

Publicação de manutenção e qualidade após 4.0.1: o runtime é atualizado para DSH 0.4.0-rc.1, a ponte AA se adapta ao Agents Anywhere 3.0.1, três rodadas de atualização de plugins incluídos aterram, a remediação da revisão de todo o projeto é fechada, a CI e os gates são endurecidos, e o arquivo de lock recebe uma correção multiplataforma. Sem novas funções de interface.

- Plugins incluídos: os arquivos dos 7 plugins da rodada de atualização de 26-12 entram no conjunto incluído — `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; `dsh-session-manager` `0.8.4` (gestão de sessões e workspaces) também entra nos plugins incluídos, com 28 arquivos no total sob `plugin/`.
- Remediação da revisão: os achados de quatro lotes de auditoria são fechados — limpeza da janela de retenção de vendor (aposentando o arquivo de runtime `0.3.0-rc.1`), convergência das guardas de diretório temporário e de existência nos scripts, asserções não nulas substituídas por guardas explícitas, correção do hash multiplataforma do lock de dependências `file:` da toolchain de skin, e gates de empacotamento win-arm64 conectados à CI stable.
- Estrutura e gates: a entrada principal de `nonead-dsh-desktop` é dividida em módulos independentes com uma baseline de revisão de drift; os hooks pre-commit prendem os scripts rastreados, `core.hooksPath` conecta `.githooks`, listas brancas de remotos e verificações de higiene; a cadeia de gates `check:ci` cobre documentação bilíngue, gates de arquitetura, arquivos de plugins, o runtime vendor, compatibilidade do inspector, ícones e layout.
- Arquivo de lock: `yarn.lock` normalizado para LF em todo o repositório, eliminando a deriva de hashes de instalação entre Windows e Linux.
- Sincronização de versões: `nonead-dsh-desktop` e `dsh-plugin-desktop-beta` sobem para `4.0.2` em sincronia; README, changelog e o manual do usuário em nove idiomas são atualizados juntos.
- Atualização do kernel: o runtime passa a DSH `0.4.0-rc.1` (upstream `a27af8b2`, 449 tarballs em `dist/npm`) e os 24 patches desktop são rebasados e verificados; `vendor/dsh-runtime/0.4.0-rc.1` aterrissa e a janela de retenção aposenta o diretório de runtime e o grupo de patches de `0.3.0-rc.3`.
- Ponte AA: `dsh-bridge-next` é reconstruída a partir do snapshot `_deprecated/v2` da árvore de fontes do Agents Anywhere 3.0.1 e adaptada ao kernel `0.4.0-rc.1`, com suporte a Agents Anywhere 3.0.1 e posteriores; `dsh-agent-bridge` `1.2.1` (a mais recente do npm, com o conector AA v3 incluído) é vendored verbatim, e seus peers já aceitam rc.1.
- Plugins incluídos (rodada de atualização de 27-12): 12 plugins sobem de versão — `task-board` `0.4.41`, `code-review` `1.0.26`, `config-manager` `0.19.1`, `cost-meter` `1.9.131`, `prompt-rewind` `0.7.0`, `ursim` `0.4.3`, `session-manager` `0.8.5`, `mcp-connector` `0.2.136`, `hyperframes` `0.15.3`, `agency-agents` `1.6.5`, `archive-manager` `1.12.2`, `superpower` `8.2.0`; `excel-chat` `0.47.2`, `find-plugins` `0.3.1`, `prime-memory` `0.37.0` e `skill-harbor` `0.9.101` recebem reescritas de compatibilidade; 28 arquivos no total sob `plugin/`, todos passando na varredura de compatibilidade rc.1.
- Plugins incluídos (rodada de atualização de 28-12): 6 plugins sobem para a versão mais recente do npm — `dsh-better-sidebar` `0.37.0` (novo visualizador de pixels de imagens integrado), `dsh-config-manager` `0.19.3`, `dsh-context` `0.101.1`, `dsh-cost-meter` `1.9.136` (provedores de cotas personalizados e conexão rápida de modelos), `dsh-excel-chat` `0.48.0` (novo ReSheet, que restaura tabelas a partir de capturas de tela), `dsh-prime-memory` `0.37.1`; os 28 arquivos em `plugin/` passam todos na verificação de compatibilidade rc.1.

- Rodapé da barra lateral: os botões de ação inferiores (custo, conector MCP, par de sessão e workspace, mercado, configurações) não extrapolam mais a janela horizontalmente — entradas compactas compartilham a primeira linha e o par de sessão/workspace ocupa sua própria linha lado a lado.
- Inspector: corrigido o cartão do plugin inspector integrado que falhava na inicialização com «globalThis.fetch is an accessor» — a propriedade fetch agora é observada via accessor e o descritor original é restaurado ao parar.

## 4.0.1 — 2026-12-24

Esta versão é dedicada à atualização do núcleo e à adaptação ao novo runtime:

- Runtime: o DSH sobe para `0.4.0-alpha.1` (upstream `e018ed8b99eca2bef24dcd5299146e4e9ab002c4`) com 442 pacotes no runtime incluído; dependências, `upstream.json` e fixações de patches dos dois workspaces desktop são sincronizadas com o novo release.
- Patches e interface: os patches desktop são rebaseados sobre `0.4.0-alpha.1`; a recepção da conta, os itens ocultos do gerenciador de plugins, a navegação de diretórios e os primitivos compartilhados são adaptados aos novos slots oficiais, preservando a configuração inicial, a página de plugins incluídos e o controle remoto.
- Plugins e componentes: os plugins de `plugin/`, o mercado incluído, o plugin Beta desktop e a ponte Agents Anywhere usam suas versões compatíveis mais recentes. A configuração inicial continua instalando todos os 28 plugins incluídos em sua página.
- Verificação e versões: a verificação de tipos e todos os testes do workspace raiz passam; os dois workspaces desktop passam para `4.0.1`, com README, changelog e manual do usuário em oito idiomas atualizados.
- Configuração da área de trabalho: o assistente nativo de primeira execução das versões empacotadas agora é renderizado pelo portal do documento; a extensão de integração de conta não abre mais uma tela em branco e, após concluir a configuração, o aplicativo é acessado normalmente.
- Atualização de plugins incluídos: todos os 28 plugins incluídos em `plugin/` sobem para suas versões npm compatíveis mais recentes em duas rodadas deste ciclo — a primeira (25-12) atualizou `task-board` `0.4.35`, `mcp-connector` `0.2.134`, `prompt-rewind` `0.6.11`, `archive-manager` `1.11.1`, `dsh-client-auto-continue` `0.24.2`, `dsh-context` `0.100.0`, `cost-meter` `1.9.126`, `dsh-prime-memory` `0.37.0`, `ursim` `0.4.1`; a rodada de 26-12 atualizou `task-board` `0.4.36`, `archive-manager` `1.12.0`, `config-manager` `0.18.0`, `dsh-context` `0.100.1`, `dsh-genui` `0.3.7`, `hyperframes` `0.15.1`, `mcp-connector` `0.2.135`; `plugin.manifest.json` e `plugin.integrity.json` são reconstruídos. A tabela de patches de compatibilidade migra com as novas versões: a chave `dsh-prime-memory` reaplica o patch da faixa `0.4.0-alpha.1` sobre `0.37.0`, as chaves `dsh-client-auto-continue`, `dsh-nonead-ursim`, `dsh-config-manager` e `dsh-genui` se aposentam porque as novas versões cobrem o novo runtime nativamente, e o patch registerUpdates de `dsh-hyperframes` é reaplicado sobre `0.15.1`; `scripts/patch-plugin-compat.mjs` agora concilia o digest sha512 de todos os arquivos no final, de modo que `integrity.json` não fica mais obsoleto após reescrever arquivos com patch; o novo `scripts/plugin-archive-path.mjs` valida se os nomes dos arquivos de plugins correspondem aos seus diretórios. A rodada de 26-12 também adiciona o plugin `dsh-session-manager` `0.8.4` (gestão de sessões e workspaces: agrupar sessões por workspace, verificar sessões sem título, mover, arquivar, excluir, favoritar, adiar, prioridade, tags e notas, e trocar modelos, nível de raciocínio e presets de agente em lote).
- Mercado de plugins: o mercado incluído `dshmarket` sobe para `1.88.11`; o novo mecanismo `dsh-market-upgrade` atualiza o mercado oficial já instalado no Profile para uma versão compatível com o Desktop incluído; a cópia de migração em instalações asar foi corrigida e a sonda de migração da primeira execução passa no `app.asar` empacotado.
- Endurecimento pós-revisão: correções de confiabilidade do fluxo de instalação do preinstall-plugins, dos padrões e patches do Profile, do update-installer e do update-transport; `verify:fuses` entra nos gates de empacotamento x64/arm64.

## 3.0.9 — 2026-12-24

Versão de atualização do núcleo e dos plugins pré-instalados:

- Runtime: o DSH sobe para `0.3.0-rc.5` (upstream `42235f1263a2e7bd2e07617d27f498dcbb77a261`) com 444 pacotes no runtime incluído; todas as dependências `@deepseek-ai/dsh*` dos dois workspaces desktop, `upstream.json`, `nonead-dsh-desktop/upstream-reference.json` e os `resolutions` da raiz são sincronizados com essa versão, e o mercado incluído `dshmarket` sobe para `1.88.8`.
- Patches: os 27 patches desktop são rebaseados sobre `@0.3.0-rc.5` e validados na aplicação direta.
- Plugins pré-instalados: o repositório continua incluindo os 27 plugins desktop de `plugin/`, com manifesto, bloqueio de integridade e scripts de atualização e patches de compatibilidade. Todos são atualizados para a versão mais recente e verificados individualmente por instalação real no rc.5. O aplicativo e os instaladores continuam incluindo esses plugins de terceiros, e a configuração inicial mantém a página de Plugins incluídos. A ponte opcional Agents Anywhere permanece inalterada.
- Componentes integrados: o mercado incluído `dsh-community-market` e o plugin Beta desktop `dsh-plugin-desktop-beta` são compilados e fornecidos para o rc.5; o aplicativo, os instaladores e o assistente oferecem os plugins incluídos atualizados junto aos componentes oficiais do runtime.
- Agents Anywhere: a ponte é reconstruída para os peers do rc.5 como `2.2.0-desktop.caa12e7a2c181.r3b1ce87d`; os desktops estável e Beta incluem a mesma ponte. O conector opcional incluído `@agents-anywhere/dsh-agent-bridge` permanece na `1.2.1`.
- Interface para desktop: o botão “Diagnóstico do NodeJS e amostragem de CPU do Host” no canto inferior direito não é mais exibido, evitando que cubra o conteúdo. Os recursos de diagnóstico subjacentes continuam disponíveis.
- Configuração inicial: o assistente Desktop de seis etapas cobre Boas-vindas, Mercado de plugins, Uso do computador, Plugins incluídos, Controle remoto e Recuperação, localizado em chinês simplificado, inglês, japonês, espanhol, francês, alemão, russo e português do Brasil e seguindo o idioma do instalador. A página Plugins incluídos instala os 27 plugins fornecidos com progresso real, apresentações localizadas por plugin e dica de Pular; Pular não instala nada e vai direto para Recuperação. Ao concluir ou pular, o Host inicia e a configuração oficial da conta assume. Controle remoto, Recuperação e o comportamento em oito idiomas permanecem.
- Instalação e desinstalação no Windows: continuam sendo fornecidos instaladores NSIS de arquivo único para x64 e ARM64 (stable), com app-icon.png como logotipo do instalador e do desinstalador. Instalações novas usam `C:\Program Files\Nonead DSH Desktop` por padrão; instalações existentes mantêm a própria pasta. Tanto o instalador quanto o desinstalador fecham primeiro qualquer Nonead DSH Desktop em execução. Se não for possível fechá-lo, exibem uma mensagem localizada em oito idiomas em vez de uma caixa de diálogo fixa em chinês. O instalador segue o idioma de exibição do Windows por padrão e só pede uma escolha quando não consegue identificá-lo.
- Documentação e versões: os dois workspaces para desktop passam para 3.0.9, com README, registro de alterações, documentação e manual do usuário sincronizados.

## 3.0.7 — 2026-12-22

Uma versão dedicada à configuração inicial, ao controle remoto e à tela de conclusão:

- Assistente inicial: agora tem seis etapas — Boas-vindas, Mercado de plugins, Uso do computador, Plugins incluídos, Controle remoto e Recuperação. Cada etapa traz uma ilustração e textos mais claros. Toda a interface está traduzida para chinês, inglês, japonês, espanhol, francês, alemão, russo e português e acompanha o idioma do instalador; traduções longas não fazem mais Continuar e Voltar se sobreporem.
- Controle remoto: página própria no assistente. Perfis novos deixam o plugin opcional `@agents-anywhere/dsh-agent-bridge` (inclui o conector AA 3.0) desativado por padrão. Ligar a chave no assistente, ou depois na página oficial de Plugins, o ativa como um plugin opcional comum e exige Agents Anywhere 3.0.1 ou superior; desligá-la também desativa o plugin. Perfis que tinham ativado o antigo `@agents-anywhere/dsh-bridge-next` migram para a nova ponte mantendo o estado ativo; os demais perfis existentes não são ativados à força. As configurações da área de trabalho continuam sem uma seção separada de controle remoto.
- Plugins incluídos: o instalador agora traz 27 plugins. Foram adicionados `dsh-genui` 0.3.6, `dsh-hyperframes` 0.15.0 e `dsh-skill-harbor` 0.9.101; removido `@michengai/dsh-skills-manager`; e atualizados os plugins de quadro de tarefas, agentes especialistas, habilidades de engenharia, gerenciamento de configuração, contexto, conector MCP e memória em camadas. A página de plugins incluídos os instala ali mesmo, com progresso real e descrições localizadas por plugin. Pular não instala nada e vai direto para Recuperação; a dica abaixo orienta quem prefere escolher por conta própria a clicar em Pular e depois usar o mercado de plugins.
- Conclusão e configurações da área de trabalho: ao concluir ou pular o assistente, aparece a nova tela “Configuração da área de trabalho concluída”. Ela mantém os atalhos para visitar a NONEAD, começar a explorar e obter a chave de API da DeepSeek e adiciona abaixo um carrossel com duas abas: Fluxo de colaboração e Dicas de uso. O fluxo avança a cada 8 segundos e as dicas a cada 10; passar o mouse pausa, as abas e pausar/continuar são manuais, e no modo de movimento reduzido a reprodução automática e as animações são desativadas. As configurações da área de trabalho usam cartões arredondados e controles mais consistentes e corrigem a transição duplicada ao trocar de idioma.
- Instaladores e documentação: os instaladores para Windows x64 e ARM64 foram recompilados como 3.0.7 com DSH `0.3.0-rc.4`. O idioma do instalador continua sendo aplicado à interface da área de trabalho. Ao iniciar, caches antigos do frontend são limpos e respostas em cache são bloqueadas para que uma atualização não mantenha a interface anterior. READMEs, manuais do usuário, guia do usuário e notas de versão nos nove idiomas foram atualizados.

## 3.0.5 — 2026-12-18

Uma versão de acompanhamento do kernel: o desktop e os componentes incluídos passam para o rc.4:

- Runtime: o DSH sobe para `0.3.0-rc.4` (upstream `22a53e17f6b4c38096bfa655da76c46f2f9887b3`) com 444 pacotes no runtime incluído; todas as dependências `@deepseek-ai/dsh*` dos dois espaços de trabalho, o `upstream-reference.json` e as resolutions da raiz seguem essa versão.
- Patches: os 26 patches de desktop são rebaseados sobre `@0.3.0-rc.4` e validados na aplicação direta.
- Plugins incluídos: cinco plugins pré-instalados são atualizados para a versão mais recente (`dsh-client-auto-continue` 0.24.1, `linxin666-dsh-client-ui-task-board` 0.4.31, `michengai-dsh-agency-agents` 1.6.0, `michengai-dsh-archive-manager` 1.10.3, `michengai-dsh-code-review` 1.0.23); os 25 plugins de `plugin/` passam na validação de compatibilidade com o rc.4.
- Agents Anywhere: a ponte é reconstruída para os peers do rc.4 como `2.2.0-desktop.caa12e7a2c181.rc8cd0f3c`; o desktop estável inclui a mesma ponte.
- Instaladores: os instaladores NSIS x64/arm64 estáveis são reconstruídos; o instalador/desinstalador continua fechando os processos do desktop em execução, mantém a interface e as mensagens em oito idiomas, preserva o diretório de instalação existente e o logo.

## 3.0.3 — 2026-12-17

Uma versão de acompanhamento do kernel que leva o shell de desktop e os componentes incluídos ao rc.3:

- Runtime: o DSH sobe para `0.3.0-rc.3` (upstream `181d6850adc0aee018af2e4d66def7f42f23e3be`) com 444 pacotes no runtime incluído; todas as dependências `@deepseek-ai/dsh*` dos dois espaços de trabalho, o `upstream-reference.json` e as resolutions da raiz seguem essa versão.
- Cadeia de ferramentas: `@deepseek-ai/cordis` sobe para 4.2.1 e `@deepseek-ai/schemastery` para 3.20.1, enquanto a família de plugins cordis (`-loader`, `-include`, `-group`, `-timer`) sobe para 1.2.1 / 1.3.1; seus tarballs continuam vindo de `vendor/cordis/` com verificação de integridade por pacote.
- Patches: os 26 patches de desktop são rebaseados em `@0.3.0-rc.3` e validados na aplicação direta; 25 são reproduzidos pelo script e 1 é portado à mão sobre os novos artefatos (o argumento `renderComponents` do gerenciador de plugins e as novas declarações de slots do rc.3).
- Market empacotado: o `dshmarket` sobe para 1.88.3; o patch de desktop continua aplicável e passa na validação.
- Plugins incluídos: os 25 plugins pré-instalados de `plugin/` (incluindo o plugin de simulação URSim) são atualizados para a versão mais recente e validados com `0.3.0-rc.3`.
- Padrões do assistente: ao concluir o primeiro assistente de configuração, o layout da barra lateral é definido como Ícones (Configurações → Custo → Exibição) e 13 plugins experimentais são ativados por padrão: entrada de voz, índice de plugins personalizado, revisão automática de autorizações, solicitações de alteração e worktrees, conectores, ferramentas de desenvolvedor, linha do tempo, terminal persistente, tradução da cadeia de pensamento, títulos atualizados com a conversa, habilidade de selo DSH, visualização do Office somente leitura e retomada automática de sessões.
- Assistente de configuração: a página "Plugins pré-instalados" retorna entre o Computer Use e a recuperação (seis etapas). Ela instala todos os plugins incluídos diretamente nessa página com progresso e apresentações localizadas por plugin; Pular avança para a recuperação sem instalar. O título do mercado de plugins foi atualizado. O botão secundário da página de conclusão da conta agora diz “Começar a explorar”.
- Agents Anywhere: a ponte é reconstruída para os peers do rc.3 como `2.2.0-desktop.caa12e7a2c181.r943e2da9`; o desktop estável inclui a mesma ponte; a janela de controle remoto remove os botões "Entrar no grupo beta" e "Estrela no GitHub" e recebe visual renovado.
- Agents Anywhere (continuação): o desktop também inclui o pacote opcional `@agents-anywhere/dsh-agent-bridge` 1.2.1; perfis da ponte antiga recebem automaticamente a nova ponte ao carregar; ao concluir o assistente inicial, os padrões que habilitam `dshmarket` e `ui-cua` são gravados silenciosamente.
- Correções: corrige a página de plugins em branco e adiciona uma verificação de regressão de aliases do cliente; corrige a configuração do assistente Computer Use que não era extraída no instalador; os pacotes excluem binários de plataforma do Claude Agent SDK e declaram as dependências peer do SDK do MCP.
- Computer Use: o CUA agora vem inteiramente no kernel rc.3 (adicionado pelo `cua.patch.yml` do web-app). O desktop não injeta mais `@deepseek-ai/dsh-cua-bundle` nem armazena `computerUseEnabled`, e limpa as entradas antigas do perfil ao carregar; a página Computer Use do assistente é apenas informativa, sem interruptor.
- Loja de plugins e assistente inicial: o seletor de loja do desktop é removido; a página da loja no assistente apenas apresenta o `dshmarket` e não oferece botões de ativar/pular; "Acessar a NONEAD" abre a página `open-source[_xx].html` correspondente nos 8 idiomas da interface; todos os textos do assistente são traduzidos em 8 idiomas.
- Configurações do desktop: o título passa a "Configurações do Nonead DSH Desktop" e o interruptor de controle remoto vai para a página de configurações do desktop.
- Instalador: fecha instâncias em execução pelo nome do processo (a detecção de 32 bits agora enxerga processos Electron de 64 bits), corrige o ramo do desinstalador que pulava o fechamento por se chamar `Un.exe` e remove o filtro `%USERNAME%` não expandido do fallback `taskkill`; as 4 chaves de "não foi possível fechar o aplicativo" vêm nos 8 idiomas (chave sem prefixo cai para o inglês); a seleção de idioma usa os IDs de idioma principal do Windows, é herdada pela instância interna do UAC e pelo desinstalador, e só pergunta quando não é possível resolver (instalação/desinstalação silenciosa cai para o inglês).

## 3.0.2 — 2026-12-14

Uma versão de acompanhamento do kernel principal; o shell de desktop e os componentes empacotados passam para rc.1:

- Runtime: o DSH sobe para `0.3.0-rc.1` (upstream `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`) com 445 pacotes no runtime incluído; todas as dependências `@deepseek-ai/dsh*` dos dois espaços de trabalho, o `upstream-reference.json` e as resolutions da raiz seguem essa versão.
- Toolchain: `@deepseek-ai/cordis` vai para 4.2.0 e `@deepseek-ai/schemastery` para 3.20.0, enquanto a família de plugins cordis (`-loader`, `-include`, `-group`, `-timer`) se firma nas versões estáveis 1.2.0 / 1.3.0; os tarballs vêm de `vendor/cordis/` com verificação de integridade por pacote, então os seletores alpha desaparecem.
- Patches: os 25 patches de desktop são rebaseados em `@0.3.0-rc.1` e validados na aplicação direta; 23 são reproduzidos pelo script e 2 são portados à mão sobre os novos artefatos (as regras de barra de rolagem sempre visível de tabelas largas e a religação do chunk do inspector).
- Market empacotado: o `dshmarket` sobe para 1.88.1 e seu patch restaura o ponto de chamada que entrega a versão de market fornecida pelo host à verificação de atualizações, de modo que perfis vazios e perfis sem market continuam vendo atualizações.
- Agents Anywhere: a ponte é reconstruída para os peers do rc.1 como `2.2.0-desktop.caa12e7a2c181.r0c34cb43`.
- Computer Use: o desktop deixa de embarcar o próprio driver CUA e passa a alternar o bundle do kernel (`@deepseek-ai/dsh-cua-bundle`, que escolhe `dsh-cua-windows` no Windows e `dsh-cua-macos` no macOS); o shell apenas adiciona ou remove essa entrada em `dsh.profile.bundles`, e o `cordis.patch.yml` do usuário nunca entra na decisão.

## 2.3.8 — 2026-12-06

Uma versão de acompanhamento do núcleo: o shell de desktop e os componentes incluídos passam ao novo núcleo.

- Tempo de execução: o DSH sobe para `0.2.3-alpha.4` e o pin upstream passa a `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`; o tempo de execução incluído passa a reunir 436 pacotes (16 novos, 0 retirados), e todas as dependências `@deepseek-ai/dsh*` dos dois workspaces de desktop, o `upstream-reference.json` e as resolutions da raiz seguem o novo pin.
- Compilação: os 25 patches de personalização do desktop são rebaseados em `@0.2.3-alpha.4` e cada um passa na verificação de aplicação direta sobre os artefatos oficiais; `sync-vendored-runtime --write` verificou os 436 pacotes nos canais stable e beta. Os slots de ocultação e de visão geral da lista de plugins e o botão «Escolher com o Windows» do seletor de pastas são reaplicados sobre os slots e a interface `labels` do novo núcleo.
- Toolchain: `@deepseek-ai/cordis` passa para 4.2.0-alpha.3, `@deepseek-ai/schemastery` para 3.20.0-alpha.3 e `@deepseek-ai/cordis-plugin-loader`/`-include`/`-group` para 1.2.0-alpha.3, alinhados aos intervalos declarados pelo kernel junto com `cosmokit` 1.10.0-alpha.3. Também somem as cópias duplicadas alpha.2 e alpha.3 do mesmo pacote em `node_modules`, que geravam dois tipos `Context` e faziam a verificação de tipos falhar antes do empacotamento. Os tarballs da família cordis vêm de `vendor/cordis/` e cada download é verificado por integrity.
- Componentes incluídos: o `dshmarket` vai para 1.86.1 com o patch de desktop migrado para o novo contexto de manifesto (15 hunks em 4 arquivos) e o `market:check` aprovado; a ponte AA de controlo remoto a partir do telemóvel é reconstruída para os peers do alpha.4 como `2.2.0-desktop.caa12e7a2c181.r19879698`.
- Interface do núcleo: o conjunto incluído ganha `dsh-remote-config`, `dsh-session-store`, `dsh-session-data`, `dsh-session-data-persisted`, `dsh-session-auto-resume`, `dsh-tool-environment`, `dsh-fs-env`, `dsh-util-bwrap`, `dsh-util-file-operations`, `dsh-client-ui-react`, `dsh-client-ui-environment`, `dsh-client-ui-im-connector`, `dsh-im-connector`, `dsh-im-connector-lark`, `dsh-im-connector-qq`, `dsh-im-telegram-store`, 16 pacotes no total.
- Instalador: os instaladores NSIS de ficheiro único para Windows x64 e arm64 são reconstruídos com o novo tempo de execução; a interface em oito idiomas, o seguimento do idioma do Windows, o fecho dos programas em execução antes de instalar e desinstalar e a reutilização da pasta existente na atualização mantêm o comportamento anterior.
- Correção: os presets de agente falhavam com `agent-preset/invalid` em sessões novas após a instalação. O fechamento de execução trazia duas cópias idênticas byte a byte do mesmo pacote (`@deepseek-ai/dsh-agent-preset` elevado para `node_modules/@deepseek-ai/` e aninhado em `@deepseek-ai/dsh/node_modules/@deepseek-ai/`); o sistema de arquivos de skills do preset resolvia para a cópia dentro do arquivo, e a visão de arquivo responde `stat` com números simples, então a verificação rejeitava. O fechamento de empacotamento agora deduplica por digest de conteúdo (uma cópia aninhada idêntica à elevada reutiliza esta) e as visões de arquivo espelham caminhos internos nos arquivos físicos de `app.asar.unpacked`; a lista de arquivos empacotados cai de 47.487 para 36.905 entradas e o instalador diminui na mesma medida.

## 2.3.6 — 2026-11-30

Versão de acompanhamento do kernel que leva os shells de desktop e os componentes incluídos ao novo runtime:

- Runtime: DSH sobe para `0.2.3-alpha.3`, o pin upstream passa para `841f76d3c51966375ebed9b25512ebce4ac02079` e o runtime incluído é reempacotado em 420 pacotes (25 adicionados, 3 retirados); todas as dependências `@deepseek-ai/dsh*` dos dois workspaces ficam fixadas nessa versão.
- Build: os 24 patches do desktop são rebaseados linha a linha para `0.2.3-alpha.3` e passam na aplicação direta e na verificação reversa; os bundles do cliente continuam multilinha.
- Toolchain: `@deepseek-ai/cordis` 4.2.0-alpha.2, `@deepseek-ai/schemastery` 3.20.0-alpha.2 e `cosmokit` 1.10.0-alpha.2 seguem os intervalos peer declarados pelo kernel, e `dsh-community-fabric` adota o mesmo piso `>=24.22.3`.
- Componentes incluídos: `dshmarket` sobe para 1.85.1 com o patch migrado para o novo contexto de inventário (a verificação deixa de mudar de identidade quando o host preenche preferências de proxy ou região), e a ponte AA é reconstruída para os peers do alpha.3 como `2.2.0-desktop.caa12e7a2c181.ra5308528`.
- Superfície do kernel: os shells passam a incluir os novos pacotes de IM, ferramentas de documentos, leitura em voz alta e síntese de voz, ambientes SSH, texturas compartilhadas e registros de ferramentas nativas/PTC, removem `dsh-tool-executor-*` e `dsh-tool-office`, e o processo Host responde à nova solicitação IPC de textura compartilhada com erro explícito de indisponibilidade.
- Instaladores: os NSIS de arquivo único para Windows x64 e arm64 são reconstruídos, mantendo a interface em oito idiomas, o idioma de exibição do Windows, o fechamento do aplicativo em execução antes de instalar e desinstalar, e a reutilização do diretório existente.
- Correção: um arranque do Host de desktop que ultrapasse 60 s já não falha nem abre o Recovery só por isso. O vigilante passa a decidir por o processo ainda estar «a falar»: um arranque que continua a reportar progresso pode prosseguir (teto de 300 s) e aos 60 s é apenas registado como arranque lento (`host.start.slow`); depois dessa marca, só 90 s de silêncio total contam como bloqueio, enquanto um filho que termina ou reporta um erro continua a falhar de imediato.
- Correção: quando uma janela volta da suspensão ou de uma longa inatividade com apenas o quadro pintado, agora deteta a superfície de desenho inativa e repinta-a no local; só se a área do cliente continuar vazia é que recarrega uma vez, e um documento ainda em branco é reportado para o Recovery assumir.
- Correção: o observador de login da plataforma do Host de desktop trata um `attempt` ausente como vazio no novo kernel, por isso já não para com `TypeError` ao ler `phase`.
- **Assistente** A página de instalação de «Plugins incluídos» foi removida: o assistente volta a cinco etapas (Boas-vindas, Mercado de plugins, Controlo remoto, Computer Use, Recuperação) e, ao concluir, já não instala plugins a partir do instalador nem relata falhas parciais.
- **Instalador** O diretório `plugin/` e o seu mecanismo de pré-instalação (o manifesto lido pelo assistente, o progresso da instalação e os `extraResources` das três plataformas) foram removidos; o instalador já não transporta cópias de plugins — instale-os pelo mercado.
- **Manutenção** Os scripts `plugins:update`, `build-plugin-manifest`, `check-plugin-updates` e `plugin-pins` foram removidos, o `check:layout` já não valida um manifesto de plugins e os ficheiros `plugin/*.tgz` versionados saem do repositório.

- **Assistente** O assistente de configuração volta a usar um portal para o body e carrega a marca `data-desktop-onboarding-surface`, permanecendo visível enquanto `#root` está oculto; uma primeira instalação não mostra mais apenas uma janela escura vazia.
- **Primeiro quadro** A janela principal pinta o fundo `#0f1115` assim que é criada e mostra a página de inicialização da marca (NONEAD DEEPSEEK HARNESS + barra de progresso) durante o carregamento, nunca ficando em branco.
- **Reporte** O script de inicialização registra primeiro `error` / `unhandledrejection` e reporta ao processo principal pelo bridge de desktop antes de montar o app, abrindo o assistente de recuperação em vez de falhar em silêncio.
- **Diagnóstico** Prazo de inicialização de 120 s, amostras `boot-trace` por segundo e todo o console de inicialização vão para o log; um `#root` oculto sem assistente visível registra `onboarding-surface-hidden` e se autorrecupera uma vez.
- Correções: se os recursos da interface estiverem ausentes ou danificados, uma página de falha escura com a indicação de reinstalar é exibida em vez da página branca do sistema; no Windows 10 a composição por GPU é desativada e a janela continua a desenhar mesmo oculta, o que, junto com o primeiro quadro escuro, elimina o clarão branco na inicialização; o texto da tela de abertura segue o idioma da interface.

## 2.3.4 — 2026-11-26

Uma versão de acompanhamento do kernel que leva as shells de desktop e os componentes empacotados ao novo runtime:

- Runtime: DSH sobe para `0.2.3-alpha.2`, o pin upstream passa para `4b399c39a6d1479cd84ca591b4d7c88e24d38a96` e o runtime empacotado é reempacotado com 398 pacotes; todas as dependências `@deepseek-ai/dsh*` dos dois workspaces de desktop ficam fixadas nessa versão.
- Build: os bundles de cliente voltam a ficar em várias linhas (a minificação de espaços do upstream é desativada), então os 24 patches de desktop podem ser rebaseados linha a linha sobre `@0.2.3-alpha.2` e passam tanto na aplicação direta quanto na verificação reversa.
- Ferramental: o requisito de Node.js sobe para `>=24.22.3` (o piso declarado pelo kernel), e `@deepseek-ai/cordis` 4.2.0-alpha.1 / `@deepseek-ai/schemastery` 3.20.0-alpha.1 são alinhados às faixas de peers que o kernel declara.
- Componentes empacotados: `dshmarket` sobe para 1.84.1 (o patch de desktop é reaplicado sem conflitos) e a ponte AA de controle remoto por celular é reconstruída para os peers do alpha.2 como `r7d47d227`.
- Instaladores: os instaladores NSIS de arquivo único para Windows x64 e arm64 são reconstruídos no novo runtime, mantendo o comportamento do 2.3.2 em idiomas do instalador, fechamento do aplicativo em execução e reutilização do diretório de instalação existente na atualização.

## 2.3.2 — 2026-11-24

Uma versão com uma atualização profunda do runtime:

- Runtime: o DSH sobe para `0.2.3-alpha.1`, o pin do upstream passa para `d98f5d68519215da48f3002da2cb9c9d2068d81d` e o runtime empacotado é reconstruído com 398 pacotes. Todas as dependências `@deepseek-ai/dsh*` dos dois workspaces de desktop ficam fixadas nessa versão, e a família cordis acompanha a linha `next` do upstream (`@deepseek-ai/cordis` 4.2.0-alpha.1, loader/group/include 1.2.0-alpha.1, timer 1.3.0-alpha.1).
- Personalização do desktop: os 24 patches de artefatos são rebaseados para `@0.2.3-alpha.1` e verificados um a um. Um novo patch de `dsh-host-authentication-token` expõe ao shell o token de inicialização do processo; o ponto de patch de `dsh-host-open-in-app` já foi corrigido no upstream, então esse patch deixa de existir.
- Shell do desktop: passa a usar a entrega de credenciais por IPC do novo kernel — o Host anuncia primeiro `starting` com a identidade de execução, o processo pai entrega o segredo da sessão por IPC, e os links de navegador continuam vindo da URL com token derivada de `webserver/entry-url`. A autorização HTTP usa agora as políticas de rota declaradas pelo kernel, enquanto o portão de navegador do desktop mantém o texto 403.
- Mercado empacotado: `dshmarket` vai de 1.73.21 para 1.80.1, com o patch de desktop rebaseado no novo artefato; o mercado empacotado registra sua página de ajustes via `settings.section`.
- Compatibilidade: a ponte AA empacotada é reconstruída contra os peers de `0.2.3-alpha.1` a partir do mesmo commit do upstream (`2.2.0-desktop.caa12e7a2c181.r46c6025b`), e os shells passam a incluir os pacotes de kernel recém-divididos (`dsh-deepseek-auth`, `dsh-client-config`, `dsh-client-script-realm`, `dsh-cua-mcp`, `dsh-timeline`, `dsh-computer-use`, `dsh-tool-executor-ptc`, `dsh-host-authentication-desktop`).
- Portões: typecheck, as duas suítes (94 arquivos / 758 casos no desktop, 173 arquivos / 1881 casos no beta), os builds, `verify:host`, `verify:desktop-runtime`, `verify:frontend`, `verify:safe-cleanup` e `check:vendored-runtime` passam.
- Instalador do Windows: o instalador NSIS ganhou uma interface em 8 idiomas que acompanha o idioma de exibição do Windows (chinês simplificado, inglês, japonês, espanhol, francês, alemão, russo e português do Brasil) e só mostra o seletor quando não consegue determiná-lo. Tanto a instalação quanto a desinstalação fecham antes o aplicativo em execução, e os avisos de "não foi possível fechar" passam a ser traduzidos em vez dos diálogos fixos em chinês. A atualização mantém o diretório já instalado, a primeira instalação continua em `C:\Program Files\Nonead DSH Desktop` e o ícone do instalador é derivado de `app-icon.png`.
- Versão: o produto vai de 2.2.15 para **2.3.2** (os dois workspaces de desktop avançam juntos).

## 2.2.15 — 2026-11-19

Uma versão focada no acompanhamento do runtime e das dependências embarcadas:

- Runtime: o DSH sobe para `0.2.2-rc.5`, o pin do upstream passa para `9c2670d3bce5275e0d1610272958121af87787bb`, e o runtime embarcado é reempacotado com 375 pacotes. Todas as dependências `@deepseek-ai/dsh*` dos dois workspaces de desktop ficam fixadas nessa versão.
- Personalização de desktop: os 24 patches de artefatos de build são rebaseados para `@0.2.2-rc.5`. O rc.5 não alterou os pontos patchados, então cada patch foi reverificado contra os novos artefatos e regenerado diretamente; as tipagens de `dsh-client-ui-workspace` continuam carregando apenas a linha inserida do contrato de toast.
- Mercado embarcado: o `dshmarket` passa de 1.73.19 para 1.73.21. O 1.73.21 concentra a checagem de atualizações em `createUpdateNotificationMonitor`, então a injeção de `hostProvidedNpmVersions` do patch de desktop passa para a única chamada a `checkUpdates` do monitor, e a chave de cache incorpora as versões injetadas.
- Compatibilidade: a ponte AA embarcada é reconstruída a partir do commit upstream v2.2.0 `aa12e7a` com peers `0.2.2-rc.5` (`2.2.0-desktop.caa12e7a2c181.r97f2390e`); o patch do connector se aplica aos novos artefatos sem alterações.
- Portões: typecheck, as duas suítes de testes (94 arquivos / 747 casos), o build, `check:layout` e `check:ci` passam.
- Versão: produto 2.2.13 → **2.2.15** (ambos os workspaces de desktop sincronizados).

## 2.2.13 — 2026-11-14

Uma versão focada em acompanhar o núcleo e o empacotamento:

- Runtime: o DSH sobe para `0.2.2-rc.3`, o pin do upstream passa para `38a6a5c965aa99ab525161efb7cc5cf1fe62fced`, e o runtime embarcado foi reempacotado com 375 pacotes. O pacote opcional `@deepseek-ai/dsh-deepseek-chat-import`, adicionado upstream, agora é declarado com a versão exata no manifesto de instalação.
- Personalização de desktop: os 24 patches de artefatos de build foram rebaseados para `@0.2.2-rc.3`. O upstream alterou apenas metadados de empacotamento próximos aos pontos patchados: o asset de entrada do `dsh-web-frontend` foi renomeado pelo build (`index-ghOpC9uV.js` → `index-Ciz7DZxv.js`) e as tipagens do `dsh-client-ui-workspace` ganharam uma linha inserida para o novo contrato de toast.
- Empacotamento Linux: os builds de arquitetura dupla AppImage / deb / rpm foram restaurados e os binários nativos do roteador `meshcall` ficam fora do `app.asar`, então a auditoria afterPack não falha mais com "native code is packed".
- Mercado embarcado: `dshmarket` sobe de 1.73.17 para 1.73.19; o patch de autoatualização se aplica sem alterações.
- Empacotamento do Windows: a verificação de fuses não deduz mais a CPU do diretório `win-arm64-unpacked`. A versão do Windows traz apenas a runtime x64, então deduzir pelo nome do diretório obrigava o instalador arm64 a declarar uma runtime arm64 inexistente; o instalador arm64 volta a passar na verificação completa.
- Compatibilidade: a ponte AA embarcada é reconstruída a partir do commit upstream v2.2.0 `aa12e7a` (licença alterada para Apache-2.0 no upstream) com peers `0.2.2-rc.3`; o `upstream-reference.json` mantém 35 entradas após a verificação.
- Versão: produto 2.2.11 → **2.2.13** (ambos os workspaces de desktop em sincronia).
## 2.2.11 — 2026-11-12

Uma versão centrada em acompanhar o runtime:

- Runtime: o DSH sobe para `0.2.2-rc.2`, o pin do upstream passa para `ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c` e o runtime incluído é reempacotado a partir do código novo (374 pacotes). `scripts/disable-client-minify.mjs` desliga o minificador de espaços adicionado pelo upstream, para que a saída continue em várias linhas e os patches de desktop permaneçam aplicáveis linha a linha.
- Personalização do desktop: os 24 patches de artefatos são rebaseados para `@0.2.2-rc.2`. O upstream dividiu o CLI em um launcher e um arquivo de implementação com hash, incorporou o Agent Team à composição central (`dsh-agent-team` e `dsh-client-ui-agent-team`; `dsh-experimental-agent-team-profile` foi aposentado) e removeu `plugins.bundle.hidden` do contrato de slots; patches, tipos e verificações de `verify:host` foram reescritos para a nova estrutura.
- Mercado incluído: `dshmarket` sobe de 1.73.10 para 1.73.17, com o patch de autoatualização rebaseado sobre o novo canal `releaseSources`; o mercado fixa `zod` em 4.6.6 para alinhar aos tipos do kernel.
- Compatibilidade: a ponte AA incluída (`@agents-anywhere/dsh-bridge-next`) é reconstruída a partir do commit upstream `e8f0cb9` com peers `0.2.2-rc.2`, então não precisa mais de isenção de versão; a isenção de versão exata em `compatibility.json` fica apenas como fallback para pontes antigas. A configuração do `dsh-skill-office` fica restrita a `assetRoot` e `pythonEnvironment`.
- Portões: `verify:closure` passa a declarar 3 peers próprios ausentes (controlador de terminal, Office Kit e cache de projeção de sessão); `upstream-reference.json` mantém 35 entradas e descarta 4 arquivos removidos no upstream.
- Versão: produto 2.2.8 → **2.2.11** (ambos os workspaces de desktop em sincronia).

## 2.2.8 — 2026-11-04

Uma publicação focada em acompanhar o runtime, sem mudança visível para o usuário:

- Runtime: DSH sobe para `0.2.2-rc.1`, o pin upstream passa para `66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db` e o runtime incluído é reempacotado a partir do novo código (373 pacotes); os 39 hashes de arquivos copiados em `upstream-reference.json` foram revalidados e não mudaram.
- Mercado incluído: `dshmarket` sobe de 1.73.9 para 1.73.10, com o patch de autoatualização do desktop rebaseado na nova estrutura do código.
- Personalização do desktop: os 24 patches de artefatos foram renomeados para `@0.2.2-rc.1` e reaplicados; seu código é idêntico ao de 2.2.7 porque esta mudança upstream apenas eleva os números de versão e não altera o restante da compilação.
- Versão: produto 2.2.7 → **2.2.8** (ambos os workspaces de desktop em conjunto).

## 2.2.7 — 2026-11-03

Uma versão centrada em acompanhar o runtime upstream:

- Runtime: DSH sobe para `0.2.2-alpha.3`, o pin upstream passa para `05b1cae8db6e674c5685101494d4eec24652424a` e o runtime incluído é reempacotado a partir do novo código (373 pacotes); os 39 hashes de arquivos copiados em `upstream-reference.json` foram revalidados e não mudaram.
- Mercado incluído: `dshmarket` sobe de 1.73.1 para 1.73.9.
- Personalização do desktop: os 24 patches de artefatos foram regenerados para `0.2.2-alpha.3`; a linha de título da conversa, o ícone de desktop das configurações e o wordmark de inicialização (`NONEAD DEEPSEEK`) foram reescritos conforme a nova estrutura do código.
- Versão: produto 2.2.6 → **2.2.7** (ambos os workspaces de desktop em conjunto).

## 2.2.6 — 2026-11-02

Versão de manutenção focada em estabilidade e no rigor das validações; o conjunto de recursos não muda.

- Execução prolongada: as evidências de ciclo de vida validavam `monotonicMs` com limite de 24 horas, então um desktop aberto por mais de um dia parava de gravar todos os eventos (inclusive a saída do host); agora usa o limite de atividade do host e mantém o limite apenas para a duração de uma inicialização.
- Iniciador: a detecção do ponto de entrada é normalizada com `realpath` e uma alternativa sem distinção de maiúsculas no Windows, então `dsh-plugin-desktop-beta` não encerra mais em silêncio a partir de um bin global do npm/pnpm.
- Liberação de recursos: uma saída não confirmada do host não omite mais a liberação das ligações nativas e do listener RPC, e uma falha de inicialização mantém a causa original.
- Segurança: o mascaramento de logs e diagnósticos cobre credenciais base64 e JWT; a leitura de arquivos privados abre o inode validado (TOCTOU), e a validação de aninhamento do diretório de dados não é mais contornada por um filho `..cache`.
- Segurança de dados: o bloqueio de operações de dados verifica o inode do registro e trata um registro desaparecido como o erro `busy` existente; a redefinição de fábrica recria o diretório de dados vazio antes de limpar preferências externas.
- Verificação de atualizações: respostas diferentes de 200 liberam o body em vez de deixar a conexão para o coletor de lixo.
- Configurações: o diálogo de confirmação da LAN ganha foco inicial, tratamento de Escape, ciclo de Tab e restauração de foco.
- Mercado: o máximo de página do provider é alinhado ao esquema publicado (200), e uma fonte válida com `defaultLimit: 150` deixa de ficar permanentemente inutilizável.
- Validações: nova verificação de pins de versão (commit, repositório e os 39 hashes de arquivos upstream contra os bytes reais), paridade de versão em oito idiomas e consistência de avisos de terceiros (`verify:notices:check` em check/CI e nas cinco entradas de empacotamento); os avisos são regenerados (DSH `0.2.1-rc.2` → `0.2.2-alpha.2`, mercado 1.73.1) e a licença Blue Oak é aceita.
- Versão: o produto passa de 2.2.3 para **2.2.6** nos dois espaços de trabalho.

## 2.2.3 — 2026-10-29

O shell do desktop foi localizado em oito idiomas (chinês simplificado, inglês, japonês, espanhol, francês, alemão, russo e português do Brasil):

- Textos do shell: foram adicionados dicionários em espanhol, francês, alemão, russo e português do Brasil, com 209 entradas cada, ao lado dos idiomas existentes; os diálogos nativos, o painel de permissões, o Computer Use, a página de Configurações, os controles de plugins e o rótulo do modo terminal resolvem todos por `desktopText`, e os menus nativos e o idioma da interface armazenado seguem o mesmo conjunto de oito idiomas.
- Página de Configurações: dicionários de configurações em seis idiomas (125 entradas cada) cobrem as seções de mercado de plugins, controle remoto, janela, navegador e rede local, e notificações, em vez de recorrer ao inglês.
- Textos com interpolação: onze diálogos (remoção e troca de Perfil, ativação/desativação/desinstalação de plugins, diretório de dados e estado da atualização) agora consultam modelos `{name}` e substituem o valor, então não recorrem mais ao inglês em seis idiomas.
- Processo de renderização: os textos de retorno da recuperação saíram do módulo que importa módulos nativos do Node, então a build native-ui não reporta mais avisos de externalização de `node:fs`/`node:path`/`node:crypto`.
- Limite: o assistente de recuperação e o seletor de Perfil ficam no workspace compartilhado `dsh-plugin-desktop-beta` e continuam apenas em chinês e inglês.
- Versão: o produto passa de 2.2.2 para **2.2.3** nos dois workspaces de desktop.
- Documentação: o README e o CHANGELOG agora também são publicados em japonês, espanhol, francês, alemão, russo e português do Brasil; o gate bilíngue agora aceita registros multilíngues (pelo menos dois documentos por registro).


## 2.2.2 — 2026-10-28

O runtime passa para o DSH `0.2.2-alpha.2` e o mercado para 1.73.1:

- Atualização do runtime: o canal beta salta de dsh `0.2.1-rc.3` para **`0.2.2-alpha.2`** (pin do submódulo `1f81c047` → `f3803c96`, commit upstream “release(dsh): 0.2.2-alpha.2”) — o runtime é reempacotado e vendorizado novamente (370 pacotes, contra 344), e todos os 24 patches de versão são reaplicados. Sete pacotes precisaram de nova ancoragem semântica porque a saída empacotada mudou: os nomes dos arquivos de bundle em `dsh`, `dsh-sandbox-windows-acl` e `dsh-web-frontend` trazem novos hashes; o `dsh-client-ui-plugin-manager` foi refatorado upstream para derivar `available` de `listed`, mas nunca o define (este patch restaura os slots do desktop e fornece essa definição); o `dsh-client-ui-settings-account` moveu o ícone de voltar do onboarding para uma variável de módulo; o `dsh-client-ui-directory-picker-browse` cresceu para nove dicionários de idioma; o `dsh-client-ui-primitives` mudou as tabelas largas para uma barra de rolagem visível apenas ao passar o mouse, e este patch a transforma de volta em uma barra fina sempre visível. O snapshot e os patches do runtime rc.3 permanecem como histórico.
- Superfície de dependências: `@deepseek-ai/cordis` passa para 4.0.6-alpha.1, `schemastery` para 3.18.6-alpha.1 e três pacotes de plugin do cordis sobem um alpha menor cada, caso contrário as verificações de peer do upstream 0.2.2-alpha.2 falham; o `nonead-dsh-desktop` é alinhado ao canal beta manualmente porque pertence à linha stable e está fora da lista de workspaces sincronizados automaticamente.
- Mercado: `dshmarket` 1.70.1 → **1.73.1**, com o patch do desktop (entrada de autoatualização, versões fornecidas pelo host, diff de linha de base do teste) reaplicado sobre 1.73.1; o upstream mudou o cache de atualização para a semântica `recheckAt`, então o trecho de `checkUpdates` é reescrito conforme o novo formato.
- Bridge do Agents Anywhere: reconstruído para as novas faixas de peer (artefato `rd9c47cbc`, pin inalterado em `39b82d4`), patch do connector intacto.
- Versão: o produto passa de 2.1.18 para **2.2.2** nos dois workspaces de desktop.

## 2.1.18 — 2026-10-24

Atualização do runtime upstream, uma build do Agents Anywhere a partir do código-fonte e uma build experimental para Windows ARM64 (inclui o lote de correções da auditoria da 2.1.17):

- Atualização do runtime upstream: o canal beta passou de dsh `0.2.1-rc.2` para **`0.2.1-rc.3`** (pin do submódulo `687f282e` → `1f81c047`): 24 patches versionados foram reaplicados sobre o rc.3, `vendor/dsh-runtime/0.2.1-rc.3/` foi vendorizado novamente (344 pacotes), e os manifestos raiz, os dois workspaces de desktop e as faixas de peer da bridge do Agents Anywhere acompanham; o snapshot e os patches do runtime rc.2 substituídos não são mais rastreados.
- Bridge do Agents Anywhere: agora **compilada a partir do código-fonte** (`39b82d4`, antes um artefato reutilizado) com o patch do connector reaplicado sobre o novo artefato — o relatório de saúde não bloqueia mais a publicação de notificações, a reescrita de IPv6 puro em `NO_PROXY` e o relatório de runtime pronto são mantidos, e a mudança do answer-provider substituída pela refatoração `interactionPeer(connection)` do upstream é descartada; os arquivos Python do artefato são normalizados para LF para que o patch se aplique de forma reproduzível.
- Windows ARM64 (experimental): um novo caminho de build `DSH_PACKAGE_ARCH=arm64` entrega um processo principal arm64 nativo, enquanto os runtimes Python / Node / Office embarcados reutilizam o payload x64 sob emulação do Windows; o empacotamento entre arquiteturas pula os smokes que só podem rodar no host, a build x64 e suas verificações não são afetadas, e este artefato ainda não está ligado aos links de download nem ao canal de atualização.
- Cartão de atualização em Configurações: a mensagem de falha do serviço agora diz “As atualizações do Nonead-DSH-Desktop estão temporariamente indisponíveis. Tente novamente mais tarde.”, em vez de citar o produto Next descontinuado; a barra de progresso do download foi movida entre o rótulo “Baixando atualização x%” e as notas da versão.

## 2.1.17 — 2026-10-24

Lote de correções da auditoria (26 correções, detalhadas abaixo):

- Assistente de recuperação: quando a exportação automática de diagnóstico e uma ação do usuário atualizavam o mesmo documento em paralelo, a primeira navegação falhava com `ERR_ABORTED`; no caminho sem ação do usuário, essa falha podia ser escalada pelo fail-loud para o encerramento completo do aplicativo. As atualizações agora são serializadas, uma navegação abortada pela destruição da janela é tratada como fim normal, e as falhas do caminho de ação são registradas apenas como diagnóstico.
- Leitura de checkpoints e degradação: os arquivos de manifesto e de backup são abertos e depois revalidados pelo inode (`O_NOFOLLOW` + `fstat`), então um caminho trocado entre `lstat` e a leitura não é mais confiável; um slot danificado não faz mais a lista inteira de snapshots falhar — ele é marcado como ilegível, permanece visível mas não restaurável na página de recuperação, e a rotação o reutiliza como próximo alvo de sobrescrita.
- Gravação de configurações: `settings.yaml` e o `pnpm-workspace.yaml` de um Perfil são publicados por meio de um arquivo temporário mais rename, então uma gravação interrompida deixa o conteúdo antigo ou o novo, em vez de meio YAML que perde todas as configurações na próxima inicialização.
- Atualizações: os corpos de resposta são liberados nos caminhos de limite de tamanho e de falha de decodificação; o macOS arma a transferência da instalação antes de o estágio nativo começar, então sair não apaga mais o pacote que o feed local ainda está servindo; escolher Sair em uma janela de recuperação aberta pelo usuário não é mais reportado como falha de inicialização (código de sucesso), enquanto falhas de inicialização continuam com código diferente de zero.
- Armazenamentos de plugins e de estado: as leituras de estado de plugin revalidam o inode; a recuperação de bloqueios de dados obsoletos tolera um `ENOENT` concorrente; a proteção contra estado danificado agora verifica o arquivo que ela realmente protege; as árvores de preparação do runtime deixadas por um crash são varridas antes da próxima publicação.
- Shell stable: o diálogo de resultado da verificação de atualização iniciada pela bandeja pertence à janela principal, então não pode mais ficar encoberto e perder a resposta; o interruptor do Computer Use trata `cancelled` como `failed`; o encerramento do guest do navegador tem limite (força após 1,5 s, depois 0,5 s de carência), o lease é liberado primeiro, e `browserRelease` não trava mais para sempre.
- Mercado da comunidade e skin: uma requisição de paginação interrompida não deixa mais o “carregar mais” preso em loading; a sobreposição do mercado devolve o foco ao fechar; o estilo injetado declara `data-plugin`, então um plugin carregado depois não pode mais reivindicá-lo e apagá-lo ao ser descarregado; a gramática de nomes de pacote corresponde à do Host.
- Gates e CI: o `upstream-command-windows` instala as dependências antes de `check:layout`; a classificação de mudanças desativa a detecção de renomeação, para que um arquivo de código-fonte renomeado para um caminho de documentação não pule os gates do produto; o teste de compatibilidade do inspector agora se ancora na raiz do repositório.
- Empacotamento: o `verify:safe-cleanup` do shell stable agora aponta o `TEMP` do processo filho do Electron para um diretório gravável do workspace (o Electron 44 neste host é recusado ao criar diretório em `%TEMP%`), então a pré-verificação não aborta mais antes de o instalador ser produzido.

## 2.1.16 — 2026-10-22

Reforço de segurança e correções de gates (o resultado de uma auditoria completa):

- A CI agora executa a classificação de mudanças e os gates de documentação/mercado a partir do **lado base do pull request**, então o código em revisão não pode mais enfraquecer seu próprio classificador para pular todos os gates do produto.
- Fuses do Electron reforçados: ambos os shells fecham a superfície de injeção de `NODE_OPTIONS` / `--inspect`; o shell stable (`asar: true`) agora carrega apenas de `app.asar`, enquanto o canal Beta mantém esse bit desligado porque distribui um diretório físico (`asar: false`). `runAsNode` precisa continuar ligado — no Windows, o Host, a CLI e os shims do pnpm iniciam o binário do Electron com `ELECTRON_RUN_AS_NODE`. Os dois scripts `verify-fuses` agora derivam o valor esperado do layout real e verificam o conjunto inteiro, então afrouxá-lo falha; o Stable antes chamava `verifyElectronExecutableFuses(path, undefined, false)`, que nunca verificava o bit do arquivo de forma alguma.
- A credencial do processo de renderização não viaja mais no ambiente do processo filho do Host; ela é injetada uma vez por um pipe privado na inicialização, então processos do mesmo usuário não podem lê-la do ambiente do processo ou de um dump de crash e se passar pelo renderer.
- O gate de acesso web agora **falha fechado** quando a credencial está ausente (antes falhava aberto); requisições de classe navegador não são mais permitidas silenciosamente.
- Deep links `dsh-desktop://` são despachados por uma lista de permissões de ações; ações desconhecidas são descartadas com uma única linha de log.
- A máscara de segredos para diagnósticos e logs agora cobre formatos base64url, então a credencial do processo de renderização não pode mais ser exportada.
- A rota do seletor de diretório compartilha a verificação de mesma origem por loopback usada pela rota de configurações, em vez de confiar em um `Origin` fornecido pelo cliente.

Empacotamento e lançamento:

- O contrato `asarUnpack` do shell stable foi comprovado novamente contra o app-builder-lib 26.15.7: as correspondências são resolvidas contra o **caminho do projeto de empacotamento**, então os três padrões precisam manter o prefixo `.desktop-build/payload/` de `files[].from` para corresponder (`scripts/node-bin`, `assets` e `build` de fato são desempacotados ao lado de `app.asar`). Os padrões permanecem como estão; um novo teste deriva o prefixo esperado de `files[].from` e o verifica, falhando se um dos lados se desviar — esse acoplamento não tinha nenhuma verificação antes.
- A CI ganhou cobertura de empacotamento do shell Stable, e o `verify-layout` agora impõe paridade de versão: a `version` dos dois workspaces precisa corresponder ao título mais recente do `CHANGELOG`.
- A CI não reescreve mais `dsh-plugin-desktop-beta/package.json` no lugar para pular o smoke do AA; um script `check:ci` explícito substitui essa mutação, então a CI e a execução local coincidem.

Higiene do repositório e cadeia de suprimentos:

- Todas as Actions de terceiros usadas pela CI estão fixadas em um SHA de commit (`actions/checkout`, `actions/setup-node`, `actions/cache`), com a tag mantida apenas como comentário final para legibilidade, então uma tag upstream movida não pode mudar silenciosamente o que os gates executam.
- O classificador de mudanças não trata mais todo arquivo em `docs/` como documentação: extensões que não são de documentação dentro de `docs/` (`.js`/`.mjs`/`.json`/`.ts` e afins) agora acionam os gates do produto, com isenção apenas para formatos reais de documentação e `docs/schemas/*.schema.json`.
- Seis arquivos tgz históricos sem referência (~1,7 MB) foram removidos de `vendor/agents-anywhere/`, mantendo apenas o fixado; o README desse diretório não ensina mais o caminho `DSH_AA_SOURCE_REF=pinned` removido e agora fixa por meio de `provenance.pinnedCommit`.
- Os arquivos `nonead-dsh-desktop/README.md` e `README.zh.md` não codificam mais a versão do produto (diziam `2.1.3`); eles apontam para a `version` do `package.json` e para a entrada mais recente do `CHANGELOG` raiz.
- A documentação agora declara que o AppImage e o deb de Linux x64 são construídos apenas pelo canal Beta e que o canal stable entrega um diretório executável no Linux; a primeira verificação real dos fuses e do `onlyLoadAppFromAsar` é o job `desktop-windows-stable` da CI (`package:dir:stable`), já que localmente apenas testes unitários os cobrem.

### Complemento de 2026-10-23 (mesmo número de versão, incluído nas builds seguintes)

Cadeia de empacotamento:

- Corrigidos três gates de empacotamento do Windows que se desviaram do comportamento real do produto: junctions criadas pelo pnpm dentro de um Perfil não podiam ser removidas recursivamente; o `verify:host` nunca passava a credencial do processo de renderização (32 bytes base64url, e precisa ser a mesma que o Host recebeu); e esse script se passava pelo renderer com uma string fixa, que o gate Web de falha fechada rejeita.
- O `dsh-plugin-desktop-beta` agora declara `@deepseek-ai/dsh-plugin-manager` (um peer obrigatório de `dsh-plugin-market`), restaurando o fechamento de 318 nós do runtime.

## 2.1.15 — 2026-10-22

A versão salta de `2.1.13` direto para `2.1.15`; não há um commit de release separado para `2.1.14` no histórico.

Runtime e dependências:

- O runtime do DSH permanece em **`0.2.1-rc.2`** e `channels.beta.commit` em `upstream.json` continua `687f282e`; a bridge do Agents Anywhere continua `39b82d4`.
- O mercado de plugins `dshmarket` sobe para `1.66.45` e o patch do desktop é reaplicado sobre ele.
- O patch de marca passou de `.yarn/patches/dsh-web-frontend-nonead-wordmark.patch` para `patches/dsh-web-frontend@0.2.1-rc.2.patch`, juntando-se aos outros patches do runtime.
- O patch httpx do connector do AA cresceu para cobrir o novo caminho de conexão.

Atualizações e recuperação:

- O cartão de atualização pode mostrar **notas da versão** fornecidas pela resposta de versão; o menu da bandeja e os diálogos nativos do canal Beta também oferecem uma entrada “ver notas completas da versão” (rótulos da bandeja e corpos de notificação são truncados pelas regras da plataforma), enquanto o diálogo nativo de atualização do canal stable ainda traz apenas texto fixo.
- **Pular esta versão** é novo: a decisão é persistida, então a verificação agendada sem supervisão não oferece mais uma versão pulada.
- Uma instalação que falhou pode ser tentada novamente, e a recuperação pode reverter para **qualquer snapshot salvo**, não apenas o mais recente.
- Iniciar o instalador nativo agora começa **antes** da sequência de saída, então sair não pode derrubar o instalador junto.
- A assinatura do instalador do Windows e a verificação do publicador foram introduzidas e depois **totalmente revertidas** em `c5896ac`; os instaladores do Windows ainda comparam apenas `ProductName` / `ProductVersion` do recurso de versão do PE.

Shell do desktop:

- A posição e o tamanho da janela são lembrados; a restauração só acontece enquanto a janela ainda se sobrepõe a um monitor montado, então desconectar um monitor não pode colocá-la fora da tela.
- O suporte estrito a arquivos `.env` em camadas preenche variáveis ausentes para o processo filho do Host sem sobrescrever o ambiente existente.
- Deep links `dsh-desktop://` são suportados (por exemplo `dsh-desktop://settings/general`).
- Um interruptor de iniciar ao ligar o computador lê o estado efetivo do sistema operacional.
- Os ciclos de leitura-modificação-gravação da configuração de Perfil agora rodam sob um único lock de escritor, então o shell e o profile manager do Host não podem mais descartar silenciosamente as atualizações um do outro.
- Os orçamentos de repetição da instância única e da limpeza de descartáveis são fixados em três; falhas não tratadas do processo de renderização aparecem na área de notificações.
- O `.env` e o ambiente de runtime do navegador guest são repassados corretamente.

Mercado e skin:

- O mercado pré-visualiza **mídia que não é imagem** e pode **instalar um plugin pelo nome**.
- Pular o mercado de plugins durante o onboarding é lembrado, e reabrir o assistente mantém a configuração de mercado armazenada.
- A troca do título hero da skin é limitada à subárvore hero e não toca mais em outros textos.

Correções:

- O fluxo de interação do AA mantém um peer vivo, e o runtime do DSH continua utilizável enquanto o histórico sincroniza.
- As asserções multiplataforma foram corrigidas e o bundle do mercado agora é distribuído com o pacote.
- A CI executa os gates do produto quando um JSON Schema do runtime muda.
- O fluxo de release deriva a versão distribuída a partir dos manifestos.

## 2.1.13 — 2026-10-21

Runtime e dependências:

- O runtime do DSH passou de `0.2.1-alpha.5` para **`0.2.1-rc.2`**: toda dependência `@deepseek-ai/dsh*` está fixada exatamente nessa versão, `vendor/dsh-runtime/0.2.1-rc.2/` é distribuído com o instalador, e o diretório antigo do runtime `alpha.5` não existe mais. O `upstream.json` registra `channels.beta.commit` = `687f282e`.
- O mercado de plugins `dshmarket` sobe para `1.66.44`.
- A bridge do Agents Anywhere sobe para `2.1.0-desktop` (upstream `39b82d4`) com o patch `agents-anywhere-connector-httpx`.

Interface e experiência:

- A tela de inicialização agora mostra o wordmark NONEAD / DEEPSEEK HARNESS.
- A página de conclusão do onboarding agora orienta a inserir uma chave de API e oferece uma entrada NONEAD.
- O onboarding habilita o mercado de plugins e o Computer Use por padrão (em vigor a partir da 2.1.12).

Estabilidade:

- A bridge do AA **descarta eventos** quando sua fila está cheia, em vez de travar.
- Corrigidas as asserções do PTC quebradas pela refatoração do rc.2 no upstream.
- A CI agora é acionada em `main` em vez de `master`.
- Removidos os arquivos `AGENTS.md`, `CLAUDE.md`, `PRIVACY*`, `CONTRIBUTING*` e `CODE_OF_CONDUCT*` da raiz; as regras do repositório agora vivem apenas em `README.md` e `docs/`.

## 2.1.12 — 2026-10-19

- O onboarding habilita o mercado de plugins (`dsh-market`) e o Computer Use por padrão, então novas instalações já têm ambos desde o primeiro lançamento.

## 2.1.11 — 2026-10-18

- Os dois workspaces de desktop unificados em `2.1.11`, com testes e documentação sincronizados.
- Manifestos raiz e documentação sincronizados com o DSH `0.2.1-rc.2` (após passar por `0.2.1-rc.1`).
- O `aa:prepare-release` agora pode usar uma árvore de código-fonte local em vez de um pack do GitHub, o que ajuda em releases offline ou com banda limitada.

## 2.1.6 — 2026-10-17

- Adicionado um patch de compatibilidade para plugins de Perfil, corrigindo o carregamento de plugins de perfil em runtimes mais novos.
- Os endpoints de download de atualização mudaram para `nonead.com`; o README ganhou instruções de instalação e execução do AppImage no Linux.

## 2.0.8 — 2026-10-11

- Os três canais unificados em `2.0.8`, com recursos de ícone atualizados, `dshmarket` e documentação de release.
- O runtime upstream já havia passado para `0.2.0-rc.2`.

## Problemas conhecidos

- A atualização no aplicativo no Linux apenas verifica a versão e nunca baixa um instalador; para atualizar, baixe um AppImage novo.
- Os instaladores do Windows ainda não são verificados criptograficamente: o caminho de download suporta um `installerSha256` do servidor, mas o endpoint de versão não o publica, então apenas `ProductName` e `ProductVersion` do recurso de versão do PE são comparados.
- Um submódulo `deepseek-harness` não inicializado faz `corepack yarn check:layout` falhar; builds normais, verificação de tipos e testes não são afetados.

