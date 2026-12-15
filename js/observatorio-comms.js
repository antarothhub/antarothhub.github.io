const MAX_LENGTH = 360;
const PAGE_SIZE = 20;
const POLL_MS = 30000;
const formatDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const details = {
  general: 'Comunicado coletivo', individual: 'Mensagem privada', reminder: 'Lembrete',
};

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function mountWatchComms(host, { request, selected, roster }) {
  const opener = host.querySelector('#watch-comms-open');
  const dialog = document.createElement('dialog');
  dialog.className = 'watch-comms';
  dialog.setAttribute('aria-labelledby', 'watch-comms-title');
  dialog.innerHTML = `
    <div class="watch-comms-head">
      <h2 id="watch-comms-title" tabindex="-1">Comunicações</h2>
      <form method="dialog"><button type="submit" aria-label="Fechar comunicações">×</button></form>
    </div>
    <p id="watch-comms-connection" role="status"></p>
    <form id="watch-comms-compose">
      <div class="watch-comms-fields">
        <div><label for="watch-comms-to">Para</label><select id="watch-comms-to" required></select></div>
        <div><label for="watch-comms-kind">Tipo</label>
          <select id="watch-comms-kind">
            <option value="message">Mensagem</option>
            <option value="reminder">Lembrete</option>
          </select>
        </div>
      </div>
      <p id="watch-comms-audience"></p>
      <label class="watch-comms-consent" id="watch-comms-consent" hidden>
        <input id="watch-comms-confirm" type="checkbox"> Confirmo o envio para o grupo.
      </label>
      <label>Mensagem
        <textarea id="watch-comms-text" rows="3" maxlength="${MAX_LENGTH}" required></textarea>
      </label>
      <div class="watch-comms-compose-actions">
        <button id="watch-comms-send" type="submit">Enviar</button>
        <p id="watch-comms-status" role="status"></p>
      </div>
    </form>
    <details open class="watch-comms-history">
      <summary>Mensagens enviadas</summary>
      <p id="watch-comms-empty">Carregando mensagens…</p>
      <ul id="watch-comms-list"></ul>
      <div class="watch-comms-pager" id="watch-comms-pager" hidden>
        <button type="button" id="watch-comms-newer">Mais recentes</button>
        <button type="button" id="watch-comms-older">Mais antigas</button>
      </div>
    </details>`;
  host.append(dialog);

  const find = id => dialog.querySelector('#' + id);
  const title = find('watch-comms-title');
  const compose = find('watch-comms-compose');
  const target = find('watch-comms-to');
  const type = find('watch-comms-kind');
  const audienceText = find('watch-comms-audience');
  const consent = find('watch-comms-consent');
  const confirm = find('watch-comms-confirm');
  const text = find('watch-comms-text');
  const send = find('watch-comms-send');
  const status = find('watch-comms-status');
  const connection = find('watch-comms-connection');
  const empty = find('watch-comms-empty');
  const list = find('watch-comms-list');
  const pager = find('watch-comms-pager');
  const newer = find('watch-comms-newer');
  const older = find('watch-comms-older');
  const names = id => roster.get(id)?.name ?? '';
  let allowed = [];
  let delivered = [];
  let pending;
  let sequence = 0;
  let networkEpoch = 0;
  let fetching = false;
  let loaded = false;
  let busy = false;
  let timer;
  let page = 1;
  let desiredPage = 1;
  let tag = null;
  let hasMore = false;
  let paged = true;

  function audience() {
    const group = target.value === 'everyone';
    consent.hidden = !group;
    confirm.required = group;
    confirm.disabled = !group || busy;
    send.disabled = !target.value || busy || (group && !confirm.checked);
    if (group) audienceText.textContent = 'Coletivo para ' + allowed.map(names).join(', ') + '.';
    else audienceText.textContent = target.value ? 'Privada para ' + names(target.value) + '.' : 'Nenhum destinatário selecionado.';
  }

  function configureRecipients(next) {
    if (next.join('|') === allowed.join('|') && target.options.length) return;
    const desired = target.options.length ? target.value : selected();
    const groupChanged = target.value === 'everyone';
    allowed = next;
    target.replaceChildren(new Option('Escolha o destinatário', ''));
    for (const id of allowed) target.add(new Option(names(id), id));
    if (allowed.length) target.add(new Option('Todos os disponíveis', 'everyone'));
    target.value = (allowed.includes(desired) || (desired === 'everyone' && allowed.length)) ? desired : '';
    if (groupChanged) confirm.checked = false;
    audience();
  }

  function render() {
    const previous = list.contains(document.activeElement) ? document.activeElement.dataset.pin : null;
    const nodes = [];
    for (const message of delivered) {
      const item = make('li', undefined, 'watch-message');
      const header = make('header');
      const recipients = message.receipts.map(receipt => names(receipt.character_id)).filter(Boolean);
      const label = [details[message.kind], message.recipient ? names(message.recipient) : 'Coletiva',
        message.pinned ? 'Fixada' : '', formatDate.format(new Date(message.created_at))].filter(Boolean).join(' · ');
      header.append(make('strong', label));
      const pin = make('button', message.pinned ? 'Desfixar' : 'Fixar');
      pin.type = 'button';
      pin.disabled = busy;
      pin.dataset.pin = message.id;
      pin.addEventListener('click', () => togglePin(message));
      header.append(pin);
      item.append(header, make('p', message.body, 'watch-message-body'));
      if (recipients.length) {
        const receipts = make('ul', undefined, 'watch-message-receipts');
        receipts.setAttribute('aria-label', 'Confirmações de leitura');
        for (const receipt of message.receipts) {
          const label = receipt.read_at ? 'Leitura confirmada' : 'Aguardando leitura';
          receipts.append(make('li', names(receipt.character_id) + ' · ' + label));
        }
        item.append(receipts);
      }
      nodes.push(item);
    }
    list.replaceChildren(...nodes);
    empty.hidden = nodes.length > 0;
    empty.textContent = 'Nenhuma mensagem enviada.';
    if (previous) [...list.querySelectorAll('button')].find(button => button.dataset.pin === previous)?.focus({ preventScroll: true });
  }

  function setBusy(next) {
    busy = next;
    target.disabled = type.disabled = text.readOnly = busy;
    for (const button of list.querySelectorAll('button')) button.disabled = busy;
    audience();
    updatePager();
  }

  function updatePager() {
    const active = document.activeElement;
    pager.hidden = page === 1 && !hasMore;
    newer.disabled = page === 1 || busy;
    older.disabled = !hasMore || busy;
    if ((active === newer || active === older) && (active.disabled || pager.hidden)) {
      const available = pager.hidden || busy ? title : newer.disabled ? older : newer;
      available.focus({ preventScroll: true });
    }
  }

  function showConnection(message) {
    if (connection.textContent !== message) connection.textContent = message;
  }

  function unavailable() {
    if (!loaded) empty.textContent = 'Não foi possível consultar o histórico.';
    showConnection(loaded ? 'Sem conexão com as Comunicações. Últimas mensagens disponíveis.'
      : 'Comunicações indisponíveis no momento.');
  }

  async function history(requestedPage) {
    if (paged) {
      try {
        return await request('historyPage', { p_page: requestedPage, p_known: requestedPage === page ? tag : null });
      } catch (error) {
        if (error.code !== 'PGRST202') throw error;
        paged = false;
      }
    }
    const [recipients, all] = await Promise.all([request('audience', {}), request('history', {})]);
    const offset = (requestedPage - 1) * PAGE_SIZE;
    return { audience: recipients, messages: all.slice(offset, offset + PAGE_SIZE), has_more: all.length > offset + PAGE_SIZE };
  }

  async function load() {
    if (!dialog.open || document.hidden || fetching || busy) return;
    if (!navigator.onLine) {
      unavailable();
      return;
    }
    const generation = sequence;
    const epoch = networkEpoch;
    const requestedPage = desiredPage;
    fetching = true;
    try {
      const result = await history(requestedPage);
      if (sequence !== generation || epoch !== networkEpoch || !dialog.open) return;
      if (requestedPage !== desiredPage) return;
      if (!result.unchanged) {
        if (requestedPage > 1 && !result.messages.length) {
          desiredPage = requestedPage - 1;
          return;
        }
        configureRecipients(result.audience.map(row => row.character_id).filter(id => roster.has(id)));
        if (!loaded || JSON.stringify(result.messages) !== JSON.stringify(delivered)) {
          delivered = result.messages;
          render();
        }
        page = requestedPage;
        tag = result.tag ?? null;
        hasMore = result.has_more;
      }
      loaded = true;
      showConnection('');
    } catch {
      if (sequence === generation && epoch === networkEpoch && dialog.open && requestedPage === desiredPage) {
        unavailable();
        if (desiredPage !== page) desiredPage = page;
        return;
      }
    } finally {
      if (sequence === generation) {
        fetching = false;
        updatePager();
        if ((epoch !== networkEpoch || requestedPage !== desiredPage) && navigator.onLine) void load();
      }
    }
  }

  async function togglePin(message) {
    if (busy) return;
    const generation = ++sequence;
    fetching = false;
    setBusy(true);
    let updated = false;
    try {
      const result = await request('pin', { p_id: message.id, p_pinned: !message.pinned });
      if (generation !== sequence) return;
      status.textContent = result.pinned ? 'Mensagem fixada.' : 'Mensagem desfixada.';
      updated = true;
    } catch {
      if (generation === sequence) status.textContent = 'Não foi possível atualizar a fixação.';
    } finally {
      if (generation === sequence) {
        setBusy(false);
        if (updated) await load();
        [...list.querySelectorAll('button')].find(button => button.dataset.pin === message.id)?.focus({ preventScroll: true });
      }
    }
  }

  target.addEventListener('change', () => {
    confirm.checked = false;
    audience();
  });
  confirm.addEventListener('change', audience);
  text.addEventListener('input', () => text.setCustomValidity(''));

  compose.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || send.disabled || !target.value || !dialog.open) return;
    const message = text.value.trim();
    if (!message) {
      text.setCustomValidity('Escreva uma mensagem.');
      text.reportValidity();
      return;
    }
    const group = target.value === 'everyone';
    const payload = {
      p_kind: type.value === 'reminder' ? 'reminder' : group ? 'general' : 'individual',
      p_body: message,
      p_recipient: group ? null : target.value,
    };
    const fingerprint = JSON.stringify(payload);
    if (pending?.fingerprint !== fingerprint || pending.audienceRejected) {
      pending = { fingerprint, id: crypto.randomUUID(), expected: group ? [...allowed] : null };
    }
    const generation = ++sequence;
    fetching = false;
    setBusy(true);
    status.textContent = 'Enviando…';
    let sent = false;
    try {
      await request('send', {
        ...payload, p_id: pending.id, p_expected_audience: pending.expected,
      });
      if (generation !== sequence) return;
      pending = undefined;
      sent = true;
      compose.reset();
      target.value = allowed.includes(selected()) ? selected() : '';
      status.textContent = 'Mensagem enviada.';
      text.focus({ preventScroll: true });
    } catch (error) {
      if (generation === sequence) {
        if (error.code === 'COMMS_AUDIENCE_CHANGED') {
          pending.audienceRejected = true;
          confirm.checked = false;
          status.textContent = 'A lista de destinatários mudou. Confira e confirme novamente.';
        } else if (error.code === 'COMMS_RECIPIENT_UNAVAILABLE') {
          status.textContent = 'O destinatário não está disponível. Escolha outro personagem.';
        } else {
          status.textContent = 'Envio não confirmado. Confira as mensagens enviadas ou tente novamente.';
        }
      }
    } finally {
      if (generation === sequence) {
        setBusy(false);
        if (sent) desiredPage = 1;
        void load();
      }
    }
  });

  opener.hidden = false;
  newer.addEventListener('click', () => { desiredPage = page - 1; void load(); });
  older.addEventListener('click', () => { desiredPage = page + 1; void load(); });
  opener.addEventListener('click', () => {
    if (allowed.includes(selected())) target.value = selected();
    else target.value = '';
    confirm.checked = false;
    if (!pending) status.textContent = '';
    audience();
    dialog.showModal();
    title.focus();
    load();
    timer = setInterval(() => load(), POLL_MS);
  });
  dialog.addEventListener('close', () => {
    clearInterval(timer);
    if (!busy) {
      sequence++;
      fetching = false;
    }
  });
  window.addEventListener('online', () => load());
  window.addEventListener('focus', () => load());
  window.addEventListener('offline', () => {
    networkEpoch++;
    if (dialog.open) unavailable();
  });
  document.addEventListener('visibilitychange', () => load());
  return {
    clear() {
      sequence++;
      fetching = busy = false;
      loaded = false;
      pending = undefined;
      delivered = [];
      page = desiredPage = 1;
      tag = null;
      hasMore = false;
      allowed = [];
      compose.reset();
      text.value = '';
      target.replaceChildren();
      status.textContent = '';
      showConnection('');
      empty.hidden = false;
      empty.textContent = 'Carregando mensagens…';
      list.replaceChildren();
      clearInterval(timer);
      if (dialog.open) dialog.close();
      setBusy(false);
    },
  };
}
