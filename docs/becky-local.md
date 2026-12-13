# Becky · Base local

Becky (`becky`) é Comandante no nível 2 por confirmação do usuário. A base abre sem atributos, saldos, PV ou inventário pessoais. A ficha funcional usa a direção Vigília Abissal aprovada por Yuri, com a arte náutica original e o selo oceânico do Hub.

Inicie o pacote de avaliação com `python3 tests/servir_becky.py --port 8783`. A cópia oferece a abertura pela roda e o cache isolado com a sincronização desligada. O modo público `comunicacoes` prepara sincronização, consulta e mensagens para Becky após migração e vínculo. [Procedimento de ativação oficial](ativacao-becky/README.md)

## Paleta definitiva para a roda ritualística

| Uso na ficha | Cor |
| --- | --- |
| Fundo abissal | `#102323` |
| Luz ambiente | `#28413A` |
| Superfície oceânica | `#172D2C` |
| Campos | `#203936` |
| Contornos | `#526459` |
| Latão envelhecido | `#C6A671` |
| Destaques em latão | `#DEB97E` |
| Marfim do texto | `#EEE9D8` |
| Texto secundário | `#B5C3AD` |
| Vida | `#93BFAA` |
| Corrupção | `#CE9785` |

O tema `oceano` mantém o selo e as cores atuais na roda.

## Diário de comando

O diário calcula os máximos, registra invocação, destruição, recuperação, PV atuais informados, saldo e gasto por manobra. O jogador confirma no diálogo o alvo, acerto ou condição de uso. Água Doce consome pontos só quando o sucesso é confirmado. O descanso comum repõe Pontos de Comando, entidades destruídas e Sacrifício. O descanso longo também libera Bênção do Mar e Comando Oportuno. O botão de turno libera Evasiva e Focar. Os valores registrados permanecem no histórico e nos backups.

A aplicação de efeitos em terceiros, o gasto das ações do turno, as condições narrativas, o arredondamento e a combinação de Invocação Potente ficam com a mesa. Ao recuperar uma entidade destruída, o registro de PV atuais é limpo para lançamento manual. A fonte não fixa o saldo de retorno. A ficha preserva máximos e saldos manuais, e não infere a identidade das entidades a partir dos relatos de campanha. [Regras do Comandante](comandante-regras.md) · [Índice de fontes](fontes-regras.md)
