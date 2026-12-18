import { attributes, generalStats, newCharacterFields, skillState, skills, validateCharacterFields } from './nyara-rules.js';
import { normalizeSheetData } from './sheet-format.js';
import { hasLoadDisadvantage } from './sheet-inventory.js';
import { markedAbilities, markedProgression, profaneMisfortunes, vampireTexts } from './nacht-texts.js';

export { attributes, markedAbilities, markedProgression, profaneMisfortunes, skills };

const dataForPower = [
  [1, []], [1, [2]], [1, []], [1, [1]], [1, [2]], [1, []], [1, []], [1, [1], 'nefasta'],
  [2, [2]], [3, [], 'sede'], [1, [2]], [3, [1]], [3, [2]], [4, [1, 2]], [5, [1]],
  [5, [2]], [5, [1]], [7, [2, 3]], [9, [3]],
];
export const vampirePowers = Object.fromEntries(vampireTexts.map(([id, name, description], index) => {
  const [level, costs, requires] = dataForPower[index];
  return [id, { id, name, description, level, costs, requires }];
}));

export const forms = {
  bat: { label: 'Forma de morcego', attributes: { FOR: 0, AGI: 5, VIG: 0 }, life: 12 },
  infame: { label: 'Forma infame', attributes: { FOR: 5, AGI: 5, VIG: 5, INT: -5, SEN: -5, CAR: 0 }, speed: 18 },
};
const batSkills = new Set(['reflexos', 'furtividade', 'percepcao']);
const mandatorySkills = new Set(['poder', 'acuidade', 'luta']);
const documentMarkers = ['eblisVersion', 'nyaraVersion', 'lexohVersion', 'luccisVersion', 'beckyVersion'];
const states = ['normal', 'bat', 'controlled', 'frenzy'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const natural = value => Number.isSafeInteger(value) && value >= 0;
const nonNegative = value => value === null || natural(value);
const sum = (...values) => values.some(value => value === null) ? null : values.reduce((a, b) => a + b, 0);
const levelOf = sheet => sheet.resources.level ?? 0;
const powerFor = id => Object.hasOwn(vampirePowers, id) ? vampirePowers[id] : null;

export function newNacht() {
  return {
    nachtVersion: 1, ...newCharacterFields(),
    identity: { player: '', origin: '' }, vigorByLevel: {},
    marked: { hunger: null, powers: [], discounts: [null, null], form: 'normal', formLife: null, entityAttribute: null,
      scenePowers: [] },
  };
}

export function normalizeNacht(value) {
  if (value == null) return newNacht();
  const data = normalizeSheetData(value);
  if (documentMarkers.some(key => Object.hasOwn(data, key)) ||
      (Object.hasOwn(data, 'nachtVersion') && data.nachtVersion !== 1)) {
    throw new Error('A versão dos dados não corresponde à ficha de Nacht.');
  }
  // O registro genérico legado é identificado por requireCharacter/parseSheetBackup.
  // As versões individuais de outros personagens sempre são recusadas.
  const sheet = Object.hasOwn(data, 'nachtVersion') ? data : {
    ...newNacht(),
    ...(typeof data.nota === 'string' && { notes: data.nota }),
    ...data,
    nachtVersion: 1,
  };
  validateCharacterFields(sheet);
  const { identity, vigorByLevel, marked } = sheet;
  if (!object(identity) || ['player', 'origin'].some(key => typeof identity[key] !== 'string') ||
      !object(vigorByLevel) || Object.entries(vigorByLevel).some(([key, value]) =>
        !/^(?:[1-9]|1[0-5])$/.test(key) || !Number.isSafeInteger(value)) ||
      !object(marked) || !nonNegative(marked.hunger) || !nonNegative(marked.formLife) ||
      !states.includes(marked.form) ||
      (marked.entityAttribute !== null && !attributes.includes(marked.entityAttribute)) ||
      !Array.isArray(marked.powers) || marked.powers.some(id => !powerFor(id)) ||
      new Set(marked.powers).size !== marked.powers.length ||
      !Array.isArray(marked.discounts) || marked.discounts.length !== 2 ||
      marked.discounts.some(id => id !== null && !powerFor(id))) {
    throw new Error('A ficha contém recursos da Marcada inválidos.');
  }
  marked.scenePowers ??= [];
  if (!Array.isArray(marked.scenePowers) || marked.scenePowers.some(id => !['imperceptivel', 'avatar'].includes(id)) ||
      marked.scenePowers.length !== new Set(marked.scenePowers).size) {
    throw new Error('A ficha contém efeitos de cena inválidos.');
  }
  return sheet;
}

export function validateNacht(value) {
  if (value?.nachtVersion !== 1) throw new Error('A versão remota da ficha de Nacht não é reconhecida.');
  return normalizeNacht(value);
}

export function markedLevel(sheet) {
  const [level, bp, powers, hungerBase] = markedProgression[levelOf(sheet) - 1] ?? [null, null, null, null];
  return { level, bp, powers, hungerBase };
}

export function hungerMax(sheet) {
  return sum(markedLevel(sheet).hungerBase, sheet.attributes.SEN, sheet.attributes.CAR);
}

export function formOf(sheet) {
  const maximum = hungerMax(sheet);
  if (maximum > 0 && sheet.marked.hunger >= maximum) return 'frenzy';
  return sheet.marked.form;
}

function activeAttributes(sheet) {
  const form = formOf(sheet);
  if (form === 'normal') return sheet.attributes;
  return { ...sheet.attributes, ...forms[form === 'bat' ? 'bat' : 'infame'].attributes };
}

export function nachtSkill(sheet, id, fallback) {
  const skill = skillState(sheet, id, fallback);
  const mandatory = levelOf(sheet) > 0 && mandatorySkills.has(id);
  return { ...skill, mandatory, trained: mandatory || skill.trained };
}

function maximumLife(sheet) {
  const level = levelOf(sheet);
  if (!level) return null;
  if (level === 1) return sum(26, sheet.attributes.VIG);
  const vigor = Array.from({ length: level }, (_, index) => sheet.vigorByLevel[index + 1] ?? null);
  return sum(26, 5 * (level - 1), ...vigor);
}

const celerity = level => level >= 7 ? 6 : level >= 3 ? 3 : 0;

export function nachtStats(sheet) {
  const level = levelOf(sheet);
  const { overrides, resources } = sheet;
  const { AGI, CAR, INT } = sheet.attributes;
  const bp = overrides.bp ?? markedLevel(sheet).bp;
  const form = formOf(sheet);
  const baseSpeed = overrides.speed === null && !level ? null : (overrides.speed ?? 9) + celerity(level);
  const speed = (form === 'controlled' || form === 'frenzy') ? forms.infame.speed : baseSpeed;
  const stats = generalStats(sheet, speed);
  const totalFor = (id, fallback, attrs) => {
    const { attribute, trained, modifier, override } = nachtSkill(sheet, id, fallback);
    return override ?? sum(attrs[attribute], trained ? bp : 0, modifier ?? 0);
  };
  const attrs = activeAttributes(sheet);
  const totals = Object.fromEntries(skills.map(([id, , fallback]) => [id, totalFor(id, fallback, attrs)]));
  const normalTotal = id => totalFor(id, skills.find(([key]) => key === id)[2], sheet.attributes);
  const lifeMax = overrides.lifeMax ?? maximumLife(sheet);
  const corruptionMax = overrides.corruptionMax ?? (level ? sum(10, CAR) : null);
  return {
    ...stats, speed, bp, totals, lifeMax, corruptionMax,
    defense: overrides.defense ?? (level ? sum(12, AGI) : null),
    dodge: overrides.dodge ?? (level ? sum(12, normalTotal('reflexos')) : null),
    block: overrides.block ?? (level ? normalTotal('tenacidade') : null),
    dying: resources.life === 0, corruptionPeak: corruptionMax !== null &&
      resources.corruption !== null && resources.corruption >= corruptionMax,
    additional: skills.filter(([id]) => !mandatorySkills.has(id) && sheet.skills[id]?.trained).length,
    additionalMax: level ? sum(5, INT) : null,
    critical: level >= 7 ? 18 : level >= 2 ? 19 : 20,
  };
}

export function rollNachtSkill(sheet, id, mode = 'automatic', random = Math.random) {
  const entry = skills.find(([key]) => key === id);
  if (!entry || !['automatic', 'normal', 'advantage', 'disadvantage'].includes(mode)) {
    throw new Error('Selecione uma perícia e um modo de rolagem.');
  }
  const stats = nachtStats(sheet);
  const bonus = stats.totals[id];
  const { attribute } = nachtSkill(sheet, id, entry[2]);
  if (bonus === null) throw new Error('Informe o atributo e o BP ou ajuste o total da perícia.');
  const advantage = (formOf(sheet) === 'bat' && batSkills.has(id)) ||
    (id === 'furtividade' && sheet.marked.scenePowers.includes('imperceptivel')) ||
    (levelOf(sheet) >= 11 && sheet.marked.entityAttribute === attribute);
  const disadvantage = hasLoadDisadvantage(stats.load, attribute);
  if (mode === 'automatic' && advantage && disadvantage) {
    throw new Error('A perícia tem vantagem e desvantagem. Selecione o modo decidido pela mestra.');
  }
  const resolved = mode === 'automatic' ? (disadvantage ? 'disadvantage' : advantage ? 'advantage' : 'normal') : mode;
  const dice = roll(20, resolved === 'normal' ? 1 : 2, random);
  const result = resolved === 'disadvantage' ? Math.min(...dice) : Math.max(...dice);
  return { dice, result, bonus, total: result + bonus };
}

export function powerIssue(sheet, id, owned = false) {
  const rule = powerFor(id);
  if (!rule) return 'Poder vampírico inválido.';
  const tier = markedLevel(sheet);
  if (tier.level === null || tier.level < rule.level) return 'Requer nível ' + rule.level + '.';
  if (rule.requires && !sheet.marked.powers.includes(rule.requires)) return 'Requer ' + vampirePowers[rule.requires].name + '.';
  if (sheet.marked.powers.length + (owned ? 0 : 1) > tier.powers) return 'Limite de poderes pela progressão.';
  return '';
}

export function togglePower(sheet, id, select) {
  if (select) {
    if (sheet.marked.powers.includes(id)) return;
    const issue = powerIssue(sheet, id);
    if (issue) throw new Error(issue);
    sheet.marked.powers.push(id);
  } else {
    const dependents = sheet.marked.powers.filter(key => vampirePowers[key].requires === id);
    if (dependents.length) throw new Error('Remova primeiro: ' + dependents.map(key => vampirePowers[key].name).join(', ') + '.');
    sheet.marked.powers = sheet.marked.powers.filter(key => key !== id);
    sheet.marked.discounts = sheet.marked.discounts.map(key => key === id ? null : key);
  }
}

const discountLevels = [5, 8];
export function selectDiscount(sheet, slot, id) {
  if (!discountLevels[slot] || levelOf(sheet) < discountLevels[slot]) throw new Error('A habilidade ainda não foi desbloqueada.');
  if (id !== null && (!sheet.marked.powers.includes(id) || !powerFor(id)?.costs.length)) {
    throw new Error('Selecione um poder conhecido que tenha custo.');
  }
  if (id !== null && sheet.marked.discounts[1 - slot] === id) {
    throw new Error('Aplicar as duas Privações ao mesmo poder depende de decisão da mestra.');
  }
  sheet.marked.discounts[slot] = id;
}

export function powerCost(sheet, id, variant = 0) {
  const base = powerFor(id)?.costs[variant];
  if (base === undefined) return null;
  const active = sheet.marked.discounts.filter((power, slot) => power === id && levelOf(sheet) >= discountLevels[slot]);
  return active.length > 1 && base > 1 ? null : Math.max(1, base - active.length);
}

export function setHunger(sheet, value) {
  const { hunger, form } = sheet.marked;
  const maximum = hungerMax(sheet);
  if (!nonNegative(value)) throw new Error('Informe um total inteiro e não negativo.');
  if (form === 'controlled' && (value === null || value < hunger)) {
    throw new Error('A Transformação controlada impede reduzir a fome.');
  }
  if (value !== null && maximum > 0 && value > maximum && (hunger === null || value > hunger)) {
    throw new Error('O total ultrapassa o máximo de Pontos de Fome.');
  }
  if (maximum > 0 && value >= maximum && form !== 'controlled' && form !== 'frenzy') {
    sheet.marked.form = 'frenzy';
    sheet.marked.formLife = null;
  }
  sheet.marked.hunger = value;
}

function requireHunger(sheet) {
  if (sheet.marked.hunger === null || !(hungerMax(sheet) > 0)) {
    throw new Error('Informe o nível, SEN, CAR e os Pontos de Fome atuais.');
  }
  return sheet.marked.hunger;
}

export function registerPower(sheet, id, variant = 0) {
  if (!sheet.marked.powers.includes(id)) throw new Error('Selecione este poder antes de usá-lo.');
  const issue = powerIssue(sheet, id, true);
  if (issue) throw new Error(issue);
  const state = formOf(sheet);
  if (state === 'frenzy') throw new Error('A personagem está em frenesi. Confirme as ações com a mestra.');
  if (id === 'animal') {
    if (state !== 'normal') throw new Error('Encerre a forma atual antes de assumir a forma de morcego.');
    sheet.marked.form = 'bat';
    sheet.marked.formLife = forms.bat.life;
    return null;
  }
  if (id === 'controlada' && state !== 'normal') throw new Error('Encerre a forma atual antes de se transformar.');
  if (id === 'regeneracao') throw new Error('A forma de aplicar o custo de Regeneração vampira depende da mestra.');
  const cost = powerCost(sheet, id, variant);
  if (cost === null) throw new Error('Este poder não tem custo registrável ou depende de arbitragem.');
  const hunger = requireHunger(sheet);
  if (id === 'controlada' && hunger + cost <= hungerMax(sheet)) {
    sheet.marked.form = 'controlled';
    sheet.marked.formLife = null;
  }
  setHunger(sheet, hunger + cost);
  if (['imperceptivel', 'avatar'].includes(id) && !sheet.marked.scenePowers.includes(id)) sheet.marked.scenePowers.push(id);
  return cost;
}

export function nextTurn(sheet) {
  if (sheet.marked.form !== 'controlled') throw new Error('A cobrança por turno exige Transformação controlada.');
  const hunger = requireHunger(sheet);
  if (hunger < hungerMax(sheet)) setHunger(sheet, hunger + 1);
}

export function leaveForm(sheet) {
  if (formOf(sheet) === 'frenzy' && sheet.marked.hunger >= hungerMax(sheet) && hungerMax(sheet) > 0) {
    throw new Error('A saída do frenesi depende da decisão da mestra. O máximo de fome continua atingido.');
  }
  sheet.marked.form = 'normal';
  sheet.marked.formLife = null;
}

export function registerFrenzyRuling(sheet, hunger) {
  if (formOf(sheet) !== 'frenzy' || !natural(hunger) || !(hunger < hungerMax(sheet))) {
    throw new Error('Informe o novo total abaixo do máximo, conforme decisão da mestra.');
  }
  sheet.marked.form = 'normal';
  sheet.marked.formLife = null;
  setHunger(sheet, hunger);
}

export function endScene(sheet) {
  sheet.marked.entityAttribute = null;
  sheet.marked.scenePowers = [];
}

export function roll(sides, count, random = Math.random) {
  return Array.from({ length: count }, () => Math.floor(random() * sides) + 1);
}

function heal(sheet, amount) {
  const { life } = sheet.resources;
  const { lifeMax } = nachtStats(sheet);
  if (life === null || lifeMax === null) return false;
  sheet.resources.life = Math.max(life, Math.min(lifeMax, life + amount));
  return true;
}

export function feed(sheet, kind, attribute = null, random = Math.random) {
  if (!levelOf(sheet)) throw new Error('Informe o nível antes de registrar a alimentação.');
  if (sheet.marked.form === 'controlled') throw new Error('A Transformação controlada impede reduzir a fome.');
  if (kind === 'complete' || kind === 'entity') {
    if (kind === 'entity' && (levelOf(sheet) < 11 || !attributes.includes(attribute))) {
      throw new Error('Consumir entidade exige nível 11 e a escolha de um atributo.');
    }
    setHunger(sheet, 0);
    if (kind === 'complete') return { dice: [], healed: false };
    const dice = roll(8, 4, random);
    const amount = dice.reduce((total, value) => total + value, 0);
    sheet.marked.entityAttribute = attribute;
    return { dice, amount, healed: heal(sheet, amount) };
  }
  const hunger = requireHunger(sheet);
  if (kind === 'fast') {
    setHunger(sheet, hunger + 1);
    return { dice: [] };
  }
  if (kind !== 'partial') throw new Error('Ação de alimentação inválida.');
  const dice = roll(4, 1, random);
  setHunger(sheet, Math.max(0, hunger - dice[0]));
  return { dice };
}

export function registerBite(sheet, damage, bleeding, roundedHealing = null) {
  if (!sheet.marked.powers.includes('sede') || powerIssue(sheet, 'sede', true)) throw new Error('Sede vampírica indisponível.');
  if (!natural(damage)) throw new Error('Informe o dano perfurante causado ao alvo humano.');
  const half = damage / 2;
  if (!Number.isInteger(half) && ![Math.floor(half), Math.ceil(half)].includes(roundedHealing)) {
    throw new Error('Confirme com a mestra o arredondamento da cura antes de registrar a mordida.');
  }
  const hunger = requireHunger(sheet);
  setHunger(sheet, Math.max(0, hunger - (bleeding ? 2 : 1)));
  const amount = Number.isInteger(half) ? half : roundedHealing;
  return { amount, healed: heal(sheet, amount) };
}
