import { openCharacterSheet } from './character-sheet-online.js';
import { mountBecky } from './becky-page.js';
import { normalizeBecky, validateBecky } from './becky-rules.js';
import { beckyCloudConfig } from './becky-cloud-config.js';

await openCharacterSheet({
  id: 'becky', normalize: normalizeBecky, validate: validateBecky, mount: mountBecky, cloudConfig: beckyCloudConfig,
  entry: 'js/becky-offline.js',
  sources: ['js/becky-offline.js', 'js/becky-page.js', 'js/becky-rules.js', 'js/character-sheet-offline.js',
    'js/nyara-page.js', 'js/nyara-rules.js', 'js/nyara-archive.js', 'js/eblis-dom.js', 'js/eblis-mobile.js',
    'js/eblis-rules.js', 'js/sheet-format.js', 'js/sheet-inventory.js', 'data/characters.js'],
  stylesheets: ['css/themes.css', 'css/character-symbol.css', 'css/nyara.css', 'css/becky.css'],
  assetPaths: { '../assets/art/becky-vigilia.webp': ['assets/art/becky-vigilia.webp', 'image/webp'] },
});
