import assert from 'node:assert/strict';
import test from 'node:test';
import { endScene, feed, formOf, hungerMax, leaveForm, markedAbilities, markedLevel, nachtStats,
  newNacht, nextTurn, normalizeNacht, powerCost, profaneMisfortunes, registerBite, registerFrenzyRuling,
  registerPower, rollNachtSkill, selectDiscount, setHunger, togglePower, vampirePowers } from '../js/nacht-rules.js';
import { migrateLegacyRecord, parseSheetBackup, serializeSheetSnapshot } from '../js/sheet-format.js';

function marked(level, hunger = 0) {
  const sheet = newNacht();
  Object.assign(sheet.resources, { level, life: 20, corruption: 0 });
  Object.assign(sheet.attributes, { FOR: 1, AGI: 2, VIG: 3, INT: 1, SEN: 2, CAR: 2 });
  sheet.marked.hunger = hunger;
  return sheet;
}

test('ficha começa vazia e reproduz a tabela de BP, PV e Fome nos 15 níveis', () => {
  const blank = newNacht();
  assert(Object.values(blank.attributes).every(value => value === null));
  assert.equal(blank.resources.level, null);
  assert.equal(hungerMax(blank), null);
  assert.equal(blank.marked.hunger, null);
  assert.deepEqual(blank.entries, []);
  assert.deepEqual(blank.marked.powers, []);
  assert.deepEqual(blank.identity, { player: '', origin: '' });
  const bp = [2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6];
  const pv = [4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 12, 13];
  const hunger = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6];
  for (let level = 1; level <= 15; level++) {
    const fixture = marked(level);
    assert.deepEqual(markedLevel(fixture), { level, bp: bp[level - 1], powers: pv[level - 1], hungerBase: hunger[level - 1] });
    assert.equal(hungerMax(fixture), hunger[level - 1] + 4);
  }
  assert.equal(Object.keys(vampirePowers).length, 19);
  assert.equal(markedAbilities.at(-1)[1], 'Transformada');
  assert.deepEqual(profaneMisfortunes.map(([level, rules]) => [level, rules.length]), [[1, 3], [3, 3], [5, 2], [7, 2], [9, 1]]);
});

test('valores de combate, Celeridade cumulativa e sobrecarga usam o padrão e os ajustes', () => {
  const sheet = marked(1);
  assert.equal(nachtStats(sheet).defense, 14);
  assert.equal(nachtStats(sheet).lifeMax, 29);
  assert.equal(nachtStats(sheet).corruptionMax, 12);
  assert.equal(nachtStats(sheet).dodge, 14);
  assert.equal(nachtStats(sheet).block, 3);
  assert.equal(nachtStats(sheet).additionalMax, 6);
  assert.equal(nachtStats(sheet).speed, 9);
  sheet.resources.level = 3;
  assert.equal(nachtStats(sheet).lifeMax, null);
  sheet.vigorByLevel = { 1: 1, 2: 2, 3: 3 };
  assert.equal(nachtStats(sheet).lifeMax, 42);
  assert.equal(nachtStats(sheet).speed, 12);
  sheet.resources.level = 7;
  sheet.overrides.speed = 8;
  assert.equal(nachtStats(sheet).speed, 14);
  sheet.entries.push({ id: 'teste', kind: 'item', name: 'Fictício', description: '', quantity: 4, spaces: 2 });
  assert.equal(nachtStats(sheet).load.used, 8);
  assert.equal(nachtStats(sheet).load.effectiveSpeed, 7);
});

test('seleção respeita nível, quantidade, dependências e redução mínima de 1', () => {
  const sheet = marked(1);
  assert.throws(() => togglePower(sheet, 'animal', true), /nível 3/);
  assert.throws(() => togglePower(sheet, 'caminhante', true), /Nefasta/);
  for (const power of ['nefasta', 'caminhante', 'sede', 'precisao']) togglePower(sheet, power, true);
  assert.throws(() => togglePower(sheet, 'versatil', true), /Limite/);
  assert.throws(() => togglePower(sheet, 'nefasta', false), /Remova primeiro/);
  assert.throws(() => selectDiscount(sheet, 0, 'precisao'), /desbloqueada/);
  sheet.resources.level = 5;
  togglePower(sheet, 'invadir', true);
  selectDiscount(sheet, 0, 'invadir');
  assert.equal(powerCost(sheet, 'invadir', 0), 1);
  assert.equal(powerCost(sheet, 'invadir', 1), 1);
  sheet.resources.level = 8;
  assert.throws(() => selectDiscount(sheet, 1, 'invadir'), /mesmo poder/);
  togglePower(sheet, 'berco', true);
  selectDiscount(sheet, 1, 'berco');
  assert.equal(powerCost(sheet, 'berco', 1), 2);
  assert.equal(registerPower(sheet, 'berco', 1), 2);
  assert.equal(sheet.marked.hunger, 2);
  sheet.resources.level = 1;
  const saved = normalizeNacht(sheet);
  assert.equal(saved.marked.powers.length, 6);
  assert.throws(() => registerPower(saved, 'berco'), /nível/);
});

test('alimentação, jejum, mordida e Consumir entidade não simulam descanso humano', () => {
  const sheet = marked(11, 6);
  sheet.overrides.lifeMax = 32;
  togglePower(sheet, 'sede', true);
  assert.deepEqual(feed(sheet, 'partial', null, () => .99).dice, [4]);
  assert.equal(sheet.marked.hunger, 2);
  feed(sheet, 'fast');
  assert.equal(sheet.marked.hunger, 3);
  assert.throws(() => registerBite(sheet, 5, true), /arredondamento/);
  assert.deepEqual(registerBite(sheet, 5, true, 2), { amount: 2, healed: true });
  assert.equal(sheet.marked.hunger, 1);
  assert.equal(sheet.resources.life, 22);
  assert.deepEqual(feed(sheet, 'entity', 'SEN', () => .99).dice, [8, 8, 8, 8]);
  assert.equal(sheet.resources.life, 32);
  assert.equal(sheet.marked.hunger, 0);
  assert.equal(rollNachtSkill(sheet, 'acuidade', 'automatic', () => .5).dice.length, 2);
  endScene(sheet);
  assert.equal(rollNachtSkill(sheet, 'acuidade', 'automatic', () => .5).dice.length, 1);
});

test('morcego, Transformação controlada, frenesi e ajuste explícito da mestra', () => {
  const sheet = marked(9);
  assert.throws(() => togglePower(sheet, 'animal', true), /Sede/);
  for (const power of ['sede', 'animal', 'controlada', 'avatar']) togglePower(sheet, power, true);
  registerPower(sheet, 'animal');
  assert.equal(formOf(sheet), 'bat');
  assert.equal(sheet.marked.formLife, 12);
  assert.equal(nachtStats(sheet).totals.reflexos, 5);
  assert.equal(rollNachtSkill(sheet, 'reflexos', 'automatic', () => .5).dice.length, 2);
  assert.equal(rollNachtSkill(sheet, 'atletismo', 'automatic', () => .5).dice.length, 1);
  leaveForm(sheet);
  registerPower(sheet, 'controlada');
  assert.equal(sheet.marked.hunger, 3);
  assert.equal(formOf(sheet), 'controlled');
  assert.equal(nachtStats(sheet).load.effectiveSpeed, 18);
  assert.throws(() => feed(sheet, 'partial'), /impede/);
  assert.throws(() => setHunger(sheet, 2), /impede/);
  nextTurn(sheet);
  assert.equal(sheet.marked.hunger, 4);
  assert.throws(() => setHunger(sheet, 9), /máximo/);
  setHunger(sheet, 8);
  assert.equal(formOf(sheet), 'frenzy');
  assert.throws(() => leaveForm(sheet), /mestra/);
  registerFrenzyRuling(sheet, 1);
  assert.equal(formOf(sheet), 'normal');
  assert.equal(sheet.marked.hunger, 1);
  assert.equal(sheet.marked.formLife, null);
});

test('efeito de cena e desvantagem por carga preservam arbitragem e bônus', () => {
  const sheet = marked(3);
  togglePower(sheet, 'imperceptivel', true);
  registerPower(sheet, 'imperceptivel');
  sheet.entries.push({ id: 'test', kind: 'item', name: 'Fictício', description: '', quantity: 8, spaces: 1 });
  assert.throws(() => rollNachtSkill(sheet, 'furtividade'), /vantagem e desvantagem/);
  const result = rollNachtSkill(sheet, 'furtividade', 'disadvantage', () => .6);
  assert.equal(result.bonus, 2);
  assert.equal(result.dice.length, 2);
  endScene(sheet);
  assert.equal(rollNachtSkill(sheet, 'acuidade', 'automatic', () => .5).dice.length, 1);
});

test('envelope legado identificado preserva dados desconhecidos, e rejeita cópias alheias', async () => {
  const { nachtVersion: _, marked: _marked, ...generic } = marked(1);
  generic.notes = 'Registro fictício';
  generic.extension = { field: 'preservado' };
  const payload = serializeSheetSnapshot({ characterId: 'nacht', schemaVersion: 1, data: generic });
  const recovered = normalizeNacht((await parseSheetBackup('nacht', payload)).data);
  assert.equal(recovered.notes, generic.notes);
  assert.deepEqual(recovered.extension, generic.extension);
  assert.equal(recovered.nachtVersion, 1);
  const local = migrateLegacyRecord({ characterId: 'nacht', schemaVersion: 0, data: generic }, 'nacht');
  assert.equal(normalizeNacht(local).notes, generic.notes);
  const note = migrateLegacyRecord({ characterId: 'nacht', nota: 'Ficha legada' }, 'nacht');
  assert.equal(normalizeNacht(note).notes, 'Ficha legada');
  assert.equal(normalizeNacht(note).nota, 'Ficha legada');
  await assert.rejects(parseSheetBackup('nacht', payload.replace('"nacht"', '"nyara"')), { code: 'CHARACTER_MISMATCH' });
  assert.throws(() => normalizeNacht({ ...generic, nyaraVersion: 1 }), /não corresponde/);
  assert.throws(() => normalizeNacht({ ...generic, nachtVersion: 2 }), /não corresponde/);
});
