# Verificação e ordem de atualização do Supabase

Use o inventário em sessão autorizada. O [roteiro da candidata](publicacao-estabilizacao.md) descreve o backup, a implantação manual e a recuperação. As migrações da estabilização seguem ensaiadas em ambiente descartável.

## Conferir permissões efetivas

1. Confirme o projeto no painel e abra o SQL Editor. Execute o [inventário somente leitura](verificar-permissoes-supabase.sql) inteiro. Ele usa `BEGIN READ ONLY` e `ROLLBACK` e consulta somente catálogos e o histórico de migrações. Guarde a saída fora do Git.
2. Compare com uma fixture descartável no mesmo nível de migração. O catálogo deve mostrar RLS nas tabelas do Hub. O papel `authenticated` pode ler fichas e versões conforme as respectivas políticas de titularidade. Ele não deve conseguir inserir, editar, apagar ou truncar essas tabelas diretamente, inclusive por privilégios de coluna. As tabelas de Comunicações, concessões e operadores ficam no esquema privado.
3. Confirme que as RPCs públicas do Hub são `SECURITY INVOKER`, usam `search_path` fixo e concedem execução a `authenticated` sem permissão para delegar. `anon`, `PUBLIC` e `service_role` não devem receber execução das RPCs do Hub. Compare também os donos das funções internas, as concessões diretas e os privilégios efetivos herdados. Os papéis internos têm `NOLOGIN` e `NOBYPASSRLS`. Confira associações administrativas remanescentes antes de aprovar uma mudança.
4. No painel **Integrations → Data API**, confira os esquemas expostos e confirme que `antaroth_private` está fora da lista. Permissão SQL de `USAGE` e exposição HTTP são controles distintos. Confira no painel de Auth que cadastro público e anônimo estão desligados conforme o procedimento vigente.
5. As ACLs de uma RPC autenticada permitem a chamada HTTP. A função interna e as políticas RLS continuam decidindo quais linhas cada sessão pode ler. Valide a matriz de comportamento na fixture com Alice, titular, outra conta, visitante e concessão revogada. A checagem no painel oficial não precisa abrir mensagens, documentos ou histórico dos jogadores.

Repita a consulta antes da janela de implantação. Se o catálogo mostrar divergência, pause a atualização e compare o estado efetivo com as migrações correspondentes. [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Data API](https://supabase.com/docs/guides/api/securing-your-api) · [Validação local](validacao-supabase-local.md)

## Conferência oficial de 15/12/2026

- O catálogo de PostgreSQL 17.12 foi lido como `supabase_read_only_user`, com `transaction_read_only=on`. As nove assinaturas públicas do Hub permitem execução a `authenticated` sem delegação. `anon`, `PUBLIC` e `service_role` ficam sem execução. As assinaturas públicas usam `SECURITY INVOKER` e `search_path` fixo.
- As sete tabelas do Hub têm RLS. `authenticated` tem leitura das duas tabelas públicas sujeita às políticas de titularidade, sem escrita direta. Os três papéis da API ficam sem leitura ou escrita direta nas tabelas privadas do Hub. Os cinco papéis internos têm `NOLOGIN` e `NOBYPASSRLS`.
- A conferência HTTP do esquema `antaroth_private` recebeu `406/PGRST106`. O endpoint público de configuração de Auth confirmou cadastro aberto e usuários anônimos desativados. Nenhuma ficha, mensagem, conta de jogador ou revisão foi consultada.
- O catálogo de migrações registrava 11 versões e terminava em `20261213153248`. Na associação existente de `postgres` ao papel de Comunicações, o concedente é `supabase_admin` e a opção inicial `SET` é falsa. A migração de paginação foi ensaiada no PostgreSQL 17.12 com executor não superusuário e essa estrutura de concessão. O teste preservou a associação anterior sem deixar a associação temporária.
- A chamada inicial de listagem da CLI 2.111 estabeleceu conexão usando uma credencial temporária do papel técnico `cli_login_postgres`. Esse é um efeito da conexão automática, que tem validade limitada. Para a verificação de catálogo use o SQL em sessão somente leitura ou a opção `--read-only` de uma versão compatível da CLI. [Consulta somente leitura](https://supabase.com/docs/reference/api/v1-read-only-query) · [Conexão temporária da CLI](https://github.com/supabase/cli/issues/6236)

## Migrações locais da estabilização

| Ordem | Versão | Papel |
| --- | --- | --- |
| 1 | [`20261214120000`](../supabase/migrations/20261214120000_antaroth_observatory_projection_scope.sql) | Escopo da Câmara. Preserva as assinaturas antigas de quatro e cinco fichas e adiciona leitura pela lista solicitada. |
| 2 | [`20261214121000`](../supabase/migrations/20261214121000_antaroth_observatory_document_revisions.sql) | Leitura condicional por revisão. Mantém os contratos anteriores para clientes publicados. |
| 3 | [`20261214122000`](../supabase/migrations/20261214122000_antaroth_comms_pagination.sql) | Paginação de Comunicações. Mantém as operações e contratos anteriores. |

A ACL de `antaroth_observe_sheets(text[])`, `antaroth_observe_sheets(text[], jsonb)`, `antaroth_comms_history_page(integer, text)` e `antaroth_comms_inbox_page(text, integer, text)` deve seguir a mesma matriz autenticada das assinaturas anteriores. Confira cada sobrecarga separadamente.

A sequência pressupõe a instalação da Becky pela migração `20261213153248`. As migrações já registradas conservam o conteúdo, o nome e o número original. Mantenha a ordem cronológica e aplique apenas as versões ainda ausentes numa futura operação autorizada.

- **Antes da aplicação futura.** Confirme um backup recuperável. Compare o inventário SQL e o histórico de migrações com a fixture e, no momento autorizado, confira o plano com `supabase db push --dry-run`. Migrações inesperadas, ausentes ou divergentes exigem investigação antes de prosseguir.
- **Depois da aplicação futura.** Confirme que a CLI registrou cada versão e execute o inventário novamente. Compare RLS, ACLs, proprietários e concessões de execução. Valide a leitura representativa da Câmara e das Comunicações, inclusive os clientes anteriores. Preserve filas locais e histórico durante a transição de frontend.
- **Reversão.** As assinaturas novas são aditivas. Uma reversão de frontend pode continuar usando as chamadas anteriores. Preserve a trilha do catálogo e acompanhe erros antes de propor outra migração. As etapas oficiais exigem autorização própria.

[CLI de migrações](https://supabase.com/docs/reference/cli/supabase-migration-list) · [Arquitetura de sincronização](arquitetura-sincronizacao.md)
