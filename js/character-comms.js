const pollMilliseconds = 30000;
const pageSize = 20;
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const kinds = new Set(['general', 'individual', 'reminder']);

function accessLost(error) {
  return error.code === 'ACCESS_DENIED' || error.code === 'SESSION_EXPIRED' ||
    error.status === 401 || error.status === 403;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function messageRows(rows) {
  if (!Array.isArray(rows)) throw new TypeError('Resposta de mensagens inválida.');
  const result = new Map();
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !kinds.has(row.kind) || typeof row.body !== 'string' ||
        typeof row.pinned !== 'boolean' || !Number.isFinite(Date.parse(row.created_at)) ||
        (row.recipient !== null && typeof row.recipient !== 'string') ||
        (row.read_at !== null && !Number.isFinite(Date.parse(row.read_at)))) {
      throw new TypeError('Resposta de mensagens inválida.');
    }
    result.set(row.id, row);
  }
  return result;
}

function inboxPage(response, page) {
  if (Array.isArray(response)) {
    const offset = Math.max(0, page - 1) * pageSize;
    const all = [...messageRows(response).values()];
    const unread = all.filter(row => row.read_at === null);
    return {
      messages: page ? all.slice(offset, offset + pageSize) : [],
      has_more: page > 0 && all.length > offset + pageSize,
      unread: unread.length,
      newest_unread: unread.reduce((latest, row) => Date.parse(row.created_at) > (Date.parse(latest) || 0) ? row.created_at : latest, null),
    };
  }
  if (response?.unchanged === true) return response;
  if (response?.page !== page || !Number.isInteger(response.unread) || response.unread < 0 ||
      typeof response.has_more !== 'boolean' || typeof response.tag !== 'string' ||
      (response.newest_unread !== null && !Number.isFinite(Date.parse(response.newest_unread)))) {
    throw new TypeError('Resposta de mensagens inválida.');
  }
  return response;
}

export function mountCharacterComms(cloud) {
  const mast = document.querySelector('.mast-inner, .masthead');
  if (!mast || mast.querySelector('.inbox-trigger')) return;
  const style = element('link');
  style.rel = 'stylesheet';
  style.href = new URL('../css/comms.css', import.meta.url).href;
  document.head.append(style);

  const trigger = element('button', 'inbox-trigger');
  trigger.type = 'button';
  trigger.hidden = true;
  trigger.dataset.testid = 'inbox-trigger';
  trigger.setAttribute('aria-label', 'Mensagens');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-describedby', 'inbox-count-description');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const outline = document.createElementNS(icon.namespaceURI, 'path');
  outline.setAttribute('d', 'M3.5 6.75h17v10.5h-17zM3.75 7l8.25 5.75L20.25 7');
  icon.append(outline);
  const count = element('span', 'inbox-count');
  count.setAttribute('aria-hidden', 'true');
  count.hidden = true;
  const countDescription = element('span', 'inbox-sr-only');
  countDescription.id = 'inbox-count-description';
  trigger.append(icon, element('span', 'inbox-label', 'Mensagens'), count);
  mast.append(trigger, countDescription);

  const toast = element('p', 'inbox-toast');
  toast.setAttribute('role', 'status');
  const dialog = element('dialog', 'inbox-dialog');
  dialog.setAttribute('aria-labelledby', 'inbox-title');
  const header = element('header', 'inbox-header');
  const title = element('h2', '', 'Mensagens');
  title.id = 'inbox-title';
  const close = element('button', 'inbox-close', 'Fechar');
  close.type = 'button';
  header.append(title, close);
  const status = element('p', 'inbox-status');
  status.setAttribute('role', 'status');
  const list = element('ul', 'inbox-list');
  const pager = element('div', 'inbox-pager');
  const newer = element('button', '', 'Mais recentes');
  const older = element('button', '', 'Mais antigas');
  newer.type = older.type = 'button';
  pager.hidden = true;
  pager.append(newer, older);
  dialog.append(header, status, list, pager);
  document.body.append(toast, dialog);

  let scope;
  let alive = true;
  let pending = false;
  let readPending = new Set();
  let loaded = false;
  let summaryLoaded = false;
  let stale = false;
  let networkEpoch = 0;
  let receiptEpoch = 0;
  let readFailed = false;
  let rows = new Map();
  let unread = 0;
  let newestUnread = null;
  let displayedPage = 1;
  let requestedPage = 1;
  let pageTag = null;
  let summaryTag = null;
  let hasMore = false;
  let toastTimer;

  function closeDialog() {
    if (dialog.open) dialog.close();
  }

  function clear() {
    scope?.controller.abort();
    scope = null;
    pending = false;
    readPending = new Set();
    loaded = summaryLoaded = false;
    stale = false;
    readFailed = false;
    rows = new Map();
    unread = 0;
    newestUnread = pageTag = summaryTag = null;
    displayedPage = requestedPage = 1;
    hasMore = false;
    updatePager();
    clearTimeout(toastTimer);
    toast.textContent = '';
    trigger.hidden = true;
    count.hidden = true;
    count.textContent = '';
    countDescription.textContent = '';
    list.replaceChildren();
    status.textContent = '';
    closeDialog();
  }

  function sessionCurrent(operation) {
    return scope === operation && alive && cloud.authenticated && cloud.accountId === operation.account;
  }

  function notify() {
    toast.textContent = 'Nova mensagem da mestra.';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.textContent = ''; }, 4200);
  }

  function renderStatus() {
    const badge = unread > 99 ? '99+' : String(unread);
    const description = unread === 1 ? '1 mensagem não lida.' : unread + ' mensagens não lidas.';
    if (count.hidden !== (unread === 0)) count.hidden = unread === 0;
    if (count.textContent !== badge) count.textContent = badge;
    if (countDescription.textContent !== description) countDescription.textContent = description;
    let message = description;
    if (stale) message = loaded ? 'Sem conexão com as mensagens. Últimas mensagens disponíveis.'
      : 'Sem conexão com as mensagens. Tente novamente quando a rede voltar.';
    else if (readFailed) message = 'Não foi possível confirmar a leitura. Tente novamente.';
    else if (!loaded) message = 'Consultando mensagens…';
    else if (!rows.size) message = 'Nenhuma mensagem recebida.';
    if (status.textContent !== message) status.textContent = message;
  }

  function updatePager() {
    const active = document.activeElement;
    pager.hidden = displayedPage === 1 && !hasMore;
    newer.disabled = displayedPage === 1 || stale;
    older.disabled = !hasMore || stale;
    if ((active === newer || active === older) && (active.disabled || pager.hidden)) {
      const available = pager.hidden || stale ? close : newer.disabled ? older : newer;
      available.focus({ preventScroll: true });
    }
  }

  function renderMessages() {
    renderStatus();
    updatePager();
    if (!dialog.open) return;
    const expanded = new Set(Array.from(list.querySelectorAll('details[open]'), item => item.dataset.messageId));
    const active = document.activeElement;
    const activeId = list.contains(active) ? active.closest('details')?.dataset.messageId : undefined;
    const activeRole = active?.tagName;
    let replacement;
    const sorted = Array.from(rows.values()).sort((a, b) =>
      Number(b.pinned) - Number(a.pinned) || Date.parse(b.created_at) - Date.parse(a.created_at));
    list.replaceChildren(...sorted.map(row => {
      const item = element('li', 'inbox-entry');
      const details = element('details', '');
      details.dataset.messageId = row.id;
      details.open = expanded.has(row.id);
      const summary = element('summary', 'inbox-summary');
      const recipient = row.recipient === null ? 'Coletiva' : 'Privada';
      const kind = row.kind === 'reminder' ? 'Lembrete' : 'Mensagem';
      const heading = element('strong', '', kind + ' · ' + recipient);
      const badges = element('span', 'inbox-badges');
      if (row.pinned) badges.append(element('span', 'inbox-pin', 'Fixada'));
      if (row.read_at === null) badges.append(element('span', 'inbox-new', 'Não lida'));
      const when = element('time', 'inbox-time', dateFormat.format(new Date(row.created_at)));
      when.dateTime = row.created_at;
      summary.append(heading, badges, when);
      details.append(summary, element('p', 'inbox-body', row.body));
      if (activeId === row.id) replacement = summary;
      if (row.read_at === null) {
        const confirm = element('button', 'inbox-confirm', 'Confirmar leitura');
        confirm.type = 'button';
        confirm.disabled = stale || readPending.has(row.id);
        confirm.addEventListener('click', () => acknowledge(row.id));
        details.append(confirm);
        if (activeId === row.id && activeRole === 'BUTTON' && !confirm.disabled) replacement = confirm;
      } else {
        const confirmed = element('p', 'inbox-read', 'Leitura confirmada');
        details.append(confirmed);
      }
      item.append(details);
      return item;
    }));
    if (activeId) (replacement ?? close).focus({ preventScroll: true });
  }

  async function pull() {
    if (!scope || !sessionCurrent(scope) || document.hidden || pending) return;
    if (!navigator.onLine) {
      stale = true;
      renderMessages();
      return;
    }
    pending = true;
    const operation = scope;
    const epoch = networkEpoch;
    const receipt = receiptEpoch;
    const page = dialog.open ? requestedPage : 0;
    const currentTag = page === 0 ? summaryTag : page === displayedPage ? pageTag : null;
    try {
      const result = inboxPage(await cloud.messages(operation.account, operation.controller.signal, {
        number: page, tag: currentTag,
      }), page);
      if (!sessionCurrent(operation) || epoch !== networkEpoch || receipt !== receiptEpoch) return;
      if (page !== (dialog.open ? requestedPage : 0)) return;
      let changed = stale;
      if (!result.unchanged) {
        if (summaryLoaded && (result.unread > unread || (result.unread &&
            Date.parse(result.newest_unread) > (Date.parse(newestUnread) || 0)))) notify();
        unread = result.unread;
        newestUnread = result.newest_unread;
        summaryLoaded = true;
        if (page === 0) summaryTag = result.tag ?? null;
        else {
          const next = messageRows(result.messages);
          if (page > 1 && !next.size) {
            requestedPage = page - 1;
            return;
          }
          changed ||= !loaded || page !== displayedPage || next.size !== rows.size ||
            [...next.values()].some(row => !rows.has(row.id) || row.pinned !== rows.get(row.id).pinned ||
              row.read_at !== rows.get(row.id).read_at);
          displayedPage = page;
          pageTag = result.tag ?? null;
          hasMore = result.has_more;
          rows = next;
          loaded = true;
        }
      }
      stale = false;
      if (changed) renderMessages();
      else renderStatus();
    } catch (error) {
      if (!sessionCurrent(operation) || epoch !== networkEpoch || receipt !== receiptEpoch) return;
      if (accessLost(error)) {
        clear();
        return;
      }
      if (page !== (dialog.open ? requestedPage : 0)) return;
      stale = true;
      requestedPage = displayedPage;
      renderMessages();
    } finally {
      if (scope === operation) {
        pending = false;
        updatePager();
        if (navigator.onLine && (epoch !== networkEpoch || receipt !== receiptEpoch ||
            (!stale && page !== (dialog.open ? requestedPage : 0)))) void pull();
      }
    }
  }

  async function acknowledge(id) {
    if (!scope || !sessionCurrent(scope) || readPending.has(id) || rows.get(id)?.read_at !== null) return;
    const operation = scope;
    readPending.add(id);
    readFailed = false;
    renderMessages();
    try {
      const result = await cloud.confirmMessage(id, operation.account, operation.controller.signal);
      if (!sessionCurrent(operation)) return;
      if (result?.id !== id || !Number.isFinite(Date.parse(result.read_at))) throw new TypeError('Resposta de leitura inválida.');
      receiptEpoch++;
      pageTag = summaryTag = null;
      const row = rows.get(id);
      if (row?.read_at === null) {
        rows.set(id, { ...row, read_at: result.read_at });
        unread = Math.max(0, unread - 1);
      }
      void pull();
    } catch (error) {
      if (!sessionCurrent(operation)) return;
      if (accessLost(error)) {
        clear();
        return;
      }
      readFailed = true;
    } finally {
      if (scope === operation) {
        readPending.delete(id);
        renderMessages();
      }
    }
  }

  function followSession() {
    clear();
    if (!alive || !cloud.authenticated || !cloud.accountId) return;
    scope = { account: cloud.accountId, controller: new AbortController() };
    trigger.hidden = false;
    renderStatus();
    pull();
  }

  function changePage(step) {
    requestedPage = displayedPage + step;
    void pull();
  }

  newer.addEventListener('click', () => changePage(-1));
  older.addEventListener('click', () => changePage(1));
  trigger.addEventListener('click', () => {
    if (!scope || !sessionCurrent(scope) || dialog.open) return;
    dialog.showModal();
    close.focus();
    renderMessages();
    pull();
  });
  close.addEventListener('click', closeDialog);
  dialog.addEventListener('close', () => {
    list.replaceChildren();
    void pull();
    if (!trigger.hidden && document.activeElement === document.body) trigger.focus();
  });
  cloud.onSessionChange(followSession);
  window.addEventListener('online', pull);
  window.addEventListener('focus', pull);
  window.addEventListener('offline', () => {
    networkEpoch++;
    if (!scope) return;
    stale = true;
    renderMessages();
  });
  document.addEventListener('visibilitychange', pull);
  window.addEventListener('pagehide', () => {
    alive = false;
    clear();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    alive = true;
    followSession();
  });
  setInterval(pull, pollMilliseconds);
  followSession();
}
