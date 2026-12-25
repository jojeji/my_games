// Hinter der Kimm: Einstieg. Spielstand -> Logik -> Oberfläche. Es läuft nichts, solange das Spiel zu ist.
import { createSaveStore } from '../../engine/save.js';
import { registerServiceWorker } from '../../engine/pwa.js';
import { newSeed } from '../../engine/kit/rng.js';
import { createGame, adopt, SAVE_VERSION } from './logic.js';
import { mount } from './ui.js';

const store = createSaveStore({ id: 'kimm', version: SAVE_VERSION });
const game = adopt(store.load()?.data || createGame(newSeed()));
window.__kimm = mount({ root: document.getElementById('app'), game, store }); // Browser-Tests
try { registerServiceWorker('../../sw.js'); } catch { /* in der Vorschau gesperrt */ }
