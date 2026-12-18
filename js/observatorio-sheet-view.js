import { display, el } from './eblis-dom.js';
import { normalizeSyncedEblis } from './eblis-import.js';
import {
  attributes, categories, derived, dogmaEffectAt, dogmas, inventoryState, maximumUses, progression,
  progressionAt, remaining, skills,
} from './eblis-rules.js';
import { abilities, actions, lexohSkill, lexohStats, limitFor, normalizeLexoh } from './lexoh-rules.js';
import { generalStats, normalizeNyara, recordLabels, skillState } from './nyara-rules.js';
import { availableChosenActions, chosenActions } from './luccis-abilities.js';
import { luccisSkill, luccisStats, normalizeLuccis } from './luccis-rules.js';
import { beckySkill, beckyStats, commanderReference, commanderState, normalizeBecky, seaEntities } from './becky-rules.js';
import { formOf, forms, hungerMax, markedAbilities, markedLevel, nachtSkill, nachtStats, powerCost, powerIssue,
  profaneMisfortunes, validateNacht, vampirePowers } from './nacht-rules.js';
import { validateZayn, zaynSkill, zaynStats } from './zayn-rules.js';
import { archetypes, cartomanteAbilities } from './zayn-catalog.js';
import { formatMovement, inventoryLoadLabel, inventoryLoadNotice } from './sheet-inventory.js';

const normalizers = { eblis: normalizeSyncedEblis, nyara: normalizeNyara, lexoh: normalizeLexoh, luccis: normalizeLuccis,
  becky: normalizeBecky, nacht: validateNacht, zayn: validateZayn };
const versions = { eblis: 'eblisVersion', nyara: 'nyaraVersion', lexoh: 'lexohVersion', luccis: 'luccisVersion',
  becky: 'beckyVersion', nacht: 'nachtVersion', zayn: 'zaynVersion' };
const entryLabels = {
  quantity: 'Quantidade', spaces: 'Espaços por unidade', damage: 'Dano', range: 'Alcance',
  resistance: 'Resistência', duration: 'Duração', recharge: 'Recarga',
};
const groupLabels = {
  ...categories, item: 'Inventário', ability: 'Habilidades e registros',
  resource: 'Recursos registrados', tower: 'Registros de torre',
};
const numeric = value => Number.isFinite(value) ? value : null;
const text = value => typeof value === 'string' && value.trim() ? value : null;

function pair(value, maximum) {
  return maximum == null ? display(value) : display(value) + ' / ' + maximum;
}

function projectEblis(sheet, totals) {
  const { level } = sheet.resources;
  const stock = inventoryState(sheet, totals);
  const registered = Object.entries(dogmas).filter(([id]) => sheet.dogmas[id]?.known);
  const resources = [
    ['Dogmas escolhidos', pair(registered.length, progressionAt(level).dogmas)],
  ];
  if (stock.bag.capacity) resources.push(['Bolsa de runas', pair(stock.bag.used, stock.bag.capacity)]);
  if (stock.arcana.capacity) resources.push(['Consumir Arcano', pair(stock.arcana.used, stock.arcana.capacity)]);
  if (level >= 2 && totals.dying) resources.push(['Rodadas do Pacto da Morte', numeric(sheet.death.rounds)]);
  if (level >= 3) resources.push(['Transmitir a Palavra', sheet.rites.transmit ? 'Usada' : 'Disponível']);
  if (level >= 5) resources.push(['Usos de Heterodoxo registrados', numeric(sheet.rites.heterodox)]);
  if (level >= 6) resources.push(['Invólucro da Dor', sheet.death.painShellUsed ? 'Usado' : 'Sem uso registrado']);
  const classAbilities = progression.filter(row => row.level <= level).flatMap(row =>
    row.abilities.map(([name, description]) => ({ name, description, fields: [['Nível', row.level]] })));
  const classDogmas = registered.map(([id, rule]) => {
    const entry = sheet.dogmas[id];
    const maximum = maximumUses(sheet, id);
    return {
      name: rule.title,
      description: rule.officialText.join('\n\n'),
      fields: [
        ['Nível', rule.level], ['Usos', maximum == null ? null : pair(remaining(sheet, id), maximum)],
        ['Estado', entry.active ? 'Ativo' : null], ['Manutenções registradas', numeric(entry.maintenance)],
        ['Bônus neste nível', id === 'dor' ? dogmaEffectAt(id, level) : null],
        ['Descrição importada', text(entry.description)],
      ],
    };
  });
  return { resources, classAbilities, classDogmas, stock };
}

function projectClass(character, sheet, totals) {
  if (character.id === 'eblis') return projectEblis(sheet, totals);
  if (character.id === 'nyara') return { resources: [], classAbilities: [], classDogmas: [] };
  if (character.id === 'nacht') {
    const { level, powers } = markedLevel(sheet);
    const state = formOf(sheet);
    const form = state === 'normal' ? null : forms[state === 'bat' ? 'bat' : 'infame'].label;
    const resources = [
      ['Pontos de Fome', pair(sheet.marked.hunger, hungerMax(sheet))],
      ['Poderes escolhidos', pair(sheet.marked.powers.length, powers)],
      ['Forma', state === 'frenzy' ? form + ' · Frenesi' : form],
      ['Vida registrada da forma', state === 'normal' ? null : sheet.marked.formLife],
      ['Proficiências adicionais', pair(totals.additional, totals.additionalMax)],
    ];
    const classAbilities = markedAbilities.filter(([at]) => at <= level)
      .map(([at, name, description]) => ({ name, description, fields: [['Nível', at]] }));
    const classDogmas = sheet.marked.powers.map(id => {
      const { name, description, costs } = vampirePowers[id];
      const amounts = costs.map((_, index) => powerCost(sheet, id, index));
      const cost = amounts.length ? amounts.map(value => value ?? 'A arbitrar').join(' / ') : null;
      return { name, description, fields: [['Custo em Fome', cost], ['Estado', powerIssue(sheet, id, true)]] };
    });
    const misfortunes = profaneMisfortunes.filter(([at]) => at <= level)
      .map(([at, rules]) => ({ name: 'Nível ' + at, description: rules.join('\n'), fields: [] }));
    return { resources, classAbilities, classDogmas, misfortunes };
  }
  if (character.id === 'zayn') {
    const { active, whispers, dice } = sheet.cartomante;
    return {
      resources: [
        ['Arquétipos ativos', pair(active.length, totals.activeMax)],
        ['Sussurros do futuro', pair(whispers, totals.whisperMax)],
        ['Influenciar a sorte · resultados disponíveis', dice.filter(die => !die.used).map(die => die.value).join(', ') || null],
      ],
      classAbilities: cartomanteAbilities.filter(ability => ability.level <= sheet.resources.level)
        .map(({ name, text, level }) => ({ name, description: text, fields: [['Nível', level]] })),
      classDogmas: archetypes.filter(card => active.includes(card.id))
        .map(({ name, text }) => ({ name, description: text, fields: [] })),
    };
  }
  if (character.id === 'becky') {
    const log = commanderState(sheet);
    return {
      resources: [['Pontos de Comando', pair(sheet.command.balance, totals.commandMax)],
        ...seaEntities.map(name => [name, { active: 'Invocada', destroyed: 'Destruída' }[log.entities[name]] ?? 'Disponível']),
        ...seaEntities.filter(name => log.life?.[name] != null).map(name => ['PV atuais · ' + name, log.life[name]]),
        ['Invocação favorita', log.favorite],
        ['Benção do mar', log.blessing ? 'Usada' : 'Sem uso registrado']],
      classAbilities: commanderReference.filter(([level]) => level <= sheet.resources.level)
        .map(([level, id, description, name = id]) => ({ name, description, fields: [['Nível', level]] })),
      classDogmas: [],
    };
  }
  if (character.id === 'luccis') {
    const { soul } = sheet;
    const resources = [
      ['Dados de Alma', pair(soul.balance, totals.soulMax)],
      ['Proficiências adicionais', pair(totals.additional, totals.additionalMax)],
      ['Armadura Etérea', soul.armor.join(', ') || null],
      ['Absorver nesta cena', soul.absorbed.map(({ element, value }) => element + ': ' + value).join(', ') || null],
      ['Elemento registrado', soul.recorded], ['Vínculo', text(soul.bond)],
      ['Reação no turno', soul.reactionUsed ? 'Usada' : 'Sem uso registrado'],
      ['Transcender', soul.transcending ? 'Ativo' : null],
    ];
    const classAbilities = availableChosenActions(sheet.resources.level).map(({ id, name, level, description, group }) => ({
      name, description, fields: [['Nível', level], ['Grupo', group], ['Custo em Dados de Alma', chosenActions[id]?.cost || null]],
    }));
    const classDogmas = soul.observations.map(({ kind, target, note }) => ({
      name: (kind === 'soul' ? 'Alma · ' : 'Fraquezas e resistências · ') + target, description: note, fields: [],
    }));
    return { resources, classAbilities, classDogmas };
  }
  const resources = [
    ['Dados de Névoa', pair(sheet.mist.balance, totals.mistMax)],
    ['Dados de Névoa gastos no turno', pair(sheet.mist.spentTurn, totals.bp)],
    ['Sentinelas ativas', numeric(sheet.mist.sentinels)],
    ['Reação no turno', sheet.mist.reactionUsed ? 'Usada' : 'Sem uso registrado'],
    ['Proficiências extras', pair(totals.additional, totals.additionalMax)],
  ];
  const level = sheet.resources.level;
  const classAbilities = abilities.filter(ability => level !== null && level >= ability.level).map(ability => {
    const { id, name, description } = ability;
    const limit = limitFor(totals, id);
    const spent = sheet.mist.uses[id] ?? 0;
    const fields = [['Nível', ability.level]];
    if (actions[id]?.cost) fields.push(['Custo em Dados de Névoa', actions[id].cost]);
    if (limit !== null) fields.push(['Usos restantes', pair(Math.max(0, limit - spent), limit)]);
    if (id === 'opportunity') fields.push(['Dano por dado', totals.opportunityDice]);
    return { name, description, fields };
  });
  return { resources, classAbilities, classDogmas: [] };
}

function projectEntries(sheet, stock) {
  const groups = new Map();
  for (const [index, entry] of sheet.entries.entries()) {
    const key = entry.category ?? entry.kind;
    const label = Object.hasOwn(groupLabels, key) ? groupLabels[key] :
      Object.hasOwn(recordLabels, key) ? recordLabels[key] : 'Outros registros';
    const placement = stock?.items[index];
    const maximum = placement?.maxUses ?? entry.maxUses ?? entry.maximum;
    const balance = entry.remainingUses ?? entry.uses;
    const fields = Object.entries(entryLabels).map(([name, title]) => [title, entry[name]]);
    if (balance != null || maximum != null) fields.push(['Usos', pair(balance, maximum)]);
    if (placement?.bag) fields.push(['Unidades na bolsa', placement.bag]);
    if (placement?.arcana) fields.push(['Unidades consumidas', placement.arcana]);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push({ name: text(entry.name) ?? 'Registro sem nome', description: text(entry.description), fields });
  }
  return groups;
}

export function projectWatchSheet(character, document) {
  const parse = Object.hasOwn(normalizers, character.id) ? normalizers[character.id] : null;
  // O ID vem da leitura autorizada da ficha. Reutilize o contrato de leitura da
  // personagem para manter consultáveis os documentos históricos aceitos nela.
  if (!parse || document === null || typeof document !== 'object' || document[versions[character.id]] !== 1) {
    throw new Error('Versão de ficha desconhecida.');
  }
  const sheet = parse(document);
  const statsFor = { eblis: derived, lexoh: lexohStats, luccis: luccisStats, becky: beckyStats, nacht: nachtStats, zayn: zaynStats }[character.id] ?? generalStats;
  const totals = statsFor(sheet);
  const { life, corruption, level } = sheet.resources;
  const conditions = text(sheet.conditions);
  const statuses = [totals.dying && 'Morrendo', totals.corruptionPeak && 'Corrupção máxima',
    character.id === 'nacht' && formOf(sheet) === 'frenzy' && 'Frenesi'].filter(Boolean);
  const selectSkill = { lexoh: lexohSkill, luccis: luccisSkill, becky: beckySkill, nacht: nachtSkill, zayn: zaynSkill }[character.id] ?? skillState;
  const skillRows = skills.map(([id, name, fallback]) => {
    const state = totals.skills?.[id] ?? selectSkill(sheet, id, fallback);
    const attribute = character.id === 'lexoh' && id === 'crime' && level >= 6 ? 'AGI + INT' : state.attribute;
    return { name, attribute, trained: state.trained, total: numeric(state.total ?? totals.totals?.[id]) };
  });
  const { resources, classAbilities, classDogmas, stock, misfortunes } = projectClass(character, sheet, totals);
  const load = stock?.main ?? totals.load;
  resources.unshift(['Espaços de inventário', inventoryLoadLabel(load)]);
  const condition = statuses.join(' · ') || conditions;
  return {
    life: numeric(life), lifeMax: numeric(totals.lifeMax),
    corruption: numeric(corruption), corruptionMax: numeric(totals.corruptionMax),
    defense: numeric(totals.defense), dodge: numeric(totals.dodge),
    block: numeric(totals.block), speed: numeric(load.effectiveSpeed), proficiency: numeric(totals.bp),
    level: numeric(level), condition: [condition, load.overloaded && 'Sobrecarga'].filter(Boolean).join(' · ') || null,
    conditionDetail: [condition, inventoryLoadNotice(load)].filter(Boolean).join('\n'),
    conditions, notes: text(sheet.notes), identification: text(sheet.identification?.name),
    attributes: sheet.attributes, skills: skillRows, resources, classAbilities, classDogmas, misfortunes,
    entries: projectEntries(sheet, stock),
    vigor: Object.entries(sheet.vigorByLevel ?? {}).filter(([, value]) => Number.isInteger(value)),
  };
}

function detail(label) {
  const section = el('details', null, 'watch-sheet-section');
  section.dataset.watchSection = label;
  section.append(el('summary', label));
  return section;
}

function metricList(fields) {
  const list = el('dl', null, 'watch-sheet-metrics');
  for (const [label, value] of fields) {
    const item = el('div');
    item.append(el('dt', label), el('dd', display(value)));
    list.append(item);
  }
  return list;
}

function recordList(entries) {
  const list = el('ul', null, 'watch-sheet-records');
  for (const { name, description, fields } of entries) {
    const item = el('li');
    item.append(el('h4', name));
    if (description) item.append(...description.split(/\r?\n+/).map(paragraph => el('p', paragraph)));
    const populated = fields.filter(([, value]) => typeof value === 'number' || text(value));
    if (populated.length) item.append(metricList(populated));
    list.append(item);
  }
  return list;
}

function skillTable(rows) {
  const table = el('table', null, 'watch-sheet-skills');
  const head = el('thead');
  const headings = el('tr');
  for (const label of ['Perícia', 'Atributo', 'Treinada', 'Total']) {
    const cell = el('th', label);
    cell.scope = 'col';
    headings.append(cell);
  }
  head.append(headings);
  const body = el('tbody');
  for (const { name, attribute, trained, total } of rows) {
    const row = el('tr');
    const cell = el('th', name);
    cell.scope = 'row';
    row.append(cell, el('td', display(attribute)), el('td', trained ? 'Sim' : '—'), el('td', display(total)));
    body.append(row);
  }
  table.append(head, body);
  return table;
}

function replaceProjection(container, fragments, preserveReading) {
  const dialog = preserveReading ? container.closest('dialog[open]') : null;
  if (!dialog) {
    container.replaceChildren(...fragments);
    return;
  }
  const sections = Array.from(container.querySelectorAll(':scope > [data-watch-section]'));
  const expanded = new Set(sections.filter(section => section.open).map(section => section.dataset.watchSection));
  const focused = container.contains(document.activeElement) ? document.activeElement.closest('[data-watch-section]') : null;
  const top = dialog.getBoundingClientRect().top;
  const scroll = dialog.scrollTop;
  const anchor = scroll > 0 ? sections.find(section => section.getBoundingClientRect().bottom > top) : null;
  const offset = anchor ? anchor.getBoundingClientRect().top - top : 0;
  const replacements = new Map();
  for (const section of fragments.filter(element => element.hasAttribute('data-watch-section'))) {
    section.open = expanded.has(section.dataset.watchSection);
    replacements.set(section.dataset.watchSection, section);
  }

  container.replaceChildren(...fragments);
  if (focused) {
    const summary = replacements.get(focused.dataset.watchSection)?.firstElementChild;
    (summary ?? dialog.querySelector('button')).focus({ preventScroll: true });
  }
  dialog.scrollTop = scroll;
  const replacement = anchor && replacements.get(anchor.dataset.watchSection);
  if (replacement) dialog.scrollTop += replacement.getBoundingClientRect().top - dialog.getBoundingClientRect().top - offset;
}

export function renderWatchSheet(container, character, projection, { preserveReading = false } = {}) {
  const { life, lifeMax, corruption, corruptionMax, defense, dodge, block, speed, proficiency,
    level, conditionDetail, conditions, notes, identification, attributes: attributeValues,
    skills: skillRows, resources, classAbilities, classDogmas, misfortunes = [], entries, vigor } = projection;
  const header = el('header', null, 'watch-sheet-identity');
  const mark = el('span', null, 'character-symbol');
  mark.setAttribute('aria-hidden', 'true');
  mark.append(el('span'));
  const identity = el('div');
  identity.append(el('h2', character.name), el('p', [character.className, level != null ? 'Nível ' + level : null].filter(Boolean).join(' · ')));
  if (identification && identification !== character.name) identity.append(el('p', 'Identificação · ' + identification));
  header.append(mark, identity);

  const vitals = metricList([
    ['Vida', pair(life, lifeMax)], ['Corrupção', pair(corruption, corruptionMax)],
    ['Defesa', defense], ['Esquiva', dodge], ['Bloqueio', block],
    ['Deslocamento', formatMovement(speed)], ['Proficiência', proficiency],
  ]);
  vitals.classList.add('watch-sheet-vitals');
  const scores = detail('Atributos');
  scores.append(metricList(attributes.map(key => [key, numeric(attributeValues[key])])));
  if (vigor.length) scores.append(el('h4', 'Vigor por nível'), metricList(vigor.map(([key, value]) => ['Nível ' + key, value])));
  const proficiencies = detail('Perícias');
  proficiencies.append(skillTable(skillRows));
  const classSection = detail('Recursos da ficha');
  classSection.append(metricList(resources));
  const fragments = [header];
  if (conditionDetail) fragments.push(el('p', conditionDetail, 'watch-sheet-condition'));
  fragments.push(vitals, classSection, scores, proficiencies);
  const observations = { luccis: 'Observações anímicas e elementais', nacht: 'Poderes Vampíricos', zayn: 'Arquétipos ativos' }[character.id] ?? 'Dogmas conhecidos';
  for (const [title, records] of [['Habilidades de classe', classAbilities], [observations, classDogmas],
    ['Infortúnios do Profano', misfortunes], ...entries]) {
    if (!records.length) continue;
    const section = detail(title);
    section.append(recordList(records));
    fragments.push(section);
  }
  for (const [title, value] of [['Condições', conditions], ['Anotações', notes]]) {
    if (!value) continue;
    const section = detail(title);
    section.append(el('p', value));
    fragments.push(section);
  }
  container.classList.add('watch-sheet-content');
  container.dataset.theme = character.theme;
  replaceProjection(container, fragments, preserveReading);
}
