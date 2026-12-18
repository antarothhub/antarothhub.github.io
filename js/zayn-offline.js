import { openOfflineCharacterSheet } from './character-sheet-offline.js';
import { mountZayn } from './zayn-page.js';
import { normalizeZayn } from './zayn-rules.js';

await openOfflineCharacterSheet('zayn', normalizeZayn, mountZayn);
