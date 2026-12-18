# Ativação manual de Nacht

A v17 parte da v16 publicada em `b599bbd`. O pacote `comunicacoes` inclui as seis fichas, os setores da roda com as paletas aprovadas e o cache v17. A ficha de Nacht abre como Marcada, com nível e dados pessoais, inventário e poderes por preencher. A ativação oficial depende de autorização para aplicar a migração, vincular a conta e publicar. [Critérios do Maestro](../maestro.md#auditoria-e-aceite-de-fichas)

## 1. Preservar os dados e conferir o estado oficial

### Gerar e restaurar o backup anterior à ativação

No terminal da estação configurada, gere um backup novo do projeto oficial. A captura usa TLS com verificação do servidor e um snapshot em transação somente leitura. Digite a senha existente apenas no prompt sem eco. [Backups do Supabase](https://supabase.com/docs/guides/platform/backups) · [Procedimento da v16](../publicacao-estabilizacao.md#2-verificar-backups-e-a-recuperação)

```sh
python3 -B ~/.local/state/antaroth-backups/backup_oficial.py gerar
```

Indique a pasta privada devolvida pela captura e valide a restauração em um cluster descartável acessível somente por socket local. Nenhum serviço de Auth ou API é iniciado sobre a cópia. Preserve o arquivo, os logs e o resultado fora do repositório. [Backup e restauração no Supabase](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

```sh
cd ~/Projetos/antaroth-hub
python3 -B ~/.local/state/antaroth-backups/backup_oficial.py validar CAMINHO_DA_NOVA_PASTA \
  --verificar-sql docs/ativacao-nacht/verificar.sql
```

Confira `validado.json` e `permissoes-v17.txt`. A validação compara SHA-256, assinaturas das fichas, revisões, titularidades, contas e identidades, concessões, mensagens e recibos, ACLs e histórico de migrações. A cópia anterior à ativação deve terminar em `20261214122000` e o verificador deve retornar Alice confirmada, Nacht ainda sem vínculo e sem concessão. A exportação abrange os esquemas do Hub, Auth e o histórico. Sessões e tokens ativos são excluídos, e as configurações gerenciadas de Auth e da Data API precisam de registro administrativo separado.

Preserve os rascunhos dos navegadores. Luna deve exportar JSON e, se desejado, HTML da prévia antes da troca de origem.

### Conferir o catálogo e o plano

- Com autorização e em sessão administrativa, execute [verificar.sql](verificar.sql) no SQL Editor do projeto oficial `wpyisckkgqfqxeixjpqc`. Guarde o resultado fora do Git. Confirme as três migrações v16, as ACLs, a conta confirmada de Alice e Nacht reservada com acesso desabilitado, titular e documento vazios, revisão zero e sem histórico ou concessões. Anote as assinaturas das cinco fichas existentes para conferir após cada etapa.
- Use a CLI Supabase 2.111.0, a mesma usada no ensaio descartável. Prossiga somente se o dry-run listar exclusivamente `20261217190000_antaroth_nacht_schema.sql`. Se a migração já estiver registrada, confira o catálogo e retome apenas a partir da etapa pendente. Divergências no histórico ou nas ACLs interrompem a operação. [Referência da CLI](https://supabase.com/docs/reference/cli/supabase-db-push)

```sh
cd ~/Projetos/antaroth-hub
supabase link --project-ref wpyisckkgqfqxeixjpqc
supabase migration list --linked
supabase db push --linked --dry-run
```

## 2. Aplicar a migração e vincular as contas

Com o backup validado e o dry-run conferido, aplique a migração.

```sh
supabase db push --linked
supabase migration list --linked
```

1. Confira o registro da [migração](../../supabase/migrations/20261217190000_antaroth_nacht_schema.sql). Execute [verificar.sql](verificar.sql) de novo. As cinco fichas anteriores devem conservar titularidades, revisões, concessões e assinaturas. Se houve edição legítima durante a janela, concilie pelo histórico antes de prosseguir. A migração insere o validador `nachtVersion: 1`, preserva os validadores anteriores e usa os RPCs v16.
2. Em **Authentication → Users → Add user → Create new user**, crie `nacht@antaroth.invalid` com **Auto Confirm User**. Defina a senha no painel e entregue-a à Luna por um canal privado acordado. Se a conta já existir, confirme exclusividade e titularidade antes de reutilizá-la.
3. Execute [vincular.sql](vincular.sql) inteiro. A transação confere o histórico aplicado, exige a ficha reservada vazia, vincula a conta exclusiva pela função administrativa e concede somente a consulta a Alice. Essa concessão também inclui Nacht na audiência de Comunicações.
4. Execute [verificar.sql](verificar.sql) novamente. Confirme `alice_confirmada`, `nacht_vinculada_vazia` e `alice_consulta_nacht` como verdadeiros. Confira as cinco fichas anteriores com as mesmas linhas e assinaturas. As assinaturas antigas da Câmara continuam com seus conjuntos de quatro ou cinco fichas. A publicação em v17 usa a consulta por IDs explícitos e mantém o envio apenas de revisões que mudaram.

## 3. Publicar o commit aprovado

Confira o SHA completo do commit final da v17 em `main`. O push e o disparo do Pages exigem autorização depois da confirmação do vínculo de Luna e da concessão para Alice. Substitua `SHA_APROVADO_DA_V17` pelo hash conferido. [GitHub CLI](https://cli.github.com/manual/gh_workflow_run)

```sh
candidata=SHA_APROVADO_DA_V17
git push https://github.com/antarothhub/antarothhub.github.io.git "${candidata}:refs/heads/main" &&
  gh workflow run pages.yml --repo antarothhub/antarothhub.github.io --ref main -f modo=comunicacoes
gh run list --repo antarothhub/antarothhub.github.io --workflow pages.yml --commit "${candidata}" --limit 1
```

Confirme que os jobs `pacote` e `publicar` terminaram com o SHA conferido. O repositório de destino usa GitHub Actions como origem do Pages.

## 4. Conferir o primeiro acesso e preparar o retorno

- No [Hub oficial](https://antarothhub.github.io/), Luna abre Nacht pela roda e confirma a revisão zero no primeiro login. Se usar seu backup da prévia, valide o conteúdo na revisão de importação antes de gravar. Alice confirma a consulta das seis fichas e Nacht como destinatária, sem necessidade de enviar mensagens de teste reais. Confira as cinco fichas existentes e a reabertura offline após salvar, fechar abas antigas e reabrir.
- Se a publicação v17 falhar, preserve rascunhos e filas antes de retomar a versão publicada anterior e confirme o SHA recuperado. O banco após a migração mantém os contratos da v16. Se for preciso suspender Nacht, solicite autorização administrativa para desabilitar somente seu acesso e preservar a titularidade e o histórico. O vínculo inicial é único. Uma restauração de banco exige decisão separada, porque pode substituir alterações válidas posteriores.
- Os emuladores cobrem a interação reproduzível. Ainda cabe a Luna e Alice confirmar credenciais, aparelhos físicos e as arbitragens mecânicas anotadas na prévia. [Pendências de regras](../nacht-previa.md#pontos-para-alice-e-luna)

## Ensaio descartável

Use os binários locais e as variáveis da [fixture](../validacao-supabase-local.md). Para o ensaio de migração, informe `ANTAROTH_TEST_SUPABASE_CLI` com o binário 2.111.0.

```sh
node --test tests/*.test.mjs
python3 -B tests/test_site_publico.py
python3 -B tests/test_nacht_activation.py -v
python3 -B tests/test_nacht_browser.py -v
python3 -B tests/test_nacht_integration.py -v
```

Os testes de navegador aceitam `ANTAROTH_TEST_BROWSER=webkit`. O ensaio integrado também aceita `ANTAROTH_TEST_SITE_AT_ROOT=0` para testar sob um prefixo.

O ensaio registrou apenas `20261217190000` sobre a v16 pela CLI 2.111.0. No PostgreSQL 17.12, com Auth e PostgREST em loopback, comparou nove relações antes e depois da migração e verificou as ACLs, os 30 pares de isolamento entre titulares e as consultas antigas. Chromium na raiz e WebKit sob prefixo passaram pelo vínculo, sincronização entre perfis, recuperação de revisão, consulta de seis fichas e mensagem privada com recibo. As seis fichas reabriram offline. No ensaio de troca de cache, a v17 aguardou o fechamento da aba v16, manteve a edição de Nyara e abriu Nacht sem rede. As 71 verificações de regras e contratos, o pacote público e as regressões de armazenamento passaram.
