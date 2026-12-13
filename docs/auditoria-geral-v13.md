# Auditoria geral do Antaroth Hub v13

13/12/2026 · Base `0ffa5e6f5b774cf53c1f884b99fae335146edaf2` · Investigação e planejamento

## Acompanhamento na v14

A revisão de fidelidade resolveu os dois achados P2 de regras listados abaixo. O estado registrado nos achados continua sendo o da auditoria de v13.

| Achado de v13 | Situação na v14 |
| --- | --- |
| Lexo’h podia digitar saldo acima do máximo | **Resolvido.** A edição segue o limite do incremento, preserva reduções de saldos legados e usa o termo Dados de Névoa. |
| As referências de Becky omitiam efeitos de Espelho d’água e Derrubar | **Resolvido.** Ficha, projeção e novos HTMLs exibem a redação oficial. Os efeitos em terceiros e as condições que dependem de Alice continuam na mesa. |

A mesma revisão restituiu os textos de Mártir e Escolhido e distinguiu a recarga de Invólucro da Dor do descanso longo. O teste de regras e projeção e os cenários focados de navegador passaram. Os demais achados técnicos e critérios de estabilidade seguem no estado desta auditoria.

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

A auditoria deixou a produção e o código funcional intactos. Apenas este relatório foi acrescentado à árvore de trabalho.
