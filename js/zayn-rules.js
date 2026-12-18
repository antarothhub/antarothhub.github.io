import { attributes, generalStats, newCharacterFields, occupancy, skillState, skills, validateCharacterFields } from './nyara-rules.js';
import { normalizeSheetData } from './sheet-format.js';
import { hasLoadDisadvantage, inventoryLoad } from './sheet-inventory.js';
import { artTotalLimit, isCardArt, totalCardArtBytes } from './zayn-card-art.js';
import { archetypes } from './zayn-catalog.js';

export { attributes, skills };
const ids = new Set(archetypes.map(card => card.id));
// IDs de catálogos futuros são dados opacos. Só o catálogo local habilita efeitos.
const stableId = id => typeof id === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(id) &&
  !['constructor', 'prototype'].includes(id);
const mandatory = new Set(['poder', 'intuicao', 'misticismo']);
const otherVersions = ['eblisVersion', 'nyaraVersion', 'lexohVersion', 'luccisVersion', 'beckyVersion', 'nachtVersion'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const natural = value => Number.isSafeInteger(value) && value >= 0;
const sum = (...values) => values.includes(null) ? null : values.reduce((a, b) => a + b, 0);
export const progress = Array.from({ length: 15 }, (_, index) => ({ level: index + 1, bp: 2 + Math.floor(index / 3) }));

export function newZayn() {
  return {
    zaynVersion: 1, ...newCharacterFields(),
    identity: { player: '', origin: '' }, vigorByLevel: {}, cardArt: {},
    cartomante: { active: [], uses: {}, whispers: 0, fortuneUsed: false, dice: [] },
  };
}

export function normalizeZayn(raw) {
  if (raw == null) return newZayn();
  const sheet = normalizeSheetData(raw);
  if (sheet.zaynVersion !== 1 || otherVersions.some(key => Object.hasOwn(sheet, key))) {
    throw new Error('A versão dos dados não corresponde à ficha de Zayn.');
  }
  validateCharacterFields(sheet);
  if (sheet.entries.some(entry => Object.hasOwn(entry, 'runeBag') &&
      (entry.kind !== 'item' || typeof entry.runeBag !== 'boolean'))) {
    throw new Error('A ficha contém uma localização de runa inválida.');
  }
  const { identity, vigorByLevel, cardArt, cartomante } = sheet;
  if (!object(identity) || typeof identity.player !== 'string' || typeof identity.origin !== 'string' ||
      !object(vigorByLevel) || Object.entries(vigorByLevel).some(([level, score]) =>
        !/^(?:[1-9]|1[0-5])$/.test(level) || !Number.isSafeInteger(score)) ||
      !object(cardArt) || Object.entries(cardArt).some(([id, art]) => !stableId(id) || !isCardArt(art)) ||
      totalCardArtBytes(cardArt) > artTotalLimit ||
      !object(cartomante) || !Array.isArray(cartomante.active) ||
      cartomante.active.some(id => !stableId(id)) || new Set(cartomante.active).size !== cartomante.active.length ||
      !object(cartomante.uses) || Object.entries(cartomante.uses).some(([id, value]) => !stableId(id) || !natural(value)) ||
      !natural(cartomante.whispers) || typeof cartomante.fortuneUsed !== 'boolean' ||
      !Array.isArray(cartomante.dice) || cartomante.dice.length > 3 ||
      cartomante.dice.some(die => !object(die) || !natural(die.value) || die.value < 1 || die.value > 8 || typeof die.used !== 'boolean')) {
    throw new Error('A ficha contém dados inválidos da Cartomante ou das imagens das cartas.');
  }
  return sheet;
}

export function validateZayn(raw) {
  if (raw?.zaynVersion !== 1) throw new Error('Versão remota de Zayn desconhecida.');
  return normalizeZayn(raw);
}

export function zaynSkill(sheet, id, fallback) {
  const saved = skillState(sheet, id, fallback);
  const required = sheet.resources.level !== null && mandatory.has(id);
  return { ...saved, mandatory: required, trained: required || saved.trained };
}

export function zaynStats(sheet) {
  const { level, life, corruption } = sheet.resources;
  const { VIG, AGI, CAR, SEN, INT } = sheet.attributes;
  const overrides = sheet.overrides;
  const bp = overrides.bp ?? progress[(level ?? 0) - 1]?.bp ?? null;
  const speed = overrides.speed ?? (level === null ? null : 9);
  const totals = Object.fromEntries(skills.map(([id, , fallback]) => {
    const state = zaynSkill(sheet, id, fallback);
    return [id, state.override ?? sum(sheet.attributes[state.attribute], state.trained ? bp : 0, state.modifier ?? 0)];
  }));
  const vigor = level > 1 ? Array.from({ length: level }, (_, index) => sheet.vigorByLevel[index + 1] ?? null) : [VIG];
  const lifeMax = overrides.lifeMax ?? (level === null ? null : sum(24, 5 * (level - 1), ...vigor));
  const corruptionMax = overrides.corruptionMax ?? (level === null ? null : sum(12, CAR));
  const general = generalStats(sheet, speed);
  const { main, runesUsed } = runeInventory(sheet.entries);
  return {
    ...general, load: inventoryLoad(general.inventory, occupancy(main), speed), runesUsed,
    magicDamageBonus: level >= 3 ? CAR : null, magicCorruptionResistance: level >= 5 ? 1 : 0, bp, totals, lifeMax, corruptionMax,
    defense: overrides.defense ?? (level === null ? null : sum(10, AGI)),
    dodge: overrides.dodge ?? (level === null ? null : sum(10, totals.reflexos)),
    block: overrides.block ?? (level === null ? null : totals.tenacidade),
    additional: skills.filter(([id]) => !mandatory.has(id) && sheet.skills[id]?.trained).length,
    additionalMax: INT === null ? null : Math.max(0, 6 + INT),
    activeMax: level === null || SEN === null ? null : Math.max(0, level + SEN),
    whisperMax: level === null || SEN === null ? null : Math.max(0, Math.floor(SEN / 2)),
    runes: level >= 5 ? 4 : level >= 3 ? 2 : null,
    fortuneDT: level >= 2 ? sum(8, bp, SEN) : null,
    dying: life === 0, corruptionPeak: corruption !== null && corruptionMax !== null && corruption >= corruptionMax,
  };
}

export function runeInventory(entries) {
  return {
    main: entries.filter(entry => !entry.runeBag),
    runesUsed: entries.filter(entry => entry.runeBag).reduce((total, entry) => total + (entry.quantity ?? 1), 0),
  };
}

export function magicCorruption(sheet, amount) {
  if (!natural(amount) || sheet.resources.corruption === null) throw new Error('Informe a corrupção atual e a quantidade infligida.');
  const applied = Math.max(0, amount - zaynStats(sheet).magicCorruptionResistance);
  sheet.resources.corruption += applied;
}

export function tearCabrito(sheet) {
  if (sheet.resources.life !== 0 || sheet.cartomante.uses['cabrito-preto']) {
    throw new Error('A carta só pode ser rasgada ao cair a zero pontos de vida.');
  }
  sheet.resources.life = 1;
  sheet.cartomante.uses['cabrito-preto'] = 1;
  sheet.cartomante.active = sheet.cartomante.active.filter(id => id !== 'cabrito-preto');
}

export function activationLimit(sheet, id) {
  const stats = zaynStats(sheet);
  if (id === 'passagem' || id === 'efemero') return stats.bp;
  if (id === 'cabrito-preto') return 1;
  if (id === 'raposa') return sheet.attributes.SEN === null ? null : Math.max(0, sheet.attributes.SEN);
  return undefined;
}

export function activateArchetype(sheet, id) {
  const state = sheet.cartomante;
  if (id === 'cabrito-preto') throw new Error('Use a reação da carta ao cair a zero pontos de vida.');
  if (!ids.has(id) || state.active.includes(id)) throw new Error('A carta já está ativa ou é desconhecida.');
  const maximum = zaynStats(sheet).activeMax;
  if (maximum === null || state.active.length >= maximum) throw new Error('Confira Nível, SEN e o limite de Arquétipos ativos.');
  const limit = activationLimit(sheet, id);
  const used = state.uses[id] ?? 0;
  if (limit !== undefined && (limit === null || used >= limit)) throw new Error('A carta está sem usos disponíveis.');
  if (limit !== undefined) state.uses[id] = used + 1;
  state.active.push(id);
}

export function endScene(sheet) {
  // São encerrados apenas efeitos explicitamente limitados à cena.
  const untilSceneEnd = new Set(['coelho', 'garca', 'gato', 'ovelha-branca', 'arte', 'equilibrio']);
  sheet.cartomante.active = sheet.cartomante.active.filter(id => !untilSceneEnd.has(id));
}

export function rollFortune(sheet, rng = Math.random) {
  const { level } = sheet.resources;
  const state = sheet.cartomante;
  if (!(level >= 2) || state.fortuneUsed) throw new Error('Influenciar a sorte está indisponível neste descanso.');
  const sides = level >= 4 ? 8 : 6;
  state.dice = Array.from({ length: level >= 7 ? 3 : 2 }, () => ({ value: 1 + Math.floor(rng() * sides), used: false }));
  state.fortuneUsed = true;
}

export function useWhisper(sheet) {
  const limit = zaynStats(sheet).whisperMax;
  if (limit === null || sheet.cartomante.whispers >= limit) throw new Error('Sussurros do futuro está sem usos disponíveis.');
  sheet.cartomante.whispers++;
}

export function restCartomante(sheet, keepDice) {
  const state = sheet.cartomante;
  state.whispers = 0;
  state.fortuneUsed = false;
  if (!keepDice) state.dice = [];
  // A fonte especifica recarga por descanso para estas duas cartas.
  delete state.uses.passagem;
  delete state.uses.efemero;
}

export function rollZaynSkill(sheet, id, mode, context = '', rng = Math.random) {
  const found = skills.find(([key]) => key === id);
  if (!found) throw new Error('Perícia desconhecida.');
  const skill = zaynSkill(sheet, id, found[2]);
  const stats = zaynStats(sheet);
  const bonus = stats.totals[id];
  if (bonus === null) throw new Error('Preencha o atributo e a proficiência antes de rolar.');
  if (mode === 'automatic') {
    const disadvantage = hasLoadDisadvantage(stats.load, skill.attribute);
    const advantage = sheet.resources.level >= 1 && (context === 'magic' && id === 'poder' || context === 'poison');
    if (advantage && disadvantage) throw new Error('Há vantagem e desvantagem. Selecione o modo conforme a arbitragem da mestra.');
    mode = advantage ? 'advantage' : disadvantage ? 'disadvantage' : 'normal';
  }
  const dice = Array.from({ length: mode === 'normal' ? 1 : 2 }, () => 1 + Math.floor(rng() * 20));
  const result = mode === 'advantage' ? Math.max(...dice) : mode === 'disadvantage' ? Math.min(...dice) : dice[0];
  return { dice, result, bonus, total: result + bonus };
}
