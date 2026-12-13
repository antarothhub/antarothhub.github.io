import { generalStats, newCharacterFields, skills, skillState, validateCharacterFields } from './nyara-rules.js';
import { normalizeSheetData } from './sheet-format.js';
import { hasLoadDisadvantage } from './sheet-inventory.js';

const mandatory = ['poder', 'intimidacao', 'luta'];
const bpByLevel = [2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6];
const commandByLevel = [8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12, 13];
const sum = (a, b) => a === null || b === null ? null : a + b;
const count = value => value === null || (Number.isSafeInteger(value) && value >= 0);
const map = value => value && typeof value === 'object' && !Array.isArray(value);

export const commanderReference = [
  [1, 'Entidades do Mar', 'Invoque sem gastar ação. Dê um comando a uma entidade como ação bônus. As entidades usam seu BP e se recuperam no fim de um descanso ou por 3 Pontos de Comando.'],
  [1, 'Fenrir · Atacar', '1 ponto · Luta com FOR, 2d6 cortante no acerto. Vida máxima: 10 + máximo de Pontos de Comando + CAR. FOR +4, VIG +2, Luta e Tenacidade.'],
  [1, 'Cerberus · Aquaterapia', '1 ponto · Cura 1d8 PV. Vida máxima igual ao máximo de Pontos de Comando. SEN +4, AGI +2, Medicina.'],
  [1, 'Argos · Bolha de Fuga', '1 ponto · +2 Esquiva até o fim da cena, um alvo por vez, sem acúmulo. Vida máxima igual ao máximo de Pontos de Comando. AGI +4, SEN +2, Reflexos.'],
  [1, 'Retirada', 'Ação de movimento para resgatar um aliado caído ao alcance mantendo o deslocamento. Sem custo em pontos.'],
  [1, 'Evasiva', '2 pontos · +5 Esquiva, sem consumir reação, uma vez por turno.'],
  [2, 'Bênção do Mar', 'Em interlúdio, banhe-se em um corpo d’água para retirar uma condição negativa ou 1 de Corrupção. Uma vez por descanso longo.'],
  [3, 'Fenrir · Aguardar e Defender', '2 pontos · Use a ação da entidade para proteger um alvo. Reduza o dano pela metade e registre o dano na entidade conforme arbitragem.'],
  [3, 'Cerberus · Curar pelo Sal', '2 pontos · Medicina contra 20 − Tenacidade para cessar envenenamento, queimadura ou sangramento de um ataque.'],
  [3, 'Incentivar', '2 pontos · Ação bônus, 1d4 aliados que possam ouvir recebem +1d4 nos próximos testes até o fim da cena.'],
  [4, 'Argos · Bombardear Água', '2 pontos · Metade do deslocamento e −2 em Esquiva, Defesa e Bloqueio. Efeito sem acúmulo.'],
  [4, 'Derrubar', '2 pontos · Após um acerto físico, o alvo testa Luta contra 8 + BP + FOR. Aplique a condição conforme a fonte.'],
  [4, 'Aumento de Atributo I e Invocação Potente I', 'Distribua 2 pontos de atributo. Some CAR à cura de Cerberus e ao dano de Fenrir.'],
  [5, 'Fenrir · Imobilizar', '4 pontos · Teste oposto de Luta com FOR. O alvo precisa superar Fenrir ou fica imobilizado e concede vantagem aos ataques.'],
  [5, 'Cerberus · Água Doce', '4 pontos no sucesso · Medicina contra 20 − Tenacidade para curar 6d8 PV de um alvo em Morrendo. Atributo sujeito à mestra.'],
  [5, 'Ataque Adicional', 'Dois ataques numa ação padrão durante uma cena de combate.'],
  [6, 'Invocação Potente II', 'A fonte acrescenta BP à cura de Cerberus e ao dano de Fenrir. A combinação dos dois graus depende da mestra.'],
  [7, 'Argos · Espelho d’Água', '5 pontos · Cilindro de 6 m por 9 m. Atletismo com FOR contra 8 + BP + CAR para atravessar. Consulte a mestra para a DT de Tenacidade do fôlego.'],
  [7, 'Comando Oportuno', '3 pontos · Reação, uma vez por descanso longo. Um aliado em combate ataca se obedecer, com dano crítico no acerto.'],
  [7, 'Sacrifício da Capitã', 'Sem ação. Receba metade do dano de uma entidade ou ganhe +1 Corrupção para recuperar uma destruída. CAR usos por descanso.'],
  [8, 'Aumento de Atributo II e Focar Entidade I', 'Distribua 2 pontos de atributo. Gaste 2 Pontos de Comando para uma ação adicional da entidade no turno.'],
  [9, 'Invocação Favorita', 'Escolha uma entidade. Reduza em 1 o custo das ações dela, com mínimo de 1.'],
  [10, 'Focar Entidade II', 'Mais 2 Pontos de Comando para uma segunda ação adicional da entidade no turno.'],
  [12, 'Aumento de Atributo III', 'Distribua 2 pontos de atributo.'],
  [15, 'Imperatriz do Mar', 'A fonte descreve a conexão com o mar. O efeito mecânico ainda precisa de definição.'],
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
      result = row[2];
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
        if (level >= 6) result += ' Aplique Invocação Potente conforme decisão da mestra sobre CAR e BP.';
      }
      if (action === 'Incentivar') result = die(4) + ' aliado(s); cada um recebe +1d4 nos testes previstos.';
      if (action === 'Derrubar' && stats.bp !== null && sheet.attributes.FOR !== null) result = 'Luta do alvo · DT ' + (8 + stats.bp + sheet.attributes.FOR) + '.';
    }
  }
  spendCommand(sheet, cost);
  sheet.command.log = state;
  return result + (cost ? ' Custo efetivo: ' + cost + '.' : '');
}
