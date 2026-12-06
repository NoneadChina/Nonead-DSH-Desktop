<p align="center">
  <strong>Nonead DSH Desktop · Registro de alterações</strong><br>
  <sub><a href="CHANGELOG.md">中文</a> · <a href="CHANGELOG.en.md">English</a> · <a href="CHANGELOG.ja.md">日本語</a> · <a href="CHANGELOG.es.md">Español</a> · <a href="CHANGELOG.fr.md">Français</a> · <a href="CHANGELOG.de.md">Deutsch</a> · <a href="CHANGELOG.ru.md">Русский</a> · Português</sub>
</p>

# Registro de alterações

Este arquivo registra as mudanças do Nonead DSH Desktop que afetam os usuários. Cada versão eleva o número da versão nos dois workspaces de desktop (`nonead-dsh-desktop` e `dsh-plugin-desktop-beta`) de forma sincronizada; o número da versão também aparece nos nomes dos arquivos do instalador, na resposta do endpoint de atualização e no mapeamento das URLs de download direto, e os três precisam concordar.

Convenções de manutenção:

- Cada versão adiciona uma entrada por idioma (`CHANGELOG.md`, `CHANGELOG.en.md` e as versões ja/es/fr/de/ru/pt) e atualiza os hashes de blob do Git registrados em `CHANGELOG.i18n.yaml`, caso contrário `corepack yarn check:bilingual-docs` falha.
- As entradas registram apenas mudanças que os usuários percebem e mudanças de limite que os mantenedores precisam conhecer; refatorações puras não ganham entrada própria.
- O histórico anterior está nas tags do Git (`v1.7.3`, `v2.0.7`, `v2.0.8`, `v2.1.3`, `v2.1.4`, `v2.1.5`) e no log de commits.

## 2.3.7 — 2026-12-06

O kernel passa para o dsh 0.2.3-alpha.4 (commit upstream da0d9842): o runtime fixado cresce de 420 para 434 pacotes, as 25 famílias de patches de desktop são reaplicadas sobre os artefatos novos, e o mercado de plugins e a ponte Agents Anywhere são reconstruídos junto.

- **Kernel**: `@deepseek-ai/dsh` 0.2.3-alpha.3 → 0.2.3-alpha.4; os canais stable e beta agora fixam 434 pacotes cada, com armazenamento de sessões (`dsh-session-store`, `dsh-session-data`, `dsh-session-auto-resume`), conectores IM (`dsh-im-connector` e as variantes Lark e QQ), `dsh-fs-env` e mais dez. As duas carcaças e o painel do mercado passam para alpha.4, e as 888 resoluções mais 50 de patches são recalculadas.
- **Personalizações de desktop**: as 25 famílias de patches (slots ocultos do gerenciador de plugins, a marca, o cálculo de tamanho da conversa, o sandbox do Windows e a proteção de subprocessos, o seletor nativo de pastas) são reaplicadas família por família sobre a saída minificada do alpha.4 — 24 automáticas, 1 portada à mão — todas verificadas com `git apply`, comparação byte a byte e `node --check`.
- **Plugins e ponte**: `billion-context` 0.1.219; o mercado passa para `dshmarket` 1.86.1 com o patch de desktop reaplicado; a ponte Agents Anywhere é preparada de novo para o alpha.4.
- **Documentação e gates**: arquitetura, FAQ, READMEs e o manual em nove idiomas trazem a versão e o commit do alpha.4; `check:layout` volta ao verde (incluindo `verify-layout`, `inspector-compat` e a verificação de 434 pacotes nos dois canais).
- **Notas**: a cópia de `deepseek-harness` no repositório não é um submódulo git e mistura versões de pacotes, por isso não compila; o runtime vem dos artefatos oficiais `0.2.3-alpha.4` do npm (quatro pacotes do alpha.3 foram conferidos byte a byte contra o manifesto incluído). O Windows não tem ia32, então os instaladores seguem x64 e arm64.

## 2.3.6 — 2026-12-06

Os plugins pré-instalados foram reorganizados: a memória passa a «memória por destilação estratificada», entram a leitura em voz alta e o processamento de mídia, e saem a memória automática, a memória de projeto e o pacote fixado de subagentes.

- **Plugins incluídos** Continuam 26 plugins pré-instalados, com outra composição: `@a9i5k4/dsh-auto-memory` (memória automática) dá lugar a `dsh-prime-memory` 0.31.1 (memória por destilação estratificada); entram `@memef1f1y/dsh-plugin-tts` 0.11.0 (leitura em voz alta, sete backends) e `dsh-ffmpeg` 0.7.23 (processamento de mídia); saem `@yolk_vat-y/dsh-project-memory` (memória de projeto) e a cópia fixada de `@deepseek-ai/dsh-tool-subagent`.
- **Limites** A ferramenta `subagent` não desaparece: o patch do núcleo `@deepseek-ai/dsh-base` carrega esse pacote diretamente, então só o arquivo fixado duplicado saiu do instalador. O `dsh-prime-memory` incluído resolve `sqlite-vec`, `@node-rs/jieba` e `dsh-reference-session-collector` no registry no primeiro arranque; no Windows ARM64 não há `sqlite-vec` pré-compilado, então a busca vetorial cai automaticamente para FTS puro. `dsh-ffmpeg` depende de `@stardustlc/dsh-updates@0.2.10`, aninhado ao lado do 0.2.11 usado pelo `dsh-remotion`.
- **Dependências** Dez plugins seguem o npm latest: `@michengai/dsh-agency-agents` 1.4.3, `@michengai/dsh-archive-manager` 1.5.3, `@michengai/dsh-skills-manager` 1.5.7, `@wenaixi/dsh-superpower` 8.1.6, `dsh-client-auto-continue` 0.22.0, `dsh-context` 0.91.0, `dsh-cost-meter` 1.9.104, `dsh-mcp-connector` 0.2.125, `dsh-remotion` 0.13.9 e `@linxin666/dsh-client-ui-task-board` 0.4.23; `dsh-ppt-master` continua fixado em `6.1.0` (o pacote npm com esse nome é outro produto).
- **Documentação** Os capítulos de plugins do manual em nove idiomas foram refeitos para o novo conjunto: nomes, versões e usos seguem `plugin/manifest.json`, os seis títulos de categoria voltam a trazer os números reais e a cauda duplicada após cada título foi removida.

## 2.3.5 — 2026-11-30

Corrige a janela principal em branco que algumas instalações exibiam após o arranque: a janela agora verifica tanto «o documento terminou de carregar?» quanto «algo foi renderizado?», em vez de supor que uma carga concluída basta.

- **Janela** Um documento principal que não termina de carregar em 20 segundos, ou que termina sem conteúdo renderizado em `#root` (incluindo apenas o marcador de arranque), é recarregado uma vez sem cache. Se falhar de novo, o Assistente de recuperação abre e um diagnóstico `load-stalled` / `blank-document` é registado com `readyState`, contagens de filhos e texto de `#root`, o marcador de arranque e os estados dos sub-recursos falhados.
- **Diagnóstico** Cada carga concluída do documento principal registra `load-finish` com duração e número de tentativas; um arranque que para antes de o Host estar pronto deixa de ser uma única linha de evidência.
- **Arranque** O estilo de carregamento e o script de boot passam a ser injetados localizando `<head>` ou `<html>` em vez da tag literal `<head>`; um índice sem head ou com `<HTML>` deixa de os perder em silêncio e uma janela vazia mostra ao menos o estado de carregamento.
- **Runtime** Corrigido o observador de login da plataforma que parava em `undefined.phase` com dsh `0.2.3-alpha.3`; o login automático pelo navegador deixa de parar após o primeiro arranque.

Corrige a janela em branco após a primeira instalação: o patch do assistente de configuração no alpha.3 perdeu o portal para o body, então o assistente era renderizado dentro do `#root` que o mesmo fluxo oculta, deixando apenas uma janela escura e vazia.

- **Assistente** O assistente de configuração volta a usar um portal para o body e carrega a marca `data-desktop-onboarding-surface`, permanecendo visível enquanto `#root` está oculto.
- **Primeiro quadro** A janela principal pinta `#0f1115` desde a criação e mostra uma página de inicialização da marca (NONEAD DEEPSEEK HARNESS + barra de progresso) durante o carregamento; nunca fica branca.
- **Comunicação** O script de inicialização registra primeiro `error` / `unhandledrejection` e avisa o processo principal pelo bridge da área de trabalho antes da montagem, abrindo o assistente de recuperação em caso de falha.
- **Diagnóstico** Prazo de inicialização de 120 segundos, amostras `boot-trace` a cada segundo e todo o console durante a inicialização; um `#root` oculto sem assistente visível registra `onboarding-surface-hidden` e se autorrecupera uma vez.
- **Reserva** Após retomar ou ficar na bandeja, uma captura é analisada para detectar quadro uniforme, repinta e recarrega se necessário.


O núcleo passa para dsh `0.2.3-alpha.3` (`841f76d3`), junto com o runtime incluído, os patches do desktop, a família de dependências e os plugins pré-instalados.

- **Runtime** dsh `0.2.3-alpha.3` (`841f76d3`); o runtime incluído foi remontado com 420 pacotes: 25 adicionados (IM, leitura em voz alta e voz, ambientes SSH, frame forwarding, shared-texture, registro de ferramentas) e `tool-executor-native`, `tool-executor-ptc` e `tool-office` removidos.
- **Dependências** a família cordis vai para `4.2.0-alpha.2` / `1.2.0-alpha.2` / `1.3.0-alpha.2` e o schemastery para `3.20.0-alpha.2`; pnpm para `11.28.5`, electron-builder e app-builder-lib para `26.17.0`, `@earendil-works/pi-ai` para `1.3.0`, com os patches correspondentes reaplicados.
- **Desktop** os 24 patches do desktop foram reescritos sobre os artefatos publicados do alpha.3, levando o seletor nativo de pastas, o gerenciador de plugins, as páginas de configurações e o cabeçalho da conversa para os novos pacotes.
- **Ponte** a ponte Agents Anywhere foi regerada para a faixa de peers do alpha.3; a origem upstream não muda.
- **Plugins incluídos** os 26 plugins foram conferidos no npm (13 atualizados); o commit de publicação remove `@changfenhuang/dsh-genui` e sobe `dsh-remotion` para `0.13.7`; `@deepseek-ai/dsh-tool-subagent` acompanha o núcleo em `0.2.3-alpha.3`.
- **Loja de plugins** dshmarket vai para `1.85.1`, com o patch do desktop reaplicado.
- **Instalador** continua um único arquivo por arquitetura e oito idiomas; o manifesto aceita caminhos longos e, se o desinstalador antigo retornar 2, a substituição não atômica no local continua.
- **Recuperação** Uma primeira inicialização que não consegue preparar o diretório de dados ou o perfil não ignora mais o assistente em silêncio: o assistente de primeira execução permanece ativo e um erro nativo aparece quando o Assistente de Recuperação não pode abrir.

- Correção: quando os recursos da interface faltam ou estão danificados, uma página de falha escura é exibida pedindo reinstalação em vez da página branca do sistema; no Windows 10 a composição por GPU é desativada e a janela continua desenhando mesmo ocluída, o que, junto com o primeiro quadro escuro, elimina a tela branca na inicialização; o texto da tela inicial segue o idioma da interface.

## 2.3.3 — 2026-11-25

O runtime passa para dsh `0.2.3-alpha.2` (`4b399c39`), com os componentes incluídos e os plugins pré-instalados atualizados para as versões adotáveis no momento.

- **Runtime** dsh `0.2.3-alpha.2` (`4b399c39`); `engines.node` agora exige `^24.22.3 || >=26.13.1` e o runtime gerenciado fixa Node `24.22.3`.
- **Dependências** a família cordis vai para `4.2.0-alpha.1` / `1.2.0-alpha.1` / `1.3.0-alpha.1` e schemastery para `3.20.0-alpha.1`; loader e include voltam aos pacotes oficiais do npm e só o cordis continua como build local.
- **Desktop** a troca de credenciais do processo principal mantém o protocolo novo; `/api` RPC e `/api/remote.mux` levam o Peer nos quatro argumentos, então uma conexão caída não é mais fechada com `1001`.
- **Ponte** a ponte do Agents Anywhere é regerada contra o runtime (`aa12e7a2c181`), com os três peers em `0.2.3-alpha.2`.
- **Plugins incluídos** os 27 plugins pré-instalados são atualizados para as versões atuais do npm (12 atualizações); `@deepseek-ai/dsh-tool-subagent` acompanha o runtime em `0.2.3-alpha.2`.
- **Loja de plugins** o dshmarket permanece em `1.83.3`: o `1.84.1` já foi publicado, mas ainda está dentro da janela de 24 horas, então a política de cadeia de suprimentos do repositório ainda não o adota.
- **Instalador** arquivo único para duas arquiteturas, oito idiomas, fechamento das instâncias em execução antes de instalar e desinstalar, caminho padrão `C:\Program Files\Nonead DSH Desktop` e reuso do existente, sem mudanças.

## 2.3.1 — 2026-11-24

Runtime elevado para DSH 0.2.3-alpha.1: todo o projeto desktop foi reconstruído sobre ele, incluindo a adaptação às mudanças incompatíveis do kernel:

- Runtime: DeepSeek Harness empacotado passa de 0.2.2-rc.5 para **0.2.3-alpha.1** (commit upstream `d98f5d685`, 398 pacotes re-vendored, os 24 patches de desktop rebaseados sobre os novos artefatos).
- Autenticação do desktop: o kernel agora entrega ao Host uma credencial aleatória por execução via mensagem IPC privada `desktop-auth`; o shell passou a registrar o provedor de autenticação antes de publicar sua URL normal. A antiga troca de token-URL por cookie foi removida junto com o kernel.
- Ponte: a ponte Agents Anywhere é reempacotada para o novo intervalo de peers do kernel (`0.2.3-alpha.1`) a partir do mesmo commit upstream.
- Plugins empacotados: os 27 foram comparados com o npm latest e 18 subiram (`@a9i5k4/dsh-auto-memory` 3.4.4, `dsh-cost-meter` 1.9.87, `dsh-mcp-connector` 0.2.120, `dsh-context` 0.87.1, `dsh-excel-chat` 0.45.0 e outros); `@deepseek-ai/dsh-tool-subagent` acompanha o kernel em **0.2.3-alpha.1**.
- Mercado de plugins: `dshmarket` 1.73.21 → **1.83.3**.
- Instalador: o instalador do Windows sai como um único executável por arquitetura (x64 e arm64); ele fecha o aplicativo em execução antes de instalar ou desinstalar e, se não conseguir, explica o motivo no idioma do sistema: chinês simplificado, inglês, japonês, espanhol, francês, alemão, russo ou português do Brasil. O idioma segue o idioma de exibição do Windows e só é perguntado quando não pode ser detectado.
- Versão: produto 2.2.14 → **2.3.1** (ambos os workspaces de desktop em sincronia).

## 2.2.14 — 2026-11-19

Runtime elevado para DSH 0.2.2-rc.5, com a ponte e as dependências empacotadas reconstruídas:

- Runtime: DeepSeek Harness empacotado passa de 0.2.2-rc.3 para **0.2.2-rc.5** (commit upstream `9c2670d3b`, 375 pacotes re-vendored, os 24 patches de desktop rebaseados sobre os novos artefatos).
- Ponte: a ponte Agents Anywhere é reempacotada para o intervalo de peers do rc.5 (`2.2.0-desktop.caa12e7a2c181.r97f2390e`).
- Plugins empacotados: os 27 foram comparados com o npm latest; `dsh-context` sobe para **0.86.0** e os outros 26 estão atualizados.
- Mercado de plugins: `dshmarket` 1.73.20 → **1.73.21**, com o patch de desktop adaptado ao novo caminho de atualização host-provided.
- Atualizações no app: o instalador do Windows volta a passar a chave NSIS `--updated`, então a atualização no local não cai mais no estado de "instalador mantido".
- Início do instalador: no Windows o instalador agora inicia pelo shell do sistema em vez de criar um processo direto, então o Windows mostra sua confirmação de controle de conta de usuário quando são necessários privilégios de administrador; se o instalador não chegar a iniciar, o cartão de atualização mostra o primeiro motivo da falha, quantas tentativas foram feitas e um botão "Baixar o instalador manualmente".
- Versão: produto 2.2.12 → **2.2.14** (ambos os workspaces de desktop sincronizados).

## 2.2.12 — 2026-11-14

O runtime sobe para DSH 0.2.2-rc.3, a ponte do Agents Anywhere acompanha em 2.2.0 e os plugins incluídos são atualizados outra vez:

- Runtime: o DeepSeek Harness incluído passa de 0.2.2-rc.2 para **0.2.2-rc.3** (commit upstream `38a6a5c96`, 375 pacotes re-vendored, os 24 patches de desktop rebaseados sobre os novos artefatos).
- Ponte: a ponte do Agents Anywhere passa de 2.1.0 para **2.2.0** (commit upstream `aa12e7a2c1`) com o intervalo peer alinhado ao rc.3, então ativar o controle remoto não exige mais isenção de versão; o patch do conector ficou só com o fallback de estouro do SyncFeed, o resto já está upstream.
- Plugins incluídos: os 27 foram conferidos contra o npm latest e 14 foram atualizados (por exemplo `dsh-better-sidebar` 0.32.1 `dsh-mcp-connector` 0.2.120 `@michengai/dsh-agency-agents` 1.3.1 `@deepseek-ai/dsh-tool-subagent` segue o kernel para 0.2.2-rc.3; `dsh-ppt-master` fica em 6.1.0 (o pacote homônimo no npm virou outro produto).
- Mercado de plugins: `dshmarket` 1.73.17 → 1.73.19.
- Dependências: adicionado o bundle opcional `@deepseek-ai/dsh-deepseek-chat-import` introduzido pelo rc.3, mais `@deepseek-ai/dsh-tool-web` do seu fechamento de execução.
- Versão: produto 2.2.10 → **2.2.12** (ambos os espaços de trabalho de desktop).

### Lista de plugins incluídos (27)

Estes 27 plugins acompanham o instalador; após a primeira execução você pode ativá-los, desativá-los ou removê-los na página Plugins. O número após cada nome é a versão incluída.

- `@a9i5k4/dsh-auto-memory` 3.4.5 — Memória automática: antes do trabalho devolve o histórico relacionado e as decisões tomadas, e o registo passa sozinho para notas e para o quadro.
- `@changfenhuang/dsh-genui` 0.17.0 — Interface generativa: o modelo desenha na resposta esquemas, gráficos e formulários, e os cliques no painel voltam para o modelo.
- `@deepseek-ai/dsh-tool-subagent` 0.2.3-alpha.2 — Delegação a subagente (pacote oficial): a tarefa segue para o backend escolhido, com notificação de conclusão e limpeza a cargo do runtime.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Grafo do Git: mudança de ramo numa sessão vazia, grafo de commits e isolamento por worktree, com proteções nas operações de ramo.
- `@linxin666/dsh-client-ui-task-board` 0.4.22 — Quadro de tarefas: cartões abrem sessões reais geridas pelo host, com cron e supressão de suspensão para rondas sem vigilância.
- `@michengai/dsh-agency-agents` 1.3.2 — Biblioteca de especialistas: 331 agentes invocáveis e cinco equipas de especialistas, para quando é preciso um olhar de especialista.
- `@michengai/dsh-archive-manager` 1.5.0 — Arquivo de sessões: arquivar, restaurar, favoritos e eliminação, além de diagnóstico de registos de sessão danificados.
- `@michengai/dsh-code-review` 1.0.15 — Revisão de código: um subagente à parte revê Git, código, chamadas e testes, e o relatório volta para a sessão principal.
- `@michengai/dsh-skills-manager` 1.5.5 — Gestão de competências: ordem de carregamento única e segura para competências locais, instalação do GitHub, pré-visualização e recuo.
- `@tt-a1i/archify-dsh` 1.2.0 — Diagramas de arquitetura: o pacote de competências Archify desenha a estrutura do sistema ou a solução técnica a partir de uma descrição.
- `@wenaixi/dsh-superpower` 8.1.3 — Pacote de competências de engenharia: 15 disciplinas de obra/superpowers, descrições em dois idiomas, cada competência ligada à parte.
- `@yolk_vat-y/dsh-project-memory` 0.7.2 — Memória do projeto: documentos e símbolos de código num índice local com referências path:line, mais tarefas e armadilhas encontradas.
- `billion-context` 0.1.216 — Compressão de contexto: conversas longas são dobradas em notas para caber numa janela menor e gastar menos tokens; o autor fala em meses.
- `dsh-better-sidebar` 0.33.0 — Barra lateral: ficheiros, editor, alterações, tarefas e conversa lateral na mesma coluna, por sessão, com serviço aberto a outros plugins.
- `dsh-client-auto-continue` 0.20.2 — Continuação automática: depois de uma falha de rede acrescenta «continua», e pode repetir em ciclo após sucesso.
- `dsh-config-manager` 0.12.0 — Gestão da configuração: cópias, restauro, exportação, importação e migração de definições, plugins, MCP, competências e espaços de trabalho.
- `dsh-context` 0.87.1 — Análise do contexto: um painel mostra do que o contexto é feito e como cresce, com compressão a pedido e o comando /context.
- `dsh-cost-meter` 1.9.92 — Painel de custos: tokens e custo da sessão, do dia e do histórico, catálogo de preços com 170+ modelos, quota da subscrição e saldo do fornecedor.
- `dsh-excel-chat` 0.45.0 — Folhas de cálculo em conversa: ler, editar e limpar em linguagem natural, com revisão automática de fórmulas; não é preciso Excel na máquina.
- `dsh-find-plugins` 0.3.0 — Descoberta de plugins: cinco catálogos mais pesquisa em direto no GitHub e no npm, ordenados por relevância, confiança, novidade e popularidade.
- `dsh-github-skills` 0.2.1 — Competências de fluxo de trabalho do GitHub: semântica do OpenAI Codex como base, ajustada a vários fornecedores, aprovações e carregamento a pedido.
- `dsh-markitdown` 0.2.2 — Documentos em Markdown: o Microsoft MarkItDown converte PDF, Word, Excel, PPT, HTML, CSV, EPUB e ligações em texto legível pelo modelo.
- `dsh-mcp-connector` 0.2.121 — Conector MCP: mercado com centenas de conetores, autorização unificada, pesquisa de ferramentas entre ligações e diagnóstico de problemas.
- `dsh-nonead-prompt-recall` 0.8.8 — Histórico de entrada: ↑ num campo vazio devolve a instrução anterior, guardada por espaço de trabalho e sem se perder ao reiniciar.
- `dsh-nonead-prompt-rewind` 0.6.1 — Recuo da conversa: voltar a qualquer mensagem anterior, com reposição no campo de entrada e restauro dos ficheiros alterados.
- `dsh-ppt-master` 6.1.0 — Apresentações: PPTX editável a partir do conteúdo, imagens SVG, preenchimento de modelos nativos e melhorias em PPTX existentes.
- `dsh-remotion` 0.13.4 — Vídeo: um projeto React transforma-se em vídeo, com competências oficiais, modelos, ordem dos materiais, pré-visualização no Studio e exportação MP4.

## 2.2.10 — 2026-11-12

Runtime elevado para DSH 0.2.2-rc.2, com adaptação das mudanças incompatíveis do novo núcleo:

- Runtime: o DeepSeek Harness incluído passa de 0.2.2-rc.1 para **0.2.2-rc.2** (commit upstream `ddac96760`, 374 pacotes re-vendored, 24 patches de desktop rebaseados). `dsh-experimental-agent-team` agora é `@deepseek-ai/dsh-agent-team`; pacotes como `dsh-error` viraram dependências peer que o aplicativo declara explicitamente.
- Ponte: a ponte Agents Anywhere permanece na linha 2.1.0, cuja faixa peer antecede o rc.2; ao ativar o controle remoto, o aplicativo grava uma isenção de versão exata no `compatibility.json` do perfil, e a ponte continua carregando.
- Plugins incluídos: `@deepseek-ai/dsh-tool-subagent` sobe para 0.2.2-rc.2 para acompanhar a cadeia de dependências do runtime; o pacote cai de 35 para **27**: `@linxin666/dsh-client-ui-skill-explorer`, `@weibaohui/skills-management`, `dsh-image-gen`, `dsh-nonead-ursim`, `dsh-nonead-universal-robots`, `dsh-superagent`, `dsh-univer-office` e `dshmarket` saem do conjunto (o mercado de plugins continua sendo embutido no instalador na versão fixada, apenas deixa de vir pré-instalado), e outros sete seguem npm latest; a lista completa está abaixo.
- Documentação: os READMEs em oito idiomas e `THIRD_PARTY_NOTICES` seguem os novos dados de versão.
- Versão: produto 2.2.9 → **2.2.10** (ambos os espaços de trabalho de desktop).

### Lista de plugins incluídos (27)

Estes 27 plugins acompanham o instalador; após a primeira execução você pode ativá-los, desativá-los ou removê-los na página Plugins. O número após cada nome é a versão incluída.

- `@a9i5k4/dsh-auto-memory` 3.4.4 — Memória automática: antes do trabalho devolve o histórico relacionado e as decisões tomadas, e o registo passa sozinho para notas e para o quadro.
- `@changfenhuang/dsh-genui` 0.17.0 — Interface generativa: o modelo desenha na resposta esquemas, gráficos e formulários, e os cliques no painel voltam para o modelo.
- `@deepseek-ai/dsh-tool-subagent` 0.2.3-alpha.1 — Delegação a subagente (pacote oficial): a tarefa segue para o backend escolhido, com notificação de conclusão e limpeza a cargo do runtime.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Grafo do Git: mudança de ramo numa sessão vazia, grafo de commits e isolamento por worktree, com proteções nas operações de ramo.
- `@linxin666/dsh-client-ui-task-board` 0.4.21 — Quadro de tarefas: cartões abrem sessões reais geridas pelo host, com cron e supressão de suspensão para rondas sem vigilância.
- `@michengai/dsh-agency-agents` 1.3.1 — Biblioteca de especialistas: 331 agentes invocáveis e cinco equipas de especialistas, para quando é preciso um olhar de especialista.
- `@michengai/dsh-archive-manager` 1.4.1 — Arquivo de sessões: arquivar, restaurar, favoritos e eliminação, além de diagnóstico de registos de sessão danificados.
- `@michengai/dsh-code-review` 1.0.14 — Revisão de código: um subagente à parte revê Git, código, chamadas e testes, e o relatório volta para a sessão principal.
- `@michengai/dsh-skills-manager` 1.5.3 — Gestão de competências: ordem de carregamento única e segura para competências locais, instalação do GitHub, pré-visualização e recuo.
- `@tt-a1i/archify-dsh` 1.2.0 — Diagramas de arquitetura: o pacote de competências Archify desenha a estrutura do sistema ou a solução técnica a partir de uma descrição.
- `@wenaixi/dsh-superpower` 8.1.2 — Pacote de competências de engenharia: 15 disciplinas de obra/superpowers, descrições em dois idiomas, cada competência ligada à parte.
- `@yolk_vat-y/dsh-project-memory` 0.7.1 — Memória do projeto: documentos e símbolos de código num índice local com referências path:line, mais tarefas e armadilhas encontradas.
- `billion-context` 0.1.216 — Compressão de contexto: conversas longas são dobradas em notas para caber numa janela menor e gastar menos tokens; o autor fala em meses.
- `dsh-better-sidebar` 0.32.1 — Barra lateral: ficheiros, editor, alterações, tarefas e conversa lateral na mesma coluna, por sessão, com serviço aberto a outros plugins.
- `dsh-client-auto-continue` 0.20.2 — Continuação automática: depois de uma falha de rede acrescenta «continua», e pode repetir em ciclo após sucesso.
- `dsh-config-manager` 0.12.0 — Gestão da configuração: cópias, restauro, exportação, importação e migração de definições, plugins, MCP, competências e espaços de trabalho.
- `dsh-context` 0.87.1 — Análise do contexto: um painel mostra do que o contexto é feito e como cresce, com compressão a pedido e o comando /context.
- `dsh-cost-meter` 1.9.87 — Painel de custos: tokens e custo da sessão, do dia e do histórico, catálogo de preços com 170+ modelos, quota da subscrição e saldo do fornecedor.
- `dsh-excel-chat` 0.45.0 — Folhas de cálculo em conversa: ler, editar e limpar em linguagem natural, com revisão automática de fórmulas; não é preciso Excel na máquina.
- `dsh-find-plugins` 0.3.0 — Descoberta de plugins: cinco catálogos mais pesquisa em direto no GitHub e no npm, ordenados por relevância, confiança, novidade e popularidade.
- `dsh-github-skills` 0.2.1 — Competências de fluxo de trabalho do GitHub: semântica do OpenAI Codex como base, ajustada a vários fornecedores, aprovações e carregamento a pedido.
- `dsh-markitdown` 0.2.2 — Documentos em Markdown: o Microsoft MarkItDown converte PDF, Word, Excel, PPT, HTML, CSV, EPUB e ligações em texto legível pelo modelo.
- `dsh-mcp-connector` 0.2.120 — Conector MCP: mercado com centenas de conetores, autorização unificada, pesquisa de ferramentas entre ligações e diagnóstico de problemas.
- `dsh-nonead-prompt-recall` 0.8.8 — Histórico de entrada: ↑ num campo vazio devolve a instrução anterior, guardada por espaço de trabalho e sem se perder ao reiniciar.
- `dsh-nonead-prompt-rewind` 0.6.1 — Recuo da conversa: voltar a qualquer mensagem anterior, com reposição no campo de entrada e restauro dos ficheiros alterados.
- `dsh-ppt-master` 6.1.0 — Apresentações: PPTX editável a partir do conteúdo, imagens SVG, preenchimento de modelos nativos e melhorias em PPTX existentes.
- `dsh-remotion` 0.13.1 — Vídeo: um projeto React transforma-se em vídeo, com competências oficiais, modelos, ordem dos materiais, pré-visualização no Studio e exportação MP4.

## 2.2.9 — 2026-11-10

O runtime passa para DSH 0.2.2-rc.1, o conjunto de plugins incluídos chega a 35 e o guia de primeira configuração passa a contá-lo de outra forma:

- Runtime: o DeepSeek Harness incluído passa de 0.2.2-alpha.3 para **0.2.2-rc.1** (commit upstream `66491b0`, com a família cordis promovida a 4.1.0 e o schemastery em 3.19.0). `vendor/dsh-runtime/0.2.2-rc.1` é reconstruído a partir do código upstream local como 373 pacotes, com o conjunto de pacotes exatamente igual ao da versão anterior; os 24 patches do desktop são portados para os novos artefactos, as `resolutions` da raiz e os dois workspaces de desktop apontam para a nova versão, e `yarn check:vendored-runtime` passa nos dois canais.
- Primeira configuração: o passo «tudo pronto» do instalador já não lista todos os plugins de uma vez, mas explica por categorias o que este conjunto pré-instalado oferece; depois de iniciar a instalação, quando chega a vez de cada plugin, aparecem o nome, a versão, a categoria e a descrição completa, juntamente com um agradecimento ao autor — «Obrigado a X por este plugin».
- Plugins incluídos: o conjunto empacotado cresce de 30 para **35**, com a entrada de `@changfenhuang/dsh-genui`, `@deepseek-ai/dsh-tool-subagent`, `@linxin666/dsh-client-ui-task-board`, `@weibaohui/skills-management`, `billion-context`, `dsh-client-auto-continue`, `dsh-cost-meter`, `dsh-markitdown`, `dsh-nonead-prompt-rewind`, `dshmarket`; saem do conjunto `dsh-api-client`, `dsh-design`, `dsh-doc-reader`, `dsh-rewind-plugin` e `@kenz1117/dsh-ui-usage-billing`.
- Atualização de plugins: `dsh-ppt-master` 6.1.0 → 6.1.0, `dsh-config-manager` 0.12.0 → 0.6.0, `@michengai/dsh-skills-manager` 1.5.3 → 1.4.0, `dsh-better-sidebar` 0.32.1 → 0.30.1, `dsh-context` 0.87.1 → 0.83.0, e os restantes são atualizados para as versões mais recentes do npm.
- Manifesto de plugins: `plugin/manifest.json` passa a v4, com categoria e autor em cada entrada — é isso que dá ao instalador o agrupamento por categoria e a linha de agradecimento.
- Versão: produto 2.2.6 → **2.2.9** (os dois workspaces de desktop avançam juntos).
- Aviso na inicialização: um Profile sem controle remoto ativado não escreve mais a linha da ponte na sua camada cordis, então `patch: entry "agents-anywhere-bridge-next" not found` deixa de aparecer a cada inicialização; Profiles com o recurso ativado mantêm a linha anterior, incluindo os redirecionamentos da instalação empacotada.
- Plugins incluídos: `dsh-nonead-ursim` vai para **0.3.15** com descrição voltada à simulação (antes era idêntica byte a byte à do plugin de robô real `dsh-nonead-universal-robots`, o que induzia a instalá-lo para trabalho com hardware).
- Ponte incluída: a ponte do Agents Anywhere passa para a linha **2.1.0** (tag `v2.1.0`). O AA exige atualizar o plugin junto com um salto MINOR do Desktop/Connector; caso contrário a conexão local fica esperando. O artefato continua sendo a variante desktop compilada aqui, com o patch de robustez do conector refeito para 2.1.0.
- Atualizações: `@michengai/dsh-archive-manager` 1.4.1 `dsh-config-manager` 0.12.0 `dsh-context` 0.87.1 `dshmarket` 1.73.17.

### Lista de plugins incluídos (35)

Estes 35 plugins acompanham o instalador; após a primeira execução você pode ativá-los, desativá-los ou removê-los na página Plugins. O número após cada nome é a versão incluída.

- `@a9i5k4/dsh-auto-memory` 3.4.4 — Memória automática: antes do trabalho devolve o histórico relacionado e as decisões tomadas, e o registo passa sozinho para notas e para o quadro.
- `@changfenhuang/dsh-genui` 0.17.0 — Interface generativa: o modelo desenha na resposta esquemas, gráficos e formulários, e os cliques no painel voltam para o modelo.
- `@deepseek-ai/dsh-tool-subagent` 0.2.3-alpha.1 — Delegação a subagente (pacote oficial): a tarefa segue para o backend escolhido, com notificação de conclusão e limpeza a cargo do runtime.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Grafo do Git: mudança de ramo numa sessão vazia, grafo de commits e isolamento por worktree, com proteções nas operações de ramo.
- `@linxin666/dsh-client-ui-skill-explorer` 0.4.16 — Centro de competências: competências por origem, chamada pelo modelo ligada e desligada, criação e eliminação.
- `@linxin666/dsh-client-ui-task-board` 0.4.21 — Quadro de tarefas: cartões abrem sessões reais geridas pelo host, com cron e supressão de suspensão para rondas sem vigilância.
- `@michengai/dsh-agency-agents` 1.3.1 — Biblioteca de especialistas: 331 agentes invocáveis e cinco equipas de especialistas, para quando é preciso um olhar de especialista.
- `@michengai/dsh-archive-manager` 1.4.1 — Arquivo de sessões: arquivar, restaurar, favoritos e eliminação, além de diagnóstico de registos de sessão danificados.
- `@michengai/dsh-code-review` 1.0.14 — Revisão de código: um subagente à parte revê Git, código, chamadas e testes, e o relatório volta para a sessão principal.
- `@michengai/dsh-skills-manager` 1.5.3 — Gestão de competências: ordem de carregamento única e segura para competências locais, instalação do GitHub, pré-visualização e recuo.
- `@tt-a1i/archify-dsh` 1.2.0 — Diagramas de arquitetura: o pacote de competências Archify desenha a estrutura do sistema ou a solução técnica a partir de uma descrição.
- `@weibaohui/skills-management` 0.9.3 — Mercado de competências: uma página para as competências de vários agentes de código, catálogo com 6600+ entradas e custo de injeção.
- `@wenaixi/dsh-superpower` 8.1.2 — Pacote de competências de engenharia: 15 disciplinas de obra/superpowers, descrições em dois idiomas, cada competência ligada à parte.
- `@yolk_vat-y/dsh-project-memory` 0.7.1 — Memória do projeto: documentos e símbolos de código num índice local com referências path:line, mais tarefas e armadilhas encontradas.
- `billion-context` 0.1.216 — Compressão de contexto: conversas longas são dobradas em notas para caber numa janela menor e gastar menos tokens; o autor fala em meses.
- `dsh-better-sidebar` 0.32.1 — Barra lateral: ficheiros, editor, alterações, tarefas e conversa lateral na mesma coluna, por sessão, com serviço aberto a outros plugins.
- `dsh-client-auto-continue` 0.20.2 — Continuação automática: depois de uma falha de rede acrescenta «continua», e pode repetir em ciclo após sucesso.
- `dsh-config-manager` 0.12.0 — Gestão da configuração: cópias, restauro, exportação, importação e migração de definições, plugins, MCP, competências e espaços de trabalho.
- `dsh-context` 0.87.1 — Análise do contexto: um painel mostra do que o contexto é feito e como cresce, com compressão a pedido e o comando /context.
- `dsh-cost-meter` 1.9.87 — Painel de custos: tokens e custo da sessão, do dia e do histórico, catálogo de preços com 170+ modelos, quota da subscrição e saldo do fornecedor.
- `dsh-excel-chat` 0.45.0 — Folhas de cálculo em conversa: ler, editar e limpar em linguagem natural, com revisão automática de fórmulas; não é preciso Excel na máquina.
- `dsh-find-plugins` 0.3.0 — Descoberta de plugins: cinco catálogos mais pesquisa em direto no GitHub e no npm, ordenados por relevância, confiança, novidade e popularidade.
- `dsh-github-skills` 0.2.1 — Competências de fluxo de trabalho do GitHub: semântica do OpenAI Codex como base, ajustada a vários fornecedores, aprovações e carregamento a pedido.
- `dsh-image-gen` 0.11.1 — Geração de imagens: desenhar e editar falando, via Gemini, OpenAI, Seedream, DashScope e ComfyUI local, com conta de subscrição sem chave.
- `dsh-markitdown` 0.2.2 — Documentos em Markdown: o Microsoft MarkItDown converte PDF, Word, Excel, PPT, HTML, CSV, EPUB e ligações em texto legível pelo modelo.
- `dsh-mcp-connector` 0.2.120 — Conector MCP: mercado com centenas de conetores, autorização unificada, pesquisa de ferramentas entre ligações e diagnóstico de problemas.
- `dsh-nonead-prompt-recall` 0.8.8 — Histórico de entrada: ↑ num campo vazio devolve a instrução anterior, guardada por espaço de trabalho e sem se perder ao reiniciar.
- `dsh-nonead-prompt-rewind` 0.6.1 — Recuo da conversa: voltar a qualquer mensagem anterior, com reposição no campo de entrada e restauro dos ficheiros alterados.
- `dsh-nonead-universal-robots` 0.8.6 — Braços UR: comandar os robôs colaborativos Universal Robots por linguagem natural — poses, movimento por juntas, desenho e entradas e saídas.
- `dsh-nonead-ursim` 0.3.15 — Simulação UR: ambiente de simulação offline onde trajetórias e lógica são validadas antes de passar ao robô real.
- `dsh-ppt-master` 6.1.0 — Apresentações: PPTX editável a partir do conteúdo, imagens SVG, preenchimento de modelos nativos e melhorias em PPTX existentes.
- `dsh-remotion` 0.13.1 — Vídeo: um projeto React transforma-se em vídeo, com competências oficiais, modelos, ordem dos materiais, pré-visualização no Studio e exportação MP4.
- `dsh-superagent` 0.1.0 — Agente proativo: vigia um repositório GitHub (Feishu opcional) e corre pedidos autorizados em sessões próprias; protótipo de investigação DeepSeek, não oficial.
- `dsh-univer-office` 0.4.0 — Conjunto Univer: folhas de cálculo, documentos, apresentações, quadros e bases no DSH; as alterações podem ser vistas, aprovadas ou descartadas.
- `dshmarket` 1.73.17 — Mercado visual de plugins: ver e pesquisar plugins da comunidade dentro do DSH, instalar num clique e desativar na página de plugins.

## 2.2.6 — 2026-11-03

O runtime passa para DSH 0.2.2-alpha.3 e o conjunto de plugins incluídos chega a 30:

- Runtime: o DeepSeek Harness incluído passa de 0.2.2-alpha.2 para **0.2.2-alpha.3** (commit upstream `05b1cae`, incluindo a atualização de vendor cordis 4.0.6-alpha.2 e cosmokit 1.8.7-alpha.2). `vendor/dsh-runtime/0.2.2-alpha.3` é reconstruído a partir do código upstream local como 373 pacotes, e tanto as `resolutions` da raiz quanto os dois workspaces de desktop apontam para a nova versão; `yarn check:vendored-runtime` passa nos dois canais.
- Plugin novo: `dsh-superagent` 0.1.0 (protótipo de pesquisa da DeepSeek: monitora GitHub e Feishu, transforma solicitações autorizadas em tickets executados em sessões próprias, e um painel web reúne o que precisa de uma pessoa; construído a partir de `deepseek-ai/dsh-superagent-prototype` com sua cadeia de build oficial).
- Atualização de plugins: `dsh-remotion` passa a 0.10.4 e `dsh-design` substitui o não publicado `dsh-design-skills`; `@michengai/dsh-agency-agents` 1.3.1 `@michengai/dsh-archive-manager` 1.4.1 `@michengai/dsh-code-review` 1.0.14 `@michengai/dsh-skills-manager` 1.5.3 `dsh-config-manager` 0.12.0 `dsh-context` 0.87.1 e `dsh-rewind-plugin` 0.19.2 seguem o npm latest.
- Mercado incluído: `dshmarket` passa a 1.73.9.
- Ferramentas: o novo `yarn plugins:update` atualiza todos os arquivos de `plugin/` para o npm latest e reconstrói o manifesto.
- Versão: produto 2.2.5 → **2.2.6** (os dois workspaces de desktop avançam juntos).

### Lista de plugins incluídos (30)

Estes 30 plugins acompanham o instalador; após a primeira execução você pode ativá-los, desativá-los ou removê-los na página Plugins. O número após cada nome é a versão incluída.

- `@a9i5k4/dsh-auto-memory` 3.4.4 — Memória automática. Injeta o trabalho anterior relevante e as decisões já tomadas antes de uma tarefa começar, sem que seja pedido; o contexto acumulado fica neste computador e continua pesquisável entre sessões.
- `@kenz1117/dsh-ui-usage-billing` 1.8.1 — Painel de utilização e custo. Reúne métricas de consumo e o detalhe da despesa na barra lateral para conferir o custo a qualquer momento.
- `@linxin666/dsh-client-ui-git-graph` 0.4.14 — Gráfico de ramos do Git. Desenha o histórico de commits e o percurso dos ramos, e permite mudar de ramo a partir de uma sessão vazia sem voltar ao terminal.
- `@linxin666/dsh-client-ui-skill-explorer` 0.4.14 — Centro de competências. Percorre as competências carregadas por origem, mostra o que cada uma faz e indica que componente fornece uma dada capacidade.
- `@michengai/dsh-agency-agents` 1.3.1 — Biblioteca de especialistas. Inclui 331 agentes especialistas invocáveis em engenharia, design, marketing, jurídico e mais; quando é preciso um juízo de domínio, invoca-se o especialista certo em vez de deixar a sessão principal aproximá-lo.
- `@michengai/dsh-archive-manager` 1.4.1 — Arquivo de sessões. Arquiva, restaura, marca como favoritas e elimina definitivamente sessões, e diagnostica registos de sessão corrompidos, para que a limpeza corrente não obrigue a perder registos que ainda quer.
- `@michengai/dsh-code-review` 1.0.14 — Revisão de código. Um fluxo de revisão ao estilo Codex executado por um subagente nativo independente, com âmbito de revisão escolhido livremente (alterações, intervalo de commits ou repositório inteiro).
- `@michengai/dsh-skills-manager` 1.5.3 — Gestor de competências. Carrega num único local as competências do agente local e mantém-nas geridas em segurança, com origem e estado de ativação à vista.
- `@tt-a1i/archify-dsh` 1.2.0 — Diagramas de arquitetura. Converte a estrutura de um sistema ou um processo de negócio em diagramas interativos de arquitetura, fluxo, sequência, fluxo de dados e estados.
- `@wenaixi/dsh-superpower` 8.1.2 — Pacote de competências de engenharia. Quinze competências de engenharia superpowers, disponíveis em chinês e inglês.
- `@yolk_vat-y/dsh-project-memory` 0.7.1 — Memória do projeto. Indexa documentos (PDF, Markdown) e símbolos de código para que as perguntas seguintes sejam respondidas por pesquisa em vez de releitura.
- `dsh-api-client` 0.2.0 — Depuração de API. Envia pedidos HTTP e mostra as respostas dentro do editor, para trabalho de integração de interfaces.
- `dsh-better-sidebar` 0.32.1 — Uma barra lateral melhor. Combina árvore de ficheiros, editor, alterações, tarefas e chat lateral numa única coluna, independente por sessão; expõe ainda aos outros plugins um serviço de registo de separadores laterais e visualizadores de ficheiros.
- `dsh-config-manager` 0.12.0 — Gestor de configuração. Cópia de segurança, restauro, exportação, importação, migração e sincronização da configuração do DSH, para levar o ambiente a outra máquina ou após reinstalar.
- `dsh-context` 0.87.1 — Visibilidade e gestão do contexto. Mostra a ocupação atual do contexto e comprime quando se aproxima do limite.
- `dsh-design` 0.2.0 — Habilidades de sistema de design. Restringe decisões de design e usa `design_audit` para medir escala tipográfica, contraste, espaçamento e desvio de paleta em páginas renderizadas.
- `dsh-doc-reader` 0.2.0 — Leitor de documentos. Extrai o corpo de texto de PDF, Word e formatos semelhantes, para que o modelo leia o documento e não apenas o nome do ficheiro.
- `dsh-excel-chat` 0.45.0 — Conversa em folhas de cálculo. Manipula folhas de Excel em linguagem natural sem memorizar funções nem coordenadas de células.
- `dsh-find-plugins` 0.3.0 — Pesquisa de plugins. Pesquisa plugins em cinco catálogos da comunidade e faz pesquisas em tempo real no GitHub e no npm.
- `dsh-github-skills` 0.2.1 — Competências de fluxo de trabalho do GitHub. Adaptadas das competências de GitHub do OpenAI Codex.
- `dsh-image-gen` 0.10.2 — Geração de imagens. Liga-se ao Gemini, OpenAI e fornecedores semelhantes para criar e editar imagens.
- `dsh-mcp-connector` 0.2.120 — Conector MCP. Liga serviços MCP e oferece pesquisa e invocação unificadas de ferramentas entre eles.
- `dsh-nonead-prompt-recall` 0.8.8 — Histórico de entrada. Carregue em ↑ num compositor vazio para recordar a instrução anterior.
- `dsh-nonead-universal-robots` 0.8.5 — Braços robóticos UR. Controla braços Universal Robots diretamente em linguagem natural, sem escrever scripts à mão.
- `dsh-nonead-ursim` 0.3.13 — Simulação UR. Programa o movimento do braço num simulador offline, para validar uma trajetória antes de mexer em hardware real.
- `dsh-ppt-master` 6.1.0 — Geração de apresentações. Produz diapositivos a partir do conteúdo fornecido.
- `dsh-remotion` 0.13.1 — Produção de vídeo. Renderiza vídeo a partir de um projeto React dentro do DSH.
- `dsh-rewind-plugin` 0.19.2 — Recuo da conversa. Recua a conversa na mesma janela e restaura com ela os ficheiros do espaço de trabalho.
- `dsh-superagent` 0.1.0 — Protótipo de superagente. Monitora GitHub e Feishu, transforma solicitações autorizadas em tickets executados em sessões separadas, e um painel web reúne o que precisa de uma pessoa (protótipo de pesquisa da DeepSeek, não um produto oficial).
- `dsh-univer-office` 0.4.0 — Documentos Office. Integração do DSH com o Univer para folhas de cálculo, documentos e apresentações.

## 2.2.4 — 2026-10-31

Atualização de versão sem mudanças funcionais:

- Versão: produto 2.2.3 → **2.2.4** (ambos os workspaces de desktop sincronizados).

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
