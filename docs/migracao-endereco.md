# Migração de endereço do Antaroth Hub

| | Repositório | Endereço |
| --- | --- | --- |
| Em uso durante a transição | [SOS4824345/antaroth-hub](https://github.com/SOS4824345/antaroth-hub) | [sos4824345.github.io/antaroth-hub/](https://sos4824345.github.io/antaroth-hub/) |
| Destino oficial | [antarothhub/antarothhub.github.io](https://github.com/antarothhub/antarothhub.github.io) | [antarothhub.github.io](https://antarothhub.github.io/) |

A referência estável é `af41f55e636dc648a7e4424887bd704b4997eced`. O remoto de origem tem uma branch publicada, `main`, sem tags, e seu histórico contém 12 commits. Publique esse histórico com os mesmos IDs e o commit de preparação por cima. O GitHub Pages gratuito para organizações serve a raiz a partir de um repositório público com o nome da organização seguido de `.github.io`. Os URLs de Pages associados ao repositório antigo não ganham redirecionamento por transferência. [Tipos de sites do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) · [Transferências de repositórios](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)

## 1. Preservar as alterações dos jogadores

Enquanto o endereço antigo estiver ativo, peça a cada jogador para abrir a ficha nele, no navegador e perfil que usou em cada dispositivo com edições.

- Em **Arquivo** ou **Histórico e backups**, exporte **JSON** e **HTML offline** da ficha aberta. Guarde os arquivos em local privado fora da pasta do site e do Git. Abra uma cópia HTML para confirmar que o rascunho esperado está presente.
- Para uma ficha vinculada, permaneça nesse endereço com rede e sessão válidas. Use **Sincronizar agora** e espere **Salvo na nuvem**. Se houver conflito, exporte a cópia em edição e compare base, dispositivo e nuvem antes de resolver. Anote qual dispositivo ou perfil tem alterações ainda pendentes.
- Na nova URL, entre com a mesma senha e compare a ficha recuperada com a última revisão confirmada antes de editá-la. Para uma ficha exclusivamente local, use **Continuar neste dispositivo**, importe o backup no novo endereço e confira a prévia. Se a cópia da nuvem divergir de um backup pendente, exporte também a cópia atual e concilie as diferenças antes de confirmar uma importação na ficha vinculada.
- Preserve o armazenamento e o acesso ao endereço antigo até que todos os jogadores terminem. Os backups HTML e JSON carregam o estado da ficha. A sessão, a fila, o histórico local e as preferências seguem no perfil e na origem que os criaram. O histórico remoto continua na mesma conta. Atualize os atalhos só depois de validar a nova URL. [Isolamento por origem](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)

## 2. Copiar o histórico e publicar o novo endereço

Execute manualmente depois de autorizar a publicação. Do checkout original, revise e acompanhe o commit da preparação. Confira que `origin` ainda aponta para `SOS4824345/antaroth-hub`, que os refs publicados continuam sendo apenas `main` e que a branch local inclui todo o histórico de `origin/main`.

```sh
cd ~/Projetos/antaroth-hub
git fetch origin
git ls-remote --heads --tags origin
git merge-base --is-ancestor af41f55 main && git merge-base --is-ancestor origin/main main
git add -- README.md docs/arquitetura-sincronizacao.md docs/migracao-endereco.md tests/test_luccis.py tests/test_luccis_integration.py
git diff --cached --check && git commit -m "Prepara migração para o Pages da organização"
```

Se os refs de origem mudarem, confira as novas branches e tags antes de copiar. Crie um repositório público vazio no destino e envie a branch sem reescrever histórico. Se o destino já existir, confirme que está vazio antes de reutilizá-lo.

```sh
gh repo create antarothhub/antarothhub.github.io --public --homepage https://antarothhub.github.io/
git remote add organizacao https://github.com/antarothhub/antarothhub.github.io.git
git push organizacao main
git ls-remote organizacao refs/heads/main
git rev-parse main
```

Os dois comandos finais devem mostrar o mesmo commit. No destino, configure **Settings → Pages → Build and deployment → Source → GitHub Actions** e confirme `main` como branch padrão. Execute o workflow já existente. [Configuração de origem no GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

```sh
gh workflow run pages.yml --repo antarothhub/antarothhub.github.io --ref main -f modo=comunicacoes
gh run list --repo antarothhub/antarothhub.github.io --workflow pages.yml --branch main --limit 1
```

No novo endereço, abra as quatro fichas pela roda, confirme login e revisão da nuvem e teste reabertura offline após o cache v11 instalar. Alice deve entrar no Observatório, consultar as mesmas quatro fichas e conferir os destinatários de Comunicações. Confira o recebimento e o recibo quando houver uma mensagem autorizada. Mantenha a publicação antiga disponível se houver falha ou jogador com dados pendentes.

## 3. Encerrar a transição

Depois da validação do novo endereço e da confirmação de cada jogador, despublique o Pages do repositório antigo pelo painel. Arquive o repositório de origem e passe o checkout a acompanhar só o destino para novas publicações. O remoto `legado` fica disponível para consulta. [Despublicar Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site) · [Arquivar repositórios](https://docs.github.com/en/repositories/archiving-a-github-repository/archiving-repositories)

```sh
gh repo archive SOS4824345/antaroth-hub
git remote rename origin legado
git remote rename organizacao origin
git fetch origin
git branch --set-upstream-to=origin/main main
```

Durante a transição, em caso de regressão, retome o uso do endereço antigo e preserve as edições feitas no novo. Os dois endereços usam a mesma ficha remota e suas próprias filas locais.

## Validação local na raiz

Os cenários existentes também aceitam `ANTAROTH_TEST_SITE_AT_ROOT=1`. Use o ambiente Nix do projeto e a [fixture Supabase descartável](validacao-supabase-local.md) para a integração autenticada. A opção padrão continua exercitando o subdiretório.

```sh
python3 tests/test_site_publico.py
ANTAROTH_TEST_SITE_AT_ROOT=1 python3 tests/test_luccis.py
ANTAROTH_TEST_SITE_AT_ROOT=1 python3 tests/test_luccis_integration.py
```

Repita os dois testes de navegador com `ANTAROTH_TEST_BROWSER=webkit`. A migração reaproveita a publicação, o cache, os formatos de backup e o Supabase existentes.
