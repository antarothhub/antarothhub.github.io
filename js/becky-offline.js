import { openOfflineCharacterSheet } from './character-sheet-offline.js';
import { mountBecky } from './becky-page.js';
import { normalizeBecky } from './becky-rules.js';

await openOfflineCharacterSheet('becky', normalizeBecky, mountBecky);
