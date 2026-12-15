# Publicação da candidata de estabilização v16

Candidata local construída sobre a v14 publicada no commit `7ca9a78`. O repositório oficial é `antarothhub/antarothhub.github.io`. O modo final é `comunicacoes`. O aceite local, a aplicação das migrações e o acionamento do Pages são operações distintas.

## 1. Fixar a revisão e verificar a linha de base

- Registre o SHA da candidata aprovada, o SHA publicado e a última execução bem-sucedida de `pages.yml` no repositório oficial. Confirme que a candidata é descendente da revisão remota. Gere a partir da candidata os três modos previstos e confira os cinco caminhos de ficha, o Observatório e as Comunicações no modo de publicação. [Workflow](../.github/workflows/pages.yml) · [Matriz de modos](observatorio-integracao.md#modos-do-pacote)
- Use o [inventário somente leitura](verificar-permissoes-supabase.sql) e confira as permissões esperadas. No projeto verificado em 15/12/2026, o histórico terminava em `20261213153248`. As três versões de 14/12 estavam pendentes. Uma mudança no projeto ou no histórico exige conferir novamente a ordem antes da execução. [Operação do Supabase](operacao-supabase.md)

## 2. Verificar backups e a recuperação

- Confirme a disponibilidade de backup do plano. No plano gratuito, prepare um backup lógico privado e recuperável antes da janela de implantação. Preserve esquema e ACLs, papéis, contas e identidades necessárias, fichas e revisões, vínculos e transferências, concessões do Observatório, mensagens e recibos e histórico das migrações. A exportação padrão da CLI pode excluir esquemas gerenciados como `auth`. Confira o conteúdo e complete a cobertura de Auth e do histórico de migrações conforme o método usado. Guarde configuração de Auth e Data API no canal administrativo apropriado. [Backups](https://supabase.com/docs/guides/platform/backups) · [Migração por backup](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- Proteja o artefato com acesso limitado, registro da origem, data e checksum fora do Git. Teste a restauração em ambiente isolado, com papéis preparados. Compare vínculos, revisão atual, histórico, concessões, mensagens e recibos e valide entradas com contas fictícias na fixture. Registre o que foi restaurado e quais configurações precisam de recuperação separada. A restauração de um backup fictício valida o procedimento local. A operação depende da confirmação de uma cópia recuperável do projeto oficial.
- Oriente os jogadores a preservar a aba e baixar o JSON atual e o HTML offline se houver fila, conflito ou gravação sem confirmação. No legado, confira cada perfil antes de desativar a origem. Um backup de banco cobre estados gravados na nuvem. Os rascunhos e as filas locais dependem dos perfis e backups individuais. [Transição de endereço](migracao-endereco.md#3-encerrar-a-transição)

## 3. Aplicar o banco mediante autorização

Use a CLI confirmada pelo operador e a conexão administrativa existente que inicia a sessão como `postgres`, com `session_user = current_user`. A última migração assume essa identidade para receber e revogar uma associação temporária. Utilize a credencial de banco pelo prompt seguro ou por variável de ambiente privada do operador. A conexão automática sem senha da CLI pode entrar como `cli_login_postgres` e trocar de papel durante a sessão, o que falha no preâmbulo da migração. Confirme a identidade antes de aplicar.

Com a CLI vinculada ao projeto oficial e a conexão acima confirmada:

```sh
supabase db push --linked --dry-run
```

O plano deve mostrar, em ordem, `20261214120000`, `20261214121000` e `20261214122000` quando as três estiverem ausentes. Confira se o backup está disponível e se o plano contém somente as versões autorizadas. Só então o operador executa:

```sh
supabase db push --linked
```

Confira as versões registradas e execute novamente o inventário em somente leitura. A última versão esperada é `20261214122000`. Verifique que as atribuições dos papéis administrativos foram preservadas, que as quatro assinaturas novas seguem as ACLs esperadas e que as anteriores continuam presentes. Se uma migração falhar, preserve as etapas já registradas e confira o catálogo antes de qualquer nova tentativa. [Ordem e ACLs](operacao-supabase.md#migrações-locais-da-estabilização)

## 4. Publicar a revisão aprovada e fazer a conferência final

Depois do aceite do banco, substitua `SHA_DA_CANDIDATA` pelo hash completo aprovado. Execute na raiz do repositório. O envio deve ser um avanço normal da `main`.

```sh
candidata=SHA_DA_CANDIDATA
git push https://github.com/antarothhub/antarothhub.github.io.git "${candidata}:refs/heads/main" &&
  gh workflow run pages.yml --repo antarothhub/antarothhub.github.io --ref main -f modo=comunicacoes
gh run list --repo antarothhub/antarothhub.github.io --workflow pages.yml --commit "${candidata}" --limit 1
```

Confirme que a execução usou o SHA aprovado e passou pelos jobs de pacote e publicação. Abra a raiz, as cinco fichas, a Câmara e as Comunicações autorizadas. Confira a reabertura offline e o aviso de atualização após salvar e fechar as abas. Valide as contas e permissões sem editar registros dos jogadores como teste. Faça ensaios que escrevem na fixture. Preserve o endereço legado enquanto houver edições pendentes.

## 5. Recuperar se a implantação falhar

- **Falha antes da publicação.** Interrompa a implantação e registre quais versões foram aplicadas. O frontend publicado conserva as assinaturas anteriores. Corrija o desvio em fixture antes de retomar. Preserve o histórico das migrações e as filas.
- **Regressão do frontend.** Reponha a versão estável registrada na mesma origem. Se precisar remontar o pacote da v14, mantenha a cadeia de Actions compatível com Node 24 na revisão de reversão. Uma falha isolada de Comunicações também pode ser contida pelo modo `vigilancia` mediante autorização. As sobrecargas aditivas do banco podem permanecer durante a reversão do frontend. Salve ou exporte antes de fechar as abas. Preserve IndexedDB, filas e histórico.
- **Divergência de dados ou autorização.** Suspenda a mudança, preserve as evidências e localize a última revisão íntegra. Prefira recuperar a revisão individual ou conciliar base, edição local e revisão remota. Uma restauração integral exige ensaio isolado, reconciliação das gravações posteriores e autorização específica. O SQL oficial, a alteração de ACL e a recuperação de banco são operações administrativas separadas. [Recuperação do Observatório](observatorio-integracao.md#recuperação) · [Contrato de sincronização](arquitetura-sincronizacao.md)
