# Zayn Ankhari · Ficha local da Cartomante

A ficha parte do Atlas de Arcanos aprovado. Cada carta abre suas regras e controles. Selecione um JPEG, PNG ou WebP no diálogo para personalizar a imagem. **Restaurar arte padrão** remove a personalização daquela carta.

## Imagens e revisões

- **Ilustração dentro da moldura** preenche a janela de 3:4, com recorte ajustável. **Carta completa** mantém a imagem inteira, incluindo os contornos originais. As duas opções permitem ajustar zoom e posição dentro dos limites do modo e revisar antes de aplicar. Imagens já salvas podem ser reenquadradas a partir da cópia disponível. Para recuperar as partes já recortadas ou a qualidade da origem, reabra o arquivo original.
- A entrada aceita até 8 MiB e 24 megapixels. O raster gerado tem até 480 × 640 px, em WebP ou JPEG, com orçamento de até 32 KiB por carta e 144 KiB para o baralho. Esse total usa até 192 KiB em base64, além das chaves. O limite comum de 256 KiB continua valendo e o espaço efetivamente disponível considera o texto e os demais dados. O editor tenta preservar a resolução antes de reduzir a escala e não altera as imagens já salvas. Vinte cartas complexas podem exigir arquivos mais simples ou uma distribuição diferente do orçamento. Armazenar originais maiores separadamente exigiria ampliar o contrato de sincronização, as permissões e a recuperação offline. A prévia mantém o pacote autocontido.
- O formato zaynVersion: 1 guarda imagens por identificador em cardArt e o estado das regras em cartomante. Uma revisão, backup ou conflito inclui os dois. O HTML incorpora as gravuras padrão e as personalizações da revisão. O Observatório lê as regras e o estado das cartas ativas. A troca de arte não muda as mecânicas.
- A gravação usa a fila e o histórico da ficha. Trocas repetidas aumentam o histórico remoto, como qualquer gravação com o documento completo.

## Regras e decisões a confirmar

- O limite operacional de Arquétipos ativos segue nível + SEN. Alice deve confirmar se existe um limite separado de cartas conhecidas. A lista de habilidades usa as entradas completas dos níveis documentados.
- Influenciar a sorte registra resultados e usos, com opção de manter ou retirar os dados no descanso. A ficha registra 3d8 no nível 7. Alice deve confirmar o destino do terceiro dado e como aplicar a substituição até o fim da cena.
- Raposa contabiliza SEN usos. O texto não define a recarga. Cabrito preto registra a reação a 0 PV, marca a carta como rasgada e repõe 1 PV. Recuperar a carta rasgada depende de arbitragem.
- Encerrar cena desativa cartas com término explícito na cena. Efeitos de duração indefinida, alvos e testes ficam sob controle da mesa. Passagem e Efêmero recuperam usos a cada descanso.
- A rolagem usa vantagem em Poder para conjurar e em testes de resistência a veneno quando o jogador seleciona o contexto. Se houver desvantagem simultânea por sobrecarga, a ficha pede a seleção do modo conforme a mestra.

[Cartomante](https://docs.google.com/document/d/1z0NbGwoJEFbDRye3iHhjwif9gsszBdE_GVnydzgmqkk/edit?tab=t.2c96fktu6o6v) · [Arquétipos](https://docs.google.com/document/d/1z0NbGwoJEFbDRye3iHhjwif9gsszBdE_GVnydzgmqkk/edit?tab=t.amxnrp7yx1h1)

## Expansões da classe

Use identificadores estáveis no catálogo. Uma carta renomeada mantém a mesma chave; uma carta nova ganha chave própria. O cliente e o SQL conservam IDs futuros em artes, usos e estados ativos, além dos campos extras, sem executar ações que ainda não conhece. Backups mantêm a mesma versão de documento para adições compatíveis. Uma mudança incompatível exige nova versão, leitura da anterior, teste de recuperação e uma migração aditiva.

## Ativação manual

A candidata v18 parte da v17 no commit 2057947. O destino é antarothhub/antarothhub.github.io e o modo é comunicacoes. O pacote local de avaliação não tem conexão remota. O pacote de publicação configura as sete contas e o Observatório conforme o modo. [Auditoria das regras](auditoria-regras.md)

1. **Backup e estado inicial.** Nico deve exportar o JSON da prévia se já tiver preenchido a ficha. Antes de qualquer operação oficial autorizada, gere um backup novo e valide a restauração descartável. Confira o relatório de integridade e as assinaturas das seis fichas, revisões, titularidades, permissões, contas, mensagens e recibos. Guarde a pasta e o resultado fora do Git. [Procedimento de backup v17](../ativacao-nacht/README.md#gerar-e-restaurar-o-backup-anterior-à-ativação)

   ```sh
   cd ~/Projetos/antaroth-hub
   python3 -B ~/.local/state/antaroth-backups/backup_oficial.py gerar
   python3 -B ~/.local/state/antaroth-backups/backup_oficial.py validar CAMINHO_DA_NOVA_PASTA \
     --verificar-sql docs/ativacao-zayn/verificar.sql
   ```

2. **Conferência e migração.** Execute [verificar.sql](verificar.sql) em sessão administrativa somente leitura. Compare as assinaturas com o backup. Use a CLI 2.111.0, confirme o projeto e confira se o dry-run lista exclusivamente a migração 20261218190000. Após autorização para aplicar, execute a migração uma vez, confira o registro no histórico e rode novamente o verificador. As seis fichas antigas devem conservar os seus registros. Zayn deve estar na revisão zero, vazio e sem titular. [Migração](../../supabase/migrations/20261218190000_antaroth_zayn_schema.sql)

   ```sh
   supabase --version
   supabase link --project-ref wpyisckkgqfqxeixjpqc
   supabase migration list --linked
   supabase db push --linked --dry-run
   ```

   Após aprovação do plano e do backup, use:

   ```sh
   supabase db push --linked
   supabase migration list --linked
   ```

3. **Conta e consulta.** Em Authentication → Users, crie a conta sintética zayn@antaroth.invalid com confirmação e senha. Entregue a senha a Nico pelo canal privado acordado. Execute [vincular.sql](vincular.sql) inteiro. Rode [verificar.sql](verificar.sql) novamente e confira alice_confirmada, zayn_vinculada_vazia e alice_consulta_zayn como verdadeiros. O vínculo preserva revisão zero e concede somente leitura a Alice, condição para a audiência de Comunicações.
4. **Publicação.** Após as confirmações anteriores e a autorização de push e deploy, fixe o SHA aprovado e use o workflow existente.

   ```sh
   candidata=SHA_APROVADO_DA_V18
   git push https://github.com/antarothhub/antarothhub.github.io.git "${candidata}:refs/heads/main" &&
     gh workflow run pages.yml --repo antarothhub/antarothhub.github.io --ref main -f modo=comunicacoes
   ```

5. **Aceite operacional.** Nico abre Zayn pela roda, confirma revisão zero e revisa o backup antes de importar. Alice confirma as sete fichas e Zayn nos destinatários. Confirme a geração do cache v18 após fechar abas antigas. Antes de retornar ao pacote v17, preserve filas e backups da nova origem. A migração mantém as assinaturas antigas e os dados de Zayn. Para suspender a ficha, use o controle de acesso administrativo autorizado, preservando titular e revisões. Uma restauração do banco exige decisão separada.

## Testes descartáveis

Use os binários da [fixture de Supabase](../validacao-supabase-local.md) e a CLI 2.111.0 em ANTAROTH_TEST_SUPABASE_CLI. Os testes de navegador aceitam ANTAROTH_TEST_BROWSER=webkit.

```sh
node --test tests/*.test.mjs
python3 -B tests/test_site_publico.py
python3 -B -m unittest discover -s tests -p 'test_zayn_*.py'
```

A CLI 2.111.0 registrou somente a migração v18 sobre a v17, sob um executor descartável com associação administrativa ao papel de Comunicações. As assinaturas das seis fichas, históricos, contas, vínculos e recibos coincidiram antes e depois da migração. Os contratos legados da Câmara e da caixa de mensagens continuaram respondendo com os mesmos dados.

O pacote em Chromium e WebKit passou pelo vínculo em revisão zero, envio da arte, leitura da mesma imagem em outro perfil, recuperação da arte pelo histórico, consulta somente leitura e entrega privada com recibo. As regressões de enquadramento cobriram JSON, HTML autônomo, cache e o limite conjunto de imagens. Nico e Alice ainda precisam repetir o primeiro acesso em seus aparelhos quando a ativação for autorizada.
