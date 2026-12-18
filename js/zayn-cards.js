import { button, display, el, find, showMessage } from './eblis-dom.js';
import { archetypes, cartomanteAbilities } from './zayn-catalog.js';
import { availableCardArtBytes, cardArtBytes, cardArtPlacement, encodeCardArt, openCardArt, paintCardArt, readCardArt } from './zayn-card-art.js';
import { drawEngraving, drawZaynEmblem } from './zayn-engraving.js';
import { activateArchetype, activationLimit, endScene, magicCorruption, progress, restCartomante, rollFortune, tearCabrito, useWhisper, zaynStats } from './zayn-rules.js';

const searchable = name => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim();

function cardImage(id) {
  const frame = el('span', null, 'card-image');
  const canvas = el('canvas');
  canvas.width = 240;
  canvas.height = 320;
  canvas.setAttribute('aria-hidden', 'true');
  const image = el('img');
  image.alt = '';
  image.addEventListener('error', () => {
    image.hidden = true;
    canvas.hidden = false;
    delete frame.dataset.artMode;
    delete frame.dataset.legacyArt;
  });
  frame.append(canvas, image);
  drawEngraving(canvas, id);
  let previous;
  function render(source) {
    const art = readCardArt(source);
    const url = art?.url ?? '';
    const mode = art?.mode ?? '';
    if (url === previous && (frame.dataset.artMode ?? '') === mode) return;
    previous = url;
    canvas.hidden = Boolean(url);
    image.hidden = !url;
    if (url) {
      frame.dataset.artMode = mode;
      frame.toggleAttribute('data-legacy-art', typeof source === 'string');
      image.src = url;
    } else {
      delete frame.dataset.artMode;
      delete frame.dataset.legacyArt;
      image.removeAttribute('src');
    }
  }
  render(null);
  return { frame, render };
}

export function setupCartomante(read, commit) {
  drawZaynEmblem(document.querySelector('.emblem'));
  const dialog = find('card-dialog');
  const list = find('cards');
  const search = find('card-search');
  const file = find('card-file');
  const reset = find('card-reset');
  const reframe = find('card-reframe');
  const editor = find('card-image-editor');
  const preview = find('card-crop-preview');
  const mode = find('card-crop-mode');
  const zoom = find('card-crop-zoom');
  const x = find('card-crop-x');
  const y = find('card-crop-y');
  const applyImage = find('card-apply-image');
  const toggle = find('card-toggle');
  const cardState = new Map();
  let current;
  let detail;
  let imageOperation = 0;
  let draft;
  let lastDice;
  let lastLevel;

  function handle(action, feedback = 'class-feedback') {
    try {
      commit(action);
      showMessage(feedback, '');
    } catch (error) { showMessage(feedback, error.message); }
  }

  for (const [index, card] of archetypes.entries()) {
    const art = cardImage(card.id);
    const item = button('', () => {
      current = card;
      detail = cardImage(card.id);
      find('card-detail-art').replaceChildren(detail.frame);
      find('card-title').textContent = card.name;
      find('card-rule').textContent = card.text;
      showMessage('image-feedback', '');
      showMessage('card-feedback', '');
      renderDetail(read());
      dialog.showModal();
    });
    item.className = 'tarot';
    item.setAttribute('aria-haspopup', 'dialog');
    const number = el('span', String(index + 1).padStart(2, '0'), 'card-index');
    number.setAttribute('aria-hidden', 'true');
    const status = el('span', '', 'card-status');
    item.append(number, art.frame, el('span', card.name, 'card-name'), status);
    list.append(item);
    cardState.set(card.id, { art, item, status });
  }

  search.addEventListener('input', () => {
    const query = searchable(search.value);
    let found = 0;
    for (const card of archetypes) {
      const { item } = cardState.get(card.id);
      item.hidden = !searchable(card.name).includes(query);
      if (!item.hidden) found++;
    }
    showMessage('card-results', found ? '' : 'Nenhuma carta encontrada.');
  });

  function closeEditor() {
    imageOperation++;
    draft?.bitmap.close();
    draft = null;
    editor.hidden = true;
    file.disabled = false;
    file.value = '';
  }

  function controls() {
    return { mode: mode.value, zoom: zoom.valueAsNumber / 100, x: x.valueAsNumber, y: y.valueAsNumber };
  }

  function renderCrop() {
    if (!draft) return;
    const settings = controls();
    const placement = cardArtPlacement(draft.bitmap, preview.width, preview.height, settings);
    x.disabled = Math.abs(placement.width - preview.width) < .01;
    y.disabled = Math.abs(placement.height - preview.height) < .01;
    paintCardArt(preview, draft.bitmap, settings);
    find('card-zoom-value').textContent = zoom.value + '%';
    const room = availableCardArtBytes(read(), draft.id, settings.mode);
    find('card-crop-hint').textContent = (settings.mode === 'full'
      ? 'A imagem inteira cabe na carta. A posição usa a folga disponível.'
      : 'A imagem preenche a moldura. Use a posição para escolher o recorte.') +
      ' Disponível: ' + (room / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' KiB.';
    applyImage.disabled = room === 0;
  }

  function setCropMode(value) {
    mode.value = value;
    zoom.min = value === 'full' ? '40' : '100';
    zoom.max = value === 'full' ? '100' : '300';
    zoom.value = '100';
    x.value = '0';
    y.value = '0';
    renderCrop();
  }

  async function startEditor(load, initialMode) {
    closeEditor();
    if (!current || !dialog.open) return;
    const operation = imageOperation;
    const { id } = current;
    const initial = read();
    file.disabled = true;
    showMessage('image-feedback', '');
    try {
      const bitmap = await load();
      if (!dialog.open || operation !== imageOperation || current.id !== id || read() !== initial) {
        bitmap.close();
        if (dialog.open && operation === imageOperation) {
          showMessage('image-feedback', 'A ficha mudou durante a leitura. Selecione a imagem novamente.');
        }
        return;
      }
      draft = { bitmap, id, initial };
      editor.hidden = false;
      setCropMode(initialMode);
      mode.focus();
    } catch (error) {
      if (dialog.open && operation === imageOperation) showMessage('image-feedback', error.message);
    } finally {
      if (operation === imageOperation) file.disabled = false;
    }
  }

  dialog.addEventListener('close', closeEditor);
  file.addEventListener('change', () => {
    const selected = file.files[0];
    if (!selected) return;
    void startEditor(() => openCardArt(selected), readCardArt(read().cardArt[current.id])?.mode ?? 'illustration');
  });
  reframe.addEventListener('click', () => {
    const art = readCardArt(read().cardArt[current.id]);
    if (!art) return;
    void startEditor(async () => openCardArt(await (await fetch(art.url)).blob()), art.mode);
  });
  mode.addEventListener('change', () => setCropMode(mode.value));
  for (const slider of [zoom, x, y]) slider.addEventListener('input', renderCrop);
  find('card-cancel-image').addEventListener('click', () => { closeEditor(); file.focus(); });
  applyImage.addEventListener('click', () => {
    if (!draft) return;
    try {
      if (draft.initial !== read()) throw new Error('A ficha mudou durante o ajuste. Abra a imagem novamente.');
      const settings = controls();
      const result = encodeCardArt(draft.bitmap, settings, availableCardArtBytes(read(), draft.id, settings.mode));
      commit(sheet => { sheet.cardArt[draft.id] = result; });
      closeEditor();
      reframe.focus();
      showMessage('image-feedback', 'Imagem aplicada · ' +
        (cardArtBytes(result) / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' KiB.');
    } catch (error) { showMessage('image-feedback', error.message); }
  });
  reset.addEventListener('click', () => {
    closeEditor();
    handle(sheet => { delete sheet.cardArt[current.id]; }, 'image-feedback');
    file.focus();
  });
  toggle.addEventListener('click', () => handle(sheet => {
    const id = current.id;
    if (id === 'cabrito-preto') { tearCabrito(sheet); return; }
    if (sheet.cartomante.active.includes(id)) sheet.cartomante.active = sheet.cartomante.active.filter(active => active !== id);
    else activateArchetype(sheet, id);
  }, 'card-feedback'));
  find('end-scene').addEventListener('click', () => handle(endScene));
  find('fortune-roll').addEventListener('click', () => handle(sheet => {
    if (sheet.cartomante.dice.some(die => !die.used) && !confirm('Substituir os resultados que ainda estão registrados?')) return;
    rollFortune(sheet);
  }));
  find('magic-corruption-form').addEventListener('submit', event => {
    event.preventDefault();
    const field = find('magic-corruption');
    handle(sheet => {
      magicCorruption(sheet, field.valueAsNumber);
      field.value = '';
    });
  });
  find('whisper-use').addEventListener('click', () => handle(useWhisper));
  find('rest').addEventListener('click', () => handle(sheet => {
    const choice = find('rest-dice').value;
    if (!choice && sheet.cartomante.dice.some(die => !die.used)) throw new Error('Escolha se vai manter ou retirar os dados restantes.');
    restCartomante(sheet, choice === 'keep');
    find('rest-dice').value = '';
  }));

  const table = el('table');
  const header = el('thead');
  const row = el('tr');
  for (const name of ['Nível', 'BP', 'Arquétipos']) {
    const th = el('th', name);
    th.scope = 'col';
    row.append(th);
  }
  header.append(row);
  const body = el('tbody');
  for (const { level, bp } of progress) {
    const row = el('tr');
    row.append(el('td', String(level)), el('td', '+' + bp), el('td', level + ' + SEN'));
    body.append(row);
  }
  table.append(header, body);
  find('progression').append(table);

  function renderDetail(sheet) {
    const { id } = current;
    const active = sheet.cartomante.active.includes(id);
    detail.render(sheet.cardArt[id] ?? null);
    reset.hidden = !sheet.cardArt[id];
    reframe.hidden = reset.hidden;
    const torn = id === 'cabrito-preto' && sheet.cartomante.uses[id] > 0;
    toggle.textContent = id === 'cabrito-preto' ? torn ? 'Carta rasgada' : 'Rasgar carta ao cair a 0 PV'
      : active ? 'Desativar carta' : 'Ativar carta';
    toggle.disabled = torn || (id === 'cabrito-preto' && sheet.resources.life !== 0);
    const limit = activationLimit(sheet, id);
    find('card-uses').textContent = limit === undefined ? '' : 'Usos registrados: ' + (sheet.cartomante.uses[id] ?? 0) + ' / ' + display(limit);
  }

  return sheet => {
    const stats = zaynStats(sheet);
    const level = sheet.resources.level;
    const state = sheet.cartomante;
    find('card-count').textContent = state.active.length + ' / ' + display(stats.activeMax);
    for (const { id } of archetypes) {
      const { art, status } = cardState.get(id);
      art.render(sheet.cardArt[id] ?? null);
      status.textContent = id === 'cabrito-preto' && state.uses[id] > 0 ? 'Rasgada' : state.active.includes(id) ? 'Ativa' : '';
    }
    if (current && dialog.open) renderDetail(sheet);
    find('magic-effects').textContent = [
      stats.magicDamageBonus !== null ? 'Bônus de CAR ao dano com magias: ' + stats.magicDamageBonus : null,
      stats.magicCorruptionResistance ? 'Resistência à corrupção ao conjurar: ' + stats.magicCorruptionResistance : null,
    ].filter(Boolean).join(' · ');
    find('end-scene').disabled = state.active.length === 0;
    find('fortune-dt').textContent = level >= 2 ? 'DT para alvos involuntários: ' + display(stats.fortuneDT) : '';
    find('fortune-roll').textContent = level >= 7 ? 'Rolar 3d8' : level >= 4 ? 'Rolar 2d8' : level >= 2 ? 'Rolar 2d6' : 'Rolar dados';
    find('fortune-roll').disabled = !(level >= 2) || state.fortuneUsed;
    const diceKey = JSON.stringify(state.dice);
    if (lastDice !== diceKey) {
      lastDice = diceKey;
      const dice = find('fortune-dice');
      const focused = document.activeElement?.dataset.die;
      dice.replaceChildren(...state.dice.map(({ value, used }, index) => {
        const control = button(value + (used ? ' · usado' : ' · registrar uso'), () => handle(next => {
          next.cartomante.dice[index].used = !used;
        }));
        control.dataset.die = index;
        control.setAttribute('aria-label', 'Dado ' + (index + 1) + ', resultado ' + value + (used ? ', desfazer uso' : ', registrar uso'));
        control.setAttribute('aria-pressed', String(used));
        return control;
      }));
      if (focused !== undefined) dice.querySelector('[data-die="' + focused + '"]')?.focus();
    }
    find('whisper-count').textContent = 'Usos registrados: ' + state.whispers + ' / ' + display(stats.whisperMax);
    find('whisper-use').disabled = stats.whisperMax === null || state.whispers >= stats.whisperMax;
    if (lastLevel !== level) {
      lastLevel = level;
      const viewed = cartomanteAbilities.filter(ability => ability.level <= (level ?? 0));
      find('class-abilities').replaceChildren(...viewed.map(ability => {
        const entry = el('details');
        entry.append(el('summary', ability.name), el('p', ability.text, 'rule'));
        return entry;
      }));
      if (!viewed.length) find('class-abilities').append(el('p', 'Informe o nível para consultar as habilidades desbloqueadas.'));
    }
  };
}
