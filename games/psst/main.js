// Psst! entry point.
import { registerServiceWorker } from '../../engine/pwa.js';
import { createStore } from './store.js';
import { createPackStore } from './packs.js';
import { createFeedback, createWakeLock } from '../../engine/party/audio.js';
import { mountPsst } from './ui.js';

const store = createStore();
const packs = createPackStore();
const feedback = createFeedback(() => store.settings());
const wake = createWakeLock();
const app = mountPsst({ root: document.getElementById('app'), store, packs, feedback, wake });
document.addEventListener('click', () => feedback.unlock(), true); // devices that only tap "Beitreten" must be able to play the fanfare later
registerServiceWorker('../../sw.js');
window.psst = app; // handy for debugging in the console
