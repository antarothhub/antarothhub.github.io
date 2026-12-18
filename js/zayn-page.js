import { button, display, el, find, inputField, numberOf, replaceContents, setValue, showMessage } from './eblis-dom.js';
import { draftStatus, saveLabel } from './eblis-mobile.js';
import { setupNyaraArchive } from './nyara-archive.js';
import { assertInventoryChange, metricLabels } from './nyara-rules.js';
import { formatMovement, inventoryLoadLabel, inventoryLoadNotice } from './sheet-inventory.js';
import { setupCartomante } from './zayn-cards.js';
import { attributes, zaynSkill, zaynStats, normalizeZayn, rollZaynSkill, runeInventory, skills } from './zayn-rules.js';

function setupItems(read, commit) {
  const editor = find('item-editor');
  let current;
  let fields;

  function open(entry) {
    current = entry;
    fields = {
      name: inputField('Nome', { value: entry?.name }),
      description: inputField('Descrição', { multiline: true, value: entry?.description }),
      quantity: inputField('Quantidade', { type: 'number', min: 1, value: entry?.quantity ?? 1 }),
      spaces: inputField('Espaços por unidade', { type: 'number', min: 0, value: entry?.spaces ?? 1 }),
      uses: inputField('Usos atuais', { type: 'number', min: 0, value: entry?.uses }),
      maximum: inputField('Usos máximos', { type: 'number', min: 0, value: entry?.maximum }),
    };
    fields.runeBag = inputField('Na bolsa de runas', { type: 'checkbox' });
    fields.runeBag.input.checked = entry?.runeBag === true;
    fields.name.input.required = true;
    fields.quantity.input.required = true;
    fields.spaces.input.required = true;
    fields.description.input.rows = 3;
    find('item-title').textContent = entry ? 'Editar item' : 'Adicionar item';
    find('item-fields').replaceChildren(...Object.values(fields).map(field => field.label));
    find('delete-item').hidden = !entry;
    showMessage('item-feedback', '');
    editor.showModal();
  }

  find('add-item').addEventListener('click', () => open());
  find('cancel-item').addEventListener('click', () => editor.close());
  find('delete-item').addEventListener('click', () => {
    if (!confirm('Remover este item da ficha?')) return;
    commit(next => { next.entries = next.entries.filter(item => item.id !== current.id); });
    editor.close();
  });
  find('item-form').addEventListener('submit', event => {
    event.preventDefault();
    const entry = { ...(current ?? { id: crypto.randomUUID(), kind: 'item' }) };
    for (const [key, { input }] of Object.entries(fields)) {
      entry[key] = input.type === 'checkbox' ? input.checked : input.type === 'number' ? numberOf(input) : input.value;
    }
    try {
      commit(next => {
        const entries = current ? next.entries.map(item => item.id === current.id ? entry : item) : [...next.entries, entry];
        const currentLoad = runeInventory(next.entries);
        const nextLoad = runeInventory(entries);
        const stats = zaynStats(next);
        assertInventoryChange(currentLoad.main, nextLoad.main, stats.inventory);
        if (nextLoad.runesUsed > currentLoad.runesUsed && nextLoad.runesUsed > (stats.runes ?? 0)) {
          throw new Error('A bolsa de runas não tem espaço para esta quantidade.');
        }
        next.entries = entries;
      });
      editor.close();
    } catch (error) { showMessage('item-feedback', error.message); }
  });

  let last;
  return () => {
    const entries = read().entries.filter(entry => entry.kind === 'item');
    const fingerprint = JSON.stringify(entries);
    if (fingerprint === last) return;
    last = fingerprint;
    replaceContents(find('inventory'), ...entries.map(entry => {
      const row = el('details', null, 'item-row');
      row.dataset.key = entry.id;
      const edit = button('Editar item', () => open(entry), entry.id);
      edit.setAttribute('aria-label', 'Editar ' + entry.name);
      const quantity = entry.quantity ?? 1;
      const spaces = entry.spaces ?? 1;
      row.append(el('summary', entry.name + (entry.runeBag
        ? ' · ' + quantity + ' na bolsa de runas' : ' · ' + quantity + ' × ' + spaces + ' esp.')));
      if (entry.description) row.append(el('p', entry.description));
      if (entry.uses != null || entry.maximum != null) row.append(el('p', 'Usos: ' + display(entry.uses) + ' / ' + display(entry.maximum), 'hint'));
      row.append(edit);
      return row;
    }));
  };
}

function setupSkills(read, commit) {
  const rows = new Map();
  const picker = find('adjusted-skill');
  const modifier = inputField('Modificador', { type: 'number' });
  const override = inputField('Total fixo', { type: 'number' });
  find('skill-adjustment-fields').append(modifier.label, override.label);

  for (const [id, label, ...options] of skills) {
    const row = el('tr');
    const name = el('th', label);
    name.scope = 'row';
    const attribute = el('select');
    attribute.setAttribute('aria-label', 'Atributo de ' + label);
    attribute.append(...[...new Set([...options, ...attributes])].map(key => new Option(key, key)));
    const trained = el('input');
    trained.type = 'checkbox';
    trained.setAttribute('aria-label', 'Proficiência em ' + label);
    const total = el('output');
    row.append(name);
    for (const control of [attribute, trained, total]) {
      const cell = el('td');
      cell.append(control);
      row.append(cell);
    }
    find('skill-catalog').append(row);
    picker.append(new Option(label, id));
    find('roll-skill').append(new Option(label, id));
    rows.set(id, { attribute, trained, total, base: options[0] });
    function change() {
      try {
        commit(sheet => {
          const state = sheet.skills[id] ?? { modifier: null, override: null, trained: false };
          const { additional, additionalMax } = zaynStats(sheet);
          if (!trained.disabled && trained.checked && !state.trained
              && (additionalMax === null || additional >= additionalMax)) {
            throw new Error('Informe INT e confira o limite de perícias adicionais.');
          }
          sheet.skills[id] = { ...state, attribute: attribute.value, trained: trained.disabled ? state.trained : trained.checked };
        });
        showMessage('skill-feedback', '');
      } catch (error) {
        attribute.value = read().skills[id]?.attribute ?? options[0];
        trained.checked = zaynSkill(read(), id, options[0]).trained;
        showMessage('skill-feedback', error.message);
      }
    }
    attribute.addEventListener('change', change);
    trained.addEventListener('change', change);
  }

  function renderAdjustments() {
    const state = zaynSkill(read(), picker.value, rows.get(picker.value).base);
    setValue(modifier.input, state.modifier);
    setValue(override.input, state.override);
  }
  picker.addEventListener('change', renderAdjustments);
  for (const [key, { input }] of [['modifier', modifier], ['override', override]]) {
    input.addEventListener('change', () => {
      const id = picker.value;
      commit(sheet => {
        const state = sheet.skills[id] ?? { attribute: rows.get(id).base, modifier: null, override: null, trained: false };
        sheet.skills[id] = { ...state, [key]: numberOf(input) };
      });
    });
  }

  find('skill-roll').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const result = rollZaynSkill(read(), find('roll-skill').value, find('roll-mode').value, find('roll-context').value);
      showMessage('roll-feedback', 'd20: ' + result.dice.join(', ') + ' · ' + result.result + ' + (' + result.bonus + ') = ' + result.total);
    } catch (error) { showMessage('roll-feedback', error.message); }
  });

  return (data, stats) => {
    find('proficiency-count').textContent = 'Perícias adicionais: ' + stats.additional + ' / ' + display(stats.additionalMax);
    for (const [id, { attribute, trained, total, base }] of rows) {
      const state = zaynSkill(data, id, base);
      attribute.value = state.attribute;
      trained.checked = state.trained;
      trained.disabled = state.mandatory;
      total.textContent = display(stats.totals[id]);
    }
    renderAdjustments();
  };
}

export function mountZayn(initial, persistence, buildOffline) {
  let data = normalizeZayn(initial);
  let unscheduled = false;
  const inputs = new Map();
  const vigorInputs = new Map();
  let vigorLevel;

  function schedule() {
    try {
      persistence.schedule(normalizeZayn(data));
      unscheduled = false;
    } catch (error) {
      unscheduled = true;
      report({ state: 'error', message: error.message });
    }
  }

  function report(status) {
    const value = draftStatus(status, persistence.pending() || unscheduled);
    find('save-status').textContent = value.message;
    find('save-indicator').textContent = saveLabel(value.state, persistence.offline);
    find('save-indicator').dataset.status = value.state;
    if (persistence.reload && ['conflict', 'unavailable'].includes(value.state)) find('load-latest').hidden = false;
    if (['saved', 'cloud', 'queued'].includes(value.state)) {
      find('load-latest').hidden = true;
      refreshHistory();
    }
  }

  function commit(change) {
    const next = structuredClone(data);
    const result = change(next);
    data = normalizeZayn(next);
    schedule();
    render();
    return result;
  }

  function bind(input, path) {
    const [group, key] = path.split('.');
    const get = () => key === undefined ? data[group] : data[group][key];
    inputs.set(input, get);
    input.addEventListener('input', () => {
      if (!input.validity.valid || (input.type === 'number' && input.value && numberOf(input) === null)) {
        input.reportValidity();
        return;
      }
      const value = input.type === 'number' ? numberOf(input) : input.value;
      if (value === get()) return;
      try {
        commit(next => {
          if (key === undefined) next[group] = value;
          else if (value === null && group === 'vigorByLevel') delete next[group][key];
          else next[group][key] = value;
        });
      } catch (error) {
        setValue(input, get());
        report({ state: 'error', message: error.message });
      }
    });
    input.addEventListener('blur', () => setValue(input, get()));
  }

  for (const input of document.querySelectorAll('[data-field]')) bind(input, input.dataset.field);
  for (const link of document.querySelectorAll('.folio-nav a')) link.addEventListener('click', () => {
    const section = document.querySelector(link.hash);
    const details = section?.querySelector('details');
    if (details && link.hash === '#historia') details.open = true;
  });
  for (const [key, label] of Object.entries(metricLabels)) {
    const field = inputField(label, {
      type: 'number', min: ['lifeMax', 'corruptionMax'].includes(key) ? 1 : 0,
    });
    bind(field.input, 'overrides.' + key);
    find('combat-adjustments').append(field.label);
  }
  for (let level = 1; level <= 15; level++) {
    const field = inputField('VIG · nível ' + level, { type: 'number' });
    bind(field.input, 'vigorByLevel.' + level);
    vigorInputs.set(level, field.label);
  }

  const renderSkills = setupSkills(() => data, commit);
  const renderItems = setupItems(() => data, commit);
  const renderClass = setupCartomante(() => data, commit);
  const refreshHistory = setupNyaraArchive(persistence, () => data, replace, buildOffline, {
    id: 'zayn', normalize: normalizeZayn, hasUnscheduledDraft: () => unscheduled, retryDraft: schedule,
  });

  function render() {
    const stats = zaynStats(data);
    for (const [input, value] of inputs) setValue(input, value());
    find('life-maximum').textContent = display(stats.lifeMax);
    find('corruption-maximum').textContent = display(stats.corruptionMax);
    find('defesa').textContent = display(stats.defense);
    find('esquiva').textContent = display(stats.dodge);
    find('bloqueio').textContent = display(stats.block);
    find('deslocamento').textContent = formatMovement(stats.load.effectiveSpeed);
    showMessage('combat-bp', stats.bp === null ? '' : 'Proficiência +' + stats.bp);
    find('inventory-total').textContent = inventoryLoadLabel(stats.load);
    showMessage('inventory-warning', inventoryLoadNotice(stats.load));
    showMessage('rune-bag', stats.runes === null && stats.runesUsed === 0 ? '' :
      'Bolsa de runas: ' + stats.runesUsed + ' / ' + (stats.runes ?? 0) +
        (stats.runesUsed > (stats.runes ?? 0) ? ' · Acima da capacidade.' : ''));
    showMessage('critical', [stats.dying && 'Morrendo', stats.corruptionPeak && 'Corrupção máxima'].filter(Boolean).join(' · '));
    if (vigorLevel !== data.resources.level) {
      vigorLevel = data.resources.level;
      find('vigor-history').hidden = !(vigorLevel > 1);
      find('vigor-fields').replaceChildren(...Array.from(vigorInputs).filter(([level]) => level <= vigorLevel).map(([, label]) => label));
    }
    renderSkills(data, stats);
    renderItems();
    renderClass(data);
  }

  function replace(next) {
    data = normalizeZayn(next);
    unscheduled = false;
    for (const dialog of document.querySelectorAll('dialog[open]')) if (dialog.id !== 'backup-review') dialog.close();
    render();
    refreshHistory();
  }

  window.addEventListener('beforeunload', event => {
    if (!persistence.pending() && !unscheduled) return;
    event.preventDefault();
    event.returnValue = '';
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && persistence.pending() && !unscheduled) Promise.resolve().then(() => persistence.flush()).catch(() => {});
  });
  report.replaceSheet = replace;
  report.hasUnscheduledDraft = () => unscheduled;
  replace(data);
  return report;
}
