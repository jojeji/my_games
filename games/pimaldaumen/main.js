// Pi mal Daumen: Einstieg.
import { registerServiceWorker } from '../../engine/pwa.js';
import { createFeedback, createWakeLock } from '../../engine/party/audio.js';
import { createStore } from './store.js';
import { mountApp } from './ui.js';

const store = createStore();
const feedback = createFeedback(() => store.prefs());
const wake = createWakeLock();
window.pimaldaumen = mountApp({ root: document.getElementById('app'), store, feedback, wake });
registerServiceWorker('../../sw.js');
