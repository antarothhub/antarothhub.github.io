import { openOfflineCharacterSheet } from './character-sheet-offline.js';
import { mountNacht } from './nacht-page.js';
import { normalizeNacht } from './nacht-rules.js';

await openOfflineCharacterSheet('nacht', normalizeNacht, mountNacht);
