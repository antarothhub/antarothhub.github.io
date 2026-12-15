const sources = [
  'js/eblis-offline.js', 'js/eblis-page.js', 'js/eblis-dom.js', 'js/eblis-import.js',
  'js/eblis-rules.js', 'js/eblis-combat.js', 'js/eblis-liturgy.js', 'js/eblis-records.js',
  'js/eblis-mobile.js', 'js/sheet-format.js', 'js/sheet-inventory.js', 'data/characters.js',
];
const stylesheets = ['css/themes.css', 'css/character-symbol.css', 'css/eblis.css'];
const assets = {
  '../assets/fonts/cormorant-garamond-latin.woff2': ['assets/fonts/cormorant-garamond-latin.woff2', 'font/woff2'],
  '../assets/art/fibra.webp': ['assets/art/fibra.webp', 'image/webp'],
};

async function localFile(root, path, type = 'text') {
  const result = await fetch(new URL(path, root));
  if (!result.ok) throw new Error('Não foi possível incorporar um recurso da ficha. Tente exportar novamente.');
  return result[type]();
}

function base64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
  }
  return btoa(binary);
}

const dataURL = (bytes, type) => 'data:' + type + ';base64,' + base64(bytes);
const moduleName = path => 'antaroth-offline/' + path;

async function offlineModules(root, sources, entry) {
  const files = new Map(await Promise.all(sources.map(async path => [path, await localFile(root, path)])));
  if (!files.has(entry)) throw new Error('O pacote offline contém uma dependência desconhecida.');
  return Object.fromEntries(Array.from(files, ([path, source]) => {
    const rewritten = source.replace(/(\bfrom\s+)(['"])(\.[^'"]+)\2/g, (_, prefix, quote, specifier) => {
      const dependency = new URL(specifier, new URL(path, root));
      if (!dependency.href.startsWith(root.href)) throw new Error('Dependência offline fora do projeto.');
      const target = dependency.href.slice(root.href.length);
      if (!files.has(target)) throw new Error('O pacote offline contém uma dependência desconhecida.');
      return prefix + quote + moduleName(target) + quote;
    });
    return [moduleName(path), base64(new TextEncoder().encode(rewritten))];
  }));
}

async function openOfflineModules() {
  const { modules, entry } = JSON.parse(document.querySelector('#offline-modules').textContent);
  const urls = new Map();
  const decoder = new TextDecoder();

  function link(path) {
    if (urls.has(path)) return urls.get(path);
    const source = decoder.decode(Uint8Array.from(atob(modules[path]), char => char.charCodeAt(0)));
    const linked = source.replace(/(\bfrom\s+)(['"])(antaroth-offline\/[^'"]+)\2/g,
      (_, prefix, quote, target) => prefix + quote + link(target) + quote);
    const url = URL.createObjectURL(new Blob([linked], { type: 'text/javascript' }));
    urls.set(path, url);
    return url;
  }

  try {
    await import(link(entry));
  } finally {
    for (const url of urls.values()) URL.revokeObjectURL(url);
  }
}

export function buildOfflineHTML(root, snapshot, reducedMotion) {
  return buildCharacterOfflineHTML(root, snapshot, reducedMotion, {
    id: 'eblis', sources, stylesheets, entry: 'js/eblis-offline.js',
  });
}

export async function buildCharacterOfflineHTML(root, snapshot, reducedMotion, { id, sources, stylesheets, entry: entryPath, assetPaths }) {
  const [template, modules, styles, embeddedAssets, fontLicense] = await Promise.all([
    localFile(root, 'fichas/' + id + '.html'),
    offlineModules(root, sources, entryPath),
    Promise.all(stylesheets.map(path => localFile(root, path))),
    Promise.all(Object.entries({ ...assets, ...assetPaths }).map(async ([key, [path, mime]]) =>
      [key, dataURL(new Uint8Array(await localFile(root, path, 'arrayBuffer')), mime)])),
    localFile(root, 'assets/fonts/OFL-Cormorant-Garamond.txt'),
  ]);
  let css = styles.join('\n');
  for (const [key, uri] of embeddedAssets) css = css.replaceAll('url("' + key + '")', 'url("' + uri + '")');
  const document = new DOMParser().parseFromString(template, 'text/html');
  if (reducedMotion) document.documentElement.dataset.motion = 'reduced';
  const style = document.createElement('style');
  style.textContent = css;
  document.querySelectorAll('link[rel="stylesheet"]').forEach(link => link.remove());
  document.head.append(style);
  document.head.append(document.createComment('\n' + fontLicense.replaceAll('-->', '-- >') + '\n'));
  document.querySelector('[data-hub-link]')?.remove();
  document.querySelector('#' + id + '-sync')?.remove();
  document.querySelector('#' + id + '-access')?.remove();
  const script = document.querySelector('script[type="module"]');
  const archive = document.createElement('script');
  archive.id = 'offline-modules';
  archive.type = 'application/json';
  archive.textContent = JSON.stringify({ modules, entry: moduleName(entryPath) });
  script.before(archive);
  script.removeAttribute('src');
  script.textContent = 'await (' + openOfflineModules.toString() + ')();';
  const data = document.createElement('script');
  data.id = 'embedded-data';
  data.type = 'application/json';
  data.textContent = snapshot;
  document.body.append(data);
  const html = new Blob(['<!doctype html>\n' + document.documentElement.outerHTML], { type: 'text/html' });
  if (html.size > 4 * 1024 * 1024) {
    throw new Error('O HTML excede o limite de importação de 4 MiB. Exporte o backup em JSON.');
  }
  return html;
}
