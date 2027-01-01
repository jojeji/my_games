// Zusammenfassung: tap a Suchbegriff to see its Tabuwörter again (used by the one-phone mode and by all devices online).
import { h, setCls } from '../../engine/ui/dom.js';

const open = new Set(); // card ids; kept outside the DOM because every correction redraws the list

/** @param card {id, w, t?} -> { word, list }: the tappable word and its (hidden) Tabuwörter. Without `t` (host on an older version) just the word. */
export function wordToggle(card) {
  if (!card.t) return { word: h('b', { class: 'sum-word', text: card.w }), list: null };
  const list = h('ul', { class: 'taboo small sum-taboo', 'aria-label': `Tabuwörter zu ${card.w}` }, card.t.map((w) => h('li', { text: w })));
  const word = h('button', { class: 'sum-word sum-toggle', type: 'button', text: card.w, onClick: () => { if (!open.delete(card.id)) open.add(card.id); draw(); } });
  const draw = () => {
    const on = open.has(card.id);
    list.hidden = !on;
    setCls(word, 'on', on);
    word.setAttribute('aria-expanded', String(on));
  };
  draw();
  return { word, list };
}
