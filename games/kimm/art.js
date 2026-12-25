// Gezeichnete Planeten und Zeichen (SVG-Text). Nur Darstellung.
export const ICONS = {
  ore: '<path d="m5 15 3-7 7-3 4 6-2 7-8 1Z M8 8l5 4 6-1M13 12l-4 7"/>',
  food: '<path d="M12 20V9M12 13c-4 0-6-2-6-5 4 0 6 2 6 5Zm0-3c0-4 2-6 6-6 0 4-2 6-6 6Z"/>',
  gas: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 1-10Z"/>',
  freight: '<path d="M3 14h18l-3 5H6Zm3-1V8h5v5m1 0V6h5v7"/>',
  place: '<path d="M4 12 12 5l8 7M6 11v8h12v-8M10 19v-5h4v5"/>',
  idea: '<path d="M9 17h6M10 20h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3Z"/>',
  mine: '<path d="M6 19 16 8M10 5c4-1 8 2 9 7M12 9l3 3"/>', werft: '<path d="M4 15h16l-3 4H7ZM8 15V5l8 4M12 7v8"/>', pumpe: '<path d="M12 4c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10Z"/>',
  gewaechs: '<path d="M4 19v-6a8 8 0 0 1 16 0v6ZM12 5v14M4 14h16"/>', feld: '<path d="M4 19h16M6 19c0-6 0-8 2-11M12 19V6M18 19c0-6 0-8-2-11"/>', haus: '<path d="M3 12l6-5 6 5M5 11v8h8v-8M14 9l3-2 4 4v8h-5"/>', horch: '<path d="M12 20v-8M8 20h8M7 9a5 5 0 0 1 10 0M4 9a8 8 0 0 1 16 0"/>',
  move: '<path d="M4 12h15M13 6l6 6-6 6"/>',
};
/** Einmal je Seite: Verläufe, auf die alle Planeten zeigen. */
export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<radialGradient id="p-sh" cx=".3" cy=".28" r=".85"><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#02090d" stop-opacity=".82"/></radialGradient>
<radialGradient id="p-fels" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#d9a27c"/><stop offset="1" stop-color="#7e4a37"/></radialGradient>
<radialGradient id="p-eis" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#f3fbff"/><stop offset="1" stop-color="#86b4c9"/></radialGradient>
<linearGradient id="p-gas" x2="0" y2="1"><stop offset="0" stop-color="#e8bd84"/><stop offset=".28" stop-color="#d59a62"/><stop offset=".36" stop-color="#f1d9ac"/><stop offset=".52" stop-color="#c9804f"/><stop offset=".66" stop-color="#ecc58d"/><stop offset="1" stop-color="#a8623f"/></linearGradient>
<radialGradient id="p-mild" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#6bbfe0"/><stop offset="1" stop-color="#1f5f86"/></radialGradient>
<radialGradient id="p-rau" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#b9d3cf"/><stop offset="1" stop-color="#4b7278"/></radialGradient>
<clipPath id="p-clip"><circle cx="50" cy="50" r="36"/></clipPath></defs></svg>`;

const LAND = {
  fels: '<g fill="#5d3327" opacity=".55"><circle cx="38" cy="36" r="7"/><circle cx="62" cy="56" r="10"/><circle cx="36" cy="66" r="5"/><circle cx="66" cy="32" r="4"/></g>',
  eis: '<g fill="none" stroke="#6b9fb8" stroke-width="1.6" opacity=".8"><path d="M20 42c18 6 30-8 60 2M28 64c14-8 30 6 46-4M46 16c2 20-8 40 4 68"/></g>',
  gas: '<ellipse cx="62" cy="60" rx="9" ry="4.500" fill="#a94f35" opacity=".7"/>',
  mild: '<g fill="#74b765"><path d="M24 34c10-10 22-6 24 2s-8 8-10 16-14 4-16-4Z"/><path d="M54 48c8-8 22-4 26 4s-6 22-16 20-16-18-10-24Z"/></g><g fill="#fff" opacity=".55"><path d="M30 24c10-4 24-2 32 2-10 3-24 3-32-2ZM22 60c8-3 18-2 24 2-8 3-18 2-24-2Z"/></g>',
  rau: '<g fill="#8d8064" opacity=".9"><path d="M26 40c12-10 30-8 40 2s-6 12-14 14-34-2-26-16Z"/></g><path d="M20 26c18-14 42-14 60 0-18 7-42 7-60 0ZM24 76c16-6 36-6 52 0-14 12-38 12-52 0Z" fill="#eef7f7" opacity=".9"/>',
};
/** Ein Himmelskörper mit dem, was darauf steht. b = Gebäude, lv = Stufe (Lichter, Kuppeln, Türme wachsen mit). */
export function planet(k, b = null, lv = 0) {
  let base;
  if (k === 'guertel') {
    const r = [[22, 60, 9], [38, 48, 6], [52, 55, 11], [70, 40, 7], [80, 54, 5], [34, 66, 4], [64, 66, 5], [54, 36, 4]];
    base = r.map(([x, y, q], i) => `<path transform="translate(${x} ${y}) rotate(${i * 47})" d="M${-q} ${-q * 0.3}L${-q * 0.2} ${-q}L${q} ${-q * 0.4}L${q * 0.7} ${q * 0.8}L${-q * 0.6} ${q * 0.7}Z" fill="${i % 2 ? '#9c856c' : '#c2a888'}" stroke="#3b2f27" stroke-width="1"/>`).join('');
  } else {
    base = (k === 'gas' ? '<ellipse cx="50" cy="50" rx="49" ry="11" fill="none" stroke="#e6cfa4" stroke-width="4" opacity=".55" transform="rotate(-14 50 50)"/>' : '') + `<g clip-path="url(#p-clip)"><circle cx="50" cy="50" r="36" fill="url(#p-${k})"/>${LAND[k]}<circle cx="50" cy="50" r="36" fill="url(#p-sh)"/></g>`;
  }
  const at = [[42, 40], [60, 52], [44, 64]].slice(0, lv), y = '#ffd98a';
  const one = {
    haus: (x, z) => `<g fill="${y}"><circle cx="${x}" cy="${z}" r="2.200"/><circle cx="${x + 6}" cy="${z + 2}" r="1.700"/><circle cx="${x - 5}" cy="${z + 3}" r="1.500"/><circle cx="${x + 2}" cy="${z + 6}" r="1.900"/><circle cx="${x + 9}" cy="${z - 3}" r="1.200"/><circle cx="${x + 2}" cy="${z + 2}" r="10" opacity=".16"/></g>`,
    mine: (x, z) => `<g stroke="#ffe9c0" stroke-width="2" fill="none"><path d="M${x - 5} ${z + 5}l5-12 5 12M${x - 3} ${z}h6"/></g><circle cx="${x}" cy="${z - 7}" r="1.800" fill="#ff8a63"/>`,
    gewaechs: (x, z) => `<path d="M${x - 8} ${z + 4}a8 8 0 0 1 16 0Z" fill="#8fe39a" opacity=".85" stroke="#eafff0" stroke-width="1.200"/>`,
    feld: (x, z) => `<g fill="#e7d36a" opacity=".95"><path d="M${x - 8} ${z}l7-3 3 5-7 3ZM${x + 1} ${z + 3}l7-3 3 5-7 3Z"/></g>`,
    pumpe: (x, z) => `<circle cx="${x}" cy="${z}" r="5" fill="#2a6d8d" stroke="#dff6ff" stroke-width="1.500"/><path d="M${x} ${z - 5}v-7" stroke="#dff6ff" stroke-width="2"/>`,
    gas: (x, z) => `<path d="M${x - 7} ${z}h14M${x} ${z}v8" stroke="#fff4dc" stroke-width="2.200"/><circle cx="${x}" cy="${z - 1}" r="3" fill="#ff9d5c"/>`,
    werft: (x, z) => `<path d="M${x - 9} ${z}h18l-3 5h-12Z" fill="#dfe9ea" stroke="#0c232a" stroke-width="1"/><path d="M${x - 5} ${z}v-9l8 4" stroke="#ff8a63" stroke-width="2" fill="none"/>`,
    horch: (x, z) => `<path d="M${x - 9} ${z - 6}a9 9 0 0 0 18 0Z" fill="#cdbcf5"/><path d="M${x} ${z + 3}v9" stroke="#cdbcf5" stroke-width="2.200"/>`,
  }[b];
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${base}${one ? at.map(([x, z]) => one(x, z)).join('') : ''}</svg>`;
}
