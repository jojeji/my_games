// Flunkerbecher: Zeichnungen (Würfel, Becher) als SVG.
import { h } from '../../engine/ui/dom.js';

const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
const NAMES = ['', 'Einsen', 'Zweien', 'Dreien', 'Vieren', 'Fünfen', 'Sechsen'];
const ONE = ['', 'Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs'];
/** Name einer Augenzahl; mit Joker-Regel heißt die Eins „Joker“. */
export const faceName = (f, n = 2, joker = false) => (joker && f === 1 ? 'Joker' : n === 1 ? ONE[f] : NAMES[f]);

const dieSvg = (v) => `<svg viewBox="0 0 100 100" aria-hidden="true"><rect class="face" x="3" y="3" width="94" height="94" rx="20"/>${(PIPS[v] || []).map(([x, y]) => `<circle class="pip" cx="${x}" cy="${y}" r="${v === 1 ? 14 : 9.5}"/>`).join('')}</svg>`;
export function die(v, cls = '') {
  return h('span', { class: `die v${v} ${cls}`, role: 'img', 'aria-label': ONE[v] || 'verdeckt', innerHTML: dieSvg(v) });
}
export function setDie(el, v) {
  el.className = el.className.replace(/\bv\d\b/, 'v' + v);
  el.setAttribute('aria-label', ONE[v]);
  el.innerHTML = dieSvg(v);
}

/** Umgestülpter Becher aus Leder mit zwei Nähten. */
export const cupSvg = `<svg viewBox="0 0 240 230" aria-hidden="true"><defs><linearGradient id="fb-cup" x1="0" x2="1"><stop offset="0" stop-color="#6d3515"/><stop offset=".3" stop-color="#b9652d"/><stop offset=".55" stop-color="#9c4f20"/><stop offset="1" stop-color="#552710"/></linearGradient></defs>
<path d="M58 22 Q120 4 182 22 L216 200 Q120 228 24 200 Z" fill="url(#fb-cup)"/><ellipse cx="120" cy="21" rx="62" ry="13" fill="#c97a42"/>
<path d="M51 60 Q120 78 189 60" fill="none" stroke="#f0c48a" stroke-width="3" stroke-dasharray="9 7" stroke-linecap="round"/>
<path d="M27 184 Q120 212 213 184 L216 200 Q120 228 24 200 Z" fill="#451f0c"/><path d="M31 168 Q120 195 209 168" fill="none" stroke="#f0c48a" stroke-width="3" stroke-dasharray="9 7" stroke-linecap="round"/>
<path d="M88 128 q32 -30 64 0 q-32 30 -64 0z" fill="#f0c48a"/><circle cx="120" cy="128" r="11" fill="#451f0c"/></svg>`;
