import assert from 'node:assert/strict';
import { test } from 'node:test';
import { characters } from '../data/characters.js';
import { projectWatchSheet } from '../js/observatorio-sheet-view.js';
import { parseSheetBackup, serializeSheetSnapshot } from '../js/sheet-format.js';
import { archetypes, cartomanteAbilities } from '../js/zayn-catalog.js';
import { availableCardArtBytes, cardArtPlacement } from '../js/zayn-card-art.js';
import {
  activateArchetype, endScene, magicCorruption, newZayn, normalizeZayn, progress,
  restCartomante, rollFortune, rollZaynSkill, tearCabrito, useWhisper, zaynStats,
} from '../js/zayn-rules.js';

function sheetAt(level) {
  const sheet = newZayn();
  Object.assign(sheet.resources, { level, life: 10, corruption: 0 });
  Object.assign(sheet.attributes, { VIG: 2, AGI: 3, CAR: 2, FOR: 1, INT: 2, SEN: 2 });
  sheet.vigorByLevel = Object.fromEntries(progress.slice(0, level).map(({ level }) => [level, 2]));
  return sheet;
}

test('catalog, official levels and blank defaults', () => {
  assert.equal(archetypes.length, 20);
  assert.equal(new Set(archetypes.map(card => card.id)).size, 20);
  assert.equal(cartomanteAbilities.find(entry => entry.id === 'influenciar-nv7').name, 'Influenciar a sorte II');
  assert.deepEqual(progress.map(row => row.bp), [2,2,2,3,3,3,4,4,4,5,5,5,6,6,6]);
  assert.equal(zaynStats(newZayn()).lifeMax, null);
  const stats = zaynStats(sheetAt(3));
  assert.equal(stats.lifeMax, 40);
  assert.equal(stats.corruptionMax, 14);
  assert.equal(stats.defense, 13);
  assert.equal(stats.dodge, 13);
  assert.equal(stats.block, 2);
  assert.equal(stats.totals.poder, 4);
  assert.equal(stats.runes, 2);
});

test('active limits, scene cleanup, card uses and Cabrito preto reaction', () => {
  const sheet = sheetAt(1);
  activateArchetype(sheet, 'coelho');
  assert.throws(() => activateArchetype(sheet, 'coelho'));
  activateArchetype(sheet, 'passagem');
  activateArchetype(sheet, 'silencio');
  assert.throws(() => activateArchetype(sheet, 'efemero'));
  endScene(sheet);
  assert.deepEqual(sheet.cartomante.active, ['passagem', 'silencio']);
  restCartomante(sheet, false);
  assert.equal(sheet.cartomante.uses.passagem, undefined);
  assert.throws(() => tearCabrito(sheet));
  sheet.resources.life = 0;
  tearCabrito(sheet);
  assert.equal(sheet.resources.life, 1);
  sheet.resources.life = 0;
  assert.throws(() => tearCabrito(sheet));
});

test('fortune dice, whispers, magic corruption and overload', () => {
  for (const [level, count, faces] of [[2,2,6],[4,2,8],[7,3,8]]) {
    const sheet = sheetAt(level);
    rollFortune(sheet, () => .999);
    assert.deepEqual(sheet.cartomante.dice.map(die => die.value), Array(count).fill(faces));
    assert.throws(() => rollFortune(sheet));
    useWhisper(sheet);
    assert.throws(() => useWhisper(sheet));
    restCartomante(sheet, true);
    assert.equal(sheet.cartomante.dice.length, count);
    assert.equal(sheet.cartomante.whispers, 0);
    magicCorruption(sheet, 2);
    assert.equal(sheet.resources.corruption, level >= 5 ? 1 : 2);
  }
  const sheet = sheetAt(3);
  sheet.entries = [{ id:'rune', kind:'item', name:'Runa', description:'', quantity:2, runeBag:true },
    { id:'main', kind:'item', name:'Carga', description:'', quantity:4, spaces:2 }];
  assert.equal(zaynStats(sheet).runesUsed, 2);
  assert.equal(zaynStats(sheet).load.used, 8);
  assert.equal(zaynStats(sheet).load.effectiveSpeed, 4.5);
  assert.equal(rollZaynSkill(sheet, 'poder', 'automatic', 'magic', () => .4).dice.length, 2);
  assert.throws(() => rollZaynSkill(sheet, 'tenacidade', 'automatic', 'poison'));
});

test('complete art collection round-trips in JSON and stays out of the Observatory projection', async () => {
  const sheet = sheetAt(2);
  const art = 'data:image/jpeg;base64,' + Buffer.concat([
    Buffer.from([255,216,255]), Buffer.alloc(6139), Buffer.from([255,217]),
  ]).toString('base64');
  for (const { id } of archetypes) sheet.cardArt[id] = art;
  activateArchetype(sheet, 'coelho');
  const json = serializeSheetSnapshot({ characterId:'zayn', schemaVersion:1, data:normalizeZayn(sheet) });
  assert.deepEqual((await parseSheetBackup('zayn', json)).data.cardArt, sheet.cardArt);
  await assert.rejects(() => parseSheetBackup('nacht', json));
  assert.throws(() => normalizeZayn({ ...sheet, cardArt:{ coelho:'https://example.invalid/x' } }));
  const watch = projectWatchSheet(characters.find(({ id }) => id === 'zayn'), sheet);
  assert.equal(watch.classDogmas[0].name, 'Coelho (Zayn)');
  assert.doesNotMatch(JSON.stringify(watch), /data:image/);
});

test('card framing crops without stretching and preserves the entire full-card image', () => {
  const wide = { width: 1200, height: 800 };
  const illustration = cardArtPlacement(wide, 240, 320, { mode: 'illustration', zoom: 1.5, x: 100, y: -100 });
  assert.equal(illustration.width / illustration.height, 1.5);
  assert.ok(Math.abs(illustration.left) < 1e-9);
  assert.ok(Math.abs(illustration.top + illustration.height - 320) < 1e-9);
  const full = cardArtPlacement(wide, 240, 320, { mode: 'full', zoom: .8, x: -100, y: 100 });
  assert.equal(full.width / full.height, 1.5);
  assert.ok(Math.abs(full.left) < 1e-9);
  assert.ok(Math.abs(full.top + full.height - 320) < 1e-9);
  assert.ok(full.left + full.width < 240);
});

test('new images use a shared budget and coexist with previous JPEG backups', async () => {
  const zayn = newZayn();
  const image = size => 'data:image/jpeg;base64,' + Buffer.concat([
    Buffer.from([255, 216, 255]), Buffer.alloc(size - 5), Buffer.from([255, 217]),
  ]).toString('base64');
  zayn.cardArt.coelho = image(6144);
  for (const id of ['garca', 'raposa', 'gato', 'cachorro']) {
    zayn.cardArt[id] = { mode: 'full', url: image(32768) };
  }
  assert.equal(availableCardArtBytes(zayn, 'arte', 'illustration'), 10 * 1024);
  assert.equal(availableCardArtBytes(zayn, 'garca', 'full'), 32 * 1024);
  zayn.cardArt.arte = { mode: 'illustration', url: image(10 * 1024) };
  const backup = serializeSheetSnapshot({ characterId: 'zayn', schemaVersion: 1, data: normalizeZayn(zayn) });
  assert.deepEqual((await parseSheetBackup('zayn', backup)).data.cardArt, zayn.cardArt);
  assert.throws(() => normalizeZayn({ ...zayn, cardArt: { ...zayn.cardArt, efemero: { mode: 'full', url: image(12) } } }));
  assert.throws(() => normalizeZayn({ ...zayn, cardArt: { coelho: { mode: 'full', url: image(32769) } } }));
  assert.throws(() => normalizeZayn({ ...zayn, cardArt: { coelho: { mode: 'invalid', url: image(200) } } }));
});

test('future additions keep opaque card states, personalized art and extra fields across edits', async () => {
  const sheet = sheetAt(4);
  const futureId = 'arquetipo-de-teste';
  sheet.cartomante.active.push(futureId);
  sheet.cartomante.uses[futureId] = 2;
  sheet.cartomante.resourceFromFuture = { remaining: 17 };
  sheet.cardArt[futureId] = { mode: 'full', url: 'data:image/jpeg;base64,/9j//9k=' };
  let loaded = normalizeZayn(sheet);
  assert.throws(() => activateArchetype(loaded, 'outra-carta-futura'));
  activateArchetype(loaded, 'coelho');
  endScene(loaded);
  restCartomante(loaded, true);
  const snapshot = serializeSheetSnapshot({ characterId: 'zayn', schemaVersion: 1, data: loaded });
  loaded = normalizeZayn((await parseSheetBackup('zayn', snapshot)).data);
  assert.deepEqual(loaded.cartomante.active, [futureId]);
  assert.equal(loaded.cartomante.uses[futureId], 2);
  assert.deepEqual(loaded.cartomante.resourceFromFuture, { remaining: 17 });
  assert.deepEqual(loaded.cardArt, sheet.cardArt);
});
