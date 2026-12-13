import { rollDice } from './lexoh-rules.js';
import { elements, luccisStats, rollLuccisSkill } from './luccis-rules.js';

// Classes Torres · aba Escolhido, parágrafos dos níveis 1 a 12.
export const chosenAbilities = [
  { id: "detect", level: 1, name: "Detectar alma",
    description: "Como uma ação, você consegue sentir as energias que envolvem a essência de um alvo, detectando assim o seu tipo de alma." },
  { id: "absorb", level: 1, name: "Absorver I",
    description: "Ao sofrer ataque de um alvo, absorve a energia elemental deste mesmo ataque, assim, ganhando resistência de 1d6 pontos de dano a ele (incluindo ataques mágicos e físicos) até o fim da cena. Esta habilidade consome um dado de alma e não consome sua reação." },
  { id: "deflect", level: 1, name: "Defletir I",
    description: "Ao infligir (acertar) um ataque físico em um adversário, você poderá utilizar esta habilidade como uma ação bônus imediata. Adicione 1d6 pontos de dano de um elemento aleatório (rode 1d12 para isto) ao dano de seu ataque físico. Esta habilidade consome um dado de alma." },
  { id: "magic", level: 1, name: "Resistência mágica",
    description: "Você pode gastar sua reação “bloquear” para resistir a ataques mágicos, você ainda pode realizar o teste de resistência da magia normalmente." },
  { id: "understand", level: 2, name: "Compreender",
    description: "Ao infligir (acertar) um ataque físico em um adversário, você poderá utilizar esta habilidade como uma ação bônus imediata. Determine as fraquezas e resistências elementais de um alvo. Gaste um dado de alma para usar está habilidade." },
  { id: "armor", level: 2, name: "Armadura etérea",
    description: "Ao final de um descanso, você pode selecionar um número de resistências a dano equivalentes ao seu bônus de proficiência, dos elementos contidos abaixo:" + '\n' + elements.join(', ') },
  { id: "repeat", level: 3, name: "Repetir I",
    description: "Ao infligir (acertar) um ataque físico em um adversário, você poderá utilizar como uma ação bônus imediata uma das duas manobras abaixo:\nVocê pode adicionar 1d12 pontos de dano do elemento registrado pela habilidade “absorver” ao dano de seu ataque físico. Esta habilidade consome um dado de alma." },
  { id: "victory", level: 3, name: "Vencer ou vencer",
    description: "Ao chegar a 0 pontos de vida, realize um teste de Tenacidade com VIG, caso o dado seja igual ou maior que 15, o seu personagem nega a condição morrendo e retorna com 1 ponto de vida. Esta habilidade só pode ser utilizada 1 vez a cada descanso longo. Você pode forçar ela uma segunda vez, porém, sofrerá alguma sequela." },
  { id: "increase1", level: 4, name: "Aumento de atributo I",
    description: "Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar." },
  { id: "parry", level: 4, name: "Aparar",
    description: "Gaste um dado de alma para adicionar o seu bônus de FOR ao valor do seu bloqueio, esta habilidade não necessita de ação. Esta habilidade só pode ser utilizada uma vez a cada turno." },
  { id: "heavy", level: 5, name: "Combate maciço",
    description: "Possui vantagens em testes de ataques de luta com FOR que utilizem armas pesadas." },
  { id: "power", level: 5, name: "Potência",
    description: "Ao se deslocar (correr) pelo menos 3 metros em direção a um novo alvo durante um combate, adicione 1 dado a mais no dano da sua arma em seu primeiro ataque neste turno." },
  { id: "bleed", level: 5, name: "Sangrar",
    description: "Ao acertar um ataque físico, use esta habilidade, o alvo deverá realizar um teste de tenacidade, com DT = 8 + BP + FOR para resistir ao efeito de “sangramento”. Esta habilidade consome 1 dado de alma." },
  { id: "extra", level: 5, name: "Ataque adicional",
    description: "Você pode realizar dois ataques em uma mesma ação padrão durante uma cena de combate." },
  { id: "fortitude", level: 6, name: "Fortitude",
    description: "A partir do nível 6, toda vez que ganhar um novo nível nesta classe, você adiciona ao seus pontos de vida máximos, o bônus de proficiência correspondente àquele nível." },
  { id: "transcend", level: 7, name: "Transcender",
    description: "Como uma ação bônus, você é capaz de ter contato com o deus que está interligado a você, ganhando assim uma fração mínima de seu poder. Ao transcender, entra em sua forma de combate, adicionando + 2 em testes que usam o atributo FOR e 1d12 do mesmo tipo do dano da sua arma aos seus ataques físicos, além de aumentar o dano das suas manobras “defletir” e “repetir” em 1d4. Esta habilidade consome 3 dados de alma para ser ativada e consome 1 dado adicional para cada turno ativa." },
  { id: "bond", level: 8, name: "Traçar destino",
    description: "Escolha um aliado voluntário, o qual já tenha detectado a alma, para estabelecer um “vínculo anímico”. O aliado vinculado recebe os benefícios da manobra anímica “absorver”, caso ative ela em combate. Esta habilidade consome um dado de alma. Não é possível ter mais de um vínculo anímico simultaneamente." },
  { id: "sever", level: 9, name: "Amputar",
    description: "Como uma ação bônus, imediatamente após acertar um ataque crítico, você pode utilizar esta habilidade. O alvo do ataque realiza um teste de luta com FOR, onde a DT = 8 + BP + FOR. Em caso de falha, você arranca um membro do corpo dele. Esta habilidade consome 2 dados de alma" },
  { id: "transmute", level: 9, name: "Transmutar",
    description: "Como uma ação bônus, imediatamente após acertar um ataque, você pode utilizar esta habilidade. Force o alvo do ataque a realizar um teste de Poder com CAR para resistir a DT = 8+BP+FOR, em caso de falha, você pode manipular a sua alma, adicionando um ponto fraco a ele. ataques desferidos contra o ponto fraco ignoram resistência a dano, entretanto, para acertar este ponto, todos sofrem uma penalidade de -1d8 no acerto (para conjurações mágicas, os conjuradores recebem essa penalidade no teste de resistência à corrupção). Esta habilidade consome 3 dados de alma." },
  { id: "increase3", level: 12, name: "Aumento de atributo III",
    description: "Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar." },
];

const doublingGroups = { absorb: 'I', deflect: 'I', understand: 'II', repeat: 'III', bleed: 'IV',
  transcend: 'V', sever: 'VI', transmute: 'VI' };
const rankAtFive = { absorb: 'IV', deflect: 'IV', repeat: 'IV' };
const upgradedChosen = {
  absorb: {
    3: { description: chosenAbilities.find(ability => ability.id === 'absorb').description + '\n' + "(Nível 3) Escolha um dos elementos absorvidos para registrar, podendo utilizá-lo em combates posteriores." },
    5: { level: 5, name: 'Absorver II', description: "Ao sofrer ataque de um alvo, absorve a energia elemental deste mesmo ataque, assim, ganhando resistência de 1d8 pontos de dano a ele (incluindo ataques mágicos e físicos) até o fim da cena. Esta habilidade consome um dado de alma e não consome sua reação.\n(Nível 3) Escolha um dos elementos absorvidos para registrar, podendo utilizá-lo em combates posteriores." },
  },
  deflect: {
    3: { level: 3, name: 'Defletir II', description: "Ao infligir (acertar) um ataque físico em um adversário, você poderá utilizar como uma ação bônus imediata uma das duas manobras abaixo:\nVocê pode adicionar 1d12 pontos de dano de um elemento aleatório (rode 1d12 para isto) ao dano de seu ataque físico. Esta habilidade consome um dado de alma." },
    5: { level: 5, name: 'Defletir III', description: "Ao infligir (acertar) um ataque físico em um adversário, você poderá utilizar como uma ação bônus imediata uma das duas manobras abaixo:\nVocê pode adicionar 4d4 pontos de dano de um elemento aleatório (rode 1d12 para isto) ao dano de seu ataque físico. Esta habilidade consome um dado de alma." },
  },
  repeat: {
    5: { level: 5, name: 'Repetir II', description: "Ao infligir (acertar) um ataque físico em um adversário, você poderá utilizar como uma ação bônus imediata uma das duas manobras abaixo:\nVocê pode adicionar 4d4 pontos de dano do elemento registrado pela habilidade “absorver” ao dano de seu ataque físico. Esta habilidade consome um dado de alma." },
  },
};

const count = dice => dice.reduce((sum, value) => sum + value, 0);
const diceLabel = dice => dice.join(' + ');
const label = (element, amount) => element + ' · ' + amount;
const action = (confirm, cost = 0, extra = {}) => ({ confirm, cost, ...extra });
const hit = 'Acertei um ataque físico e confirmo o uso desta manobra.';
const immediateHit = 'Acertei um ataque físico e usei a ação bônus imediata para esta manobra.';
const restConditions = 'Descansei ao menos 8 horas em segurança, com alimentação e conforto.';
export const chosenActions = {
  detect: action('Usei uma ação para detectar a alma.', 0, { target: true, note: 'Tipo de alma revelado' }),
  absorb: action('Sofri um ataque físico ou mágico deste elemento.', 1, { element: true }),
  deflect: action(immediateHit, 1),
  understand: action(immediateHit, 1, { target: true, note: 'Fraquezas e resistências reveladas' }),
  armor: action('Concluí um descanso.', 0, { armor: true }),
  repeat: action(immediateHit, 1),
  victory: action('Cheguei a 0 PV e a mestra confirmou a tentativa.', 0, { victory: true }),
  parry: action('Estou usando Bloqueio neste turno.', 1),
  power: action('Corri ao menos 3 m até um novo alvo. Este é meu primeiro ataque no turno.', 0, { weapon: true }),
  bleed: action(hit, 1),
  transcend: action('Usei uma ação bônus para ativar Transcender.', 3),
  'transcend-damage': action('Acertei um ataque físico enquanto Transcender está ativo.'),
  bond: action('O aliado é voluntário e sua alma já foi detectada.', 1, { target: true }),
  sever: action('Acertei um ataque crítico e uso a ação bônus imediata.', 2),
  transmute: action('Acertei um ataque e uso a ação bônus imediata.', 3),
  'weak-point': action('A mestra confirmou o ataque ao ponto fraco.'),
  rest: action(restConditions),
  reaction: action('Declarei a reação antes da rolagem de ataque.', 0, { reaction: true }),
};

export function availableChosenActions(level) {
  return chosenAbilities.filter(ability => ability.level <= level).map(ability => {
    const variants = upgradedChosen[ability.id];
    const version = level >= 5 ? variants?.[5] : level >= 3 ? variants?.[3] : null;
    const group = (level >= 5 && rankAtFive[ability.id]) ||
      (level >= 3 && ability.id === 'deflect' && 'III') || doublingGroups[ability.id];
    return group ? { ...ability, ...version, group: 'Dobrador anímico ' + group } : ability;
  });
}

function spend(soul, cost) {
  if (cost && (soul.balance === null || soul.balance < cost)) throw new Error('Informe um saldo de Dados de Alma suficiente.');
  if (cost) soul.balance -= cost;
}

export function changeSoul(sheet, value) {
  const maximum = luccisStats(sheet).soulMax;
  if (value !== null && (!Number.isSafeInteger(value) || value < 0 ||
      (value > (sheet.soul.balance ?? -1) && maximum !== null && value > maximum))) {
    throw new Error('O saldo excede o máximo de Dados de Alma. Revise o valor ou o ajuste do máximo.');
  }
  sheet.soul.balance = value;
}

export function advanceChosenTurn(sheet, maintain) {
  const { soul } = sheet;
  if (maintain && sheet.resources.level < 7) throw new Error('Transcender exige nível 7.');
  if (soul.transcending && maintain) spend(soul, 1);
  if (!maintain) soul.transcending = false;
  soul.reactionUsed = false;
  soul.parryUsed = false;
  soul.powerUsed = false;
  return maintain && soul.transcending ? 'Novo turno. Gasto de 1 Dado de Alma para manter Transcender.' : 'Novo turno. Reação, Aparar e Potência liberados.';
}

export function endChosenScene(sheet) {
  sheet.soul.absorbed = [];
  return 'Reduções de Absorver desta cena retiradas. O elemento registrado para Repetir foi preservado.';
}

const extraLevels = { 'transcend-damage': 7, 'weak-point': 9 };
const dcLabel = { bleed: 'Tenacidade', sever: 'Luta com FOR', transmute: 'Poder com CAR' };

export function useChosenAction(sheet, id, request, random = Math.random) {
  const { soul } = sheet;
  const level = sheet.resources.level;
  const required = chosenAbilities.find(ability => ability.id === id)?.level ?? extraLevels[id] ?? 1;
  const rule = Object.hasOwn(chosenActions, id) ? chosenActions[id] : null;
  if (!rule || !level || level < required) throw new Error('Habilidade indisponível neste nível.');
  if (!request.confirmed) throw new Error('Confirme a condição descrita antes de usar.');
  const stats = luccisStats(sheet);
  const target = request.target?.trim();
  const note = request.note?.trim();
  if (rule.target && !target || rule.note && !note) throw new Error('Informe o alvo e o que foi revelado pela mestra.');
  if (rule.cost && (soul.balance === null || soul.balance < rule.cost)) throw new Error('Informe um saldo de Dados de Alma suficiente.');
  let message;
  let trial;
  switch (id) {
    case 'detect':
    case 'understand':
      soul.observations.push({ kind: id === 'detect' ? 'soul' : 'elements', target, note });
      message = 'Observação registrada para ' + target + '.';
      break;
    case 'absorb': {
      const element = request.element;
      if (!elements.includes(element)) throw new Error('Selecione o elemento do ataque.');
      const reduction = rollDice(level >= 5 ? 8 : 6, 1, random)[0];
      soul.absorbed.push({ element, value: reduction });
      if (level >= 3 && request.record) soul.recorded = element;
      message = label(element, 'redução de ' + reduction + ' ponto(s) até o fim da cena.');
      break;
    }
    case 'deflect':
    case 'repeat': {
      if (id === 'repeat' && !soul.recorded) throw new Error('Registre um elemento por Absorver antes de usar Repetir.');
      const drawn = id === 'deflect' ? rollDice(12, 1, random)[0] : null;
      const element = drawn === null ? soul.recorded : elements[drawn - 1];
      const [sides, amount] = level >= 5 ? [4, 4] : level >= 3 ? [12, 1] : [6, 1];
      const dice = rollDice(sides, amount, random);
      if (level >= 7 && soul.transcending) dice.push(...rollDice(4, 1, random));
      message = label(element, count(dice) + ' de dano adicional (' + diceLabel(dice) + ').');
      if (drawn !== null) message += ' Elemento por d12: ' + drawn + '.';
      break;
    }
    case 'armor': {
      const selection = request.armor ?? [];
      if (stats.bp === null || selection.length > stats.bp || new Set(selection).size !== selection.length ||
          selection.some(element => !elements.includes(element))) {
        throw new Error('Selecione até BP resistências da lista.');
      }
      soul.armor = [...selection];
      message = 'Armadura Etérea atualizada. A mestra determina a aplicação das resistências.';
      break;
    }
    case 'victory': {
      if (sheet.resources.life !== 0) throw new Error('Vencer ou Vencer exige 0 PV.');
      if (soul.victoryUses >= 2 || (soul.victoryUses === 1 && !request.sequela)) {
        throw new Error('Uso regular já gasto. A segunda tentativa exige sequela confirmada pela mestra.');
      }
      trial = rollLuccisSkill(sheet, 'tenacidade', { fixed: 'VIG' }, random);
      soul.victoryUses += 1;
      message = 'Tenacidade com VIG: d20 ' + trial.dice.join('/') + ' · dado ' + trial.chosen +
        ' · total ' + trial.total + '. A fonte diz dado ≥15. Confirme com a mestra se o resultado vale.';
      break;
    }
    case 'reaction': {
      if (soul.reactionUsed) throw new Error('A reação deste turno já foi registrada.');
      const dodge = request.reaction === 'dodge';
      if (!dodge && request.reaction !== 'block') throw new Error('Selecione uma reação.');
      if (dodge && request.magic) throw new Error('Resistência Mágica permite Bloqueio, não Esquiva.');
      if (dodge && !sheet.skills.reflexos?.trained) throw new Error('Esquiva exige proficiência em Reflexos.');
      const value = dodge ? stats.dodge : stats.block;
      if (value === null) throw new Error('Preencha os valores necessários para declarar esta reação.');
      soul.reactionUsed = true;
      message = dodge ? 'Esquiva: o ataque precisa superar ' + value + '.'
        : 'Bloqueio: redução de ' + value + ' ponto(s) de dano, com acerto confirmado.' +
          (request.magic ? ' Faça também o teste de resistência da magia.' : '');
      break;
    }
    case 'parry':
      if (soul.parryUsed) throw new Error('Aparar já foi usado neste turno.');
      if (stats.block === null || sheet.attributes.FOR === null) throw new Error('Informe FOR e o Bloqueio.');
      soul.parryUsed = true;
      message = 'Aparar: Bloqueio de ' + (stats.block + sheet.attributes.FOR) + ' ponto(s).';
      break;
    case 'power': {
      if (soul.powerUsed) throw new Error('Potência só se aplica ao primeiro ataque do turno.');
      if (![4, 6, 8, 10, 12, 20].includes(request.weapon)) throw new Error('Selecione o dado da arma.');
      message = 'Dado adicional da arma (d' + request.weapon + '): ' + rollDice(request.weapon, 1, random)[0] + '.';
      soul.powerUsed = true;
      break;
    }
    case 'bleed':
    case 'sever':
    case 'transmute':
      if (stats.bp === null || sheet.attributes.FOR === null) throw new Error('Informe FOR e BP para determinar a dificuldade.');
      message = dcLabel[id] + ' do alvo · DT ' + (8 + stats.bp + sheet.attributes.FOR) + '. Confirme o resultado com a mestra.';
      break;
    case 'transcend':
      if (soul.transcending) throw new Error('Transcender já está ativo.');
      soul.transcending = true;
      message = 'Transcender ativo. Confirme a manutenção no próximo turno.';
      break;
    case 'transcend-damage':
      if (!soul.transcending) throw new Error('Transcender precisa estar ativo.');
      message = 'Dano adicional do tipo da arma: ' + rollDice(12, 1, random)[0] + ' (1d12).';
      break;
    case 'bond':
      if (soul.bond) throw new Error('Encerre o vínculo atual antes de registrar outro.');
      soul.bond = target;
      message = 'Vínculo registrado com ' + target + '.';
      break;
    case 'weak-point':
      message = 'Ponto fraco: penalidade de ' + rollDice(8, 1, random)[0] + ' (1d8). Confirme sua aplicação com a mestra.';
      break;
    case 'rest':
      soul.victoryUses = 0;
      message = 'Usos de Vencer ou Vencer liberados. A recuperação de Dados de Alma pode ser registrada manualmente.';
      break;
  }
  spend(soul, rule.cost);
  return { message: message + (rule.cost ? ' Gasto: ' + rule.cost + ' Dado(s) de Alma.' : ''), trial };
}
