// Psst! feedback for the eyes: the cheering / the rain cloud at the Spielende and the "+1" / "−1" that pops up during a Zug.
// `zugFlash` is pure (Node tests); the rest builds DOM. All motion is finite (<= 5 s) and lives in style.css / mp.css.
import { h } from '../../engine/ui/dom.js';
import { confetti } from '../../engine/party/confetti.js';
import { formatPoints } from './logic.js';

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
  flashTimer = setTimeout(clearFlash, f.kind === 'plus' ? 1300 : 1900); // = duration of the animation in mp.css
}

/** Row of cheering figures. */
export const cheerCrowd = () => h('p', { class: 'cheer', 'aria-hidden': 'true' }, ['\u{1F64C}', '\u{1F973}', '\u{1F389}', '\u{1F44F}', '\u{1F64C}'].map((e, i) => h('span', { style: { animationDelay: `${(i * 0.13).toFixed(2)}s` }, text: e })));

/** Small rain cloud for the devices of the losing team. */
export const rainCloud = () => h('p', { class: 'rain-cloud', 'aria-hidden': 'true' }, h('span', { class: 'rc-cloud', text: '\u2601\uFE0F' }), [0, 1, 2, 3, 4].map((i) => h('i', { style: { left: `${18 + i * 15}%`, animationDelay: `${((i * 0.37) % 1).toFixed(2)}s` } })));

/** Long confetti in the colours of the winning team(s). */
export const teamConfetti = (canvas, colors) => confetti(canvas, { ms: 5000, loop: true, colors: [...colors, ...colors, '#ffb02e', '#ffe27a', '#fff'] });
