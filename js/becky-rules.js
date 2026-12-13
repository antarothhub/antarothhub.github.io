import { generalStats, newCharacterFields, skills, skillState, validateCharacterFields } from './nyara-rules.js';
import { normalizeSheetData } from './sheet-format.js';
import { hasLoadDisadvantage } from './sheet-inventory.js';

const mandatory = ['poder', 'intimidacao', 'luta'];
const bpByLevel = [2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6];
const commandByLevel = [8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12, 13];
const sum = (a, b) => a === null || b === null ? null : a + b;
const count = value => value === null || (Number.isSafeInteger(value) && value >= 0);
const map = value => value && typeof value === 'object' && !Array.isArray(value);

// Transcrição da aba Comandante de Classes Torres. O segundo campo mantém a chave das ações.
export const commanderReference = [
  [1, 'Pontos de Comando', 'São os pontos necessários para utilizar as habilidades de sua personagem, os quais são todos recuperados em um descanso.', 'Pontos de comando'],
  [1, 'Entidades do Mar', 'Sem gastar ação, você pode conjurar uma de suas entidades do mar, como uma ação bônus, você pode ordenar 1 delas para realizar 1 comando, de acordo com a lista abaixo. Quando uma entidade é destruída, ela se recupera ao final de um descanso, ou após gastar 3 pontos de comando. O bônus de proficiência de suas entidades é equivalente ao seu.', 'Entidades do mar'],
  [1, 'Fenrir', 'Vida: 10 + seu máximo de pontos de comando + seu CAR. FOR: +4. VIG: +2. Perícias: Luta, Tenacidade.'],
  [1, 'Cerberus', 'Vida: Seu máximo de pontos de comando. SEN: +4. AGI: +2. Perícias: Medicina.'],
  [1, 'Argos', 'Vida: Seu máximo de pontos de comando. AGI: +4. SEN: +2. Perícias: Reflexos.'],
  [1, 'Manobras de Combate', 'O usuário pode utilizar suas manobras de combate de acordo com a lista abaixo, desde que cumpra seus pré-requisitos.', 'Manobras de combate'],
  [1, 'Fenrir · Atacar', 'A criatura realiza um ataque de luta com FOR, projetando um pseudópode, na forma de uma espada, acertando o alvo e causando 2d6 pontos de dano cortante. Custo: 1 ponto de comando'],
  [1, 'Cerberus · Aquaterapia', 'Seu toque úmido e quente acalma as dores da carne, recuperando 1d8 pontos de vida de um alvo. Custo: 1 ponto de comando'],
  [1, 'Argos · Bolha de Fuga', 'Aumenta em +2 a esquiva de um alvo, até o final de uma cena. Não possui efeito acumulativo. Afeta apenas um alvo por vez. Custo: 1 ponto de comando', 'Argos · Bolha de fuga'],
  [1, 'Retirada', 'Caso um aliado em seu alcance esteja caído, como uma ação de movimento, você pode resgatá-lo sem diminuir o seu deslocamento. Custo: sem custo'],
  [1, 'Evasiva', 'Você decide focar em desviar dos golpes dos seus inimigos. Sem gastar sua reação, adicione +5 a sua esquiva para evitar ser atingida. Esta habilidade pode ser usada uma vez por turno. Custo: 2 pontos de comando'],
  [2, 'Bênção do Mar', 'O mar se desdobra a seu favor, uma vez durante uma cena de interlúdio, caso encontre um corpo hídrico, como um rio ou o próprio oceano, se banhe sobre suas águas e reduza uma condição negativa ou 1 ponto de corrupção. Esta habilidade só pode ser usada uma vez a cada descanso longo.', 'Benção do mar'],
  [3, 'Fenrir · Aguardar e Defender', 'A criatura gasta sua ação para proteger um alvo pré-definido reduzindo pela metade o dano dirigido a ela, tomando assim este dano em seus pontos de vida. Pré-requisito: Nv 3 Custo: 2 pontos de comando', 'Fenrir · Aguardar e defender'],
  [3, 'Cerberus · Curar pelo Sal', 'Caso um aliado seu tenha sido afligido por um ataque que o tenha causado envenenamento, queimadura ou sangramento, realize um teste de medicina para cessar o efeito. DT=20-Tenacidade do alvo. Pré-requisito: Nv 3 Custo: 2 pontos de comando', 'Cerberus · Curar pelo sal'],
  [3, 'Incentivar', 'Como uma ação bônus, utilizando de estímulos verbais, você incentiva 1d4 aliados, os quais possam te ouvir, adicionando 1d4 no valor dos dados de seus próximos testes até o fim da cena. Pré-requisito: Nv 3 Custo: 2 pontos de comando'],
  [4, 'Argos · Bombardear Água', 'São despejadas bombas de água sobre o alvo para molhá-lo, seu deslocamento é reduzido pela metade devido ao peso da água, e sua esquiva, defesa e bloqueio são reduzidos em 2. Esta habilidade não causa efeito acumulativo. Pré-requisito: Nv 4 Custo: 2 pontos de comando', 'Argos · Bombardear água'],
  [4, 'Derrubar', 'Ao acertar um ataque físico, use esta habilidade, o alvo deverá realizar um teste de luta, com DT = 8 + BP + FOR para resistir ao efeito de “derrubado”. Em caso de falha, o alvo perderá sua movimentação durante o seu próximo turno, ainda podendo atacar, e gastando sua ação de movimento para ficar de pé. Ataques contra alvos derrubados possuem 1 dado de vantagem. Pré-requisito: Nv 4 Custo: 2 pontos de comando'],
  [4, 'Aumento de Atributo I', 'Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar.', 'Aumento de atributo I'],
  [4, 'Invocação Potente I', 'Adicione seu CAR a cura de cerberus e ao dano de fenrir.', 'Invocação potente I'],
  [5, 'Fenrir · Imobilizar', 'A entidade realiza um teste de luta com FOR, contra o alvo, que deve fazer o mesmo teste e tirar um valor maior para passar. Em caso de falha, a criatura fica imobilizada, não podendo se deslocar. Qualquer ataque realizado contra ela neste estado é feito com vantagem. Pré-requisito: Nv 5 Custo: 4 pontos de comando'],
  [5, 'Cerberus · Água Doce', 'A entidade utiliza o toque de sua água curativa para estabilizar um alvo que tenha entrado em morrendo. Jogue um teste de Medicina com DT = 20 - Tenacidade do alvo, em caso de sucesso, recupere 6d8 pontos de vida dele. Em caso de falha, os pontos de comando não são consumidos. Pré-requisito: Nv 5 Custo: 4 pontos de comando', 'Cerberus · Água doce'],
  [5, 'Ataque Adicional', 'Você pode realizar dois ataques em uma mesma ação padrão durante uma cena de combate.', 'Ataque adicional'],
  [6, 'Invocação Potente II', 'Adicione seu BP  a cura de cerberus e ao dano de fenrir.', 'Invocação potente II'],
  [7, 'Argos · Espelho d’Água', 'Cria uma barreira densa e espessa feita de água ao redor do alvo, em formato cilíndrico de 6m de diâmetro por 9m de altura, onde o deslocamento é cortado pela metade. Para nadar através dela o alvo deverá suceder em um teste de atletismo com FOR de DT igual  8 + BP + CAR. Caso o alvo falhe no teste, seu deslocamento será nulo, caso o alvo encerre seu turno dentro do cilindro, ele começa a se afogar, precisando realizar um teste de tenacidade com VIG para manter o fôlego. Se o alvo falhar em 3 testes de tenacidade ele morre afogado. Pré-requisito: Nv 7 Custo: 5 pontos de comando', 'Argos · Espelho d’água'],
  [7, 'Comando Oportuno', 'Você é analítico e percebe a hora certa de atacar. Como uma reação, escolha um aliado seu, o qual esteja em combate, e avise-o para atacar um alvo desejado, caso seu aliado obedeça, ele poderá rolar um teste de ataque, com uma arma, que se acertar, causará dano crítico. Você pode utilizar esta habilidade 1 vez a cada descanso longo Pré-requisito: Nv 7 Custo: 3 pontos de comando', 'Comando oportuno'],
  [7, 'Sacrifício da Capitã', 'Caso uma de suas entidades do mar seja atacada, ao invés de ela tomar o dano completo, você poderá optar por tomar metade deste dano em seus pontos de vida.  Você também pode optar por aumentar em 1 ponto a sua corrupção para trazer de volta uma de suas entidades destruídas. Esta habilidade não gasta ação e pode ser usada um número de vezes igual ao seu CAR a cada descanso.', 'Sacrifício da capitã'],
  [8, 'Aumento de Atributo II', 'Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar.', 'Aumento de atributo II'],
  [8, 'Focar Entidade I', 'Gaste 2 pontos de comando para ter uma ação adicional com uma de suas entidades durante 1 turno.', 'Focar entidade I'],
  [9, 'Invocação Favorita', 'Escolha uma de suas invocações do mar. Ações realizadas com ela tem custo reduzido em 1 ponto de comando. As ações das suas entidades não podem possuir custo igual a 0.', 'Invocação favorita'],
  [10, 'Focar Entidade II', 'Gaste 2 pontos de comando a mais para ter uma segunda ação adicional com uma de suas entidades durante 1 turno.', 'Focar entidade II'],
  [12, 'Aumento de Atributo III', 'Aumente em 2 pontos os seus atributos, distribuindo da forma que desejar.', 'Aumento de atributo III'],
  [15, 'Imperatriz do Mar', 'Sua conexão com a água atinge um novo nível.', 'Imperatriz do mar'],
];

export function newBecky() {
  const common = newCharacterFields();
  common.resources.level = 2;
  return { beckyVersion: 1, ...common, command: { balance: null, maximum: null }, vigorByLevel: {}, dodgeMode: 'class' };
}

export function validateBecky(sheet) {
  if (sheet?.beckyVersion !== 1 || ['eblisVersion', 'nyaraVersion', 'lexohVersion', 'luccisVersion'].some(key => Object.hasOwn(sheet, key))) {
    throw new Error('Formato de ficha incompatível com Becky.');
  }
  validateCharacterFields(sheet);
  const log = sheet.command?.log;
  if (log !== undefined && (!map(log) || !map(log.entities) || !map(log.focus) ||
      Object.entries(log.entities).some(([key, val]) => !seaEntities.includes(key) || !['active', 'destroyed'].includes(val)) ||
      Object.entries(log.focus).some(([key, val]) => !seaEntities.includes(key) || ![1, 2].includes(val)) ||
      !['evasive', 'blessing', 'opportunity'].every(key => typeof log[key] === 'boolean') ||
      (log.life !== undefined && (!map(log.life) || Object.entries(log.life).some(([key, value]) =>
        !seaEntities.includes(key) || !count(value)))) ||
      !Number.isSafeInteger(log.sacrifice) || log.sacrifice < 0 ||
      (log.favorite !== null && !seaEntities.includes(log.favorite)))) throw new Error('Diário de comando inválido.');
  if (!map(sheet.command) || !count(sheet.command.balance) || !count(sheet.command.maximum) ||
      !map(sheet.vigorByLevel) || Object.entries(sheet.vigorByLevel).some(([key, value]) =>
        !/^(?:[1-9]|1[0-5])$/.test(key) || !Number.isSafeInteger(value)) ||
      !['class', 'general'].includes(sheet.dodgeMode)) throw new Error('Recursos ou ajustes do Comandante inválidos.');
}

export function normalizeBecky(value) {
  if (value == null) return newBecky();
  const sheet = normalizeSheetData(value);
  validateBecky(sheet);
  return sheet;
}

export function beckySkill(sheet, id, fallback) {
  const skill = skillState(sheet, id, fallback);
  return { ...skill, mandatory: mandatory.includes(id), trained: mandatory.includes(id) || skill.trained };
}

export function beckyStats(sheet) {
  const { level, life, corruption } = sheet.resources;
  const { AGI, CAR, INT, VIG } = sheet.attributes;
  const { overrides } = sheet;
  const bp = overrides.bp ?? bpByLevel[level - 1] ?? null;
  const defense = overrides.defense ?? sum(10, AGI);
  const corruptionMax = overrides.corruptionMax ?? sum(10, CAR);
  const history = Array.from({ length: level ?? 0 }, (_, index) => sheet.vigorByLevel[index + 1]);
  const lifeMax = overrides.lifeMax ?? (level === 1 ? sum(30, VIG)
    : level && history.every(Number.isSafeInteger) ? 30 + 6 * (level - 1) + history.reduce((a, b) => a + b, 0) : null);
  const effective = {
    ...sheet, overrides: { ...overrides, bp, defense, corruptionMax, lifeMax },
    skills: Object.fromEntries(skills.map(([id, , fallback]) => [id, beckySkill(sheet, id, fallback)])),
  };
  const common = generalStats(effective);
  const commandMax = sheet.command.maximum ?? (level ? sum(commandByLevel[level - 1], CAR) : null);
  const dodge = effective.skills.reflexos.trained && sheet.dodgeMode === 'class'
    ? sum(10, common.totals.reflexos) : common.dodge;
  return {
    ...common, dodge: overrides.dodge ?? dodge,
    additional: skills.filter(([id]) => !mandatory.includes(id) && effective.skills[id].trained).length,
    additionalMax: sum(5, INT), commandMax: commandMax === null ? null : Math.max(0, commandMax),
    dying: life === 0, corruptionPeak: corruptionMax !== null && corruption !== null && corruption >= corruptionMax,
    quickResource: '',
  };
}

export function rollBeckySkill(sheet, id, mode = 'default', random = Math.random) {
  const entry = skills.find(([key]) => key === id);
  const stats = beckyStats(sheet);
  const bonus = stats.totals[id];
  if (!entry || !Number.isFinite(bonus)) throw new Error('Informe os atributos e o BP necessários ou ajuste o total da perícia.');
  const { attribute } = beckySkill(sheet, id, entry[2]);
  const choice = mode === 'default' ? (hasLoadDisadvantage(stats.load, attribute) ? 'disadvantage' : 'normal') : mode;
  const dice = Array.from({ length: choice === 'normal' ? 1 : 2 }, () => Math.floor(random() * 20) + 1);
  const chosen = choice === 'disadvantage' ? Math.min(...dice) : Math.max(...dice);
  return { dice, bonus, total: chosen + bonus };
}

export const seaEntities = ['Fenrir', 'Cerberus', 'Argos'];
export const commanderActions = {
  'Fenrir · Atacar': { cost: 1, confirmation: 'O ataque de Luta com FOR acertou.' },
  'Fenrir · Aguardar e Defender': { cost: 2, confirmation: 'Fenrir usa sua ação para proteger o alvo escolhido.' },
  'Fenrir · Imobilizar': { cost: 4, confirmation: 'Confirmei a disputa de Luta com FOR na mesa.' },
  'Cerberus · Aquaterapia': { cost: 1, confirmation: 'O alvo da cura foi definido.' },
  'Cerberus · Curar pelo Sal': { cost: 2, confirmation: 'A condição foi causada por ataque. A mestra resolveu o teste de Medicina.' },
  'Cerberus · Água Doce': { cost: 4, confirmation: 'O alvo estava em Morrendo e o teste de Medicina passou segundo a mestra.' },
  'Argos · Bolha de Fuga': { cost: 1, confirmation: 'O alvo foi definido. Apenas um alvo por vez, sem acúmulo.' },
  'Argos · Bombardear Água': { cost: 2, confirmation: 'A mestra confirmou o alvo e a duração do efeito.' },
  'Argos · Espelho d’Água': { cost: 5, confirmation: 'A mestra confirmou a posição e as condições do cilindro.' },
  Retirada: { cost: 0, confirmation: 'O aliado está caído ao alcance e usei uma ação de movimento.' },
  Evasiva: { cost: 2, confirmation: 'Estou evitando um golpe.' },
  'Bênção do Mar': { cost: 0, confirmation: 'Durante interlúdio, banhei-me em um corpo d’água.' },
  Incentivar: { cost: 2, confirmation: 'Usei ação bônus e os aliados podem me ouvir.' },
  Derrubar: { cost: 2, confirmation: 'Acertei um ataque físico.' },
  'Comando Oportuno': { cost: 3, confirmation: 'Usei a reação e indiquei o alvo ao aliado em combate.' },
};

export function commanderState(sheet) {
  return sheet.command.log ?? { entities: {}, evasive: false, blessing: false, opportunity: false,
    sacrifice: 0, focus: {}, favorite: null, life: {} };
}

function spendCommand(sheet, cost) {
  if (!cost) return;
  if (sheet.command.balance === null || sheet.command.balance < cost) throw new Error('Informe um saldo suficiente de Pontos de Comando.');
  sheet.command.balance -= cost;
}

export function recordCommander(sheet, action, options = {}, random = Math.random) {
  const { level, corruption } = sheet.resources;
  if (!level || !options.confirmed) throw new Error('Confirme o nível e a condição da ação.');
  const state = structuredClone(commanderState(sheet));
  state.life ??= {};
  const entity = options.entity ?? seaEntities.find(name => action.startsWith(name + ' · '));
  const stats = beckyStats(sheet);
  const die = faces => Math.floor(random() * faces) + 1;
  let cost = 0;
  let result;
  switch (action) {
    case 'turn':
      state.evasive = false;
      state.focus = {};
      result = 'Novo turno registrado.';
      break;
    case 'rest':
    case 'long-rest':
      if (stats.commandMax === null) throw new Error('Informe CAR ou o máximo de Pontos de Comando.');
      sheet.command.balance = stats.commandMax;
      for (const name of seaEntities) if (state.entities[name] === 'destroyed') {
        delete state.entities[name];
        delete state.life[name];
      }
      state.sacrifice = 0;
      state.evasive = false;
      state.focus = {};
      if (action === 'long-rest') state.blessing = state.opportunity = false;
      result = 'Pontos de Comando e entidades destruídas recuperados. Usos de descanso restaurados.';
      break;
    case 'summon':
    case 'dismiss':
    case 'destroy':
    case 'recover':
    case 'sacrifice':
    case 'focus':
    case 'favorite': {
      if (!seaEntities.includes(entity)) throw new Error('Selecione uma entidade do mar.');
      const status = state.entities[entity];
      if (action === 'summon' && !status) {
        state.entities[entity] = 'active';
        result = 'Invocação registrada sem gastar ação.';
      } else if (action === 'dismiss' && status === 'active') {
        delete state.entities[entity];
        result = 'Entidade recolhida.';
      } else if (action === 'destroy' && status === 'active') {
        state.entities[entity] = 'destroyed';
        result = 'Entidade destruída registrada.';
      } else if (action === 'recover' && status === 'destroyed') {
        cost = 3;
        delete state.entities[entity];
        delete state.life[entity];
        result = 'Entidade recuperada.';
      } else if (action === 'sacrifice' && level >= 7 && (status === 'destroyed' || status === 'active')) {
        if (sheet.attributes.CAR === null || state.sacrifice >= sheet.attributes.CAR) throw new Error('Confira CAR e os usos de Sacrifício da Capitã.');
        if (status === 'destroyed') {
          if (corruption === null) throw new Error('Informe a Corrupção atual.');
          sheet.resources.corruption += 1;
          delete state.entities[entity];
          delete state.life[entity];
          result = 'Entidade recuperada por +1 Corrupção.';
        } else {
          if (!Number.isSafeInteger(options.damage) || options.damage < 1) throw new Error('Informe o dano do ataque.');
          result = 'Registre metade do dano na capitã (' + (options.damage / 2) + ' antes de arredondar), conforme decisão da mestra.';
        }
        state.sacrifice++;
      } else if (action === 'focus' && status === 'active' && level >= 8 && (state.focus[entity] ?? 0) < (level >= 10 ? 2 : 1)) {
        cost = 2;
        state.focus[entity] = (state.focus[entity] ?? 0) + 1;
        result = 'Ação adicional neste turno registrada.';
      } else if (action === 'favorite' && level >= 9) {
        if (state.favorite && state.favorite !== entity) throw new Error('A fonte não define troca de invocação favorita. Confirme com a mestra.');
        state.favorite = entity;
        result = 'Invocação favorita registrada.';
      } else throw new Error('A ação exige outro nível, estado da entidade ou saldo de usos no turno.');
      break;
    }
    default: {
      const row = commanderReference.find(([, name]) => name === action);
      const rule = Object.hasOwn(commanderActions, action) ? commanderActions[action] : null;
      if (!row || !rule || level < row[0]) throw new Error('A habilidade ainda não está disponível.');
      if (entity && (state.entities[entity] !== 'active' || !options.order)) throw new Error('Invoque a entidade e confirme a ação usada para ordenar.');
      cost = rule.cost && entity === state.favorite && level >= 9 ? Math.max(1, rule.cost - 1) : rule.cost;
      result = 'Ação registrada. Consulte Regras da classe para aplicar o efeito.';
      if (action === 'Evasiva') {
        if (state.evasive) throw new Error('Evasiva já foi registrada neste turno.');
        state.evasive = true;
        result = '+5 Esquiva para este golpe' + (stats.dodge === null ? '.' : ' · total ' + (stats.dodge + 5) + '.');
      }
      if (action === 'Comando Oportuno') {
        if (state.opportunity) throw new Error('Aguarde o próximo descanso longo.');
        state.opportunity = true;
      }
      if (action === 'Bênção do Mar') {
        if (state.blessing) throw new Error('Aguarde o próximo descanso longo.');
        if (options.effect === 'corruption') {
          if (!(corruption > 0)) throw new Error('Informe um saldo positivo de Corrupção.');
          sheet.resources.corruption--;
          result = 'Corrupção reduzida em 1.';
        } else result = 'Uso registrado. Atualize a condição removida no diário.';
        state.blessing = true;
      }
      if (action === 'Fenrir · Atacar' || action === 'Cerberus · Aquaterapia' || action === 'Cerberus · Água Doce') {
        const amount = action === 'Fenrir · Atacar' ? die(6) + die(6) :
          action.endsWith('Doce') ? Array.from({ length: 6 }, () => die(8)).reduce((a, b) => a + b, 0) : die(8);
        result = 'Rolagem base: ' + amount + (entity === 'Fenrir' ? ' de dano cortante.' : ' PV recuperados no alvo.');
        if (level >= 4 && level < 6 && sheet.attributes.CAR !== null) result += ' Com Invocação Potente I: ' + (amount + sheet.attributes.CAR) + '.';
        if (level >= 4 && sheet.attributes.CAR === null) result += ' Use o CAR confirmado para Invocação Potente I.';
        if (level >= 6) {
          if (stats.bp !== null) result += ' Com Invocação Potente II (BP): ' + (amount + stats.bp) + '.';
          result += ' Confirme com a mestra como combinar CAR e BP.';
        }
      }
      if (action === 'Incentivar') result = die(4) + ' aliado(s); cada um recebe +1d4 nos testes previstos.';
      if (action === 'Derrubar' && stats.bp !== null && sheet.attributes.FOR !== null) result = 'Luta do alvo · DT ' + (8 + stats.bp + sheet.attributes.FOR) + '.';
    }
  }
  spendCommand(sheet, cost);
  sheet.command.log = state;
  return result + (cost ? ' Custo efetivo: ' + cost + '.' : '');
}
