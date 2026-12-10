// Pi mal Daumen: die Spielfläche als SVG, Linie (eine Skala) oder Feld (zwei Skalen über Kreuz).
// Zeigt Pole, Punktwolke, eigenen Tipp, gemeinsamen Tipp, Ziel und Punktzonen. Ziehen oder Tippen setzt den Wert des
// interaktiven Markers ('mine' oder 'shared'). Das <svg>-Element bleibt bestehen (Pointer-Capture), nur sein Inhalt wird neu geschrieben.
import { h } from '../../engine/ui/dom.js';
import { TUNE } from './tune.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const initials = (n) => {
  const parts = String(n).trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : String(n).slice(0, 2)).toUpperCase();
};

// Linie: Koordinaten im viewBox
const L = { x0: 46, x1: 954, trackY: 132, trackH: 30 };
const lx = (v) => L.x0 + (v / 100) * (L.x1 - L.x0);
// Feld
const F = { p0: 70, p1: 930 };
const fx = (v) => F.p0 + (v / 100) * (F.p1 - F.p0);
const fy = (v) => F.p1 - (v / 100) * (F.p1 - F.p0);

/** Punkte der Wolke auf Zeilen verteilen, damit sich Kreise auf der Linie nicht verdecken. */
function rowsFor(cloud, minGap = 52) {
  const sorted = cloud.slice().sort((a, b) => a.v - b.v);
  const lastX = [];
  return sorted.map((c) => {
    const x = lx(c.v);
    let row = 0;
    while (lastX[row] !== undefined && x - lastX[row] < minGap) row++;
    lastX[row] = x;
    return { ...c, x, row };
  });
}

function pinLine(x, { label, fill, ring = false, big = false }) {
  const r = big ? 34 : 30;
  const cy = L.trackY - 62;
  return `<g class="pin${ring ? ' ring' : ''}">
    <path d="M${x - 15} ${cy + r - 8} L${x} ${L.trackY - 2} L${x + 15} ${cy + r - 8} Z" fill="${ring ? '#fff' : fill}" stroke="${fill}" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="${x}" cy="${cy}" r="${r}" fill="${ring ? '#fff' : fill}" stroke="${fill}" stroke-width="${ring ? 8 : 5}"/>
    <text x="${x}" y="${cy + 9}" text-anchor="middle" class="pin-t" fill="${ring ? fill : '#fff'}">${esc(label)}</text>
  </g>`;
}
function pinField(x, y, { label, fill, ring = false }) {
  const r = 34;
  return `<g class="pin${ring ? ' ring' : ''}">
    <line x1="${x - 52}" y1="${y}" x2="${x + 52}" y2="${y}" stroke="${fill}" stroke-width="5"/>
    <line x1="${x}" y1="${y - 52}" x2="${x}" y2="${y + 52}" stroke="${fill}" stroke-width="5"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="${ring ? '#fff' : fill}" stroke="${fill}" stroke-width="${ring ? 9 : 5}"/>
    <text x="${x}" y="${y + 10}" text-anchor="middle" class="pin-t" fill="${ring ? fill : '#fff'}">${esc(label)}</text>
  </g>`;
}
function targetLine(x) {
  return `<g class="target">
    <line x1="${x}" y1="${L.trackY - 96}" x2="${x}" y2="${L.trackY + L.trackH + 10}" stroke="#1d1b2f" stroke-width="7" stroke-linecap="round"/>
    <path d="M${x} ${L.trackY - 98} l46 16 l-46 16 Z" fill="#e23d28" stroke="#1d1b2f" stroke-width="4" stroke-linejoin="round"/>
    <text x="${x + (x > 820 ? -12 : 12)}" y="${L.trackY - 112}" text-anchor="${x > 820 ? 'end' : 'start'}" class="target-t">Ziel</text>
  </g>`;
}
function targetField(x, y) {
  return `<g class="target">
    <circle cx="${x}" cy="${y}" r="16" fill="#e23d28" stroke="#1d1b2f" stroke-width="6"/>
    <circle cx="${x}" cy="${y}" r="40" fill="none" stroke="#1d1b2f" stroke-width="5" stroke-dasharray="10 9"/>
    <text x="${x}" y="${y - 52}" text-anchor="middle" class="target-t">Ziel</text>
  </g>`;
}

/**
 * @param {{dims:1|2, interactive?:'mine'|'shared'|null, onMove?(v), onEnd?(v)}} o
 */
export function createScale(o) {
  const dims = o.dims;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'scale-svg ' + (dims === 2 ? 'feld' : 'linie') + (o.interactive ? ' interactive' : ''));
  svg.setAttribute('role', o.interactive ? 'slider' : 'img');
  let state = {};
  let value = null;
  let dragging = false;
  let rowsCount = 1;

  function geomH() {
    return dims === 2 ? 1000 : L.trackY + L.trackH + 24 + rowsCount * 60;
  }

  function draw() {
    const s = state;
    const parts = [];
    const live = { ...s };
    if (o.interactive && value !== null) live[o.interactive] = value;
    if (dims === 1) {
      const cloud = s.cloud ? rowsFor(s.cloud) : [];
      rowsCount = Math.max(1, ...cloud.map((c) => c.row + 1));
      const H = geomH();
      svg.setAttribute('viewBox', `0 0 1000 ${H}`);
      parts.push(`<defs><linearGradient id="trk" x1="0" x2="1"><stop offset="0" stop-color="var(--pole-a)"/><stop offset="1" stop-color="var(--pole-b)"/></linearGradient></defs>`);
      parts.push(`<rect x="${L.x0 - 18}" y="${L.trackY}" width="${L.x1 - L.x0 + 36}" height="${L.trackH}" rx="${L.trackH / 2}" fill="url(#trk)"/>`);
      if (s.target !== undefined && s.target !== null && s.zones) {
        const zs = TUNE.zones1;
        for (let i = zs.length - 1; i >= 0; i--) {
          const [d, pts] = zs[i];
          const a = lx(Math.max(0, s.target - d));
          const b = lx(Math.min(100, s.target + d));
          parts.push(`<rect class="zone z${pts}" x="${a}" y="${L.trackY - 8}" width="${b - a}" height="${L.trackH + 16}" rx="6"/>`);
        }
        if (s.zoneLabels) {
          for (const [d, pts] of zs) {
            const prev = zs.find(([, p]) => p === pts + 1);
            const mid = prev ? (prev[0] + d) / 2 : 0;
            for (const sgn of mid === 0 ? [0] : [-1, 1]) {
              const v = s.target + sgn * mid;
              if (v < 0 || v > 100) continue;
              parts.push(`<text class="zone-t" x="${lx(v)}" y="${L.trackY + L.trackH - 7}" text-anchor="middle">${pts}</text>`);
            }
          }
        }
      }
      for (let t = 0; t <= 100; t += 10) parts.push(`<line x1="${lx(t)}" y1="${L.trackY + L.trackH + 4}" x2="${lx(t)}" y2="${L.trackY + L.trackH + (t % 50 ? 12 : 20)}" class="tick"/>`);
      for (const c of cloud) {
        const cy = L.trackY + L.trackH + 52 + c.row * 60;
        parts.push(`<g class="dot${c.me ? ' me' : ''}"><line x1="${c.x}" y1="${L.trackY + L.trackH + 4}" x2="${c.x}" y2="${cy - 24}" stroke="${c.color}" stroke-width="4" opacity=".55"/>
          <circle cx="${c.x}" cy="${cy}" r="25" fill="${c.color}" stroke="#fff" stroke-width="4"/><text x="${c.x}" y="${cy + 8}" text-anchor="middle" class="dot-t">${esc(initials(c.name))}</text></g>`);
      }
      if (live.target !== undefined && live.target !== null) parts.push(targetLine(lx(live.target)));
      if (live.shared !== undefined && live.shared !== null) parts.push(pinLine(lx(live.shared), { label: 'Wir', fill: '#1d1b2f', ring: true, big: true }));
      if (live.mine !== undefined && live.mine !== null) parts.push(pinLine(lx(live.mine), { label: s.mineLabel || 'Du', fill: s.mineColor || '#2b59c3' }));
      if (o.interactive && value === null && !s.noHint) parts.push(`<text x="500" y="${L.trackY - 40}" text-anchor="middle" class="tap-hint">Tippe auf die Skala</text>`);
    } else {
      svg.setAttribute('viewBox', '0 0 1000 1000');
      parts.push(`<defs><linearGradient id="fx" x1="0" x2="1"><stop offset="0" stop-color="var(--pole-a)" stop-opacity=".22"/><stop offset="1" stop-color="var(--pole-b)" stop-opacity=".22"/></linearGradient>
        <linearGradient id="fy" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--axis-y)" stop-opacity="0"/><stop offset="1" stop-color="var(--axis-y)" stop-opacity=".25"/></linearGradient></defs>`);
      parts.push(`<rect x="${F.p0}" y="${F.p0}" width="${F.p1 - F.p0}" height="${F.p1 - F.p0}" rx="18" fill="#fff"/>`);
      parts.push(`<rect x="${F.p0}" y="${F.p0}" width="${F.p1 - F.p0}" height="${F.p1 - F.p0}" rx="18" fill="url(#fx)"/>`);
      parts.push(`<rect x="${F.p0}" y="${F.p0}" width="${F.p1 - F.p0}" height="${F.p1 - F.p0}" rx="18" fill="url(#fy)"/>`);
      for (let t = 10; t < 100; t += 10) {
        parts.push(`<line class="grid${t === 50 ? ' mid' : ''}" x1="${fx(t)}" y1="${F.p0}" x2="${fx(t)}" y2="${F.p1}"/>`);
        parts.push(`<line class="grid${t === 50 ? ' mid' : ''}" x1="${F.p0}" y1="${fy(t)}" x2="${F.p1}" y2="${fy(t)}"/>`);
      }
      parts.push(`<rect x="${F.p0}" y="${F.p0}" width="${F.p1 - F.p0}" height="${F.p1 - F.p0}" rx="18" fill="none" class="frame"/>`);
      parts.push(`<path d="M${F.p0 - 40} ${F.p1 + 30} H${F.p1 + 30}" class="axis ax-x" marker-end="none"/><path d="M${F.p1 + 30} ${F.p1 + 30} l-24 -14 v28 Z" class="axhead ax-x"/>`);
      parts.push(`<path d="M${F.p0 - 30} ${F.p1 + 40} V${F.p0 - 30}" class="axis ax-y"/><path d="M${F.p0 - 30} ${F.p0 - 30} l-14 24 h28 Z" class="axhead ax-y"/>`);
      if (s.target !== undefined && s.target !== null && s.zones) {
        const k = (F.p1 - F.p0) / 100;
        for (let i = TUNE.zones2.length - 1; i >= 0; i--) {
          const [d, pts] = TUNE.zones2[i];
          parts.push(`<circle class="zone z${pts}" cx="${fx(s.target[0])}" cy="${fy(s.target[1])}" r="${d * k}"/>`);
        }
      }
      for (const c of s.cloud || []) {
        const x = fx(c.v[0]);
        const y = fy(c.v[1]);
        parts.push(`<g class="dot${c.me ? ' me' : ''}"><circle cx="${x}" cy="${y}" r="27" fill="${c.color}" stroke="#fff" stroke-width="5"/><text x="${x}" y="${y + 9}" text-anchor="middle" class="dot-t">${esc(initials(c.name))}</text></g>`);
      }
      if (live.target) parts.push(targetField(fx(live.target[0]), fy(live.target[1])));
      if (live.shared) parts.push(pinField(fx(live.shared[0]), fy(live.shared[1]), { label: 'Wir', fill: '#1d1b2f', ring: true }));
      if (live.mine) parts.push(pinField(fx(live.mine[0]), fy(live.mine[1]), { label: s.mineLabel || 'Du', fill: s.mineColor || '#2b59c3' }));
      if (o.interactive && value === null && !s.noHint) parts.push(`<text x="500" y="505" text-anchor="middle" class="tap-hint">Tippe ins Feld</text>`);
    }
    svg.innerHTML = parts.join('');
    if (o.interactive) {
      const v = live[o.interactive];
      svg.setAttribute('aria-valuetext', v === null || v === undefined ? 'nicht gesetzt' : dims === 2 ? `${v[0]} / ${v[1]}` : String(v));
    }
  }

  function fromEvent(e) {
    const r = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    const sx = ((e.clientX - r.left) / r.width) * vb.width;
    const sy = ((e.clientY - r.top) / r.height) * vb.height;
    const c = (n) => Math.max(0, Math.min(100, Math.round(n)));
    if (dims === 2) return [c(((sx - F.p0) / (F.p1 - F.p0)) * 100), c(((F.p1 - sy) / (F.p1 - F.p0)) * 100)];
    return c(((sx - L.x0) / (L.x1 - L.x0)) * 100);
  }

  if (o.interactive) {
    svg.style.touchAction = 'none';
    svg.addEventListener('pointerdown', (e) => {
      if (api.locked) return;
      dragging = true;
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      value = fromEvent(e);
      draw();
      if (o.onMove) o.onMove(value);
      e.preventDefault();
    });
    svg.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const v = fromEvent(e);
      if (JSON.stringify(v) === JSON.stringify(value)) return;
      value = v;
      draw();
      if (o.onMove) o.onMove(value);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      if (o.onEnd) o.onEnd(value);
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    // Tastatur: Pfeiltasten verschieben (Linie: links/rechts, Feld: alle vier)
    svg.setAttribute('tabindex', '0');
    svg.addEventListener('keydown', (e) => {
      if (api.locked) return;
      const step = e.shiftKey ? 10 : 1;
      let v = value ?? (dims === 2 ? [50, 50] : 50);
      const c = (n) => Math.max(0, Math.min(100, n));
      if (dims === 1) {
        if (e.key === 'ArrowLeft') v = c(v - step);
        else if (e.key === 'ArrowRight') v = c(v + step);
        else return;
      } else {
        v = v.slice();
        if (e.key === 'ArrowLeft') v[0] = c(v[0] - step);
        else if (e.key === 'ArrowRight') v[0] = c(v[0] + step);
        else if (e.key === 'ArrowUp') v[1] = c(v[1] + step);
        else if (e.key === 'ArrowDown') v[1] = c(v[1] - step);
        else return;
      }
      e.preventDefault();
      value = v;
      draw();
      if (o.onMove) o.onMove(value);
      if (o.onEnd) o.onEnd(value);
    });
  }

  const api = {
    el: svg,
    locked: false,
    get value() {
      return value;
    },
    get dragging() {
      return dragging;
    },
    /** Wert des interaktiven Markers von außen setzen (nicht während des Ziehens). */
    setValue(v) {
      if (dragging) return;
      value = v === undefined ? null : v;
      draw();
    },
    update(s) {
      state = s;
      draw();
    },
  };
  return api;
}

/** Beschriftung der Pole rund um die Fläche (HTML, damit Text umbricht). */
export function poleLabels(dims, pairs, child) {
  if (dims === 1) {
    const p = pairs[0];
    return h('div', { class: 'scale linie' },
      h('div', { class: 'poles' }, h('span', { class: 'pole a', text: '◀ ' + p.links }), h('span', { class: 'pole b', text: p.rechts + ' ▶' })),
      child);
  }
  const [x, y] = pairs;
  return h('div', { class: 'scale feld' },
    h('div', { class: 'pole y top', text: '▲ ' + y.rechts }),
    child,
    h('div', { class: 'pole y bottom', text: '▼ ' + y.links }),
    h('div', { class: 'poles' }, h('span', { class: 'pole a', text: '◀ ' + x.links }), h('span', { class: 'pole b', text: x.rechts + ' ▶' })));
}
