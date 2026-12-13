import { mountCharacterSheet } from './nyara-page.js';
import { beckySkill, beckyStats, commanderActions, commanderReference, commanderState, normalizeBecky,
  recordCommander, rollBeckySkill, seaEntities } from './becky-rules.js';
import { skills } from './nyara-rules.js';
import { display, el, find, inputField, numberOf, replaceContents, setValue, showMessage } from './eblis-dom.js';

export function mountBecky(initial, persistence, buildOffline) {
  return mountCharacterSheet(initial, persistence, buildOffline, {
    id: 'becky', normalize: normalizeBecky, statsFor: beckyStats, skillFor: beckySkill, setupClass: setupCommander,
  });
}

function setupCommander({ read, commit }) {
  const balance = find('command-balance');
  const marks = find('command-marks');
  let displayedMarks;
  const actions = setupCommandLog(read, commit);
  const maximum = inputField('Máximo de Pontos de Comando · ajuste', { type: 'number', min: 0 });
  const dodge = el('select');
  dodge.append(new Option('Comandante · 10 + Reflexos', 'class'), new Option('Geral · Defesa + BP', 'general'));
  const dodgeLabel = el('label', 'Regra de Esquiva');
  dodgeLabel.append(dodge);
  find('class-settings').append(maximum.label, dodgeLabel);

  function changeBalance(value) {
    const sheet = read();
    const max = beckyStats(sheet).commandMax;
    const allowed = value === null || (Number.isSafeInteger(value) && value >= 0 &&
      (max === null || value <= max || value <= (sheet.command.balance ?? -1)));
    showMessage('command-feedback', allowed ? '' : 'O valor supera o máximo de Pontos de Comando.');
    if (allowed) commit(current => { current.command.balance = value; });
    setValue(balance, read().command.balance);
  }

  balance.addEventListener('change', () => {
    if (balance.validity.valid) changeBalance(numberOf(balance));
    else setValue(balance, read().command.balance);
  });
  for (const [id, delta] of [['command-minus', -1], ['command-plus', 1]]) {
    find(id).addEventListener('click', () => {
      const current = read().command.balance;
      if (current === null) balance.focus();
      else changeBalance(Math.max(0, current + delta));
    });
  }
  maximum.input.addEventListener('change', () => {
    if (maximum.input.validity.valid) commit(sheet => { sheet.command.maximum = numberOf(maximum.input); });
    else setValue(maximum.input, read().command.maximum);
  });
  dodge.addEventListener('change', () => commit(sheet => { sheet.dodgeMode = dodge.value; }));

  const dialog = find('roll-dialog');
  const picker = find('roll-skill');
  picker.append(...skills.map(([id, name]) => new Option(name, id)));
  find('roll-open').addEventListener('click', () => {
    setValue(find('roll-mode'), 'default');
    setValue(find('roll-dc'), null);
    showMessage('roll-result', '');
    dialog.showModal();
  });
  find('roll-close').addEventListener('click', () => dialog.close());
  find('roll-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const { dice, bonus, total } = rollBeckySkill(read(), picker.value, find('roll-mode').value);
      const dc = numberOf(find('roll-dc'));
      showMessage('roll-result', 'd20 ' + dice.join('/') + (bonus < 0 ? ' − ' : ' + ') + Math.abs(bonus) + ' = ' + total +
        (dc === null ? '.' : ' · ' + (total >= dc ? 'sucesso' : 'falha') + ' contra DT ' + dc + '.'));
    } catch (error) {
      showMessage('roll-result', error.message);
    }
  });

  let shownLevel;
  const vigor = new Map();
  function renderLevel(level) {
    if (shownLevel === level) return;
    shownLevel = level;
    vigor.clear();
    const fields = find('vigor-fields');
    fields.replaceChildren();
    if (level >= 2) {
      for (let stage = 1; stage <= level; stage++) {
        const field = inputField('VIG · nível ' + stage, { type: 'number' });
        field.input.addEventListener('change', () => commit(sheet => {
          const value = numberOf(field.input);
          if (value === null) delete sheet.vigorByLevel[stage];
          else sheet.vigorByLevel[stage] = value;
        }));
        fields.append(field.label);
        vigor.set(stage, field.input);
      }
    }
    find('vigor-history').hidden = !(level >= 2);
    find('class-empty').hidden = level !== null;
    const records = commanderReference.filter(([unlock]) => unlock <= level).map(([unlock, id, description, name = id]) => {
      const card = el('details', null, 'command-card');
      card.dataset.key = id;
      const summary = el('summary', name);
      summary.append(el('span', ' · Nível ' + unlock, 'hint'));
      card.append(summary, el('p', description));
      return card;
    });
    replaceContents(find('class-abilities'), ...records);
  }
  function render(sheet, stats) {
    renderLevel(sheet.resources.level);
    actions(sheet, stats);
    for (const [stage, input] of vigor) setValue(input, sheet.vigorByLevel[stage]);
    setValue(balance, sheet.command.balance);
    setValue(maximum.input, sheet.command.maximum);
    setValue(dodge, sheet.dodgeMode);
    find('command-maximum').textContent = stats.commandMax === null ? '' : '/ ' + stats.commandMax;
    const markCount = Math.min(stats.commandMax ?? 0, 30);
    const filledCount = markCount && Math.floor(markCount * Math.min(sheet.command.balance ?? 0, stats.commandMax) / stats.commandMax);
    const markKey = markCount + ':' + filledCount;
    if (displayedMarks !== markKey) {
      displayedMarks = markKey;
      replaceContents(marks, ...Array.from({ length: markCount }, (_, index) => {
        const mark = el('span');
        mark.toggleAttribute('data-filled', index < filledCount);
        return mark;
      }));
    }
    find('command-minus').disabled = sheet.command.balance === 0;
    find('command-plus').disabled = sheet.command.balance !== null && stats.commandMax !== null && sheet.command.balance >= stats.commandMax;
    find('proficiency-count').textContent = 'Proficiências adicionais · ' + stats.additional + ' / ' + display(stats.additionalMax) +
      (stats.additionalMax !== null && stats.additional > stats.additionalMax ? ' · acima do limite' : '');
  }
  render.reset = () => {
    if (dialog.open) dialog.close();
    showMessage('command-action-result', '');
  };
  return render;
}

function setupCommandLog(read, commit) {
  const form = find('command-action');
  const picker = find('command-operation');
  const entity = find('command-entity');
  const confirmed = find('command-confirm');
  const ordered = find('command-ordered');
  const damage = find('command-damage');
  const effect = find('command-effect');
  const basic = [['turn', 'Registrar novo turno'], ['rest', 'Registrar descanso'], ['long-rest', 'Registrar descanso longo'],
    ['summon', 'Invocar'], ['dismiss', 'Recolher'], ['destroy', 'Registrar destruição'], ['recover', 'Recuperar entidade · 3 pontos']];
  const advanced = [[7, 'sacrifice', 'Sacrifício da capitã'], [8, 'focus', 'Focar entidade'], [9, 'favorite', 'Invocação favorita']];
  const needsEntity = new Set(['summon', 'dismiss', 'destroy', 'recover', ...advanced.map(([, key]) => key)]);
  const statusLabels = { active: 'Invocada', destroyed: 'Destruída' };
  entity.append(...seaEntities.map(name => new Option(name, name)));
  const entityLife = new Map(seaEntities.map(name => {
    const field = inputField('PV atuais · ' + name, { type: 'number', min: 0 });
    field.input.addEventListener('change', () => {
      if (!field.input.validity.valid) {
        setValue(field.input, commanderState(read()).life?.[name]);
        return;
      }
      commit(sheet => {
        const log = commanderState(sheet);
        log.life ??= {};
        log.life[name] = numberOf(field.input);
        sheet.command.log = log;
      });
    });
    find('command-entity-life').append(field.label);
    return [name, field.input];
  }));
  function fields() {
    const id = picker.value;
    const command = seaEntities.some(name => id.startsWith(name + ' · '));
    entity.parentElement.hidden = !needsEntity.has(id);
    ordered.parentElement.hidden = !command;
    ordered.required = command;
    damage.parentElement.hidden = id !== 'sacrifice';
    effect.parentElement.hidden = id !== 'Bênção do Mar';
    find('command-confirm-label').textContent = commanderActions[id]?.confirmation ??
      (id === 'long-rest' ? 'Concluí um descanso longo em segurança, com alimentação, conforto e ao menos 8 horas.'
        : id === 'rest' ? 'Confirmei o descanso com a mestra.' : 'Confirmei a ação e seu estado na mesa.');
  }
  picker.addEventListener('change', () => { confirmed.checked = ordered.checked = false; fields(); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const id = picker.value;
      const result = commit(sheet => recordCommander(sheet, id, {
        entity: needsEntity.has(id) ? entity.value : undefined, confirmed: confirmed.checked,
        order: ordered.checked, damage: numberOf(damage), effect: effect.value,
      }));
      confirmed.checked = ordered.checked = false;
      showMessage('command-action-result', result);
    } catch (error) {
      showMessage('command-action-result', error.message);
    }
  });
  let shown;
  return (sheet, stats) => {
    const { level } = sheet.resources;
    form.hidden = level === null;
    if (shown !== level) {
      shown = level;
      picker.replaceChildren(...basic.map(([id, name]) => new Option(name, id)),
        ...advanced.filter(([unlock]) => level >= unlock).map(([, id, name]) => new Option(name, id)),
        ...commanderReference.filter(([unlock, name]) => level >= unlock && Object.hasOwn(commanderActions, name))
          .map(([, id, , name = id]) => new Option(name, id)));
      fields();
    }
    const state = commanderState(sheet);
    for (const [name, input] of entityLife) setValue(input, state.life?.[name]);
    const max = stats.commandMax;
    const car = read().attributes.CAR;
    const cards = seaEntities.map(name => {
      const life = name === 'Fenrir' ? (max === null || car === null ? null : 10 + max + car) : max;
      const flag = name === state.favorite && level >= 9 ? ' · Favorita' : '';
      return el('li', name + ' · ' + (statusLabels[state.entities[name]] ?? 'Disponível') +
        ' · PV máximos ' + display(life) + flag);
    });
    replaceContents(find('command-status'), ...cards);
  };
}
