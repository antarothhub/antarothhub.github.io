# Ativação oficial de Becky

Projeto Supabase `wpyisckkgqfqxeixjpqc`. Destino único da publicação `antarothhub/antarothhub.github.io`. O pacote `comunicacoes` habilita entrada por senha, consulta por Alice e Comunicações. A ficha começa no nível 2 com os dados pessoais desconhecidos em branco.

## 1. Conferir e aplicar a migração

1. Confirme um backup recuperável do projeto oficial. Como administrador, execute [verificar.sql](verificar.sql) no SQL Editor oficial. Guarde o resultado fora do Git. Confira a presença de Luccis no histórico, `alice_confirmada = true`, ACLs sem erros e a linha da Becky desabilitada, sem titular, documento, revisões ou concessões.
2. Use a CLI autenticada na raiz do projeto.

   ```sh
   cd ~/Projetos/antaroth-hub
   supabase link --project-ref wpyisckkgqfqxeixjpqc
   supabase migration list --linked
   supabase db push --dry-run
   ```

3. Prossiga somente se o plano listar **apenas** [20261213153248](../../supabase/migrations/20261213153248_antaroth_becky_schema.sql). Divergências no histórico ou nas ACLs interrompem a ativação.

   ```sh
   supabase db push
   supabase migration list --linked
   ```

4. Confirme que a CLI registrou a migração. Execute [verificar.sql](verificar.sql) de novo e compare os resultados de titularidade, estado, revisão, documento, histórico e concessões das quatro fichas anteriores. Em caso de edições simultâneas, confirme a origem pelo histórico. [CLI do Supabase](https://supabase.com/docs/reference/cli/supabase-db-push)

## 2. Vincular a conta e conceder a consulta

1. Em **Authentication → Users → Add user → Create new user**, crie `becky@antaroth.invalid` com **Auto Confirm User**. Defina a senha diretamente no painel. Se o endereço já existir, confirme que a conta pertence a Yuri antes de reutilizá-la.
2. No SQL Editor, execute [vincular.sql](vincular.sql). A transação usa a função administrativa existente, exige ficha vazia e conta exclusiva, preserva a revisão zero e concede a consulta somente leitura à conta de Alice. A concessão também inclui Becky na audiência de Comunicações. A chamada antiga do Observatório continua retornando as fichas anteriores.
3. Execute [verificar.sql](verificar.sql) novamente. Confirme `alice_confirmada`, `becky_vinculada_vazia` e `alice_consulta_becky` iguais a `true`, e as quatro fichas anteriores preservadas.

## 3. Publicar após validar o banco

Se Yuri já editou a cópia de avaliação, exporte o JSON nesse navegador antes da transição. A origem oficial tem armazenamento próprio. Após conferir o primeiro login oficial e a revisão zero, importe o backup aprovado pelo jogador na ficha vinculada e confirme o conteúdo na prévia antes de salvar.

Após a confirmação no banco, prepare o commit local. Se já houver arquivos no índice, confira o conteúdo antes de fazer o commit.

```sh
git add -- assets/art/becky-vigilia.webp css/becky.css data/characters.js docs/ativacao-becky docs/becky-local.md \
  eblis-offline-worker.js fichas/becky.html js/becky-*.js js/observatorio-api.js js/observatorio-sheet-view.js \
  js/observatorio-vigilancia.js observatorio/camara/esferas.css supabase/migrations/20261213153248_antaroth_becky_schema.sql \
  tests/becky-rules.test.mjs tests/servir_becky.py tests/site_publico.py tests/test_becky.py \
  tests/test_becky_integration.py tests/test_luccis.py tests/test_site_publico.py tests/test_supabase_pilot.py
git diff --cached --check && git diff --cached --stat
git commit -m "Prepara a ativação oficial da ficha de Becky"
```

Publique somente depois de confirmar que `main` contém o commit. A origem do Pages é **GitHub Actions**.

```sh
git push https://github.com/antarothhub/antarothhub.github.io.git main:refs/heads/main &&
  gh workflow run pages.yml --repo antarothhub/antarothhub.github.io --ref main -f modo=comunicacoes
gh run list --repo antarothhub/antarothhub.github.io --workflow pages.yml --branch main --limit 1
```

No [Hub oficial](https://antarothhub.github.io/), abra Becky pela roda em um perfil de teste. Confirme a entrada por senha e a revisão zero antes de qualquer importação. Entre como Alice em outro perfil, confira as cinco fichas e Becky como destinatária de Comunicações. Aguarde o cache v13 assumir o controle da página e confira a reabertura offline. Preserve o IndexedDB e os backups ao trocar de versão.

## Validação descartável

Use o ambiente Nix de navegador e os binários da [fixture local](../validacao-supabase-local.md#uso-em-testes-de-navegador).

```sh
python3 -B tests/test_site_publico.py
node --test tests/becky-rules.test.mjs
python3 -B tests/test_becky.py
python3 -B tests/test_becky_integration.py
```

O teste de integração parte do estado de Luccis com quatro fichas e históricos preenchidos. Exercita a migração, a vinculação administrativa e as verificações SQL, além de sincronização via Auth e PostgREST locais, recuperação de revisão, isolamento, Observatório e Comunicações.
