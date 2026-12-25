// Sternkarte als SVG. Zeichnet nur, was der Hafen weiß (known, scan, eigene Sonden und Funksprüche).
import { TUNE as T } from './tune.js';
import { TRAITS } from './data.js';
import { dist, isScanned, arkView, range } from './logic.js';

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

export function createMap({ onPick }) {
  const svg = el('svg', { class: 'map', viewBox: `${-T.width * 5 - 9} ${-T.depth * S - 9} ${T.width * S + 18} ${T.depth * S + 24}`, role: 'group', 'aria-label': 'Sternkarte' });
  const layers = {};
  svg.append(el('defs', {},
    el('radialGradient', { id: 'halo' }, el('stop', { offset: 0, 'stop-color': '#ffd27a', 'stop-opacity': 0.3 }), el('stop', { offset: 0.75, 'stop-color': '#ffd27a', 'stop-opacity': 0.07 }), el('stop', { offset: 1, 'stop-color': '#ffd27a', 'stop-opacity': 0 })),
    el('radialGradient', { id: 'glow' }, el('stop', { offset: 0, 'stop-color': '#fff3cf', 'stop-opacity': 0.95 }), el('stop', { offset: 1, 'stop-color': '#ffd27a', 'stop-opacity': 0 }))));
  for (const k of ['dust', 'halos', 'links', 'pick', 'stars', 'moving']) svg.append((layers[k] = el('g', { class: 'l-' + k })));
  let dustSeed = 7;
  const rnd = () => ((dustSeed = (dustSeed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) layers.dust.append(el('circle', { cx: ((rnd() - 0.5) * 150).toFixed(1), cy: (-rnd() * 200 + 12).toFixed(1), r: (0.15 + rnd() * 0.35).toFixed(2), opacity: (0.15 + rnd() * 0.5).toFixed(2) }));

  const movers = [];
  /** Neu aufbauen, wenn sich etwas geändert hat (nach einem Jahr oder einer Eingabe), nicht je Bild. */
  function draw(g, sel) {
    const v = arkView(g), R = range(g);
    const reach = v.net.seen;
    layers.halos.replaceChildren(...g.stars.filter((s) => !s.id || v.lit.has(s.id)).map((s) => el('circle', { cx: X(s), cy: Y(s), r: R * S, fill: 'url(#halo)', opacity: reach.has(s.id) ? 1 : 0.45 })));
    const links = [];
    for (const a of g.stars) for (const b of g.stars) {
      if (b.id <= a.id || dist(a, b) > R) continue;
      const on = v.net.from[b.id] === a.id || v.net.from[a.id] === b.id;
      links.push(el('line', { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), class: on ? 'lit' : sel != null && (a.id === sel || b.id === sel) ? 'near' : '' }));
    }
    layers.links.replaceChildren(...links);
    const p = sel != null && g.stars[sel];
    layers.pick.replaceChildren(...(p ? [el('circle', { cx: X(p), cy: Y(p), r: 5.6, class: 'sel' }), el('circle', { cx: X(p), cy: Y(p), r: R * S, class: 'reach' })] : []));

    layers.stars.replaceChildren(...g.stars.map((s) => {
      const k = g.known[s.id], seen = isScanned(g, s.id), home = !s.id;
      const life = seen && s.life;
      const out = el('g', { class: 'star' + (k ? ' own' : '') + (home ? ' home' : ''), transform: `translate(${X(s).toFixed(2)} ${Y(s).toFixed(2)})`, tabindex: 0, role: 'button', 'aria-label': s.name + (s.id ? `, ${s.lag} Jahre Funkweg` : ', deine Station') });
      out.append(el('circle', { r: 9, fill: 'transparent' }));
      if (home) {
        out.append(el('circle', { r: 7, fill: 'url(#glow)' }), el('path', { d: 'M-1.500-1.200h3l1 5.200h-5zM-1.300-3.800h2.600v2.200h-2.600z', fill: '#f4efe4' }), el('path', { d: 'M-1.850.800h3.700l.3 1.500h-4.300zM-1.700-3.800 0-5.400 1.700-3.800z', fill: '#e2553b' }));
      } else if (k) {
        const c = TRAITS[k.copy.trait].color;
        if (v.lit.has(s.id)) out.append(el('circle', { r: 7.5, fill: 'url(#glow)', class: 'lamp' }));
        const face = el('g', { transform: 'translate(-2.900 -2.900) scale(.242)', fill: 'none', stroke: c, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        face.innerHTML = TRAITS[k.copy.trait].emblem;
        out.append(el('circle', { r: 3.7, class: 'body', stroke: c }), face);
      } else {
        out.append(el('circle', { r: seen ? 1.7 : 1.25, class: life ? 'dot life' : seen ? 'dot' : 'dot far' }));
      }
      if (life && (k || seen)) out.append(el('circle', { r: k ? 5 : 3.2, class: 'ring ' + s.life }));
      else if (!seen && s.hope) out.append(el('circle', { r: 3.1, class: 'ring hope' }));
      if (k?.siedlung) for (let i = 0; i < k.siedlung; i++) out.append(el('path', { d: 'M-1.300 0v-1.300L0-2.400 1.300-1.300V0z', class: 'house', transform: `translate(${(i - (k.siedlung - 1) / 2) * 3.1} -5.300)` }));
      if (g.inbox.some((m) => m.kind === 'ask' && m.star === s.id && m.sent == null && g.year + s.lag <= m.until)) out.append(el('circle', { cx: 4.4, cy: -3.6, r: 1.9, class: 'mark' }), el('text', { x: 4.4, y: -2.55, class: 'mark-t' }, '?'));
      out.append(el('text', { y: home ? 8 : k ? 8.2 : 5.6, 'text-anchor': s.x > T.width * 0.4 ? 'end' : s.x < -T.width * 0.4 ? 'start' : 'middle', x: s.x > T.width * 0.4 ? 5 : s.x < -T.width * 0.4 ? -5 : 0, class: 'name' }, home ? 'Hafen' : `${s.name} `, ...(home ? [] : [el('tspan', { class: 'lag' }, s.lag + ' J')])));
      const go = () => onPick(s.id);
      out.addEventListener('click', go);
      out.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return out;
    }));

    movers.length = 0;
    const add = (node, from, to, dep, arr, wait) => { layers.moving.append(node); movers.push({ node, a: g.stars[from], b: g.stars[to], dep, arr, wait }); };
    layers.moving.replaceChildren();
    for (const h of g.ships) {
      if (h.knownAt > g.year) continue;
      const a = g.stars[h.from], b = g.stars[h.to];
      const n = el('g', { class: 'ship' }, el('path', { d: 'M2.300 0-1.500 1.500-.700 0-1.500-1.500z', fill: TRAITS[h.copy.trait].color, transform: `rotate(${((Math.atan2(Y(b) - Y(a), X(b) - X(a)) * 180) / Math.PI).toFixed(1)})` }));
      layers.moving.append(el('line', { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), class: 'way' }));
      add(n, h.from, h.to, h.dep, h.arr, true);
    }
    for (const f of g.freight) if (f.knownAt <= g.year) add(el('g', {}, el('rect', { x: -1, y: -1, width: 2, height: 2, class: 'crate' })), f.from, f.to, f.dep, f.arr);
    for (const o of g.orders) add(el('g', {}, el('circle', { r: 0.9, class: 'radio' }), el('circle', { r: 2, class: 'radio-r' })), 0, o.star, o.dep, o.at);
  }
  /** Bewegliches: Sonden, Fracht und eigene Funksprüche zwischen zwei Jahren. */
  function move(t) {
    for (const m of movers) {
      const q = Math.max(0, Math.min(1, (t - m.dep) / Math.max(1, m.arr - m.dep)));
      // Angekommene Sonden stehen neben dem Stern, bis ihre erste Nachricht da ist.
      const off = m.wait && q >= 1 ? 5 : 0;
      m.node.setAttribute('transform', `translate(${(X(m.a) + (X(m.b) - X(m.a)) * q + off).toFixed(2)} ${(Y(m.a) + (Y(m.b) - Y(m.a)) * q - off).toFixed(2)})`);
      m.node.setAttribute('opacity', q >= 1 && !m.wait ? 0 : off ? 0.55 : 1);
    }
  }
  /** Höhe eines Sterns in der Zeichenfläche, 0 = oben, 1 = unten. */
  const fraction = (s) => { const r = svg.getScreenCTM(), b = svg.getBoundingClientRect(); return r ? (r.f + r.d * Y(s) - b.top) / b.height : 0; };
  return { el: svg, draw, move, fraction };
}
