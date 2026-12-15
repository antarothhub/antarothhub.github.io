# Auditoria geral do Antaroth Hub v13

13/12/2026 · Base `0ffa5e6f5b774cf53c1f884b99fae335146edaf2` · Investigação e planejamento

## Acompanhamento na v14

A revisão de fidelidade resolveu os dois achados P2 de regras listados abaixo. O estado registrado nos achados continua sendo o da auditoria de v13.

| Achado de v13 | Situação na v14 |
| --- | --- |
| Lexo’h podia digitar saldo acima do máximo | **Resolvido.** A edição segue o limite do incremento, preserva reduções de saldos legados e usa o termo Dados de Névoa. |
| As referências de Becky omitiam efeitos de Espelho d’água e Derrubar | **Resolvido.** Ficha, projeção e novos HTMLs exibem a redação oficial. Os efeitos em terceiros e as condições que dependem de Alice continuam na mesa. |

A mesma revisão restituiu os textos de Mártir e Escolhido e distinguiu a recarga de Invólucro da Dor do descanso longo. O teste de regras e projeção e os cenários focados de navegador passaram. Os demais achados técnicos e critérios de estabilidade seguem no estado desta auditoria.

## Estabilização local · etapa 1 após a v14

Base publicada informada: `7ca9a78`. A coluna de situação abaixo registra as correções locais. As seções históricas descrevem a versão examinada à época.

| Achado | Situação nesta etapa |
| --- | --- |
| P1 · Exportação preparada antes da última edição | Corrigido. A ação de baixar ou compartilhar carrega o snapshot exato preparado. A sessão HTML só registra a exportação como atual se o snapshot for igual ao estado corrente, incluindo edições ainda pendentes. Um arquivo anterior permanece disponível e a edição nova mantém o aviso de saída. |
| P2 · HTML de Luccis acima do limite de reimportação | Corrigido no escopo da etapa 1. O exportador incorpora cada módulo uma vez. A validação do snapshot mantém os limites existentes, verifica a identidade da ficha e lê somente o bloco inerte. Se a embalagem exceder o teto de HTML, o exportador informa o caminho pelo JSON antes de gerar um arquivo irrecuperável pelo Hub. |
| P1 · A sexta ficha interrompe a consulta | Corrigido localmente. As assinaturas de leitura já publicadas retornam seus conjuntos de quatro ou cinco fichas. A assinatura nova filtra os IDs solicitados pela tela, usando a autorização de leitura existente. Uma linha fora do catálogo ativo deixa as cinco leituras atuais disponíveis. |
| P2 · Divergência na leitura de marcadores de formato | Corrigido para a projeção. A Câmara identifica a ficha pelo ID autorizado e aplica o contrato de leitura de cada ficha, inclusive o validador versionado de Eblis também usado na sincronização. Campos extras aceitos pelos contratos anteriores continuam preservados. O servidor conserva a validação histórica, pois um bloqueio novo antes da checagem do UUID pode quebrar reenvios idempotentes e restauração. |

A migração [de escopo do Observatório](../supabase/migrations/20261214120000_antaroth_observatory_projection_scope.sql) foi preparada para o ambiente descartável. Os contratos de escrita, RLS, vínculo e histórico permanecem os mesmos. A versão local usa cache v15 para atualizar o código offline. Nenhuma migração oficial ou publicação integra esta etapa.

### Evidências da etapa

- As regressões de backup em Chromium e WebKit confirmaram que baixar JSON ou HTML anterior mantém o aviso de saída e informa que há alterações mais recentes. A conclusão assíncrona de um compartilhamento reconhece o arquivo que iniciou aquela operação. O HTML de Luccis com dados próximos de 256 KiB e caracteres escapados foi reimportado com todos os campos, e arquivos acima de 4 MiB continuaram recusados. A abertura autônoma e a reexportação passaram com a rede bloqueada. [Download anterior e compartilhamento](../tests/test_mobile.py) · [Limites e recuperação](../tests/test_luccis.py)
- A recuperação legada foi exercitada com um HTML de Luccis de 4.622.485 bytes, gerado a partir do commit publicado da v14. O importador manteve a recusa acima de 4 MiB. A cópia autônoma, aberta localmente, exportou JSON e a versão nova importou o documento com todos os campos intactos. Esse é o caminho de recuperação para HTMLs do Hub de origem conhecida que já excedam o teto do importador.
- A regressão do Observatório abriu as cinco fichas no Chromium com uma sexta concessão sintética. Exercitou o fallback na base da v14 e a consulta por lista após a migração em PostgreSQL, Supabase Auth e PostgREST descartáveis. As chamadas anteriores retornaram quatro ou cinco fichas. A nova consulta recusou jogadores, anônimos e o papel de serviço. A comparação antes e depois confirmou documentos, titulares, históricos e concessões idênticos. [Teste](../tests/test_observatorio_scope.py)
- Testes de compatibilidade da projeção e da API passaram em Node. Em ambiente descartável, a Nyara preservou uma habilidade personalizada, um marcador legado e campos extras ao gravar, reenviar, ler o histórico e restaurar a revisão original. [Projeção](../tests/observatorio-sheet-view.test.mjs) · [Gravação e restauração](../tests/test_document_compatibility.py)
- As suítes focadas de persistência e sincronização passaram. Foram exercitados concorrência entre abas e sessões, expiração e renovação, resposta perdida após gravação, réplica idempotente, histórico, restauração, isolamento, quota e transações abortadas em ambiente descartável. [Testes de armazenamento](../tests/test_sheet_storage.py) · [Eblis](../tests/test_eblis_sync_browser.py) · [Sincronização compartilhada](../tests/test_nyara_sync_browser.py) · [API descartável](../tests/test_supabase_pilot.py)

A próxima etapa pode retomar os demais itens P2 e P3 após o aceite da estabilização. Permanecem o fallback do worker diante de erros HTTP, o comportamento durante atualização parcial, os avisos e o foco da Câmara, a matriz de publicação, a transição de origens, o custo de consultas e as permissões efetivas hospedadas. A situação em que a quota impede persistir um rascunho antes de sair continua documentada. Fechar a página pode perder dados mantidos somente em memória após uma falha local.

## Estabilização local · etapa 2

Retomada em 14/12/2026, sobre a v14 e as correções locais da primeira etapa. Os seis objetivos estão concluídos no escopo local e têm evidências na tabela. Os achados originais continuam no relato histórico de v13.

| Prioridade | Resultado local | Evidência |
| --- | --- | --- |
| Cache offline | O pacote v16 verifica a integridade dos recursos públicos antes de aceitar uma atualização. Uma geração completa continua servindo as abas existentes enquanto a nova aguarda. Uma publicação parcial com HTTP 200 e recurso de outra versão é recusada. Uma cópia já em cache também cobre HTTP 503 e 404. A ficha informa preparação, disponibilidade, espera ou falha de atualização. | Duas gerações, falha HTTP, recurso divergente, duas abas e reabertura mantendo o PV no IndexedDB. [Regressão](../tests/test_offline_release.py) |
| Rascunhos e falhas de armazenamento | A ficha mantém o rascunho na aba, informa como tentar salvar de novo ou exportar e conserva a proteção de saída. Uma falha de gravação bloqueia a saída da conta antes que a ficha vinculada seja substituída. A exportação continua disponível. Nenhum armazenamento paralelo foi acrescentado. | Quota de gravação simulada, descarga JSON, retomada e persistência local nas cinco fichas. Conta fictícia da Nyara com falha na fila local, tentativa de sair, exportação e novo salvamento antes de sair. [Regressão](../tests/test_draft_protection.py) |
| Estado de leitura do Observatório | Uma atualização da ficha aberta conserva a seção expandida, o foco e a posição de leitura relativas à seção ainda disponível. | Revisão simulada com atualização acima da seção lida. O teste confere expansão, foco e posição no diálogo. [Regressão](../tests/test_live_interfaces.py) |
| Conexão das Comunicações | A consulta de Alice e a caixa do jogador mantêm as últimas mensagens durante falha e retiram o aviso quando uma consulta volta a funcionar. A conexão tem estado distinto do envio e da confirmação de leitura. | Falha inicial, perda após uma leitura bem-sucedida e recuperação, com histórico e composição preservados. [Regressão](../tests/test_live_interfaces.py) |
| Salvamento mobile | As cinco fichas exibem o estado no painel fixo de combate. O estado acompanha a ficha ao navegar pelas seções e mantém o anúncio acessível sem duplicar a mensagem de Arquivo. | Indicador visível fora de Arquivo durante falha e nova gravação. [Regressão](../tests/test_draft_protection.py) |
| Modos de publicação | Todos preservam a sincronização das cinco fichas. `vigilancia` habilita a leitura das cinco fichas concedidas. `comunicacoes` acrescenta mensagens. Cada modo tem uma identidade de cache própria. | Testes do pacote e Câmara em ambos os modos com Auth/PostgREST descartáveis, usando o fallback e a migração da primeira etapa. [Pacote](../tests/test_site_publico.py) · [Câmara](../tests/test_observatorio_scope.py) |

A proteção de rascunho depende de manter a aba aberta até concluir a gravação ou exportar o arquivo. Se o sistema encerrar o navegador enquanto o armazenamento estiver indisponível, os dados que existirem apenas em memória podem se perder. A proteção local da geração passa a valer quando o worker v16 assume. A primeira visita e as abas ainda controladas por um worker anterior seguem o comportamento daquela versão. A leitura e o envio de mensagens continuam dependendo de conexão e sessão autorizada.

### Pendências de desempenho

- Reduzir o volume de consultas do Observatório em função da revisão e paginar Comunicações. Medir tempo, tráfego e uso de memória com histórico e fichas representativos.

### Pendências de infraestrutura

- Atualizar as Actions que ainda declaram Node 20 e validar o artefato sem publicação.
- Conferir as ACLs efetivas hospedadas pelo procedimento autorizado e acompanhar a transição do domínio legado por dispositivo. A migração da primeira etapa segue apenas local.

### Pendências de manutenção

- Documentar o roteiro de extensão do catálogo e os limites de compatibilidade entre clientes, versões e origens.
- Completar a validação em aparelhos físicos e com leitores de tela. A harmonização cromática e as decisões de mecânica já registradas seguem em etapas próprias.

## Estabilização local · etapa 3

Retomada em 14/12/2026 sobre a v16 local. Os achados de v13 e as evidências das etapas anteriores permanecem no relatório. As medições abaixo usam dados fictícios, Chromium via Nix, PostgreSQL, Supabase Auth e PostgREST em loopback.

### Desempenho

**Observatório.** A Câmara envia as revisões que já tem em memória. Cada ciclo revalida a sessão e as concessões. O servidor retorna metadados nas revisões conhecidas e o documento nas demais. Uma concessão revogada retira a ficha da lista e fecha sua consulta aberta. As assinaturas anteriores continuam disponíveis e o cliente usa fallback quando a nova assinatura não existe. [SQL](../supabase/migrations/20261214121000_antaroth_observatory_document_revisions.sql) · [Regressão comparativa](../tests/test_observatorio_revisions.py)

| Ciclo com cinco fichas fictícias de cerca de 24 KiB cada | Corpo JSON v16 → etapa 3 | Projeções v16 → etapa 3 |
| --- | ---: | ---: |
| Primeira leitura | 127.289 → 127.379 B | 5 → 5 |
| Nenhuma revisão mudou | 127.289 → 704 B | 5 → 0 |
| Uma ficha mudou | 127.289 → 26.021 B | 5 → 1 |

Uma consulta é feita a cada 16 s em regime periódico com a Câmara visível nas duas versões (3,75 por minuto), além dos eventos de abertura e retomada. A medição de DOM contou uma reconstrução do resumo antes e zero depois num ciclo sem mudança. Uma nova revisão manteve uma reconstrução do resumo e uma atualização do diálogo aberto. A redução de volume é de 99,4% sem mudanças e 79,6% com uma ficha alterada. A consulta interna no banco ainda percorre as fichas autorizadas.

**Comunicações.** A caixa aberta e o histórico de Alice exibem 20 mensagens por página, com as fixadas primeiro. Com a caixa fechada, chega apenas o estado de não lidas. No histórico de Alice, a mesma resposta traz os destinatários atuais. A consulta periódica de uma página ou de seus indicadores retorna apenas uma marca quando o conteúdo é igual. Os recibos continuam explícitos, e uma consulta da ficha permanece restrita ao destinatário autenticado. O cliente usa as consultas antigas quando as novas não estão disponíveis. [SQL](../supabase/migrations/20261214122000_antaroth_comms_pagination.sql) · [Regressão comparativa](../tests/test_comunicacoes_paginacao.py)

| 120 mensagens coletivas com três recibos e uma mensagem privada | Primeira carga v16 → etapa 3 | Ciclo estável v16 → etapa 3 | RPCs em 120 s v16 → etapa 3 |
| --- | ---: | ---: | ---: |
| Histórico de Alice aberto | 76.777 → 12.547 B | 76.777 → 62 B | 28 → 4 |
| Caixa do jogador aberta | 60.969 → 10.324 B | 60.969 → 62 B | 15 → 4 |
| Caixa do jogador fechada | 60.969 → 150 B | 60.969 → 62 B | 15 → 4 |

O cenário de 120 s inclui a consulta inicial e o polling da aba visível, sem eventos manuais. O intervalo passou de 9 s em Alice e 8 s nas fichas para 30 s. Abrir, voltar à rede e retornar à aba mantêm a consulta imediata. Uma nova mensagem ou fixação pode deslocar a posição das mensagens entre páginas. A página em uso é recalculada na próxima consulta. O banco calcula a marca sobre a página autorizada a cada consulta.

Na primeira renderização, a lista passou de 121 entradas para 20 em Alice e de 120 para 20 no jogador. Um ciclo sem alteração continua sem reconstruir a lista. No Chromium, a página mudou com uma substituição da lista por navegação ou mudança visível no histórico. A regressão de desktop e 320 px exercitou teclado, foco nos limites da paginação, toque, fixação, recibos, contagem de todas as páginas e descarte da caixa em memória quando o servidor revoga o acesso. [Teste de navegador](../tests/test_comunicacoes_paginacao_browser.py)

Os valores comparam o corpo HTTP antes de compressão e excluem cabeçalhos, autenticação, chamadas de escrita e eventos extras. As reduções indicam menor exposição à quota de tráfego, sem equivaler ao consumo faturado. O plano gratuito anuncia 5 GB de saída, 5 GB de saída em cache e 500 MB de banco. A medição local não estima o consumo hospedado. [Plano gratuito do Supabase](https://supabase.com/pricing)

### Infraestrutura e manutenção

- **P2 · Node 20 e cobertura do workflow.** As Actions estão fixadas por SHA de versões oficiais. O checkout, o setup e o deploy usam Node 24. O upload para Pages chama a versão oficial de upload de artefato que usa Node 24. O job de pacote roda as suítes Node de regras e contratos antes dos testes dos três modos. As permissões seguem `contents: read` e, somente no job de publicar, `pages: write` e `id-token: write`. O pacote continua com a lista pública existente e o manifesto associa os arquivos ao cache v16. [Workflow](../.github/workflows/pages.yml) · [Node 20 nos runners](https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/)
- **ACLs e migrações.** O inventário SQL somente leitura registra as versões, assinaturas, permissões efetivas, papéis e políticas sem ler documentos ou mensagens. O inventário passou em base descartável antes e após a sequência. As permissões anteriores foram preservadas e as quatro novas assinaturas públicas são executáveis somente por `authenticated` entre os papéis da API, sem direito de delegação. A preparação mantém as migrações registradas intactas e separa, em ordem, escopo da Câmara, leitura por revisão e paginação. A conferência no projeto oficial e o registro das três novas versões dependem de uma operação autorizada. [Inventário SQL](verificar-permissoes-supabase.sql) · [Ordem e critérios](operacao-supabase.md)
- **P3 · Documentação operacional.** Os contratos legados, as cinco fichas da publicação e a demonstração com três contas foram explicitados. O roteiro de extensão registra as etapas futuras para Nacht. O roteiro de desativação do endereço antigo depende da confirmação de filas e backups por pessoa, dispositivo e perfil, com opção de reabrir a mesma origem se houver pendência. [Observatório](observatorio-acesso.md) · [Comunicações](observatorio-comunicacoes.md) · [Extensão](extensao-ficha.md) · [Encerramento do legado](migracao-endereco.md)

### Verificações locais

- 63 testes Node de regras, projeção e contratos. Os dois casos novos cobrem a escolha de assinaturas anteriores somente quando a nova está ausente e preservam a recusa de acesso. [Contratos](../tests/eblis-cloud-api.test.mjs)
- 12 testes focados de integração e navegador, incluindo sexta concessão sintética, preservação das cinco fichas, sessão revogada, concorrência da interface com a atualização, recibos, acesso e cache sob falha HTTP ou geração incompleta. [Escopo da Câmara](../tests/test_observatorio_scope.py) · [Atualizações da interface](../tests/test_live_interfaces.py) · [Cache](../tests/test_offline_release.py)
- Dois testes de empacotamento verificaram os três modos e a prévia isolada. A composição do pacote e a geração do manifesto foram verificadas localmente. [Pacote público](../tests/test_site_publico.py)

### Limitações para a validação final

- A primeira execução do workflow atualizado no runner hospedado e a conferência das permissões no banco oficial ainda dependem de autorização. As medições são locais, com fichas e mensagens fictícias.
- A transição do domínio depende da confirmação de que nenhum perfil dos jogadores guarda edição pendente. O endereço legado permanece ativo.
- Faltam testes em Chrome Android e Safari iOS físicos, leitor de tela, retorno da suspensão e troca de versão sob rede oscilante. A harmonização da roda e as arbitragens da mestra continuam em etapas próprias. [Validações físicas](extensao-ficha.md#validações-que-exigem-pessoas-ou-dispositivos) · [Arbitragens](#questões-que-dependem-da-mestra)

## Encerramento técnico · candidata v16 · 15/12/2026

A candidata reúne a revisão de fidelidade da v14 e as três etapas da estabilização. Os relatos abaixo conservam a evidência original da v13. Em 15/12, a `main` oficial continuava em `7ca9a78`.

| Situação | Resultado consolidado |
| --- | --- |
| Resolvido na v14 | Redação oficial, limite dos Dados de Névoa e descrições de Espelho d’Água e Derrubar. Os critérios de mesa seguem nas pendências de regras. |
| Resolvido na etapa 1 | A exportação reconhece o snapshot efetivamente baixado. HTMLs válidos próximos do limite têm reimportação testada, com recuperação por JSON para HTMLs antigos acima do teto. A Câmara aceita as fichas atuais diante de uma sexta concessão sintética. A projeção segue os formatos por personagem. O contrato de escrita preserva revisões, campos de extensão e a habilidade personalizada da Nyara. |
| Resolvido na etapa 2 | Cache diante de erros HTTP e atualização parcial, proteção de rascunhos com falha de gravação e saída de conta, indicador móvel de salvamento, foco e posição da Câmara, recuperação da conexão em Comunicações e consistência dos três modos de publicação. |
| Resolvido na etapa 3 | Leitura da Câmara por revisão, paginação das Comunicações e atualização condicional, fluxo de validação automatizada no Node 24, instruções da Câmara, procedimentos de migração, recuperação, transição de origens e extensão do catálogo. |
| Conferido no encerramento | Catálogo oficial em transação somente leitura, RLS e ACLs efetivas, exclusão do esquema privado na Data API e cadastro público e anônimo desativados. Histórico de 11 versões com três pendentes, em ordem conhecida. A última migração passou em PostgreSQL 17.12 com executor não superusuário e associação de papel equivalente à oficial. [Conferência oficial](operacao-supabase.md#conferência-oficial-de-15122026) |

### Evidência integrada

- Passaram 63 testes Node, 74 testes Python na bateria integrada com Chromium e serviços descartáveis, 13 cenários adicionais em WebKit emulado, uma regressão de permissões do executor em PostgreSQL 17.12 e três testes do hook do Maestro. A bateria inclui as cinco fichas, Observatório, Comunicações, cache, formatos de backup e os três modos de publicação.
- A primeira bateria detectou dois pressupostos nos testes. O teste de Luccis esperava a confirmação remota antes do intervalo novo de consulta. Passou a exercitar a atualização imediata ao voltar à Câmara. O servidor do teste offline usava `Last-Modified` com resolução de segundos e podia devolver o worker anterior para duas gerações gravadas no mesmo segundo. A fixture passou a servir o worker atual nesse cenário. A bateria integrada foi repetida com aprovação.
- Os três modos geraram 97 arquivos cada. Em `comunicacoes`, o pacote tem 1.270.847 bytes sem compressão, com as cinco fichas e o manifesto da geração v16. A inspeção da lista pública confirmou a exclusão da arte descartada, SQL, testes e documentação interna. [Pacote público](../tests/test_site_publico.py)

- A bateria de sincronização e histórico exerceu edição concorrente, falhas de rede e de armazenamento, reenvio idempotente, sessão expirada, recusa ao acesso cruzado e recuperação. Em Nyara, gravou, reexecutou e restaurou um documento fictício com habilidade personalizada, marcador legado e extensão desconhecida. [Contrato da Nyara](../tests/test_document_compatibility.py) · [Concorrência e recuperação](../tests/test_supabase_pilot.py) · [Fila no navegador](../tests/test_nyara_sync_browser.py)
- No ensaio de transição com PostgreSQL 17.12, as assinaturas antigas de quatro e cinco fichas e as chamadas completas de Comunicações permaneceram válidas em cada parada, da base v14 até a terceira migração. A leitura nova por revisão e a caixa paginada foram conferidas após suas versões. Permaneceram iguais documentos, revisões, titularidades, concessões, contas fictícias, mensagens e recibos. O cliente atual exercitou o fallback em base anterior, e a regressão da sexta ficha exercitou o catálogo expandido. [Escopo](../tests/test_observatorio_scope.py) · [Leitura por revisão](../tests/test_observatorio_revisions.py) · [Paginação e executor](../tests/test_comunicacoes_paginacao.py)
- Um backup lógico da base fictícia anterior às três migrações foi restaurado em outro cluster PostgreSQL 17.12 com os papéis já provisionados. Compararam-se contagem e assinatura de dez relações, incluindo documentos, histórico, titularidades, concessões, comunicações, contas e identidades de teste e o registro de migrações. Essa evidência cobre o ensaio descartável. A confirmação de uma cópia oficial recuperável permanece no roteiro de implantação. [Backup e recuperação](publicacao-estabilizacao.md#2-verificar-backups-e-a-recuperação)

### Pendências e decisão

- **Antes de implantar.** O operador deve confirmar um backup oficial recuperável, conferir o plano de migrações com a sessão administrativa adequada, verificar o catálogo após a aplicação e confirmar a execução do Pages no SHA aprovado. O ensaio passou sem impedimento técnico conhecido no código da candidata. A implantação oficial permanece condicionada a esse procedimento. [Roteiro manual](publicacao-estabilizacao.md)
- **Verificação humana.** Validar aparelhos físicos, leitor de tela, teclado virtual, suspensão e rede oscilante. A remoção do legado permanece condicionada à verificação com os jogadores de filas, revisões locais e backups por perfil e dispositivo. HTMLs previamente exportados preservam as regras da sua época. [Roteiro de transição](migracao-endereco.md#3-encerrar-a-transição)
- **Decisões de produto e mesa.** A paleta da roda segue em pauta própria. Permanecem as [questões da mestra](#questões-que-dependem-da-mestra) e a decisão de endurecimento sobre revogação imediata de JWT de jogador e confirmação coletiva durante troca administrativa de titular. A Câmara e Comunicações já validam sessão vigente. O histórico de mensagens segue privado.
- **Limites de cobertura.** Os resultados cobrem as revisões e combinações do ensaio. Falta medir custo e latência com uso hospedado, exercitar uma atualização de worker com fila autenticada pendente num aparelho físico e testar encerramento pelo sistema móvel enquanto o único rascunho está em memória. Nenhuma ficha nova é pré-requisito para verificar esses cenários. [Critérios do Maestro](maestro.md#auditoria-e-aceite-de-fichas)

## Resumo executivo

A v13 está publicada e os fluxos principais funcionaram em ambiente descartável. A auditoria encontrou problemas que os testes de fluxo feliz não detectam, entre eles o risco de perder uma edição após baixar uma versão anterior do HTML, a incompatibilidade prevista da Câmara do Observatório com uma sexta ficha, o uso simultâneo de regras divergentes entre as duas origens e a indisponibilidade de uma ficha já armazenada quando o servidor responde com erro HTTP para um módulo.

P0 significa risco crítico de comprometimento ou perda irreversível generalizada. P1 exige atenção antes de expandir o Hub. P2 causa degradação funcional, de integridade ou manutenção com alcance limitado. P3 é melhoria de baixo impacto. Nenhum P0 foi confirmado no escopo verificado. As permissões efetivas da instalação hospedada permanecem uma verificação pendente.

## Escopo e evidências

| Frente | Evidência e limite |
| --- | --- |
| Versão e hospedagem | Roda oficial e legado devolveram HTTP 200 por GET. Os SHA-256 de `eblis-offline-worker.js`, `js/observatorio-api.js` e `fichas/becky.html` oficiais coincidiram com `0ffa5e6`. O legado entregou worker v11. A configuração pública confirmou Comunicações e Luccis nas duas origens e Becky somente na atual. A execução de Pages v13 teve sucesso. [Execução oficial](https://github.com/antarothhub/antarothhub.github.io/actions/runs/49134240581) · [Hub oficial](https://antarothhub.github.io/) · [Endereço legado](https://sos4824345.github.io/antaroth-hub/) |
| Regras | Regras gerais, cinco fichas, documentação técnica, Sistema Torres e Classes Torres. As decisões da mestra documentadas foram tratadas como tais. A classe da Nyara permanece sem confirmação. |
| Integridade e segurança | Leitura dos validadores JS e SQL, Auth, RLS, RPCs, funções administrativas, importações e conteúdo do pacote. As suítes usaram PostgreSQL 18.7, Supabase Auth e PostgREST locais, com contas fictícias. A consulta somente leitura ao catálogo oficial foi recusada pelo conector por falta de permissão. Com isso, grants efetivos, configuração hospedada dos esquemas e políticas administrativas vigentes não foram revalidados. |
| Persistência | IndexedDB, revisões, fila, conflito, resposta perdida e recuperação. Um teste adicional serviu `af41f55` e `0ffa5e6` em duas origens de loopback com o mesmo banco descartável. O fluxo confirmou login independente, caches v11/v13 e propagação de uma gravação legítima do legado para o atual. |
| Offline, interface, Observatório e Comunicações | Pacote servido localmente. Chromium em desktop e Chromium e WebKit em mobile emulado. Foram examinados reabertura offline, HTML autônomo, roda, abas, foco, mensagens, consulta e fluxo com rede degradada. Dispositivos físicos, tecnologias assistivas reais e leitores de tela ficaram fora da aferição. |
| Arquitetura e desempenho | Medição de tamanho dos arquivos gerados, dependências estáticas, renderização e coleta periódica. As medições são locais, sem perfil representativo de tráfego, latência, CPU ou memória dos jogadores. |

O pacote `comunicacoes` gerou 96 arquivos e 1.219.069 bytes sem compressão. O worker listou 74 arquivos, 935.321 bytes nominais, além do alias da raiz. Todos os caminhos nominais existiam no artefato. A inspeção do pacote e da lista de publicação não identificou SQL, documentação interna, testes, backups de jogadores ou material de chave privada. A configuração contém a chave publicável necessária à API. A busca por padrões no pacote não equivale a uma auditoria de todos os segredos do histórico Git. [Gerador](../tests/site_publico.py) · [Teste de isolamento](../tests/test_site_publico.py) · [Worker](../eblis-offline-worker.js)

## Achados técnicos

### P1 · O download de um backup antigo libera a saída com alterações novas numa sessão HTML

**Reproduzido em Chromium a 390 px com Eblis e Becky.** No HTML autônomo, preparar um download captura o estado daquele momento. Alterações posteriores podem coexistir com o botão de baixar o arquivo antigo. O clique marca o estado corrente como exportado, embora os bytes baixados ainda representem a cópia anterior. O aviso de saída desaparece e fechar a página descarta as mudanças posteriores. O código compartilhado de Becky também é usado por Nyara, Lexo’h e Luccis. A reprodução em navegador foi feita em Eblis e Becky. [Download preparado](../js/eblis-mobile.js) · [Histórico e exportação de Eblis](../js/eblis-page.js) · [Arquivo compartilhado](../js/nyara-archive.js) · [Sessão HTML compartilhada](../js/character-sheet-offline.js) · [Sessão HTML de Eblis](../js/eblis-offline.js)

**Reprodução.** Abra localmente o HTML exportado em viewport mobile. Registre a anotação A, prepare o JSON e, antes de baixar, registre a anotação B. Baixe pelo link já preparado. O JSON contém A, a ficha exibe B e o aviso de saída deixa de existir. **Proposta.** Registrar exatamente qual revisão ou snapshot foi exportado e conservar o aviso enquanto houver uma edição posterior. Se a interface optar por invalidar o download, orientar como gerar outro sem perder o rascunho. Cobrir download e compartilhamento.

### P1 · Uma sexta ficha pode interromper a leitura das cinco anteriores

**Confirmado no contrato do código.** As duas assinaturas de `antaroth_observe_sheets` distinguem a inclusão de Becky, mas a resposta admite outro personagem habilitado e concedido por Alice. A Câmara da v13 rejeita o lote inteiro acima de cinco linhas ou ao encontrar um ID fora do catálogo aceito. O mesmo padrão ameaça a versão legado. A v13 ainda funciona com as cinco fichas atuais. [RPCs](../supabase/migrations/20261213153248_antaroth_becky_schema.sql) · [`rowsOf` e `visibleIds`](../js/observatorio-vigilancia.js)

**Verificação proposta.** Numa fixture com uma sexta ficha sintética e concessão de leitura, abra as Câmaras antigas e a atual e confirme que as cinco fichas existentes continuam consultáveis. Definir um contrato de consulta versionado ou parametrizado por capacidades, com escopo conferido no servidor. Cobrir o retorno parcial, os IDs desconhecidos e as duas assinaturas atuais antes de conceder consulta à Nacht.

### P2 · O endereço legado continua aplicando regras anteriores

**Confirmado por inspeção e teste descartável com duas origens.** Um salvamento legítimo feito na v11 apareceu na v13, e ambos mantiveram sessão e cache próprios. No código v11 de Eblis, o bônus do Dogma da Dor aos aliados permanece fixo em +1d4. Na v13, o nível 6 já apresenta +1d8. A divergência afeta a consulta e o jogo mesmo que o documento remoto seja compartilhado. O experimento não demonstrou perda de campos entre versões. HTMLs arquivados também mantêm as regras do momento da exportação. [Migração de endereço](migracao-endereco.md) · [Regras de Eblis](eblis-regras.md) · [Exportador](../js/eblis-export.js)

**Reprodução descartável.** Sirva o commit legado `af41f55` e a v13 em portas diferentes com o mesmo banco fictício. Abra o Eblis no nível 6 em ambas, confira a Dor e altere uma anotação legítima apenas no legado. Compare a revisão exibida na v13. **Proposta.** Organizar a transição por perfil e dispositivo, confirmar fila e exportação antes de aposentar a origem antiga e registrar a versão de regras nos HTMLs. Uma futura incompatibilidade de formato exige teste de ida e volta e política de escrita para clientes antigos.

### P2 · O cache não cobre falhas HTTP de recursos já armazenados

**Confirmado em Chromium.** Com a v13 controlando a página e a Becky já no CacheStorage, um 503 no módulo principal fez a ficha ficar sem inicialização e sem mensagem. Com o navegador integralmente offline, a mesma ficha abriu pelo cache. O worker só consulta o cache quando `fetch` rejeita. A seleção de cada recurso de forma independente também permite mistura de gerações numa troca parcial, risco identificado em código e ainda sem reprodução completa. [`fetch` e instalação do worker](../eblis-offline-worker.js) · [`openCharacterSheet`](../js/character-sheet-online.js)

**Reprodução descartável.** Aqueça a ficha de Becky, configure o servidor local para devolver 503 apenas para `js/becky-online.js` e recarregue. Repita sem rede e compare. **Proposta.** Recuperar a última geração compatível diante de falhas transitórias ou mostrar erro acionável. Testar também 503, recurso ausente, instalação incompleta e documento antigo.

**Atualização v12→v13, também reproduzida.** Em uma origem descartável com duas abas e Nyara salva localmente com 12 PV, publique apenas na cópia local a v13 após a v12. Becky abriu online, mas ficou inacessível offline enquanto o worker v12 controlava as abas e o v13 aguardava. Após fechar as duas abas, a v13 assumiu, Becky reabriu offline e os 12 PV de Nyara continuaram salvos. O ciclo de espera do worker é esperado. Falta à interface indicar quando a nova versão está pronta para uso offline. Mostrar a prontidão e coordenar a atualização com edições não salvas. A mesma transição com fila autenticada pendente ainda precisa de um teste específico.

### P2 · Formatos aceitos na edição podem ficar indisponíveis no Observatório

**Confirmado em leitura de código, sem ocorrência em fichas reais.** Os validadores de Nyara, Lexo’h e Luccis recusam subconjuntos diferentes dos marcadores de outras fichas. Os respectivos validadores SQL repetem parte dessa assimetria. A projeção recusa todos os marcadores conhecidos que conflitam com o personagem. Isso pode deixar um documento aceito no próprio espaço sem projeção. O isolamento por conta e o identificador do envelope são controles distintos. [Projeção](../js/observatorio-sheet-view.js) · [Nyara](../js/nyara-rules.js) · [Lexo’h](../js/lexoh-rules.js) · [Luccis](../js/luccis-rules.js) · [Migrações](../supabase/migrations/)

**Verificação proposta.** Exercitar uma tabela de compatibilidade de versões com casos sintéticos em importação, gravação e leitura, com dados sem conteúdo executável. **Proposta.** Unificar a política dos marcadores reservados, registrar campos de extensão e preparar diagnóstico e recuperação de documentos anteriores antes de endurecer o contrato.

### P2 · O modo `vigilancia` omite duas fichas ativas

**Confirmado na geração do pacote.** A documentação apresenta o modo como leitura sem Comunicações. Os flags que ativam Luccis e Becky na Câmara são exclusivos de `comunicacoes`, assim como os arquivos de configuração que habilitam sua sincronização. Publicar `vigilancia` após `comunicacoes` deixaria as duas fichas “Em preparo” na Câmara. O workflow v13 publicado usa o pacote conectado. [Integração](observatorio-integracao.md) · [`prepare_release`](../tests/site_publico.py) · [`prepareWatch`](../js/observatorio-vigilancia.js)

**Reprodução.** Gere os dois modos localmente, compare as configurações resultantes e abra a Câmara com o mesmo servidor descartável. **Proposta.** Declarar a matriz de capacidades e manter as cinco fichas na leitura e na sincronização quando o objetivo do modo for retirar somente Comunicações. Fazer o teste afirmar essa matriz.

### P2 · Atualização remota interrompe a consulta aberta

**Reproduzido em Chromium com a fixture de Auth e PostgREST.** Uma revisão nova reconstrói o conteúdo do diálogo da ficha, descartando seções expandidas e o foco. **Reprodução.** Alice expande e foca Perícias de Eblis. O titular salva uma alteração fictícia de Vida de 18 para 14. Ao devolver o foco normal à Câmara, a leitura atualiza para 14, fecha Perícias e perde o foco do resumo. **Proposta.** Atualizar apenas o necessário ou conservar expansão, foco e posição por identidade dos controles. [Consulta e atualização](../js/observatorio-vigilancia.js) · [Renderização](../js/observatorio-sheet-view.js)

### P2 · Aviso de conexão das Comunicações pode ficar defasado

**Confirmado por fluxo de código.** Uma falha inicial põe “Comunicações indisponíveis” em `#watch-comms-status`. A próxima consulta bem-sucedida atualiza a lista sem limpar o texto. No sentido inverso, falhas nos ciclos silenciosos não dão indicação de que os dados estão desatualizados. **Cenário de confirmação em navegador.** Abra o diálogo de Alice na fixture, interrompa a rede e recupere a conexão com o diálogo aberto. Confira status, lista e destinatários. **Proposta.** Separar o status da atualização periódica das confirmações de envio e limpar mensagens de rede quando a próxima leitura funcionar. [`load` e polling](../js/observatorio-comms.js)

### P2 · Consultas periódicas aumentam de custo com documentos e mensagens

**Confirmado na arquitetura.** O Observatório consulta os documentos integrais a cada 16 s e reconstrói projeções mesmo sem nova revisão. Cinco documentos de 512 KiB, limite do servidor antes da serialização da resposta, somariam cerca de 2,5 MiB por ciclo antes da compressão. O cliente limita o JSON compacto a 256 KiB por ficha. Histórico e caixa de Comunicações são agregados sem paginação e consultados a cada 8 ou 9 s. Esse cálculo é um limite de projeto, sem medição equivalente de produção. [Observatório](../js/observatorio-vigilancia.js) · [Mensagens do jogador](../js/character-comms.js) · [Mensagens de Alice](../js/observatorio-comms.js) · [Consultas SQL](../supabase/migrations/20261204174500_antaroth_communications.sql)

**Medição proposta.** Use cinco fichas e históricos sintéticos em faixas de tamanho e meça transferência, latência e renderizações em consultas sem mudança. Condicione transferência à revisão, pagine por cursor e preserve os recibos e o isolamento atuais.

### P2 · Duas Actions de publicação ainda declaram Node 20

**Confirmado nos manifestos e nas anotações da execução v13.** `checkout@v6` declara Node 24. `upload-pages-artifact@v4` é composta e chama `upload-artifact@v4.6.2`, que declara Node 20. `deploy-pages@v4` também declara Node 20. As duas etapas rodaram sob Node 24 no runner e o deploy terminou com sucesso. O GitHub registra 23/09/2026 como data da remoção do runtime Node 20. [Workflow do Hub](../.github/workflows/pages.yml) · [Execução v13](https://github.com/antarothhub/antarothhub.github.io/actions/runs/49134240581) · [Changelog](https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/) · [Upload transitivo](https://raw.githubusercontent.com/actions/upload-artifact/ea165f8d65b6e75b540449e92b4886f43607fa02/action.yml) · [Deploy fixado](https://raw.githubusercontent.com/actions/deploy-pages/d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e/action.yml)

**Proposta.** Conferir as versões oficiais que declaram Node 24 em toda a cadeia, fixá-las por SHA e comparar o artefato e as permissões em uma execução de validação sem deploy. Manter a verificação da matriz de publicação e acrescentar uma etapa de CI que execute os testes Node de regras e contratos. O workflow atual executa somente o teste do pacote antes de publicar.

### P3 · Procedimento de acesso e cobertura da Câmara estão desatualizados

O procedimento de acesso ainda apresenta a oficialização de Alice como pendente e exemplifica somente a RPC sem parâmetros. Parte da documentação de Comunicações refere-se a três fichas, embora a navegação atual ofereça cinco. A distinção entre a fixture de três fichas, o contrato legado e a publicação atual deve ficar explícita. [Acesso](observatorio-acesso.md) · [Comunicações](observatorio-comunicacoes.md)

### P3 · Paleta da roda diverge das fichas

Pendência visual já registrada. As cores da roda continuam separadas das identidades das fichas. Programar a harmonização em uma etapa visual própria, preservando selos, contraste e a distinção dos setores. [Catálogo e temas](../data/characters.js) · [Paleta da Becky](becky-local.md)

### P2 · Luccis pode gerar um HTML acima do próprio limite de importação

**Reproduzido em Chromium.** Um JSON fictício com 261.749 bytes compactos foi importado com sucesso. A exportação HTML gerou 4.205.854 bytes, acima do teto de 4 MiB do importador, que recusou o arquivo. O teste usou descrições preenchidas com caracteres `<`, que exigem escape no snapshot inerte. Trata-se de um caso de fronteira. O JSON permanece recuperável. [Empacotamento de módulos](../js/eblis-export.js) · [Escape e limites do snapshot](../js/sheet-format.js) · [Importador](../js/nyara-archive.js)

**Reprodução.** Em Luccis local, importe um documento válido perto de 256 KiB, com 18 registros fictícios de torre e descrições que somem 260 mil caracteres `<`. Exporte HTML e tente importar esse arquivo. **Proposta.** Reduzir a re-embalagem de módulos duplicados e garantir por teste que arquivos gerados possam ser recuperados pelo importador. Preservar proteção contra arquivos excessivos e o bloco de dados inerte. Indicar JSON como backup recuperável quando a geração do HTML não couber no contrato.

Com fichas vazias ou leves, os cinco HTMLs abriram por `file://` sem rede e sem erro de JavaScript. Tamanhos medidos em bytes: Eblis 970.682, Nyara 575.811, Lexo’h 1.333.318, Luccis 2.644.705, Becky 1.438.417. O empacotador memoíza a codificação, mas cada importador carrega o texto da dependência dentro da sua própria URL de dados. A embalagem ganha tamanho com dependências compartilhadas. Não há orçamento para a futura ficha. A base estática não usa um framework de navegador nem um manifesto de pacotes npm em produção. As maiores artes individuais da versão são WebP. Um empacotador pequeno com deduplicação e orçamentos de tamanho pode ser avaliado sem introduzir runtime no site.

### P2 · Salvamento em mobile é visível em locais diferentes

Eblis exibe o estado da gravação na área visível da ficha mobile. As quatro fichas que usam `mountCharacterSheet` apresentam o estado visual em Arquivo, com região apenas para leitores de tela fora desse painel. Quem altera Vida no Combate pode perder a indicação de fila ou falha. **Reprodução.** No celular emulado, altere Vida sem sair de Combate e compare os indicadores. **Proposta.** Expor um estado curto e compartilhado, sem duplicar anúncios acessíveis ou competir com os controles de combate. [Eblis](../js/eblis-page.js) · [Montagem compartilhada](../js/nyara-page.js)

Em Chromium e WebKit com toque e movimento reduzido, as cinco fichas passaram a 320, 360, 390 e 430 px sem rolagem horizontal geral. Foram conferidos os painéis e o foco nos títulos, além dos botões fixos de combate com área observada de pelo menos 44 px. A roda respondeu a seta para a direita com mudança de seleção e foco de Eblis para Nacht. Sem rede, o link do Observatório some da roda porque a configuração da Câmara não está no cache. A consulta protegida continua dependente de rede. Pode-se manter um indicador de indisponibilidade sem armazenar conteúdo da consulta ou mensagens no worker. [Roda](../js/hub.js) · [Worker](../eblis-offline-worker.js)

## Integridade e questões ainda abertas

- **Permissões hospedadas.** As políticas e ACLs da fixture bloquearam acesso anônimo e cruzado, escrita direta indevida e alterações por Alice. A consulta hospedada ao catálogo foi recusada e não houve teste com contas de produção. A próxima verificação deve usar o [SQL somente leitura de ativação](ativacao-becky/verificar.sql) com um administrador autorizado e confirmar a exposição exclusiva dos esquemas previstos. Matrizes de recusa são verificações de controle.
- **Sessões e revogação.** A Câmara e Comunicações consultam uma sessão vigente na base. A escrita de jogador e as leituras RLS se apoiam na identidade autenticada do JWT e na titularidade ativa. O contrato de saída do cliente e os testes de expiração não provam revogação imediata de um access token que ainda esteja válido. Avaliar, como P2 de endurecimento se o contrato exigir bloqueio imediato, um controle compatível com Auth e com as sessões renovadas. A duração e as opções oficiais do JWT não foram verificadas. [Sessão da escrita](../supabase/migrations/20261128172931_antaroth_hosted_auth_context.sql) · [RLS base](../supabase/migrations/20261128162828_antaroth_sync_tables.sql) · [Observatório](../supabase/migrations/20261204120000_antaroth_observatory_readonly.sql)
- **Privacidade dos recados após troca administrativa.** A confirmação coletiva registra IDs de personagens. A entrega usa o titular associado no momento do envio. A fixture testa mudança de audiência com retirada de uma concessão. Falta estabelecer se a confirmação deve ser restrita também à titularidade quando o mesmo personagem continua selecionado. Sem violação demonstrada. Se necessário, usar uma versão opaca da audiência que reflita concessão e titularidade. [Envio](../supabase/migrations/20261204174500_antaroth_communications.sql) · [Teste de audiência](../tests/test_comunicacoes_api.py)
- **Rascunho conflitado entre abas e quota no momento da saída.** Há cobertura de concorrência, preservação do rascunho em memória e tentativa explícita após falha. A janela entre falha local e fechamento pelo sistema móvel continua relevante. Falta verificar que o jogador recebe orientação acionável para exportar antes de sair, inclusive se a gravação falhar ao clicar em sair da conta. Examinar persistência de rascunhos isolados com limite de retenção. [Autosave](../js/sheet-autosave.js) · [Saída da conta](../js/eblis-sync.js) · [Testes de armazenamento](../tests/test_sheet_storage.py)
- **Dívida para Nacht.** O catálogo básico continua em `eblis-rules.js`, o modelo de personagem genérico em `nyara-rules.js`, e o caminho comum de sincronização reside em módulos com nome de Eblis. Novas fichas reaproveitam a infraestrutura, mas cada ativação ainda altera catálogo, pacote, worker, registro de projeções, marcadores e cadeia de validação SQL. Documentar um roteiro de extensão verificável. Separar o registro comum aos poucos, com equivalência provada dos formatos e sem redesenhar as fichas. [Montagem](../js/character-sheet-online.js) · [Regras gerais](../js/nyara-rules.js) · [Armazenamento vinculado](../js/eblis-sync-store.js)

## Regras e mecânicas

A leitura direta de *Classes Torres* foi feita no conector da fonte vigente. O documento registrava modificação em 12/12/2026 às 19h56 em Araguaína, posterior ao horário anotado no índice local. Foram comparados BP e recurso principal nas 60 linhas de progressão de Mártir, Prometida, Escolhido e Comandante. Nenhuma divergência foi encontrada nessa matriz. O SHA-256 do *Sistema Torres* recuperado coincidiu com o do Drive. Foram conferidas as páginas 1–3 e 6–11. A Bíblia §6.1 mantém a classe de Nyara em aberto. [Classes Torres](https://docs.google.com/document/d/1z0NbGwoJEFbDRye3iHhjwif9gsszBdE_GVnydzgmqkk/edit) · [Sistema Torres](https://drive.google.com/file/d/10bqCxLCyyZKlPU0bolb_5YdIYyx1K0UI/view) · [Bíblia de Antaroth](https://docs.google.com/document/d/1RkyzUjFYOnyt9sGnE17UEXdb8TUNY-c1CJjbe5zBmlo/edit) · [Índice de referências anterior](fontes-regras.md)

| Ficha | Aspectos conferidos | Resultado e limites |
| --- | --- | --- |
| Eblis · Mártir | Atributos, proficiências, BP, Liturgia, dogmas, conjuração, Corrupção, reações e Morrendo, bolsa de runas e Consumir Arcano | A progressão da Dor aos aliados permanece d4/d6/d8 e o dano próprio fica em d4 conforme interpretação registrada. Reserva de runas e Consumir Arcano preservam capacidade própria. Falta uma matriz de estados transitórios com todas as combinações de Fome, vantagem, carga e ajustes e evidência de todas as interações manuais de campanha. [Regras](eblis-regras.md) |
| Nyara · classe em aberto | Atributos e perícias gerais, Defesa, reações, deslocamento e carga | Mantém números, progressão e recursos editáveis conforme valores confirmados em mesa. A ficha orienta aplicar a desvantagem de carga manualmente. A parte de classe não pode ser validada sem decisão da mestra. [Regras](nyara-regras.md) |
| Lexo’h · Prometida | BP, Dados de Bruma, proficiências, Celeridade, furtividade, dissipação, descanso, habilidades escalonadas e arbitragem de Sobrecarga | O deslocamento considera Celeridade ou ajuste antes de reduzir pela carga. O controle direto de saldo diverge do botão de incremento, ver achado abaixo. Habilidades que dependem de alvo, duração ou dano declarado permanecem condicionadas à mesa. [Regras](lexoh-regras.md) |
| Luccis · Escolhido | BP, Dados de Alma, progressão de Vida, reações, Absorver, Vencer ou Vencer, manobras, Transcender e recuperação | Dados de Alma continuam com recuperação manual. A ação de próximo turno e descanso cobre os contadores documentados. A estimativa de dano/redução e limiares narrativos exige mesa. [Regras](luccis-regras.md) |
| Becky · Comandante | BP, Pontos de Comando, Vida, proficiências, entidades, manobras, custos, confirmações e recuperação | O saldo, os máximos e as condições são acompanhados; a UI registra efeitos dependentes de terceiros por confirmação. Espelho d’Água e Derrubar têm lacunas de descrição, ver abaixo. A regra de ação adicional e a escolha de alvo não foram substituídas por inferência. [Regras](comandante-regras.md) |

O catálogo compartilhado contém 24 perícias em ordem alfabética. A capacidade normal 6 + FOR, as quantidades por registro, espaços por unidade e exceções de Eblis fazem parte da avaliação. A sobrecarga de até dois espaços é decisão explícita da mesa e complementa o limite base do PDF. Ela é derivada do inventário principal. Os testes existentes cobrem excesso já importado ou após perda de capacidade, reduções de carga e deslocamento derivado. A cobertura não esgota a combinação com todas as reações, condições e perícias de atributo ajustável de cada classe. [Catálogo](../js/eblis-rules.js) · [Carga compartilhada](../js/sheet-inventory.js)

### P2 · Lexo’h mantém saldo de Bruma digitado acima do máximo

**Reproduzido em Chromium.** Uma ficha fictícia no nível 3 com INT 0 tem máximo de 9. Digitar 12 no saldo, salvar e reabrir mantém `12 / 9`. O botão `+` já respeita o máximo. O campo direto aplica apenas o mínimo do HTML e a validação do documento preserva o valor. **Proposta.** Usar a mesma política de aumento para campo e botões, preservando saldos legados acima do máximo e permitindo suas reduções. Testar entrada direta, ajuste manual e redução do teto. [Campo](../fichas/lexoh.html) · [Controles de Bruma](../js/lexoh-page.js) · [Validação](../js/lexoh-rules.js)

### P2 · Referência de Becky omite efeitos de Espelho d’Água e Derrubar

**Confirmado por comparação com a aba canônica e exercício da função em Node.** Espelho d’Água informa área e DT para atravessar, porém omite metade do deslocamento no cilindro, perda de deslocamento ao falhar em Atletismo, teste de fôlego ao terminar o turno e morte após três falhas. Derrubar informa custo e DT, mas não explica a perda de movimento no turno seguinte, a ação de movimento para levantar nem a vantagem dos ataques na situação prevista. As mesmas referências são usadas pelo Observatório e pela ficha que integra o HTML exportado. **Reprodução.** Em Becky fictícia no nível 7, com FOR 1, CAR 2 e 10 pontos, registre Argos, Espelho d’Água e Derrubar, e compare as descrições com a fonte. O cenário confirmou custo 5 para Espelho e retorno da DT 13 e custo 2 para Derrubar. **Proposta.** Completar a referência exibida e os detalhes do resultado, mantendo resolução na mesa para terceiros, duração ou DT ainda indefinidas. [Referência e diário](../js/becky-rules.js) · [Projeção](../js/observatorio-sheet-view.js) · [Registro técnico](comandante-regras.md)

### Questões que dependem da mestra

- **Geral e Nyara.** Resolver precedência entre Esquiva específica de classe e regra geral quando as redações divergirem. Manter Nyara sem classe presumida. Definir a combinação de vantagem e desvantagem nos casos em que a fonte não prevê interação.
- **Eblis.** Dano próprio da Dor, alcance de Rituais Poderosos II, recarga de Flagelo, recuperação que salta de 0 a mais de 1 PV, DT para conjuração acima de três usos e combinações de Fome, Cansaço, conjuração e sobrecarga. A interpretação da Dor segue vigente até decisão.
- **Lexo’h.** Combinação de Sorrateira e Emboscada com desvantagem, arredondamento de Semitransparente, condições e duração de efeitos sem parâmetro e interação entre os graus de Apunhalar.
- **Luccis.** Dado ou total no limiar de Vencer ou Vencer, acumulação de reduções, efeitos e duração em terceiros. A recuperação dos Dados de Alma permanece manual.
- **Becky.** Atributo em Água Doce, combinação de CAR e BP em Invocação Potente, aplicação e arredondamento do dano dividido, duração e DT de fôlego em Espelho d’Água, se o limite de Focar é global por turno ou por entidade e efeito não definido de Imperatriz do Mar.

## Cobertura efetiva e lacunas

- **Executado.** 56 testes Node e 59 testes Python aprovados com configuração Nix, Chromium e serviços descartáveis. As suítes incluem RLS em ambiente local, autenticação, escrita atômica, idempotência, resposta perdida, conflito, recuperação, limites e rollback do IndexedDB, histórico, vínculo, isolamento, importação, HTML offline e navegação mobile. O cenário de duas origens, a comparação das 60 linhas de progressão e os casos de falha HTTP, Bruma, descrições, download desatualizado e HTML grande foram investigações adicionais. O workflow público atual automatiza apenas a validação dos modos e arquivos do pacote.
- **Integridade.** Adicionar regressões de download desatualizado após edição, exportação→importação no limite de tamanho e com caracteres escapados, marcadores entre versões, indisponibilidade ao sair da conta e duas origens reais isoladas no mesmo perfil de teste. Expandir a matriz de versões de backup e de cliente antigo reeditando campos adicionados. Testar atualização do service worker com uma fila e dados pré-existentes, incluindo instalações parciais.
- **Regras.** Transformar a tabela comparada em teste de progressão dos 15 níveis por classe. Cobrir entrada direta versus botões, redução de nível ou teto com estado ativo e reabertura de ficha parcial. Conferir descrições na ficha, projeção e HTML, e testes parametrizados de atributo real sob sobrecarga com outras fontes de vantagem ou desvantagem.
- **Observatório e Comunicações.** Testar edição durante leitura, conexão que cai e volta, seis IDs com clientes anteriores, audiência coletiva com alterações administrativas, volume e paginação. A autorização para leitura de ficha não concede histórico nem escrita na fixture.
- **Interface e desempenho.** Falta validar Chrome Android e Safari iOS em aparelhos físicos, leitor de tela, preenchimento por teclado virtual, rede oscilante no dispositivo, foco em diálogos que se atualizam e gráficos de custo de renderização. Não foi medido uso prolongado nem verificada disponibilidade das cópias locais dos jogadores. Os testes locais de interface usaram desktop Chromium e mobile emulado em Chromium e WebKit. Tratar a identidade cromática da roda separadamente.

## Plano e critérios de estabilidade antes de Nacht

1. **P1 · proteger a recuperação.** Corrigir a confirmação de exportação por revisão. O teste de aceitação deve impedir saída silenciosa com B após baixar A em todos os caminhos relevantes. Uma exportação de dados válidos deve ter caminho de recuperação testado nos limites de tamanho.
2. **P1 · compatibilidade da sexta ficha.** Fixar a matriz de consulta por versão e preservar as cinco fichas em clientes antigos e novos antes de conceder Nacht. Validar permissões efetivas oficiais por leitura autorizada do catálogo. No ambiente descartável, conferir regressão de titularidade, revisão, gravações e ACLs com a extensão planejada.
3. **P2 · fechar regressões funcionais.** Corrigir limite direto de Bruma, referências de Becky, cache diante de 503 e geração parcial, condições do diálogo durante polling e aviso de conexão. Conferir em navegadores dos dois motores e testar falhas de rede enquanto há rascunho.
4. **P2 · organizar publicação, transição e custo.** Atualizar Actions para Node 24 de ponta a ponta, validar modos e manter apenas o conjunto autorizado de arquivos no pacote. Definir roteiro para origens antigas, proteção do histórico e backup por perfil. Medir tráfego local representativo e acordar orçamento de tamanho e latência antes de ampliar a Câmara.
5. **P3 · manutenção e experiência.** Atualizar procedimentos e matriz de fichas, melhorar feedback móvel e documentar a extensão para Nacht. Planejar a harmonização cromática numa etapa visual separada.

O Hub pode ser considerado estável para começar Nacht quando os P1 acima tiverem regressões reproduzíveis aprovadas, os dados das cinco fichas sobreviverem a atualização, concorrência e restauração nas fixtures, a Câmara e as Comunicações preservarem projeção e isolamento com a sexta ficha simulada e as pendências de regras aplicáveis a Nacht estiverem documentadas com a mestra. A decisão deve ter evidências de plano de reversão, compatibilidade com clientes antigos e publicação validada sem sobrescrever dados. P2 aceitos devem ter responsável e teste previsto.

Durante a auditoria original da v13, a produção e o código funcional ficaram intactos. As mudanças locais posteriores constam nas seções de estabilização no início deste relatório.
