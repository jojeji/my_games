// Flunkerbecher: Einstieg.
import { registerServiceWorker } from '../../engine/pwa.js';
import { createWakeLock } from '../../engine/party/audio.js';
import { createStore } from './store.js';
import { createFeel } from './feel.js';
import { mountApp } from './ui.js';

const store = createStore();
const wake = createWakeLock();
window.flunkerbecher = mountApp({ root: document.getElementById('app'), store, feel: createFeel, wake });
registerServiceWorker('../../sw.js');
