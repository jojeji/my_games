// Sternkarte als SVG. Zeichnet Systeme, Lieferungen, Kopien und Schiffe unterwegs, dazu Lichtringe neuer Ideen.
import { TUNE as T } from './tune.js';
import { TRAITS, SHIPS } from './data.js';
import * as L from './logic.js';

const NS = 'http://www.w3.org/2000/svg';
const S = 10; // Einheiten je Lichtjahr
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const X = (s) => s.x * S;
const Y = (s) => -s.y * S;
export const BODY_COLOR = { fels: '#c98d68', guertel: '#c9b79c', eis: '#d9f2fb', gas: '#f0a860', mild: '#7fdc85', rau: '#6fd3dc' };
const SHIP = 'M0-3.400 1.700 1.200 1 2.600h-2L-1.700 1.200Z';

export function createMap({ onPick, onShip }) {
  const svg = el('svg', { class: 'map', role: 'group', 'aria-label': 'Sternkarte' });
  const L_ = {};
  svg.append(el('defs', {}, el('radialGradient', { id: 'glow' }, el('stop', { offset: 0, 'stop-color': '#fff3cf', 'stop-opacity': 0.95 }), el('stop', { offset: 1, 'stop-color': '#ffd27a', 'stop-opacity': 0 }))));
  for (const k of ['dust', 'links', 'flows', 'rings', 'pick', 'stars', 'moving']) svg.append((L_[k] = el('g', { class: 'l-' + k })));
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 110; i++) L_.dust.append(el('circle', { cx: ((rnd() - 0.5) * 170).toFixed(1), cy: (-rnd() * 230 + 40).toFixed(1), r: (0.15 + rnd() * 0.35).toFixed(2), opacity: (0.15 + rnd() * 0.5).toFixed(2) }));

  const movers = [], rings = [];
  /** Neu aufbauen, wenn sich etwas geändert hat (nach einem Jahr oder einer Eingabe), nicht je Bild. mark = Stern, auf den die Liste zeigt. */
  function draw(g, sel, mark) {
    const top = g.far ? T.depth + 5.5 : T.depth + 0.9;
    svg.setAttribute('viewBox', `${-T.width * 5 - 9} ${-top * S} ${T.width * S + 18} ${top * S + 27}`);
    const v = L.supply(g), used = new Set(v.flows.flatMap((f) => [f.from, f.to]));
    const links = [];
    for (const a of g.stars) for (const b of g.stars) {
      if (b.id <= a.id || !L.near(g, a, b)) continue;
      const own = g.sys[a.id] && g.sys[b.id];
      links.push(el('line', { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), class: own ? 'own' : g.sys[a.id] || g.sys[b.id] ? 'next' : '' }));
    }
    L_.links.replaceChildren(...links);
    // Lieferungen laufen über die Sprünge, nicht quer durchs All
    const path = (from, to) => {
      const h = L.hops(g, to), p = [from];
      while (p.at(-1) !== to && p.length < 12) { const a = p.at(-1); p.push(g.stars.filter((s) => g.sys[s.id] && h[s.id] === h[a] - 1 && L.near(g, g.stars[a], s))[0].id); }
      return p;
    };
    L_.flows.replaceChildren(...v.flows.map((f) => {
      const p = path(f.from, f.to).map((i) => g.stars[i]), o = f.k === 'food' ? -0.8 : 0.8;
      return el('polyline', { points: p.map((s) => `${(X(s) + o).toFixed(1)},${(Y(s) + o).toFixed(1)}`).join(' '), class: 'flow ' + f.k });
    }));
    rings.length = 0;
    L_.rings.replaceChildren(...Object.values(g.techs).filter((t) => g.year - t.year < 20).map((t) => { const c = el('circle', { cx: X(g.stars[t.from]), cy: Y(g.stars[t.from]), r: 0, class: 'wave' }); rings.push({ c, year: t.year }); return c; }));
    const pk = sel != null && g.stars[sel];
    L_.pick.replaceChildren(...(pk ? [el('circle', { cx: X(pk), cy: Y(pk), r: 7, class: 'sel' })] : []), ...(mark != null && g.stars[mark] ? [el('circle', { cx: X(g.stars[mark]), cy: Y(g.stars[mark]), r: 7.5, class: 'hintring' })] : []));

    const nodes = g.stars.map((s) => {
      const o = g.sys[s.id], home = !s.id, seen = g.seen[s.id];
      const c = o?.copy.trait ? TRAITS[o.copy.trait].color : '#ffd27a';
      const n = el('g', { class: 'star' + (o ? ' own' : ''), transform: `translate(${X(s).toFixed(2)} ${Y(s).toFixed(2)})`, tabindex: 0, role: 'button', 'aria-label': s.name + (o ? `, deine Kopie ${o.copy.name}` : seen ? '' : ', unerforscht') });
      n.append(el('circle', { r: 9, fill: 'transparent' }));
      if (home) n.append(el('circle', { r: 8, fill: 'url(#glow)' }), el('path', { d: 'M-1.500-1.200h3l1 5.200h-5zM-1.300-3.800h2.600v2.200h-2.600z', fill: '#f4efe4' }), el('path', { d: 'M-1.850.800h3.700l.3 1.500h-4.300zM-1.700-3.800 0-5.400 1.700-3.800z', fill: '#e2553b' }));
      else if (o) {
        const face = el('g', { transform: 'translate(-2.900 -2.900) scale(.242)', fill: 'none', stroke: c, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        face.innerHTML = TRAITS[o.copy.trait].emblem;
        n.append(el('circle', { r: 8, fill: 'url(#glow)', class: 'lamp' }), el('circle', { r: 3.9, class: 'body', stroke: c }), face);
      } else n.append(el('circle', { r: seen ? 2 : 1.2, class: seen ? 'dot' : 'dot far' }), ...(seen ? [] : [el('text', { y: -2.6, 'text-anchor': 'middle', class: 'ask' }, '?')]));
      if (seen && !home) { const b = s.b; b.forEach((k, i) => n.append(el('circle', { cx: (i - (b.length - 1) / 2) * 3, cy: o ? 6 : 4.4, r: 1.05, fill: BODY_COLOR[k] }))); }
      const edge = s.x > T.width * 0.36 ? 'end' : s.x < -T.width * 0.36 ? 'start' : 'middle';
      n.append(el('text', { y: home ? 8.2 : o ? 10.6 : seen ? 8.8 : 5.2, x: edge === 'end' ? 6 : edge === 'start' ? -6 : 0, 'text-anchor': edge, class: 'name' }, s.name));
      if (o?.pop) n.append(el('text', { x: 1.5, y: -5.2, 'text-anchor': 'end', class: 'name pop' }, `${o.pop}.000`));
      const badge = !o ? null : g.asks.some((a) => a.star === s.id && a.opt == null) ? ['?', 'mark'] : v.worlds[s.id] && !v.worlds[s.id].ok ? ['!', 'mark'] : !o.queue.length && o.busy <= g.year && o.slots.some((x, i) => (!x.b || x.lv < 2) && L.choices(g, o, i).some((q) => !q.no)) ? ['+', 'mark idle'] : null;
      if (badge) n.append(el('circle', { cx: 4.2, cy: -4, r: 2, class: badge[1] }), el('text', { x: 4.2, y: -2.9, class: 'mark-t' + (badge[0] === '+' ? ' dark' : '') }, badge[0]));
      else if (o?.queue.length) n.append(el('circle', { cx: 4.2, cy: -4, r: 1.6, class: 'work', pathLength: 1, 'stroke-dasharray': `${Math.max(0.04, 1 - o.queue[0].left / o.queue[0].time)} 1`, transform: 'rotate(-90 4.200 -4)' }));
      const go = () => onPick(s.id);
      n.addEventListener('click', go);
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return n;
    });
    if (g.far) {
      const n = el('g', { class: 'star', transform: `translate(${g.far.x * S} ${-g.far.y * S})`, tabindex: 0, role: 'button', 'aria-label': 'Das Licht hinter der Kimm' }, el('circle', { r: 9, fill: 'transparent' }), el('circle', { r: 6, fill: 'url(#glow)', class: 'beacon' }), el('circle', { r: 1.3, fill: '#fff' }), el('text', { y: 8, 'text-anchor': 'middle', class: 'name' }, 'Hinter der Kimm'));
      n.addEventListener('click', () => onPick('far'));
      nodes.push(n);
    }
    L_.stars.replaceChildren(...nodes);

    movers.length = 0;
    L_.moving.replaceChildren();
    const add = (node, a, b, dep, arr, hide = true) => { L_.moving.append(node); movers.push({ node, a, b, dep, arr, hide }); };
    const turn = (a, b) => `rotate(${((Math.atan2(Y(b) - Y(a), X(b) - X(a)) * 180) / Math.PI + 90).toFixed(1)})`;
    const fly = (a, b, dep, arr, fill) => { L_.moving.append(el('line', { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), class: 'way' })); add(el('g', {}, el('path', { d: SHIP, fill, transform: turn(a, b) })), a, b, dep, arr); };
    for (const f of g.flights) fly(g.stars[f.from], g.stars[f.to], f.dep, f.arr, TRAITS[f.copy.trait].color);
    for (const t of g.trips) fly(g.stars[0], g.stars[t.to], t.dep, t.arr, '#f4efe4');
    if (g.far?.sent != null && g.far.arr > g.year) fly(g.stars[g.far.from], g.far, g.far.sent, g.far.arr, '#fff');
    // Schiffe kommen von unten und liegen dann neben dem Hafen
    let slot = 0;
    for (const h of L.nextShips(g)) {
      const dock = h.state === 'dock', x = dock ? 1.7 + slot++ * 1.1 : 1.7, node = el('g', { class: 'liner', role: 'button', tabindex: 0, 'aria-label': SHIPS[h.id].name }, el('circle', { r: 6, fill: 'transparent' }), el('path', { d: SHIP, fill: '#f4efe4', transform: 'scale(1.250)' }), ...(dock ? [] : [el('text', { x: 3, y: 1.2, class: 'name' }, `${h.at - g.year} J`)]));
      node.addEventListener('click', () => onShip(h.id));
      add(node, dock ? { x, y: 0 } : { x: 1.7 + (h.id % 2) * 2.4, y: -2.4 }, dock ? { x, y: 0 } : { x: 1.7 + (h.id % 2) * 2.4, y: -0.3 }, h.at - T.ahead, h.at, false);
    }
  }
  /** Bewegliches zwischen zwei Jahren. */
  function move(t) {
    for (const m of movers) {
      const q = Math.max(0, Math.min(1, (t - m.dep) / Math.max(1, m.arr - m.dep)));
      m.node.setAttribute('transform', `translate(${(X(m.a) + (X(m.b) - X(m.a)) * q).toFixed(2)} ${(Y(m.a) + (Y(m.b) - Y(m.a)) * q).toFixed(2)})`);
      if (m.hide && q >= 1) m.node.setAttribute('opacity', 0);
    }
    for (const r of rings) { const d = Math.max(0, t - r.year); r.c.setAttribute('r', (d * S).toFixed(1)); r.c.setAttribute('opacity', Math.max(0, 0.75 - d / 24).toFixed(2)); }
  }
  return { el: svg, draw, move };
}
