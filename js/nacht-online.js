import { openCharacterSheet } from './character-sheet-online.js';
import { mountNacht } from './nacht-page.js';
import { normalizeNacht, validateNacht } from './nacht-rules.js';
import { nachtCloudConfig } from './nacht-cloud-config.js';

await openCharacterSheet({
  id: 'nacht', normalize: normalizeNacht, validate: validateNacht, mount: mountNacht, cloudConfig: nachtCloudConfig,
  entry: 'js/nacht-offline.js',
  stylesheets: ['css/themes.css', 'css/character-symbol.css', 'css/nacht.css'],
  sources: ['js/nacht-offline.js', 'js/nacht-page.js', 'js/nacht-rules.js', 'js/nacht-class.js',
    'js/nacht-texts.js', 'js/eblis-dom.js', 'js/eblis-mobile.js', 'js/eblis-rules.js', 'js/nyara-archive.js',
    'js/nyara-rules.js', 'js/sheet-format.js', 'js/sheet-inventory.js', 'js/character-sheet-offline.js',
    'data/characters.js'],
  assetPaths: { '../assets/fonts/cinzel-latin.woff2': ['assets/fonts/cinzel-latin.woff2', 'font/woff2'] },
});
