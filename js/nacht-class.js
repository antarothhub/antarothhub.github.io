import { button, display, el, find, inputField, numberOf, replaceContents, setValue, showMessage } from './eblis-dom.js';
import { attributes, endScene, feed, formOf, forms, hungerMax, leaveForm, markedAbilities, markedLevel, markedProgression,
  nextTurn, powerCost, powerIssue, profaneMisfortunes, registerBite, registerFrenzyRuling, registerPower, roll, selectDiscount, setHunger,
  togglePower, vampirePowers } from './nacht-rules.js';

const variants = {
  invadir: ['Perturbar', 'Ler'],
  berco: ['Iniciar sangramento', 'Usar sangramento já aplicado'],
};
const feedLabels = {
  partial: 'Consumir sangue parcialmente', complete: 'Consumir uma pessoa', fast: 'Registrar um dia sem comer',
  bite: 'Registrar mordida em alvo humano', frenzy: 'Registrar arbitragem do frenesi',
};
const line = text => el('p', text, 'hint');
const official = description => {
  const rule = el('div', null, 'official-rule');
  rule.append(...description.split('\n').filter(Boolean).map(text => el('p', text)));
  return rule;
};

function progressionTable() {
  const table = el('table');
  const head = table.createTHead().insertRow();
  for (const text of ['Nível', 'BP', 'PV', 'Pontos de Fome', 'Habilidades']) {
    const column = el('th', text);
    column.scope = 'col';
    head.append(column);
  }
  const body = table.createTBody();
  for (const [level, bp, powers, hunger] of markedProgression) {
    const names = markedAbilities.filter(([at]) => at === level).map(([, name]) => name).join(', ');
    const row = body.insertRow();
    for (const value of [level, '+' + bp, powers, hunger + ' + SEN + CAR', names || '—']) row.append(el('td', value));
  }
  return table;
}

export function setupMarcada(read, commit) {
  const hunger = find('hunger');
  const picker = find('power-picker');
  const panel = find('power-detail');
  const dialog = find('feed-dialog');
  const discountControls = [];
  let feeding;
  let fields;
  let lastRulesLevel;
  let renderedPower;
  let renderedForm;

  function attempt(change, target) {
    try { return commit(change); }
    catch (error) { showMessage(target, error.message); }
  }

  find('marked-progression').append(progressionTable());
  picker.append(...Object.values(vampirePowers).map(({ id, name }) => new Option(name, id)));
  find('end-scene').addEventListener('click', () => commit(endScene));
  for (const [index, label] of ['Privação do desejo I', 'Privação do desejo II'].entries()) {
    const field = el('label', label);
    const select = el('select');
    select.setAttribute('aria-label', label);
    select.addEventListener('change', () => {
      showMessage('power-feedback', '');
      attempt(sheet => selectDiscount(sheet, index, select.value || null), 'power-feedback');
      select.value = read().marked.discounts[index] ?? '';
    });
    field.append(select);
    find('discounts').append(field);
    discountControls.push({ field, select });
  }

  function changeHunger(value) {
    showMessage('hunger-feedback', '');
    attempt(sheet => setHunger(sheet, value), 'hunger-feedback');
    setValue(hunger, read().marked.hunger);
  }

  hunger.addEventListener('change', () => {
    if (hunger.validity.valid) changeHunger(numberOf(hunger));
    else setValue(hunger, read().marked.hunger);
  });
  for (const [id, delta] of [['hunger-minus', -1], ['hunger-plus', 1]]) {
    find(id).addEventListener('click', () => {
      const value = read().marked.hunger;
      if (value === null) hunger.focus();
      else changeHunger(value + delta);
    });
  }

  function startFeeding(kind) {
    feeding = kind;
    fields = {};
    const target = find('feed-fields');
    target.replaceChildren();
    showMessage('feed-feedback', '');
    find('feed-title').textContent = feedLabels[kind];
    if (kind === 'frenzy') {
      const value = inputField('Fome após a saída confirmada pela mestra', { type: 'number', min: 0 });
      fields.hunger = value.input;
      fields.hunger.required = true;
      target.append(value.label);
    } else if (kind === 'fast') {
      target.append(line('Confirme que passou um dia inteiro sem alimentação.'));
    } else {
      const confirmation = el('label', null, 'check-line');
      const check = el('input');
      check.type = 'checkbox';
      check.required = true;
      confirmation.append(check, el('span', 'Confirmei o alvo e a frequência de alimentação com a mestra.'));
      target.append(confirmation);
    }
    if (kind === 'partial') {
      target.append(line('A redução é de 1d4. A fonte prevê efeitos colaterais ao repetir o alvo na semana.'));
      if (markedLevel(read()).level >= 9) {
        const label = el('label', null, 'check-line');
        fields.human = el('input');
        fields.human.type = 'checkbox';
        label.append(fields.human, el('span', 'O alvo é humano · aplicar Hematofagia dolorosa'));
        target.append(label);
      }
    }
    if (kind === 'complete') {
      target.append(line('A fome volta a zero e a alimentação serve como descanso.'));
      if (markedLevel(read()).level >= 11) {
        const field = el('label', 'Consumir entidade · atributo para vantagem se o alvo for humano');
        fields.attribute = el('select');
        fields.attribute.append(new Option('Selecione se o alvo for humano', ''), ...attributes.map(key => new Option(key, key)));
        field.append(fields.attribute);
        target.append(field);
      }
    }
    if (kind === 'bite') {
      const damage = inputField('Dano perfurante causado ao alvo humano', { type: 'number', min: 0 });
      damage.input.required = true;
      const rounding = inputField('Cura se a metade for fracionária · decisão da mestra', { type: 'number', min: 0 });
      const bleeding = el('label', null, 'check-line');
      fields.bleeding = el('input');
      fields.bleeding.type = 'checkbox';
      bleeding.append(fields.bleeding, el('span', 'O alvo estava sangrando'));
      fields.damage = damage.input;
      fields.rounding = rounding.input;
      target.append(damage.label, rounding.label, bleeding);
    }
    dialog.showModal();
  }

  for (const node of document.querySelectorAll('[data-feed]')) {
    node.addEventListener('click', () => startFeeding(node.dataset.feed));
  }
  find('cancel-feed').addEventListener('click', () => dialog.close());
  find('feed-form').addEventListener('submit', event => {
    event.preventDefault();
    const result = attempt(sheet => {
      if (feeding === 'frenzy') {
        registerFrenzyRuling(sheet, numberOf(fields.hunger));
        return {};
      }
      if (feeding === 'bite') return registerBite(sheet, numberOf(fields.damage), fields.bleeding.checked, numberOf(fields.rounding));
      const attribute = fields.attribute?.value || null;
      return feed(sheet, attribute ? 'entity' : feeding, attribute);
    }, 'feed-feedback');
    if (!result) return;
    const messages = ['Fome registrada: ' + read().marked.hunger + '.'];
    if (result.dice?.length) messages.push('Dados: ' + result.dice.join(' + ') + '.');
    if (result.amount != null) messages.push(result.healed
      ? 'Cura de até ' + result.amount + ' PV aplicada.'
      : 'Cura de ' + result.amount + ' PV a registrar. Informe Vida atual e máxima para aplicar automaticamente.');
    if (markedLevel(read()).level >= 9 && (fields.human?.checked || feeding === 'bite')) {
      messages.push('Hematofagia dolorosa: −' + roll(4, 1)[0] + ' à Defesa e aos acertos do alvo, sem acumular.');
    }
    showMessage('hunger-feedback', messages.join(' '));
    dialog.close();
  });

  function renderPower(sheet) {
    const id = picker.value;
    const rule = vampirePowers[id];
    const known = sheet.marked.powers.includes(id);
    const issue = powerIssue(sheet, id, known);
    const key = JSON.stringify([id, known, issue, sheet.marked.form, formOf(sheet), sheet.marked.discounts, markedLevel(sheet).level]);
    if (key === renderedPower) return;
    renderedPower = key;
    const children = [el('h3', rule.name), line('Regra oficial · Classes Torres'), official(rule.description)];
    const actions = el('div', null, 'actions');
    const toggle = button(known ? 'Remover poder' : 'Selecionar poder', () => {
      showMessage('power-feedback', '');
      attempt(next => togglePower(next, id, !known), 'power-feedback');
    }, 'toggle-power');
    toggle.disabled = !known && Boolean(issue);
    actions.append(toggle);
    if (known && !issue) {
      rule.costs.forEach((_, index) => {
        const cost = powerCost(sheet, id, index);
        if (id === 'regeneracao') {
          children.push(line('Custo indicado: ' + display(cost) + ' · aplicação conforme decisão da mestra.'));
          return;
        }
        const label = variants[id]?.[index] ?? (id === 'controlada' ? 'Assumir forma infame' : 'Registrar uso');
        const use = button(label + (cost === null ? '' : ' · +' + cost + ' Fome'), () => {
          showMessage('power-feedback', '');
          const paid = attempt(next => registerPower(next, id, index), 'power-feedback');
          if (paid != null) showMessage('power-feedback', 'Uso registrado. Fome +' + paid + '.');
        }, 'power-cost-' + index);
        use.disabled = cost === null;
        actions.append(use);
      });
      if (id === 'animal') actions.append(button('Assumir forma de morcego', () => {
        showMessage('power-feedback', '');
        attempt(next => registerPower(next, id), 'power-feedback');
      }, 'power-form'));
      if (id === 'sede') actions.append(button('Registrar mordida em alvo humano', () => startFeeding('bite'), 'power-bite'));
    }
    if (issue) children.push(line(issue));
    children.push(actions);
    replaceContents(panel, ...children);
  }
  picker.addEventListener('change', () => {
    renderPower(read());
    showMessage('power-feedback', '');
  });

  function renderForm(sheet) {
    const state = formOf(sheet);
    const formPanel = find('form-panel');
    formPanel.hidden = state === 'normal';
    if (state === 'normal') return;
    const form = forms[state === 'bat' ? 'bat' : 'infame'];
    const key = JSON.stringify([state, sheet.marked.form, sheet.marked.formLife]);
    if (key === renderedForm) return;
    renderedForm = key;
    find('form-title').textContent = form.label;
    const scores = Object.entries(form.attributes).map(([attribute, value]) => attribute + ' ' + value).join(' · ');
    const controls = [el('p', scores, 'hint')];
    const reference = el('details', null, 'rule-entry');
    const power = vampirePowers[state === 'bat' ? 'animal' : 'controlada'];
    reference.append(el('summary', 'Regras oficiais da forma'), official(power.description));
    controls.push(reference);
    const life = inputField(state === 'bat' ? 'Vida da forma' : 'Vida extra da forma', {
      type: 'number', min: 0, value: sheet.marked.formLife, key: 'form-life',
    });
    life.input.addEventListener('change', () => attempt(next => { next.marked.formLife = numberOf(life.input); }, 'form-feedback'));
    controls.push(life.label);
    const actions = el('div', null, 'actions');
    if (state !== 'bat' && sheet.marked.formLife === null) actions.append(button('Rolar Vida extra · 8d8+5', () => {
      const dice = roll(8, 8);
      attempt(next => { next.marked.formLife = dice.reduce((total, value) => total + value, 5); }, 'form-feedback');
      showMessage('form-feedback', dice.join(' + ') + ' + 5.');
    }, 'form-roll'));
    if (sheet.marked.form === 'controlled' && state !== 'frenzy') {
      actions.append(button('Próximo turno · +1 Fome', () => attempt(nextTurn, 'form-feedback'), 'form-turn'));
    }
    if (state === 'frenzy') actions.append(button('Registrar arbitragem do frenesi', () => startFeeding('frenzy'), 'form-ruling'));
    else actions.append(button(state === 'controlled' ? 'Sair da forma infame · ação completa' : 'Registrar saída da forma', () => {
      if (state === 'bat' && !confirm('A saída dessa forma foi confirmada pela mestra?')) return;
      attempt(leaveForm, 'form-feedback');
    }, 'form-exit'));
    controls.push(actions);
    replaceContents(find('form-detail'), ...controls);
  }

  return sheet => {
    const { level, powers } = markedLevel(sheet);
    const { marked } = sheet;
    const max = hungerMax(sheet);
    setValue(hunger, marked.hunger);
    find('hunger-maximum').textContent = display(max);
    find('hunger-minus').disabled = marked.hunger === 0 || marked.form === 'controlled';
    find('hunger-plus').disabled = max > 0 && marked.hunger >= max;
    const meter = find('hunger-meter');
    meter.hidden = !(max > 0) || marked.hunger === null;
    if (!meter.hidden) {
      meter.max = max;
      meter.value = Math.min(max, marked.hunger);
    }
    showMessage('frenzy', formOf(sheet) === 'frenzy'
      ? 'Frenesi · forma infame' + (marked.hunger > max && max > 0 ? ' · Fome acima do máximo registrado' : '') : '');
    find('power-count').textContent = marked.powers.length + ' / ' + display(powers);
    showMessage('known-powers', marked.powers.length
      ? 'Escolhidos: ' + marked.powers.map(id => vampirePowers[id].name).join(', ') : '');
    for (const option of picker.options) {
      const rule = vampirePowers[option.value];
      option.textContent = rule.name + (marked.powers.includes(rule.id) ? ' · escolhido' : '');
    }
    discountControls.forEach(({ field, select }, index) => {
      field.hidden = !(level >= (index === 0 ? 5 : 8));
      const chosen = marked.discounts[index];
      select.replaceChildren(new Option('Sem poder selecionado', ''), ...marked.powers.filter(id => vampirePowers[id].costs.length)
        .map(id => new Option(vampirePowers[id].name, id)));
      select.value = chosen ?? '';
    });
    if (level !== lastRulesLevel) {
      lastRulesLevel = level;
      find('class-abilities').replaceChildren(...markedAbilities.filter(([at]) => at <= level)
        .map(([, name, description]) => {
          const rule = el('details', null, 'rule-entry');
          rule.append(el('summary', name), official(description));
          return rule;
        }));
      find('profane-list').replaceChildren(...profaneMisfortunes.filter(([at]) => at <= level)
        .map(([at, misfortunes]) => {
          const group = el('section');
          const list = el('ul');
          list.append(...misfortunes.map(text => el('li', text)));
          group.append(el('h3', 'Nível ' + at), list);
          return group;
        }));
    }
    renderPower(sheet);
    renderForm(sheet);
    const effects = [level >= 11 && marked.entityAttribute && 'Consumir entidade · vantagem em ' + marked.entityAttribute,
      marked.scenePowers.includes('imperceptivel') && 'Imperceptível · vantagem em Furtividade',
      marked.scenePowers.includes('avatar') && 'Avatar de sombras · +1d6 sombrio nos ataques'].filter(Boolean);
    showMessage('scene-effects', effects.join(' · '));
    find('end-scene').hidden = effects.length === 0;
  };
}
