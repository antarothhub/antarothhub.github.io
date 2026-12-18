import { openCharacterSheet } from './character-sheet-online.js';
import { mountZayn } from './zayn-page.js';
import { normalizeZayn, validateZayn } from './zayn-rules.js';
import { zaynCloudConfig } from './zayn-cloud-config.js';

await openCharacterSheet({
  id: 'zayn', normalize: normalizeZayn, validate: validateZayn, mount: mountZayn, cloudConfig: zaynCloudConfig,
  entry: 'js/zayn-offline.js',
  stylesheets: ['css/zayn.css'],
  sources: ['js/zayn-offline.js', 'js/zayn-page.js', 'js/zayn-rules.js', 'js/zayn-cards.js',
    'js/zayn-catalog.js', 'js/zayn-engraving.js', 'js/zayn-card-art.js', 'js/eblis-dom.js', 'js/eblis-mobile.js',
    'js/eblis-rules.js', 'js/nyara-archive.js', 'js/nyara-rules.js', 'js/sheet-format.js',
    'js/sheet-inventory.js', 'js/character-sheet-offline.js', 'data/characters.js'],
  assetPaths: { '../assets/fonts/cinzel-latin.woff2': ['assets/fonts/cinzel-latin.woff2', 'font/woff2'] },
});
