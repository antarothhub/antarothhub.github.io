import test from 'node:test';
import assert from 'node:assert/strict';
import { beckySkill, beckyStats, commanderState, newBecky, normalizeBecky, recordCommander, rollBeckySkill } from '../js/becky-rules.js';
import { projectWatchSheet } from '../js/observatorio-sheet-view.js';

test('nível confirmado sem preenchimento pessoal', () => {
  const sheet = newBecky();
  assert.deepEqual(sheet.resources, { level: 2, life: null, corruption: null });
  assert.ok(Object.values(sheet.attributes).every(value => value === null));
  assert.equal(beckyStats(sheet).bp, 2);
  assert.equal(beckyStats(sheet).commandMax, null);
  assert.equal(sheet.command.balance, null);
  assert.deepEqual(sheet.entries, []);
});

test('Comandante calcula progressão, perícias e fórmulas com dados informados', () => {
  const sheet = newBecky();
  Object.assign(sheet.attributes, { FOR: 2, AGI: 3, VIG: 2, INT: 1, CAR: 3 });
  sheet.vigorByLevel = { 1: 2, 2: 3 };
  assert.ok(beckySkill(sheet, 'luta', 'FOR').trained);
  const stats = beckyStats(sheet);
  assert.equal(stats.commandMax, 11);
  assert.equal(stats.lifeMax, 41);
  assert.equal(stats.corruptionMax, 13);
  assert.equal(stats.defense, 13);
  assert.equal(stats.additionalMax, 6);
  assert.equal(stats.totals.luta, 4);
  sheet.entries.push({ id: 'carga', kind: 'item', name: 'Teste', description: '', quantity: 3, spaces: 3 });
  assert.equal(beckyStats(sheet).load.effectiveSpeed, 4.5);
  assert.deepEqual(rollBeckySkill(sheet, 'luta', 'default', () => 0.5).dice, [11, 11]);
  assert.deepEqual(rollBeckySkill(sheet, 'poder', 'default', () => 0.5).dice, [11]);
  for (const [level, maximum] of [[1, 11], [2, 11], [3, 12], [6, 13], [9, 14], [12, 15], [15, 16]]) {
    sheet.resources.level = level;
    assert.equal(beckyStats(sheet).commandMax, maximum);
  }
});

test('documento preserva saldo manual e projeta apenas habilidades liberadas', () => {
  const sheet = newBecky();
  sheet.command = { balance: 10, maximum: 4 };
  const clean = normalizeBecky(sheet);
  const view = projectWatchSheet({ id: 'becky' }, clean);
  assert.equal(new Map(view.resources).get('Pontos de Comando'), '10 / 4');
  assert.equal(view.skills.length, 24);
  assert.ok(view.classAbilities.some(ability => ability.name === 'Bênção do Mar'));
  assert.ok(view.classAbilities.every(ability => ability.fields[0][1] <= 2));
  assert.throws(() => normalizeBecky({ ...clean, nyaraVersion: 1 }), /incompatível/);
});

test('entidades, condições, custo e recuperação do Comandante', () => {
  const sheet = newBecky();
  sheet.attributes.CAR = 2;
  sheet.command.balance = 8;
  sheet.resources.corruption = 2;
  const use = (name, options) => recordCommander(sheet, name, { confirmed: true, ...options }, () => 0.5);
  assert.throws(() => use('Fenrir · Atacar', { order: true }), /Invoque/);
  use('summon', { entity: 'Fenrir' });
  assert.throws(() => use('Fenrir · Atacar'), /confirme/);
  assert.match(use('Fenrir · Atacar', { order: true }), /8 de dano/);
  assert.equal(sheet.command.balance, 7);
  use('destroy', { entity: 'Fenrir' });
  use('recover', { entity: 'Fenrir' });
  assert.equal(sheet.command.balance, 4);
  use('Evasiva');
  assert.throws(() => use('Evasiva'), /turno/);
  use('turn');
  use('Evasiva');
  assert.equal(sheet.command.balance, 0);
  use('Bênção do Mar', { effect: 'corruption' });
  assert.equal(sheet.resources.corruption, 1);
  use('rest');
  assert.equal(sheet.command.balance, 10);
  assert.throws(() => use('Bênção do Mar'), /longo/);
  use('long-rest');
  assert.equal(commanderState(sheet).blessing, false);
  assert.equal(sheet.resources.corruption, 1);
  assert.throws(() => use('Argos · Bombardear Água'), /disponível/);
  sheet.resources.level = 10;
  use('favorite', { entity: 'Argos' });
  use('summon', { entity: 'Argos' });
  assert.match(use('Argos · Bombardear Água', { order: true }), /Custo efetivo: 1/);
  use('focus', { entity: 'Argos' });
  use('focus', { entity: 'Argos' });
  assert.throws(() => use('focus', { entity: 'Argos' }), /turno/);
  const view = projectWatchSheet({ id: 'becky' }, normalizeBecky(sheet));
  assert.equal(new Map(view.resources).get('Argos'), 'Invocada');
});
