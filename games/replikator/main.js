// Replikator entry point: logic -> runtime -> UI.
import { createReplikator } from './logic.js';
import { createRuntime } from '../../engine/core.js';
import { registerServiceWorker } from '../../engine/pwa.js';
import { mountReplikator } from './ui.js';

const g = createReplikator();
const runtime = createRuntime(g);
const offline = runtime.load();
runtime.start();
mountReplikator({ root: document.getElementById('app'), runtime, offline });
window.__replikator = { g, runtime }; // browser tests
registerServiceWorker('../../sw.js');
