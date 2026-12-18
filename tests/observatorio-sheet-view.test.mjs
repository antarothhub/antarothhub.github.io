import test from 'node:test';
import assert from 'node:assert/strict';
import { characters } from '../data/characters.js';
import { newSheet, skills } from '../js/eblis-rules.js';
import { newBecky } from '../js/becky-rules.js';
import { newLuccis } from '../js/luccis-rules.js';
import { newLexoh } from '../js/lexoh-rules.js';
import { newNacht } from '../js/nacht-rules.js';
import { vampireTexts } from '../js/nacht-texts.js';
import { newNyara } from '../js/nyara-rules.js';
import { projectWatchSheet } from '../js/observatorio-sheet-view.js';

const project = (id, sheet) => projectWatchSheet(characters.find(character => character.id === id), sheet);
const item = (id, quantity, spaces) => ({ id, kind: 'item', name: id, description: '', quantity, spaces });
const record = (id, quantity, spaces) => ({ id, category: 'item', name: id, description: '', quantity, spaces });
const inventorySummary = view => new Map(view.resources).get('Espaços de inventário');

test('Nacht: a consulta projeta a Marcada, a Fome, os poderes e os infortúnios sem gravar no documento', () => {
  const document = newNacht();
  document.resources.level = 5;
  Object.assign(document.attributes, { SEN: 2, CAR: 1 });
  Object.assign(document.marked, { hunger: 5, powers: ['versatil'], discounts: ['versatil', null] });
  const snapshot = structuredClone(document);
  const result = project('nacht', document);
  assert.equal(result.skills.length, 24);
  assert.equal(new Map(result.resources).get('Pontos de Fome'), '5 / 5');
  assert.match(result.condition, /Frenesi/);
  assert.equal(result.classDogmas[0].description, vampireTexts.find(([id]) => id === 'versatil')[2]);
  assert.equal(new Map(result.classDogmas[0].fields).get('Custo em Fome'), '1');
  assert.deepEqual(result.misfortunes.map(group => group.name), ['Nível 1', 'Nível 3', 'Nível 5']);
  assert.deepEqual(document, snapshot);
  assert.throws(() => project('nacht', { ...snapshot, beckyVersion: 1 }));
});

test('as 24 perícias aparecem em ordem pt-BR e mantêm os valores associados', () => {
  const names = skills.map(([, name]) => name);
  assert.equal(new Set(names).size, 24);
  const ordered = [...names].sort(new Intl.Collator('pt-BR').compare);
  assert.deepEqual(names, ordered);

  for (const [id, make] of [['eblis', newSheet], ['nyara', newNyara], ['lexoh', newLexoh]]) {
    const sheet = make();
    sheet.resources.level = 1;
    Object.assign(sheet.attributes, { INT: 4, FOR: 2, CAR: 3, AGI: 1 });
    sheet.overrides.bp = 2;
    sheet.skills = {
      luta: { attribute: 'FOR', trained: true, modifier: 1 },
      linguagens: { attribute: 'INT', trained: false, modifier: 5 },
      reflexos: { attribute: 'AGI', trained: true, modifier: -1 },
      poder: { attribute: 'CAR', trained: false, override: 17 },
    };
    const saved = structuredClone(sheet.skills);
    const rows = project(id, sheet).skills;
    assert.deepEqual(rows.map(row => row.name), ordered, id);
    assert.deepEqual(rows.filter(row => ['Linguagens', 'Luta', 'Poder', 'Reflexos'].includes(row.name)), [
      { name: 'Linguagens', attribute: 'INT', trained: false, total: 9 },
      { name: 'Luta', attribute: 'FOR', trained: true, total: 5 },
      { name: 'Poder', attribute: 'CAR', trained: id === 'eblis', total: 17 },
      { name: 'Reflexos', attribute: 'AGI', trained: true, total: 2 },
    ], id);
    assert.deepEqual(sheet.skills, saved, id);
  }
});

test('Eblis: a projeção preserva marcações de bolsa e Arcano ao recalcular a carga', () => {
  const document = newSheet();
  document.resources.level = 6;
  document.overrides.speed = 11;
  document.entries = [record('equipamento', 2, 3), {
    ...record('runas', 2, 2), category: 'rune', inBag: true, consumed: true,
  }];
  const normal = project('eblis', document);
  assert.equal(normal.speed, 11);
  assert.doesNotMatch(normal.condition ?? '', /sobrecarg/i);
  assert.match(inventorySummary(normal), /6 espaços ocupados.*capacidade normal 6.*\+2/);
  assert.equal(new Map(normal.resources).get('Consumir Arcano'), '1 / 1');
  assert.equal(new Map(normal.resources).get('Bolsa de runas'), '1 / 4');

  document.resources.level = 2;
  const snapshot = structuredClone(document);
  const overloaded = project('eblis', document);
  assert.equal(overloaded.speed, 5.5);
  assert.match(overloaded.condition, /sobrecarg/i);
  assert.match(overloaded.conditionDetail, /FOR.*AGI.*VIG/);
  assert.match(inventorySummary(overloaded), /10 espaços ocupados.*capacidade normal 6.*\+2/);
  assert.deepEqual(document, snapshot);
});

test('Eblis: o Observatório calcula o dado da Dor pelo nível e preserva o registro', () => {
  const sheet = newSheet();
  sheet.attributes.CAR = 3;
  sheet.dogmas.dor = { known: true, spent: 1, active: true, maintenance: 2, description: 'Descrição histórica fictícia' };
  for (const [level, die] of [[3, 4], [4, 6], [6, 8]]) {
    sheet.resources.level = level;
    const snapshot = structuredClone(sheet);
    const [pain] = project('eblis', sheet).classDogmas;
    assert.match(pain.description, /causando 1d4 de dano toda rodada/);
    assert.match(pain.description, /1d8 a partir do nível 6/);
    assert.doesNotMatch(pain.description, /Descrição histórica fictícia/);
    const fields = new Map(pain.fields);
    assert.equal(fields.get('Bônus neste nível'), 'Aliados a até 18 m recebem +1d' + die + ' em testes de perícia.');
    assert.equal(fields.get('Descrição importada'), 'Descrição histórica fictícia');
    assert.equal(fields.get('Usos'), '2 / 3');
    assert.deepEqual(sheet, snapshot);
  }
});

test('Nyara: a projeção sinaliza carga acima da capacidade ajustada e preserva texto da ficha', () => {
  const document = newNyara();
  document.attributes.FOR = 4;
  document.overrides.inventory = 5;
  document.overrides.speed = 10;
  document.notes = 'Observação fictícia';
  document.conditions = 'Condição anotada';
  document.entries = [item('equipamento', 2, 3)];
  const snapshot = structuredClone(document);
  const overloaded = project('nyara', document);
  assert.equal(overloaded.speed, 5);
  assert.match(overloaded.condition, /sobrecarg/i);
  assert.match(overloaded.conditionDetail, /FOR.*AGI.*VIG/);
  assert.match(inventorySummary(overloaded), /6 espaços ocupados.*capacidade normal 5.*\+2/);
  assert.match(overloaded.conditionDetail, /Condição anotada/);
  assert.equal(overloaded.conditions, 'Condição anotada');
  assert.equal(overloaded.notes, 'Observação fictícia');
  assert.deepEqual(document, snapshot);

  document.overrides.inventory = 6;
  const reduced = project('nyara', document);
  assert.equal(reduced.speed, 10);
  assert.equal(reduced.condition, 'Condição anotada');
  assert.equal(reduced.conditionDetail, 'Condição anotada');
});

test('Lexo’h: a projeção considera Celeridade e recalcula a partir do deslocamento manual', () => {
  const document = newLexoh();
  document.resources.level = 2;
  document.attributes.FOR = 2;
  document.entries = [item('equipamento', 3, 3), item('embrulho', 1, 1)];
  const overloaded = project('lexoh', document);
  assert.ok(overloaded.resources.some(([label]) => label === 'Dados de Névoa'));
  assert.equal(overloaded.classAbilities.find(({ name }) => name === 'Celeridade')?.description,
    'Aumenta o deslocamento padrão terrestre de 9m para 12m.');
  assert.equal(overloaded.speed, 6);
  assert.match(overloaded.condition, /sobrecarg/i);
  assert.match(inventorySummary(overloaded), /10 espaços ocupados.*capacidade normal 8.*\+2/);

  document.overrides.speed = 15;
  assert.equal(project('lexoh', document).speed, 7.5);
  document.attributes.FOR = 4;
  const increased = project('lexoh', document);
  assert.equal(increased.speed, 15);
  assert.doesNotMatch(increased.condition ?? '', /sobrecarg/i);
});

test('a projeção acompanha o contrato de leitura de cada ficha sem apagar campos legados', () => {
  const cases = [['eblis', newSheet], ['nyara', newNyara], ['lexoh', newLexoh], ['luccis', newLuccis], ['becky', newBecky]];
  for (const [index, [id, create]] of cases.entries()) {
    const document = create();
    const laterMarkers = cases.slice(index + 1);
    for (const [laterId] of laterMarkers) document[laterId + 'Version'] = 1;
    document.campanhaLegada = { valor: 'registro fictício' };
    if (id === 'nyara') {
      document.entries = [{ id: 'habilidade-antiga', kind: 'ability', name: 'Habilidade da Nyara',
        description: 'Texto personalizado', ajusteLegado: { valor: 2 } }];
    }
    const original = structuredClone(document);
    const view = project(id, document);
    if (id === 'nyara') {
      assert.equal(view.entries.get('Habilidades e registros')[0].description, 'Texto personalizado');
    }
    assert.deepEqual(document, original);
    assert.throws(() => project(id, { ...document, [id + 'Version']: 2 }));
    if (index > 0) assert.throws(() => project(id, { ...document, eblisVersion: 1 }));
  }
  assert.throws(() => project('eblis', { eblisVersion: 1 }));
});
