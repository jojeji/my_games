// Hinter der Kimm: Einstieg. Spielstand -> Logik -> Oberfläche. Es läuft nichts, solange das Spiel zu ist.
import { createSaveStore } from '../../engine/save.js';
import { registerServiceWorker } from '../../engine/pwa.js';
import { newSeed } from '../../engine/kit/rng.js';
import { createGame, SAVE_VERSION } from './logic.js';
import { mount } from './ui.js';

// Eigene Kennung: Spielstände der ersten Fassung ('kimm') passen nicht zu den neuen Regeln und bleiben unangetastet.
const store = createSaveStore({ id: 'kimm2', version: SAVE_VERSION });
const game = store.load()?.data || createGame(newSeed(), { sky: 'klar' });
window.__kimm = mount({ root: document.getElementById('app'), game, store }); // Browser-Tests
try { registerServiceWorker('../../sw.js'); } catch { /* in der Vorschau gesperrt */ }
