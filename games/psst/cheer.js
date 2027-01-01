// Psst! feedback for the eyes: the cheering / the rain cloud at the Spielende and the "+1" / "−1" that pops up during a Zug.
// `zugFlash` is pure (Node tests); the rest builds DOM. All motion is finite (<= 5 s) and lives in style.css / mp.css.
import { h } from '../../engine/ui/dom.js';
import { confetti } from '../../engine/party/confetti.js';
import { formatPoints } from './logic.js';
import { JUBEL, TROST, TOMATE_MS } from './views.js';

/**
 * What changed in the running Zug between two views of a device: { kind:'plus'|'minus', text, label } or null.
 * Only for views of the same Zug, so a reload, a reconnect or the next Zug never shows an old point again.
 */
export function zugFlash(a, b) {
  if (!a || !b || a.kind !== 'game' || b.kind !== 'game' || !a.zug || !b.zug) return null;
  if (!['laeuft', 'pausiert'].includes(a.phase) || !['laeuft', 'pausiert'].includes(b.phase)) return null;
  if (a.turn.team !== b.turn.team || a.turn.round !== b.turn.round) return null;
  const x = a.zug;
  const y = b.zug;
  const ffa = b.form === 'ffa';
  const pts = y.points - x.points;
  if (y.buzzed > x.buzzed) return { kind: 'minus', text: pts < 0 ? formatPoints(pts) : '✕', label: pts < 0 ? (ffa ? `Tabuwort! Abzug für ${y.erklaerer}` : 'Tabuwort!') : 'Tabuwort! Kein Abzug' };
  if (y.guessed > x.guessed) {
    const who = ffa ? y.lastGuesser : null;
    return { kind: 'plus', text: formatPoints(y.guessed - x.guessed), label: !who ? 'Erraten!' : who === b.you.name ? 'Punkt für dich!' : `${who} hat’s erraten!` };
  }
  if (y.skipped > x.skipped && pts < 0) return { kind: 'minus', text: formatPoints(pts), label: ffa ? `Übersprungen! Abzug für ${y.erklaerer}` : 'Übersprungen!' };
  return null;
}

/** Big short-lived overlay; lets every tap through. Lies on <body>, so it survives a re-render of the screen. */
let flashEl = null;
let flashTimer = null;
export function clearFlash() {
  clearTimeout(flashTimer);
  if (flashEl) flashEl.remove();
  flashEl = null;
}
export function showFlash(f) {
  clearFlash();
  flashEl = h('div', { class: 'zug-flash ' + f.kind, role: 'status' }, h('div', { class: 'zf-box' }, h('b', { text: f.text }), h('span', { text: f.label })));
  document.body.append(flashEl);
  flashTimer = setTimeout(clearFlash, f.kind === 'minus' ? 1900 : 1300); // = duration of the animation in mp.css
}

/** A Tomate hits the Karte `card` of the Erklärer. Lies on <body> (survives a re-render, also covers the next Karte); the buttons below stay free. */
let splatEl = null;
let splatTimer = null;
export function clearTomate() {
  clearTimeout(splatTimer);
  if (splatEl) splatEl.remove();
  splatEl = null;
}
export function showTomate(card, name) {
  clearTomate();
  const r = card.getBoundingClientRect(); // a little larger: the card may still be popping in
  const drops = [[18, 20], [78, 14], [50, 48], [22, 76], [80, 74]];
  splatEl = h('div', { class: 'tomate', role: 'status', style: { left: `${r.left - 6}px`, top: `${r.top - 10}px`, width: `${r.width + 12}px`, height: `${r.height + 14}px` } },
    drops.map(([x, y], i) => h('i', { class: i === 2 ? 'big' : '', 'aria-hidden': 'true', style: { left: x + '%', top: y + '%' }, text: '\u{1F345}' })),
    h('b', { text: `Tomate von ${name}!` }));
  document.body.append(splatEl);
  splatTimer = setTimeout(clearTomate, TOMATE_MS);
}

/** Row of cheering figures. */
export const cheerCrowd = () => h('p', { class: 'cheer', 'aria-hidden': 'true' }, ['\u{1F64C}', '\u{1F973}', '\u{1F389}', '\u{1F44F}', '\u{1F64C}'].map((e, i) => h('span', { style: { animationDelay: `${(i * 0.13).toFixed(2)}s` }, text: e })));

/** Small rain cloud for the devices of the losing team. */
export const rainCloud = () => h('p', { class: 'rain-cloud', 'aria-hidden': 'true' }, h('span', { class: 'rc-cloud', text: '\u2601\uFE0F' }), [0, 1, 2, 3, 4].map((i) => h('i', { style: { left: `${18 + i * 15}%`, animationDelay: `${((i * 0.37) % 1).toFixed(2)}s` } })));

/** Long confetti in the colours of the winning team(s). */
export const teamConfetti = (canvas, colors) => confetti(canvas, { ms: 5000, loop: true, colors: [...colors, ...colors, '#ffb02e', '#ffe27a', '#fff'] });

/** Row of buttons: what do I tap onto the displays? Exactly one of `kinds` (JUBEL or TROST) is chosen. */
export function jubelPicker(kinds, current, onPick) {
  const btns = kinds.map((j) => h('button', { type: 'button', class: 'jubel-btn', 'aria-pressed': String(j.id === current), 'aria-label': j.name, text: j.icon, onClick: () => {
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(kinds[i].id === j.id)));
    onPick(j.id);
  } }));
  return h('div', { class: 'jubel-pick', role: 'group', 'aria-label': 'Bild aussuchen' }, btns);
}

/** One Jubel at x, y (0..1 of the display). The layer lies on <body> and lets every tap through. */
let jubelLayer = null;
const JUBEL_MAX = 30; // at once, older ones go first
export function clearJubel() {
  if (jubelLayer) jubelLayer.remove();
  jubelLayer = null;
}
export function showJubel({ e, x, y }, color) {
  const j = [...JUBEL, ...TROST].find((k) => k.id === e);
  if (!j || !Number.isFinite(x) || !Number.isFinite(y)) return;
  if (!jubelLayer) document.body.append((jubelLayer = h('div', { class: 'jubel-layer', 'aria-hidden': 'true' })));
  while (jubelLayer.children.length >= JUBEL_MAX) jubelLayer.firstChild.remove();
  const n = 12;
  const el = h('div', { class: 'jubel', style: { left: `${x * 100}%`, top: `${y * 100}%` } },
    Array.from({ length: n }, (_, i) => {
      const a = ((i + Math.random() * 0.6) / n) * 2 * Math.PI;
      const r = 1.3 + Math.random() * 1.1; // in units of the big figure
      return h('i', { class: j.bits ? '' : 'paper', style: { '--dx': (Math.cos(a) * r).toFixed(2), '--dy': (Math.sin(a) * r).toFixed(2), '--jc': ['var(--jt)', '#ffb02e', 'var(--jt)', '#ffe27a'][i % 4] }, text: j.bits ? j.bits[i % j.bits.length] : '' });
    }),
    h('b', { text: j.icon }));
  el.style.setProperty('--jt', color);
  jubelLayer.append(el);
  setTimeout(() => el.remove(), 1500); // = duration in mp.css
}
