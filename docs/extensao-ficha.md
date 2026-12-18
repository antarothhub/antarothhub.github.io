# Roteiro para uma futura ficha de Nacht

Este roteiro descreve a extensão do Hub. Nacht continua reservada na v16 publicada, com uma [candidata local e roteiro de ativação](ativacao-nacht/README.md).

## 1. Confirmar escopo com a mestra

- Obtenha fontes vigentes e a confirmação da classe, nível, recursos e regras particulares. Registre a redação original dos nomes e descrições. Separe os controles de interface das regras da mestra e deixe campos desconhecidos vazios.
- Confirme as arbitragens que afetem cálculos, condições, descanso, ações e interações com vantagem, desvantagem e sobrecarga. Use as regras gerais e os componentes atuais conforme se apliquem à classe confirmada.

## 2. Implementar e verificar em prévia isolada

- Siga a arquitetura das fichas existentes, reaproveitando catálogo de perícias, inventário, armazenamento, histórico, exportação autônoma e sincronização. Preserve o identificador reservado `nacht`, o selo e a navegação da roda. Acrescente a abertura da ficha só na revisão apropriada.
- Dê à ficha um marcador de documento e uma função de leitura próprios. Preserve identificadores e campos de versões anteriores. Teste a validação de cliente, o SQL e a projeção antes de aceitar qualquer documento. Acrescente recursos estáticos apenas à lista pública e à geração offline pertinentes. Mantenha fichas privadas, backups e fixtures fora do pacote.
- Use uma base descartável para testar edição, recarga, histórico, exportação JSON e HTML, recuperação, concorrência, cache e isolamento. Confira a leitura das cinco fichas anteriores quando a nova estiver disponível. A Câmara solicita os IDs ativos e as assinaturas antigas conservam seus conjuntos anteriores. [Regressão com uma sexta ficha sintética](../tests/test_observatorio_scope.py)

## 3. Sequenciar a futura ativação, mediante autorização

1. Confirme a documentação, o aceite visual e mecânico e o backup recuperável. Verifique o catálogo SQL e concilie as migrações registradas.
2. Valide em fixture a compatibilidade do formato e a preservação dos cinco vínculos. Prepare uma migração aditiva para o formato da nova ficha. Confirme que as revisões existentes, as permissões e os clientes antigos continuam funcionando.
3. Siga os procedimentos usados em Luccis e Becky para criar e vincular uma conta exclusiva por senha. Conceda leitura a Alice somente com autorização. Confirme revisão zero antes do primeiro salvamento e confira a audiência de Comunicações.
4. Depois dos aceites e da confirmação do banco, valide o pacote `comunicacoes`, a roda e o cache. A publicação é um passo separado, com autorização própria.

[Ativação de Becky](ativacao-becky/README.md) · [Permissões e migrações](operacao-supabase.md) · [Maestro](maestro.md)

## Validações que exigem pessoas ou dispositivos

Teste em Chrome Android e Safari iOS físicos o teclado ao editar campos, o retorno de suspensão, a rede oscilante, o aviso de saída e o cache entre versões. Teste com leitor de tela o retorno de foco em diálogos e as atualizações de leitura. Os emuladores cobrem viewport, interação, movimento reduzido e regressões reprodutíveis. A mestra fecha decisões narrativas e regras sem valor definido na fonte. As pendências por personagem estão na [auditoria](auditoria-geral-v13.md#questões-que-dependem-da-mestra).
