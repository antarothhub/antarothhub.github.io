export async function prepareOffline(root) {
  const workers = navigator.serviceWorker;
  if (!workers) return;
  const anchor = document.querySelector('#save-status');
  if (!anchor) return;
  const status = document.createElement('p');
  status.id = 'offline-cache-status';
  status.className = anchor.className;
  status.setAttribute('role', 'status');
  anchor.after(status);
  // Uma identidade de cache mais nova só assume após o fechamento das abas.
  const show = (state, message) => {
    status.dataset.state = state;
    status.textContent = message;
  };
  show('preparing', 'Preparando a abertura offline.');
  try {
    const registration = await workers.register(new URL('eblis-offline-worker.js', root), { updateViaCache: 'none' });
    const refresh = () => {
      if (registration.waiting) {
        show('waiting', 'Atualização offline pronta. Salve suas alterações e feche as abas do Hub para usar a nova versão.');
      } else if (workers.controller) {
        show('ready', 'Abertura offline pronta neste navegador.');
      }
    };
    const watch = worker => {
      if (!worker) return;
      if (workers.controller) show('updating', 'Preparando atualização offline. A versão atual continua disponível.');
      worker.addEventListener('statechange', () => {
        if (worker.state === 'redundant' && worker !== registration.active && !registration.waiting) {
          show('error', workers.controller
            ? 'Atualização offline incompleta. A versão anterior continua disponível.'
            : 'A abertura offline não pôde ser preparada. Tente novamente com conexão.');
        } else {
          refresh();
        }
      });
    };
    registration.addEventListener('updatefound', () => watch(registration.installing));
    workers.addEventListener('controllerchange', refresh);
    refresh();
    watch(registration.installing);
  } catch {
    show('error', 'A abertura offline não pôde ser preparada. Tente novamente com conexão.');
  }
}
