# Migração de endereço do Antaroth Hub

| | Repositório | Endereço |
| --- | --- | --- |
| Legado em uso durante a transição | [SOS4824345/antaroth-hub](https://github.com/SOS4824345/antaroth-hub) | [sos4824345.github.io/antaroth-hub/](https://sos4824345.github.io/antaroth-hub/) |
| Oficial | [antarothhub/antarothhub.github.io](https://github.com/antarothhub/antarothhub.github.io) | [antarothhub.github.io](https://antarothhub.github.io/) |

A `main` da organização já inclui a referência estável `af41f55` e o commit de preparação `04f47af`, com os IDs do histórico preservados. O GitHub Pages da organização serve o Hub na raiz do domínio. [Tipos de sites do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## 1. Preservar as alterações dos jogadores

Enquanto o endereço antigo estiver ativo, peça a cada jogador para abrir a ficha nele, no navegador e perfil que usou em cada dispositivo com edições.

- Em **Arquivo** ou **Histórico e backups**, exporte **JSON** e **HTML offline** da ficha aberta. Guarde os arquivos em local privado fora da pasta do site e do Git. Abra uma cópia HTML para confirmar que o rascunho esperado está presente.
- Para uma ficha vinculada, permaneça nesse endereço com rede e sessão válidas. Use **Sincronizar agora** e espere **Salvo na nuvem**. Se houver conflito, exporte a cópia em edição e compare base, dispositivo e nuvem antes de resolver. Anote qual dispositivo ou perfil tem alterações ainda pendentes.
- Na nova URL, entre com a mesma senha e compare a ficha recuperada com a última revisão confirmada antes de editá-la. Para uma ficha exclusivamente local, use **Continuar neste dispositivo**, importe o backup no novo endereço e confira a prévia. Se a cópia da nuvem divergir de um backup pendente, exporte também a cópia atual e concilie as diferenças antes de confirmar uma importação na ficha vinculada.
- Preserve o armazenamento e o acesso ao endereço antigo até que todos os jogadores terminem. Os backups HTML e JSON carregam o estado da ficha. A sessão, a fila, o histórico local e as preferências seguem no perfil e na origem que os criaram. O histórico remoto continua na mesma conta. Atualize os atalhos só depois de validar a nova URL. [Isolamento por origem](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)

## 2. Publicar no repositório da organização

O checkout acompanha `origin/main` no repositório da organização. O remoto `legado` identifica o repositório anterior. Execute manualmente depois de autorizar a publicação e conferir a revisão de `main`. No destino, a origem do Pages é **GitHub Actions**. [Configuração de origem no GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

```sh
cd ~/Projetos/antaroth-hub
git push https://github.com/antarothhub/antarothhub.github.io.git main:refs/heads/main &&
  gh workflow run pages.yml --repo antarothhub/antarothhub.github.io --ref main -f modo=comunicacoes
gh run list --repo antarothhub/antarothhub.github.io --workflow pages.yml --branch main --limit 1
```

No endereço oficial, abra as quatro fichas pela roda, confira login e revisão da nuvem e teste a reabertura offline com o cache v12. Alice pode consultar as quatro fichas e conferir os destinatários de Comunicações. Mantenha a publicação antiga disponível durante a transição.

## 3. Encerrar a transição

O encerramento exige confirmação de cada jogador e autorização posterior. Até lá, mantenha o repositório legado e o Pages anterior disponíveis. [Despublicar Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site) · [Arquivar repositórios](https://docs.github.com/en/repositories/archiving-a-github-repository/archiving-repositories)

Durante a transição, em caso de regressão, retome o uso do endereço antigo e preserve as edições feitas no novo. Os dois endereços usam a mesma ficha remota e suas próprias filas locais.

## Validação local na raiz

Os cenários existentes também aceitam `ANTAROTH_TEST_SITE_AT_ROOT=1`. Use o ambiente Nix do projeto e a [fixture Supabase descartável](validacao-supabase-local.md) para a integração autenticada. A opção padrão continua exercitando o subdiretório.

```sh
python3 tests/test_site_publico.py
ANTAROTH_TEST_SITE_AT_ROOT=1 python3 tests/test_luccis.py
ANTAROTH_TEST_SITE_AT_ROOT=1 python3 tests/test_luccis_integration.py
```

Repita os dois testes de navegador com `ANTAROTH_TEST_BROWSER=webkit`. A migração reaproveita a publicação, o cache, os formatos de backup e o Supabase existentes.
