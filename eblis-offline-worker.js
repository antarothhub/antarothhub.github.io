// Somente arquivos públicos desta versão. A fila e os dados privados ficam no IndexedDB.
const root = self.registration.scope;
const prefix = 'antaroth-eblis:' + root;
// O gerador de publicação insere o manifesto após configurar o modo.
const manifest = null;
const cacheName = prefix + (manifest ? ':' + manifest.id : '') + ':18';
const paths = [
  '', 'index.html', 'fichas/eblis.html',
  'css/eblis.css', 'css/themes.css', 'css/character-symbol.css', 'css/hub.css',
  'assets/fonts/cormorant-garamond-latin.woff2', 'assets/fonts/OFL-Cormorant-Garamond.txt',
  'assets/art/fibra.webp', 'assets/art/diagrama.webp', 'assets/art/torres.webp',
  'assets/fonts/cinzel-latin.woff2', 'data/characters.js',
  'js/characters.js', 'js/hub.js', 'js/settings.js', 'js/wheel.js', 'js/wheel-art.js',
  'js/eblis-online.js', 'js/eblis-offline.js', 'js/eblis-page.js', 'js/eblis-export.js',
  'js/eblis-cloud-config.js', 'js/eblis-cloud-api.js', 'js/eblis-sync.js',
  'js/eblis-sync-session.js', 'js/eblis-sync-store.js', 'js/eblis-dom.js', 'js/eblis-import.js',
  'js/eblis-rules.js', 'js/eblis-combat.js', 'js/eblis-liturgy.js', 'js/eblis-records.js',
  'fichas/nyara.html', 'css/nyara.css', 'js/nyara-online.js', 'js/nyara-offline.js',
  'js/nyara-page.js', 'js/nyara-archive.js', 'js/nyara-rules.js', 'js/nyara-cloud-config.js',
  'fichas/lexoh.html', 'css/lexoh.css', 'js/lexoh-page.js', 'js/lexoh-online.js', 'js/lexoh-offline.js',
  'js/lexoh-rules.js', 'js/lexoh-import.js', 'js/lexoh-cloud-config.js',
  'fichas/luccis.html', 'css/luccis.css', 'assets/art/luccis-astrum.webp',
  'js/luccis-page.js', 'js/luccis-online.js', 'js/luccis-offline.js',
  'js/luccis-rules.js', 'js/luccis-abilities.js', 'js/luccis-cloud-config.js',
  'fichas/becky.html', 'css/becky.css', 'assets/art/becky-vigilia.webp',
  'js/becky-page.js', 'js/becky-online.js', 'js/becky-offline.js', 'js/becky-rules.js', 'js/becky-cloud-config.js',
  'fichas/nacht.html', 'css/nacht.css', 'js/nacht-page.js', 'js/nacht-online.js', 'js/nacht-offline.js',
  'js/nacht-rules.js', 'js/nacht-class.js', 'js/nacht-texts.js', 'js/nacht-cloud-config.js',
    'fichas/zayn.html', 'css/zayn.css', 'js/zayn-page.js',
    'js/zayn-online.js', 'js/zayn-offline.js', 'js/zayn-rules.js',
    'js/zayn-cards.js', 'js/zayn-catalog.js', 'js/zayn-engraving.js',
    'js/zayn-card-art.js', 'js/zayn-cloud-config.js',
  'js/character-comms.js', 'css/comms.css',
  'js/sheet-inventory.js',
  'js/character-sheet-online.js', 'js/character-sheet-offline.js', 'js/offline-readiness.js',
  'js/eblis-mobile.js', 'js/sheet-local-session.js', 'js/sheets.js', 'js/sheet-format.js', 'js/sheet-autosave.js', 'js/storage.js',
];
const generation = manifest ? Object.entries(manifest.hashes) : paths.map(path => [path, undefined]);
const assets = new Map(generation.map(([path, hash]) => [new URL(path, root).href, hash]));

async function matches(response, expected) {
  if (!response?.ok || response.redirected) return false;
  if (!manifest) return true;
  const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('') === expected;
}

async function installGeneration() {
  const cache = await caches.open(cacheName);
  try {
    await cache.addAll([...assets.keys()].map(url => new Request(url, { cache: 'reload', credentials: 'omit' })));
    if (manifest) {
      const checks = await Promise.all([...assets].map(async ([url, expected]) => matches(await cache.match(url), expected)));
      if (!checks.every(Boolean)) throw new Error('A publicação offline está incompleta.');
    }
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

self.addEventListener('install', event => event.waitUntil(installGeneration()));

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix + ':') && key !== cacheName)
      .map(key => caches.delete(key)))),
    self.clients.claim(),
  ]));
});

async function serve(request, url) {
  const cached = await caches.match(url, { cacheName }).catch(() => undefined);
  // Em pacotes publicados, uma aba lê uma única geração até fechar.
  if (manifest && cached) return cached;
  try {
    const response = await fetch(request);
    if (!manifest ? response.ok : await matches(response.clone(), assets.get(url))) return response;
    return cached ?? (manifest ? Response.error() : response);
  } catch {
    return cached ?? Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (request.method !== 'GET' || !assets.has(url.href) ||
      request.headers.has('Authorization') || request.headers.has('Range')) return;
  event.respondWith(serve(request, url.href));
});
