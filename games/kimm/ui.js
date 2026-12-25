// Hinter der Kimm: Oberfläche. Karte in der Mitte, darunter immer das nächste Ziel, ein Tipp auf einen Stern öffnet das System.
import { h, svgIcon, prefs } from '../../engine/ui/dom.js';
import { openModal, confirmDialog } from '../../engine/ui/modal.js';
import { createToaster } from '../../engine/ui/toast.js';
import { newSeed } from '../../engine/kit/rng.js';
import { TUNE as T } from './tune.js';
import { TRAITS, BODIES, BUILD, WHY, TECH, ASKS, SAY, SHIPS, WISHES, LETTERS, KLOPF, FAR, INTRO, ENDS, SKY } from './data.js';
import * as L from './logic.js';
import { createMap } from './map.js';
import { ICONS, DEFS, planet } from './art.js';

const YEAR_MS = 2600;
const num = (x) => Math.floor(x + 1e-9).toLocaleString('de-DE');
const one = (x) => (Math.round(x * 10) / 10).toLocaleString('de-DE');
const people = (k) => num(k * 1000);
const years = (n) => (n === 1 ? '1 Jahr' : `${n} Jahre`);
const inYears = (n) => (n === 1 ? '1 Jahr' : `${n} Jahren`);
const icon = (k, cls = '') => svgIcon(ICONS[k], 'ic ' + k + ' ' + cls);
const LAMP = '<path d="M9 20 10.500 9h3L15 20M9.500 9V5.500h5V9M8 5.500 12 3l4 2.500"/>';
const face = (trait, cls = '') => { const i = svgIcon(trait ? TRAITS[trait].emblem : LAMP, 'face ' + cls); i.style.setProperty('--c', trait ? TRAITS[trait].color : '#ffd27a'); return i; };
const btn = (text, onClick, cls = '', disabled = false) => h('button', { class: 'btn ' + cls, type: 'button', disabled, onClick }, text);
const fill = (t, v) => t.replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
const UNIT = { ore: 'Erz', food: 'Nahrung', gas: 'Gas', freight: 'Frachter', places: 'Plätze', ideas: 'Ideen' };
const LINE = { place: 'Platz', food: 'Nahrung', gas: 'Gas', freight: 'Frachter', ore: 'Erz im Jahr' };

export function mount({ root, game, store }) {
  let g = game;
  let playing = false, fast = false, frac = 0, last = 0, view = null; // view: { kind: 'sys'|'star'|'far'|'goal'|'post', id, slot }
  let draft = { trait: null, from: null }, modal = 0, resume = false, clearAsk = null, ready = false;
  const queue = [];
  root.insertAdjacentHTML('beforebegin', DEFS);

  /* ---------------- Gerüst ---------------- */
  const stat = (k, label, onClick) => { const v = h('b', { class: 'num' }), sub = h('small', { class: 'num' }); return { v, sub, el: h('button', { class: 'stat', type: 'button', 'aria-label': label, onClick }, icon(k), h('span', {}, v, sub)) }; };
  const yearEl = h('b', { class: 'num' });
  const sOre = stat('ore', 'Erz', () => explain('ore')), sFr = stat('freight', 'Frachter', () => explain('freight')), sId = stat('idea', 'Ideen', () => explain('idea')), sPl = stat('place', 'Leute', () => explain('people'));
  const hdr = h('header', { class: 'kh' }, h('div', { class: 'kh-year' }, h('small', { text: 'Jahr' }), yearEl), h('div', { class: 'kh-stats' }, sOre.el, sFr.el, sId.el, sPl.el), btn('?', () => showHelp(), 'btn-ghost help'));
  const map = createMap({ onPick: (id) => pickStar(id), onShip: (id) => pickShip(id) });
  const goalEl = h('section', { class: 'goal', 'aria-label': 'Nächstes Ziel' });
  const playB = h('button', { class: 'btn btn-primary play', type: 'button', onClick: () => (playing ? stop() : start()) });
  const fastB = h('button', { class: 'btn btn-ghost fast', type: 'button', 'aria-label': 'Tempo', text: '×1', onClick: () => { fast = !fast; fastB.textContent = fast ? '×3' : '×1'; } });
  const postB = btn('Post', () => open({ kind: 'post' }), 'nav');
  const foot = h('footer', { class: 'kf' }, goalEl, h('div', { class: 'kf-row' }, playB, fastB, postB));
  const sheetEl = h('section', { class: 'sheet', hidden: true });
  const toasts = h('div', { class: 'toasts' });
  root.classList.add('kimm');
  root.append(hdr, h('main', { class: 'sky' }, map.el), foot, sheetEl, toasts);
  const toast = createToaster(toasts, { max: 2 });
  const save = () => store.save(g);
  const show = (o) => { modal++; const d = openModal({ ...o, onClose: () => { modal--; o.onClose?.(); pump(); } }); d.el.scrollTop = 0; return d; };
  const starName = (id) => (id === 'far' ? 'Hinter der Kimm' : g.stars[id].name);

  /* ---------------- Uhr ---------------- */
  function start() {
    if (modal || queue.length || g.pick) return pump();
    if (view?.kind !== 'sys') view = null; // Im System darf die Zeit weiterlaufen
    ready = !!todo(); playing = true; refresh();
  }
  function stop() { playing = resume = false; refresh(); }
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(100, ts - last);
    last = ts;
    if (playing) { frac += dt / (YEAR_MS / (fast ? 3 : 1)); if (frac >= 1) { frac = 0; year(); } }
    map.move(g.year + frac);
  }
  function year() {
    const got = L.step(g);
    save();
    for (const e of got) {
      const c = e.star != null && g.sys[e.star] ? g.sys[e.star].copy.name : '';
      if (e.kind === 'built') toast(`${starName(e.star)}: ${BUILD[e.b].name} fertig` + (e.lv > 1 ? ` (Stufe ${e.lv})` : ''), { kind: 'good', ms: 2200 });
      else if (e.kind === 'started') toast(e.far ? 'Der letzte Flug beginnt.' : e.horch ? `Der Horchposten auf ${starName(e.star)} wird gebaut.` : e.to != null ? `Die Kopie nach ${starName(e.to)} ist unterwegs.` : `Das Erz reicht: ${BUILD[e.b].name} ${e.star ? 'auf ' + starName(e.star) : 'im Hafen'}, der Bau beginnt.`, { kind: 'good', ms: 2600 });
      else if (e.kind === 'stubborn') toast(SAY.stubborn, { title: `${c}, ${starName(e.star)}`, ms: 5000 });
      else if (e.kind === 'note') toast(SAY[e.key], { title: `${c}, ${starName(e.star)}`, ms: 6000 });
      else if (e.kind === 'alone') { const a = g.asks.find((x) => x.id === e.id), o = ASKS[a.ask].opts[a.opt]; toast(`Du hast nicht geantwortet, also habe ich entschieden: ${o.label}. ${o.then}`, { title: `${c}, ${starName(e.star)}`, ms: 8000 }); }
      else if (e.kind === 'left') toast('1.000 Leute sind weitergezogen, weil zu lange etwas gefehlt hat.', { title: starName(e.star), ms: 7000 });
      else if (e.kind === 'letter') toast(LETTERS[e.i], { title: `${c}, ${starName(e.star)}`, ms: 9000 });
      else if (e.kind !== 'idea') queue.push(e);
    }
    if (queue.length || g.pick) {
      resume = playing && !queue.some((e) => ['land', 'ship', 'hunger'].includes(e.kind));
      playing = false;
    } else if (playing && (canHostNow() || newChance())) playing = false; // Es gibt etwas zu tun
    refresh(); pump();
  }
  /** Ein Vorhaben, das für die Liste nützlich und jetzt bezahlbar ist. */
  const todo = () => { if (g.wants.length) return null; const t = firstMiss(L.tasks(g))?.tip; return t && !t.swap && (t.price ?? t.cost) <= g.ore ? t : null; };
  /** Hält einmal an, wenn nach einer Weile ohne Möglichkeiten wieder etwas gebaut werden kann. */
  function newChance() { const was = ready; ready = !!todo(); return ready && !was; }
  /** Wartet ein Schiff, für das gerade Platz geworden ist? Nur beim ersten Mal anhalten. */
  function canHostNow() {
    const h0 = docked();
    if (!h0) return false;
    const n = L.canHost(g, h0.n, h0.wish === 'eins'), ok = n >= (h0.wish === 'eins' ? h0.all : 1);
    const was = h0.told || 0;
    h0.told = ok ? n : 0;
    if (ok && n > was) { toast(`Für ${people(n)} von der ${SHIPS[h0.id].name} ist jetzt Platz.`, { kind: 'good', title: 'Im Hafen' }); return true; }
    return false;
  }
  const docked = () => L.tasks(g)?.ship.state === 'dock' ? L.tasks(g).ship : null;
  function pump() {
    if (modal) return;
    refresh();
    if (queue.length) return showEvent(queue.shift());
    if (g.pick) return showIdea();
    if (resume && (!view || view.kind === 'sys')) { resume = false; start(); }
    resume = false;
  }

  /* ---------------- Ereignisse ---------------- */
  const who = (star) => { const s = g.sys[star]; return h('div', { class: 'from' }, face(s.copy.trait), h('div', {}, h('b', { text: s.id ? `${s.copy.name}, ${starName(star)}` : 'Hafen' }), h('small', { text: `Jahr ${g.year}` }))); };
  const says = (t) => h('p', { class: 'says', text: t });
  const art = (k, b, lv) => h('div', { class: 'art', ref: k }, (() => { const d = h('div'); d.innerHTML = planet(k, b, lv); return d; })());
  function showEvent(e) {
    const s = g.sys[e.star];
    if (e.kind === 'land') {
      return show({ title: `Du bist jetzt auch ${s.copy.name}`, body: h('div', { class: 'stack' }, h('div', { class: 'arts' }, [...new Set(L.bodies(g, s))].map((k) => art(k))), who(e.star), says(fill(SAY.land[s.copy.trait], { s: starName(e.star) }))), actions: [{ label: 'Umsehen und bauen', kind: 'primary', onClick: () => open({ kind: 'sys', id: e.star }) }] });
    }
    if (e.kind === 'ship') { if (g.ships[e.ship].state !== 'dock') return pump(); return showShip(e.ship); }
    if (e.kind === 'settled') {
      const x = SHIPS[e.ship];
      const first = !g.log.some((l) => l.kind === 'settled' && l.ship === e.ship && (l.star !== e.star || l.year !== g.year));
      if (!first) { toast(`${people(e.k)} von der ${x.name} sind angekommen.`, { title: starName(e.star), kind: 'good' }); return pump(); }
      const start1 = g.log.filter((l) => l.kind === 'settled').length === 1;
      return show({ title: `${people(e.k)} Leute, ein neues Zuhause`, body: h('div', { class: 'stack' }, h('div', { class: 'arts' }, art(g.stars[e.star].life, 'haus', 2)), says(x.settled), e.wish ? h('p', { class: 'note', text: `Wunsch erfüllt: ${T.ideaWish} Ideen dazu.` }) : null, start1 ? h('p', { class: 'note', text: 'Darum geht es. Leute, denen nichts fehlt, bringen dir jedes Jahr Ideen, und aus Ideen wird neue Technik.' }) : null), actions: [{ label: 'Weiter', kind: 'primary' }] });
    }
    if (e.kind === 'gone') return show({ title: `Die ${SHIPS[e.ship].name} fliegt weiter`, body: h('div', { class: 'stack' }, says(`${SHIPS[e.ship].who} funkt: „Wir können nicht länger warten. Mach dir keine Vorwürfe, irgendwo wird schon Licht sein.“`), h('p', { class: 'note', text: `${people(e.n)} Leute sind nicht geblieben. Das Schiff hat Bauteile dagelassen: ${T.drop} Erz.` })), actions: [{ label: 'Weiter', kind: 'primary' }] });
    if (e.kind === 'hunger') { const w = L.supply(g).worlds[e.star]; if (!w || w.ok) return pump(); return show({ title: `Auf ${starName(e.star)} fehlt etwas`, body: h('div', { class: 'stack' }, who(e.star), says(SAY.hungry), h('p', { class: 'note', text: `${lackLine(w)} Alle ${T.hungerYears} Jahre ziehen sonst 1.000 Leute weiter.` })), actions: [{ label: 'Hinsehen', kind: 'primary', onClick: () => open({ kind: 'sys', id: e.star }) }] }); }
    if (e.kind === 'ask') return showAsk(g.asks.find((a) => a.id === e.id));
    if (e.kind === 'klopf') return show({ title: 'Das Klopfen', body: h('div', { class: 'stack' }, who(e.star), says(KLOPF[e.n - 1]), h('p', { class: 'note', text: ['Es klopft an drei Orten. Der Posten lotst nebenbei Schiffe: 5 Frachter mehr.', 'Beim Lauschen kam eine Menge zusammen: genug Ideen für die nächste Technik.', 'Ganz oben auf der Karte ist jetzt ein Licht. Dorthin geht nur ein einziger, weiter Flug.'][e.n - 1] })), actions: [{ label: 'Weiter', kind: 'primary' }] });
    if (e.kind === 'far') return show({ title: 'Hinter der Kimm', body: h('div', { class: 'stack' }, h('div', { class: 'from' }, face(null), h('div', {}, h('b', { text: g.far.name }), h('small', { text: `Jahr ${g.year}, weiter draußen als alle anderen` }))), says(FAR), h('p', { class: 'note', text: `Ein zehntes Schiff ist unterwegs: ${people(T.guest.n)} Leute, in ${inYears(T.guest.after)}.` })), actions: [{ label: 'Zurückblinken', kind: 'primary' }] });
    if (e.kind === 'end') return showEnd();
    pump();
  }
  function showAsk(a) {
    if (!a || a.opt != null) return pump();
    const x = ASKS[a.ask];
    let d;
    const pick = (i) => { if (!L.answer(g, a.id, i)) return; save(); d.close(); toast(x.opts[i].then, { title: `${g.sys[a.star].copy.name}, ${starName(a.star)}`, ms: 6000 }); };
    d = show({ title: x.title, body: h('div', { class: 'stack' }, who(a.star), says(x.text), x.opts.map((o, i) => { const c = L.askCost(a.ask, i), no = c > g.ore; return h('button', { class: 'btn option', type: 'button', disabled: no, onClick: () => pick(i) }, h('b', { text: o.label }), h('span', { text: o.hint + (no ? ` Du hast nur ${num(g.ore)} Erz.` : '') })); })), actions: [{ label: `Später (bis Jahr ${a.until})`, kind: 'ghost' }] });
  }
  function showIdea() {
    let d;
    const from = Object.values(g.sys).sort((a, b) => b.pop - a.pop || a.id - b.id)[0].id;
    d = show({ title: 'Eine gute Idee', dismissible: false, body: h('div', { class: 'stack' }, h('p', { text: `Sie kommt aus ${from ? starName(from) : 'dem Hafen'} und läuft von dort mit Lichtgeschwindigkeit los. Auf der Karte siehst du den Ring. Sie gilt überall dort, wo er schon war.` }), g.pick.map((id) => h('button', { class: 'btn option', type: 'button', onClick: () => { L.pickTech(g, id); save(); d.close(); } }, h('b', { text: TECH[id].name }), h('span', { text: TECH[id].desc })))) });
  }

  /* ---------------- Schiffe ---------------- */
  function pickShip(id) { const x = g.ships[id]; if (x.state === 'dock') { playing = false; showShip(id); } else open({ kind: 'goal' }); }
  function showShip(id) {
    const x = g.ships[id], t = SHIPS[id];
    let d;
    const body = h('div', { class: 'stack' });
    const go = (star, k) => { if (!L.settle(g, id, star, k)) return; save(); refresh(); toast(`${people(k)} fliegen nach ${starName(star)}.`, { kind: 'good' }); if (x.n) paint(); else d.close(); };
    const paint = () => {
      const worlds = Object.values(g.sys).filter((s) => g.stars[s.id].life);
      const rows = worlds.map((s) => {
        const max = L.hostMax(g, s.id, x.n), fr = L.free(g, s), all = x.wish !== 'eins' || max >= x.all;
        const why = max && all ? '' : !fr ? 'Kein Platz frei. Es fehlen Häuser.' : x.wish === 'eins' && fr < x.all ? `Nur ${people(fr)} Plätze, es müssen alle zusammen hierher.` : lack(s, Math.min(fr, max + 1));
        const wish = max && x.wish && x.wish !== 'eins' && L.wishOk(g, x, s.id), v0 = L.supply(g), v1 = max ? L.supply(g, { star: s.id, n: max }) : v0;
        const gas = v1.worlds[s.id] ? v1.worlds[s.id].need.gas - (v0.worlds[s.id]?.need.gas || 0) : 0, fr2 = v1.used - v0.used;
        const cost = max && all ? [fr2 > 0 ? `${fr2} Frachter` : null, gas ? `${gas} Gas` : null].filter(Boolean) : [];
        const limit = max && max < Math.min(x.n, fr) ? lack(s, max + 1) : '', city = max && s.pop + s.coming < T.city && s.pop + s.coming + max >= T.city;
        return h('div', { class: 'world' }, art(g.stars[s.id].life, s.pop ? 'haus' : null, s.pop ? 2 : 0), h('div', {}, h('b', { text: starName(s.id) }), h('small', { text: `${people(s.pop + s.coming)} Leute, ${people(fr)} Plätze frei` }), why || limit ? h('small', { class: 'bad', text: why || limit }) : null, max && all ? h('small', { text: cost.length ? `Bindet ${cost.join(' und ')}` : 'Alles Nötige kommt von hier' }) : null, city ? h('small', { class: 'good', text: `Wird zur Stadt: +${T.cityFreight} Frachter, +${T.cityIdeas} Ideen` }) : null, wish ? h('small', { class: 'good', text: `So hatten sie es sich gewünscht (${T.ideaWish} Ideen)` }) : null),
          max && all ? h('div', { class: 'amount' }, btn(`${people(max)} hierher`, () => go(s.id, max), 'btn-primary'), max > 1 && x.wish !== 'eins' ? btn('nur 1.000', () => go(s.id, 1), 'btn-ghost') : null) : null);
      });
      body.replaceChildren(h('div', { class: 'from' }, svgIcon(ICONS.freight, 'face ship'), h('div', {}, h('b', { text: `${t.who}, ${t.name}` }), h('small', { text: x.until == null ? 'wartet, solange es dauert' : `wartet bis Jahr ${x.until}` }))),
        x.n === x.all ? says(t.hello) : h('p', { text: `Noch ${people(x.n)} an Bord.` }), ...(x.wish ? [h('p', { class: 'note', text: WISHES[x.wish] })] : []),
        h('h3', { text: `Wohin mit ${people(x.n)} Leuten?` }), ...(rows.length ? rows : [h('p', { text: 'Du hast noch keine Welt, auf der man leben kann.' })]));
    };
    paint();
    d = show({ title: `Die ${t.name} ist da`, body, actions: [{ label: 'Später', kind: 'ghost' }] });
  }
  const lackLine = (w) => ['food', 'gas'].filter((k) => w.miss[k]).map((k) => `Es fehlt ${w.miss[k]} ${UNIT[k]}. ` + (w.why[k] === 'freight' ? 'Es gibt welche, aber zu wenige Frachter.' : 'Nirgends ist etwas übrig.')).join(' ');
  function lack(s, n) {
    const v = L.supply(g, { star: s.id, n }), w = v.worlds[s.id];
    if (w.ok) return 'Dann fehlt es anderswo.';
    const k = w.miss.food ? 'food' : 'gas';
    return w.why[k] === 'freight' ? `Für mehr fehlen Frachter, die ${UNIT[k]} herbringen.` : `Für mehr fehlt ${UNIT[k]}.`;
  }

  /* ---------------- Ziel ---------------- */
  const total = () => g.ships.reduce((a, s) => a + s.all, 0);
  const dueIn = (x) => (x.state === 'dock' ? (x.until == null ? 'wartet im Hafen' : `noch ${years(x.until - g.year)} da`) : x.at <= g.year ? 'kommt gleich' : `in ${inYears(x.at - g.year)}`);
  function tipText(t, short) {
    if (!t) return null;
    if (t.busy) return `${g.sys[t.wait].copy.name} baut noch bis Jahr ${t.year}`;
    if (t.wait != null) return `${starName(t.wait)} wird im Jahr ${t.year} erreicht`;
    if (t.swap) return `Mine ${t.star ? 'auf ' + starName(t.star) : 'im Hafen'} gegen ${BUILD[t.b].name} tauschen`;
    if (t.to != null) return (t.scout ? 'Weiter hinaus: ' : '') + `Kopie nach ${starName(t.to)} schicken`;
    const at = t.star ? `auf ${starName(t.star)}` : 'im Hafen';
    return `${BUILD[t.b].name} ${at} ${t.lv > 1 ? 'ausbauen' : 'bauen'}`;
  }
  const goTip = (t) => { if (!t) return; if (t.busy) return open({ kind: 'sys', id: t.wait }); if (t.wait != null) return open({ kind: 'star', id: t.wait }); if (t.to != null) return open({ kind: 'star', id: t.to }); open({ kind: 'sys', id: t.star, slot: t.slot, b: t.b }); };
  const firstMiss = (x) => { const l = x?.lines || []; const left = x ? (x.ship.until ?? x.ship.at) - g.year : 0; const ore = l.find((y) => y.k === 'ore' && y.tip && y.tip.wait == null); if (ore && left > 9 && !(g.year < 3 && !g.sent)) return ore; if (ore && !l.some((y) => y !== ore && y.tip && y.tip.wait == null)) return ore; return l.find((y) => y.tip && y.tip.wait == null) || null; };
  const lineChip = (l) => h('span', { class: 'chip ' + l.state }, icon({ place: 'place', food: 'food', gas: 'gas', freight: 'freight', ore: 'ore' }[l.k]), h('span', { text: l.state === 'ok' ? '✓' : l.state === 'soon' ? 'im Bau' : l.k === 'place' || l.k === 'food' || l.k === 'gas' || l.k === 'ore' ? `${Math.max(0, l.have)}/${l.want}` : 'zu wenig' }));
  function buildGoal() {
    const x = L.tasks(g);
    if (!x) {
      const moving = g.trips.length;
      return [h('div', { class: 'goal-t' }, h('b', { text: g.done ? 'Alle Schiffe sind versorgt oder weitergeflogen' : moving ? 'Die letzten Leute sind unterwegs' : 'Kein Schiff mehr unterwegs' })), ...(g.done ? [h('p', { class: 'muted small', text: g.far && g.far.arr == null ? 'Ganz oben brennt noch ein fremdes Licht.' : 'Du kannst weiterbauen oder unter ? neu anfangen.' })] : [])];
    }
    const s = x.ship, dock = s.state === 'dock', m = firstMiss(x);
    const LACK = { place: 'Es fehlen Plätze', food: 'Es fehlt Nahrung', gas: 'Es fehlt Gas', freight: 'Es fehlen Frachter', ore: 'Mehr Erz wäre gut' }, guided = s.id < 2;
    const miss = x.lines.filter((l) => l.state === 'miss'), wait = miss.find((l) => l.tip?.wait != null)?.tip, more = g.ships.filter((q) => q !== s && q.state === 'dock').length;
    const now = dock && L.canHost(g, s.n, s.wish === 'eins') >= (s.wish === 'eins' ? s.all : 1);
    return [h('button', { class: 'goal-t', type: 'button', onClick: () => open({ kind: 'goal' }), 'aria-label': 'Ziel ansehen' }, h('b', { text: `${SHIPS[s.id].name}: ${people(s.n)} Leute` }), h('span', { class: dock && s.until != null && s.until - g.year < 5 ? 'bad' : 'muted', text: dueIn(s) + (more ? `, +${more} weiteres` : '') })),
      h('div', { class: 'chips' }, x.lines.map(lineChip)),
      now ? btn('Leute verteilen', () => pickShip(s.id), 'tip go') : m ? (guided ? h('button', { class: 'btn tip', type: 'button', onClick: () => goTip(m.tip) }, h('span', { text: tipText(m.tip) }), icon('move')) : h('button', { class: 'btn tip soft', type: 'button', onClick: () => open({ kind: 'goal' }) }, h('span', { text: LACK[m.k] }), h('span', { class: 'muted small', text: 'Hilf mir' }))) : h('p', { class: 'muted small', text: x.ready ? 'Alles bereit. Lass die Zeit laufen.' : x.soon ? 'Alles Nötige ist im Bau.' : wait ? cap1(tipText(wait)) + '.' : 'Dafür gibt es gerade keinen einfachen Weg. Baue etwas um oder erschließe einen neuen Stern.' })];
  }
  const NEED = { place: 'Häuser gibt es nur auf milden und rauen Welten.', food: '1.000 Leute essen 1 Nahrung im Jahr. Sie wächst auf Feldern (milde Welt) und in Gewächshäusern (Fels, mit Eispumpe im selben System).', gas: 'Auf rauen Welten brauchen 1.000 Leute 1 Gas zum Heizen. Es kommt vom Gasriesen.', freight: 'Was nicht vor Ort entsteht, fahren Frachter: 1 Frachter je Einheit und Sprung. Werften auf Asteroidengürteln bauen mehr. Kürzere Wege helfen auch.', ore: 'Das ist nur ein Richtwert: So viel Erz solltest du um diese Zeit im Jahr fördern, um mitzukommen.' };
  function goalView() {
    const x = L.tasks(g), next = L.nextShips(g).filter((s) => s !== x?.ship);
    const out = [head(svgIcon(ICONS.freight, 'face ship'), x ? `${SHIPS[x.ship.id].name}: ${people(x.ship.n)} Leute` : 'Schiffe', x ? cap1(dueIn(x.ship)) + (x.ship.wish ? '. ' + WISHES[x.ship.wish] : '') : '')];
    if (x) out.push(h('p', { text: 'Das brauchst du, damit alle bleiben können:' }), h('ul', { class: 'needs' }, x.lines.map((l) => h('li', { class: l.state }, icon({ place: 'place', food: 'food', gas: 'gas', freight: 'freight', ore: 'ore' }[l.k]), h('div', {}, h('b', { text: l.k === 'place' ? `${people(Math.max(0, l.have))} von ${people(l.want)} Plätzen frei` : l.k === 'freight' ? `${l.have} Frachter frei${l.state === 'miss' ? ', das reicht für die Wege nicht' : ''}` : l.k === 'ore' ? `${l.have} von ${l.want} Erz im Jahr` : `${Math.max(0, l.have)} von ${l.want} ${UNIT[l.k]} übrig` }), h('small', { text: l.state === 'soon' ? 'Das Fehlende ist schon im Bau.' : NEED[l.k] }), l.tip ? h('button', { class: 'btn tip', type: 'button', onClick: () => goTip(l.tip) }, h('span', { text: 'Zum Beispiel: ' + tipText(l.tip) }), icon('move')) : null)))));
    if (x) out.push(h('p', { class: 'muted small', text: 'Die Vorschläge sind der einfachste Weg, nicht immer der beste. Wer auch an das übernächste Schiff denkt, kommt weiter.' }));
    if (next.length) out.push(h('h3', { text: 'Danach' }), ...next.map((s) => h('p', {}, h('b', { text: `${SHIPS[s.id].name}, ${people(s.n)} Leute` }), ` ${dueIn(s)}` + (s.wish ? `. ${WISHES[s.wish]}` : ''))));
    const r = T.ranks.filter((q) => g.housed >= q).length;
    out.push(h('h3', { text: 'Bisher zu Hause' }), h('p', { text: `${people(g.housed)} von ${people(total())} Leuten.` + (r < T.ranks.length ? ` Ab ${people(T.ranks[r])} erreichst du „${ENDS[r + 1][0]}“.` : '') }));
    return out;
  }

  /* ---------------- Blätter ---------------- */
  function pickStar(id) { if (id === 'far') return open({ kind: 'far' }); const a = g.asks.find((x) => x.star === id && x.opt == null); if (a) { playing = resume = false; open({ kind: 'sys', id }); return showAsk(a); } open(g.sys[id] ? { kind: 'sys', id } : { kind: 'star', id }); }
  function open(v) { playing = resume = false; view = v; clearAsk = null; if (v.kind === 'star') draft = { trait: null, from: null }; refresh(); sheetEl.scrollTop = 0; if (v.slot != null) sheetEl.querySelector('.slot.point')?.scrollIntoView({ block: 'center' }); }
  function close() { view = null; refresh(); }
  const head = (ic, title, sub, nav) => h('div', { class: 'sheet-head' }, ic, h('div', {}, h('h2', { text: title }), sub ? h('p', { class: 'muted', text: sub }) : null), nav || null, h('button', { class: 'btn btn-ghost x', type: 'button', 'aria-label': 'Zurück zur Karte', text: '✕', onClick: close }));
  const act = (f) => () => { const r = f(); if (r) { clearAsk = null; if (r !== 'full') view = { ...view, slot: null, b: null }; save(); refresh(); note(r); } };
  const note = (r, ok) => (r === 'want' ? toast(g.wants.length > 1 ? `Vorgemerkt als Nummer ${g.wants.length}. Der Reihe nach geht es von selbst los.` : 'Vorgemerkt. Es geht von selbst los, sobald genug Erz da ist.') : r === 'full' ? toast('Du sparst schon auf drei Dinge. Streich erst eins von der Liste.') : ok && toast(ok, { kind: 'good' }));
  const waitOre = (c) => { const n = Math.ceil((c - g.ore) / Math.max(0.1, L.income(g))); return n <= 0 ? null : `in ${n} J`; };
  const gain = (y, z) => Object.keys(y).map((k) => ({ k, n: y[k] - (z ? z[k] : 0) })).filter((x) => x.n);
  const gainText = (y, z) => gain(y, z).map((x) => (x.k === 'places' ? `+${people(x.n)} Plätze` : `+${one(x.n)} ${UNIT[x.k]}`)).join(', ');

  /** Zwei Bauplätze auf derselben Welt heißen Nord und Süd. */
  const siteName = (s, i) => { const b = L.bodies(g, s), k = b[i], same = b.map((x, q) => (x === k ? q : -1)).filter((q) => q >= 0); return BODIES[k].name + (L.isLife(k) && same.length > 1 ? (same[0] === i ? ', Nordseite' : ', Südseite') : same.length > 1 ? ` ${same.indexOf(i) + 1}` : ''); };
  function slotCard(s, i) {
    const k = L.bodies(g, s)[i], x = s.slots[i], jobs = s.queue.filter((j) => j.slot === i), j = jobs[0], ch = L.choices(g, s, i), y = L.yields(g, s, i);
    const big = !x.b && !jobs.length;
    const price = (c) => { return L.wanted(g, { star: s.id, slot: i, b: c.b }) ? 'vorgemerkt' : g.ore >= c.cost || g.wants.length ? `${c.cost} Erz` : `${c.cost} Erz, ${waitOre(c.cost)}`; };
    const out = h('div', { class: 'slot' + (view.slot === i ? ' point' : '') }, art(k, j && !x.b ? null : x.b, x.lv));
    const body = h('div', { class: 'slot-b' });
    out.append(body);
    if (x.b) {
      body.append(h('div', { class: 'row' }, h('b', { text: BUILD[x.b].name }), h('small', { class: 'muted', text: siteName(s, i) }), h('span', { class: 'pips', 'aria-label': `Stufe ${x.lv}` }, Array.from({ length: s.copy.trait === 'gruendlich' || x.lv > 2 ? (T.build[x.b].cost.length) : Math.min(2, T.build[x.b].cost.length) }, (_, q) => h('i', { class: q < x.lv ? 'on' : '' })))),
        h('small', { text: x.b === 'pumpe' ? 'Gewächshäuser können hier arbeiten' + (x.lv > 1 ? ' und bringen die Hälfte mehr' : '') : (gainText(y) || 'ruht gerade') + (x.b === 'haus' || x.b === 'werft' ? '' : ' im Jahr') + (['mine', 'haus', 'feld', 'gewaechs'].includes(x.b) && s.slots.some((q, z) => z !== i && q.b === x.b) ? ' (Doppelt gebaut: +1 dabei)' : '') }));
    } else body.append(h('div', { class: 'row' }, h('b', { text: siteName(s, i) })), h('small', { text: jobs.length ? '' : BODIES[k].hint }));
    for (const q of jobs) body.append(h('div', { class: 'job' }, h('small', { text: `${BUILD[q.b].name}, Stufe ${q.lv}: ${q.left < q.time || s.queue[0] === q ? `noch ${years(q.left)}` : 'kommt danach dran'}` }), h('div', { class: 'bar' }, h('i', { style: { width: Math.round((1 - q.left / q.time) * 100) + '%' } }))));
    if (big) body.append(h('div', { class: 'opts' }, ch.map((c) => { const lvY = L.yields(g, s, i, c.b, 1); return h('button', { class: 'opt' + (view.slot === i && view.b === c.b && !c.no ? ' point' : ''), type: 'button', disabled: !!c.no, onClick: act(() => L.build(g, s.id, i, c.b)) }, icon(c.b), h('span', {}, h('b', { text: BUILD[c.b].name }), h('small', { text: c.no ? WHY[c.no] : c.b === 'pumpe' ? 'für Gewächshäuser' : c.b === 'gewaechs' && !lvY.food ? `+${T.build.gewaechs.out[0]} Nahrung mit Pumpe` : gainText(lvY) })), h('span', { class: 'price num' }, price(c), h('small', { text: years(c.time) }))); })));
    else for (const c of ch) if (c.lv > x.lv && !(c.no === 'care')) { const base = jobs.length ? L.yields(g, s, i, jobs.at(-1).b, jobs.at(-1).lv) : y; body.append(h('button', { class: 'opt' + (view.slot === i && view.b === c.b && !c.no ? ' point' : ''), type: 'button', disabled: !!c.no, onClick: act(() => L.build(g, s.id, i, c.b)) }, h('span', {}, h('b', { text: `Stufe ${c.lv}` }), h('small', { text: c.no ? WHY[c.no] : c.b === 'pumpe' ? 'Gewächshäuser hier: Hälfte mehr' : gainText(L.yields(g, s, i, c.b, c.lv), base) })), h('span', { class: 'price num' }, price(c), h('small', { text: years(c.time) })))); }
    if (L.canClear(g, s, i)) body.append(clearAsk === i ? h('div', { class: 'row' }, h('small', { text: `Wirklich? Du bekommst ${L.refund(s, i)} Erz zurück.` }), btn('Abreißen', act(() => { const r = L.clear(g, s.id, i); return r; }), 'mini danger')) : h('button', { class: 'link', type: 'button', text: 'Abreißen und anders nutzen', onClick: () => { clearAsk = i; refresh(); } }));
    return out;
  }
  function sysView(id) {
    const s = g.sys[id], t = s.copy.trait && TRAITS[s.copy.trait], v = L.supply(g), w = v.worlds[id], out = L.output(g, s);
    const own = Object.keys(g.sys).map(Number), at = own.indexOf(id), go = (d) => () => open({ kind: 'sys', id: own[(at + d + own.length) % own.length] });
    const told = g.asks.filter((x) => x.star === id && x.opt != null).at(-1);
    const line = !id ? SAY.home : s.busy > g.year ? SAY.look : s.rest > g.year ? SAY.rest : w && !w.ok ? SAY.hungry : g.year - s.since < 2 ? fill(SAY.land[s.copy.trait], { s: starName(id) }) : told && g.year - told.year < 14 ? ASKS[told.ask].opts[told.opt].then : s.pop && !s.queue.length ? SAY.folk[L.isCity(s) ? 2 : s.pop > 2 ? 1 : 0] : SAY[s.queue.length ? 'busy' : 'idle'][s.copy.trait];
    const nav = own.length > 1 ? h('div', { class: 'arrows' }, h('button', { class: 'btn btn-ghost x', type: 'button', 'aria-label': 'Vorige Kopie', text: '‹', onClick: go(-1) }), h('button', { class: 'btn btn-ghost x', type: 'button', 'aria-label': 'Nächste Kopie', text: '›', onClick: go(1) })) : null;
    const res = [head(face(s.copy.trait), id ? `Du bist ${s.copy.name}` : 'Du bist der Hafen', id ? `${starName(id)}, seit ${inYears(Math.max(1, g.year - s.since))}. ${s.copy.by === 'Du' ? 'Vom Hafen gekommen' : `Kopie von ${s.copy.by}`}` : 'Hier kommen die Schiffe an', nav), h('p', { class: 'says small-s', text: `„${line}“` })];
    if (t) res.push(h('p', { class: 'who' }, h('b', { style: { color: t.color }, text: cap1(t.name) + '. ' }), t.plus + ' ', h('span', { class: 'minus', text: t.minus })));
    const a = g.asks.find((x) => x.star === id && x.opt == null);
    if (a) res.push(btn(`Frage: ${ASKS[a.ask].title}`, () => showAsk(a), 'btn-primary'));
    if (g.stars[id].life) {
      const row = (k) => { const n = w.need[k]; if (!n) return null; const miss = w.miss[k], src = v.flows.filter((f) => f.to === id && f.k === k); return h('li', { class: miss ? 'miss' : 'ok' }, icon(k), h('span', { text: miss ? `Es fehlt ${miss} ${UNIT[k]}. ` + (w.why[k] === 'freight' ? 'Es gibt welche, aber zu wenige Frachter.' : 'Nirgends ist etwas übrig.') : `${n} ${UNIT[k]} im Jahr` + (src.length ? `, davon ${src.map((f) => `${f.n} aus ${starName(f.from)}`).join(', ')}` : ', alles von hier') })); };
      const total = L.places(g, s);
      res.push(h('div', { class: 'people' }, h('b', { text: total ? `${people(s.pop)} von ${people(total)} Plätzen bewohnt` + (L.isCity(s) ? ` (Stadt: +${T.cityFreight} Frachter, +${T.cityIdeas} Ideen)` : '') + (s.coming ? `, ${people(s.coming)} kommen` : '') : 'Hier könnten Leute wohnen. Es fehlen Häuser.' }), w ? h('ul', { class: 'supply' }, row('food'), row('gas')) : null,
        w && Object.values(v.worlds).some((q) => !q.ok) && Object.keys(v.worlds).length > 1 ? h('button', { class: 'btn seg' + (s.first ? ' on' : ''), type: 'button', 'aria-pressed': String(s.first), onClick: () => { s.first = !s.first; save(); refresh(); } }, s.first ? 'Wird zuerst versorgt' : 'Zuerst versorgen') : null));
    }
    const sends = Object.entries(v.flows.filter((f) => f.from === id).reduce((m, f) => { (m[f.k] ||= []).push(`${f.n} nach ${starName(f.to)}`); return m; }, {}));
    const extra = Object.entries(s.fx).filter(([k, n]) => UNIT[k] && n);
    if (sends.length || extra.length) res.push(h('ul', { class: 'supply' }, sends.map(([k, l]) => h('li', { class: 'ok' }, icon(k), h('span', { text: `Schickt ${UNIT[k]}: ${l.join(', ')}` }))), extra.map(([k, n]) => h('li', { class: 'ok' }, icon({ ideas: 'idea' }[k] || k), h('span', { text: `Besonderheit: +${one(n)} ${UNIT[k]}` })))));
    if (g.stars[id].klopf) res.push(h('div', { class: 'people' }, h('div', { class: 'row' }, icon('horch'), h('span', { style: { flex: 1 }, text: s.horch == null ? 'Tief im Fels klopft etwas, alle elf Stunden.' : s.horch > g.year ? `Der Horchposten ist im Jahr ${s.horch} fertig.` : 'Der Horchposten hört dem Klopfen zu.' })), s.horch == null ? h('button', { class: 'btn seg', type: 'button', disabled: !!L.wanted(g, { star: id, horch: true }), onClick: act(() => L.listen(g, id)) }, L.wanted(g, { star: id, horch: true }) ? 'Vorgemerkt' : `Horchposten bauen, ${T.horchCost} Erz`, h('small', { text: 'Braucht keinen Bauplatz. Jeder der drei Posten bringt etwas anderes.' })) : null));
    res.push(h('div', { class: 'slots' }, s.slots.map((_, i) => slotCard(s, i))));
    if (s.queue.length) res.push(h('p', { class: 'muted small', text: s.twin ? 'Zu zweit baut ihr an zwei Plätzen zugleich.' : `${s.copy.name === 'Du' ? 'Der Hafen' : s.copy.name} baut eins nach dem anderen, höchstens ${L.queueMax(s) === 1 ? 'ein Auftrag' : L.queueMax(s) + ' Aufträge'} im Voraus.` }));
    const nb = g.stars.filter((x) => g.seen[x.id] && !g.sys[x.id] && L.origins(g, x.id).some((o) => o.from === id));
    if (nb.length) res.push(h('h3', { text: 'Von hier aus erreichbar' }), h('div', { class: 'near' }, nb.map((x) => h('button', { class: 'opt', type: 'button', onClick: () => open({ kind: 'star', id: x.id, from: id }) }, h('span', { class: 'dots' }, x.b.map((k) => h('i', { class: 'd-' + k }))), h('span', {}, h('b', { text: x.name }), h('small', { text: [...new Set(x.b)].map((k) => BODIES[k].name).join(', ') })), icon('move')))));
    return res;
  }

  const traitCard = (id, on, onClick) => h('button', { class: 'trait' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), onClick }, face(id), h('div', {}, h('b', { text: cap1(TRAITS[id].name) }), h('span', { class: 'plus', text: TRAITS[id].plus }), h('span', { class: 'minus', text: TRAITS[id].minus })));
  function starView(id) {
    const s = g.stars[id], f = g.flights.find((x) => x.to === id);
    const res = [head(h('i', { class: 'sun' }), s.name, `${one(L.dist(s, g.stars[0]))} Lichtjahre vom Hafen`)];
    if (!g.seen[id]) return [...res, h('p', { text: 'Von hier aus ist nur ein Lichtpunkt zu sehen. Sitzt eine Kopie höchstens einen Sprung entfernt, erkennst du, was es dort gibt.' })];
    res.push(h('ul', { class: 'bodies' }, [...new Set(s.b)].map((k) => h('li', {}, art(k), h('div', {}, h('b', { text: BODIES[k].name + (s.b.filter((x) => x === k).length > 1 ? (L.isLife(k) ? ', zwei Bauplätze' : ', zweimal') : '') }), h('small', { text: BODIES[k].hint }))))));
    if (s.klopf) res.push(h('p', { class: 'note', text: 'Von hier kommt ein leises Klopfen, alle elf Stunden.' }));
    if (f) return [...res, h('p', { class: 'note', text: `${f.copy.name} (${TRAITS[f.copy.trait].name}) ist unterwegs und landet im Jahr ${f.arr}.` })];
    const o = L.origins(g, id);
    if (!o.length) return [...res, h('p', { class: 'note', text: 'Noch zu weit weg. Sprünge reichen ' + one(L.range(g)) + ' Lichtjahre. Du brauchst eine Kopie auf einem Stern dazwischen.' })];
    if (draft.from == null && view.from != null && o.some((x) => x.from === view.from)) draft.from = view.from;
    const from = o.find((x) => x.from === draft.from) || o[0], w = g.wants.find((x) => x.to === id) || null;
    res.push(h('h3', { text: 'Wen schickst du?' }), h('div', { class: 'traits' }, g.cand.map((t) => traitCard(t, (draft.trait || w?.trait) === t, () => { draft.trait = t; refresh(); }))));
    if (o.length > 1) res.push(h('h3', { text: 'Von wo?' }), h('div', { class: 'mandates' }, o.slice(0, 4).map((x) => h('button', { class: 'btn seg' + (x === from ? ' on' : ''), type: 'button', 'aria-pressed': String(x === from), onClick: () => { draft.from = x.from; refresh(); } }, x.from ? `${g.sys[x.from].copy.name}, ${starName(x.from)}` : 'Hafen', h('small', { text: `${x.cost} Erz, ${years(x.time)}` })))));
    const trait = draft.trait || w?.trait;
    res.push(h('button', { class: 'btn btn-primary btn-big', type: 'button', disabled: !trait || !!w, onClick: () => { const r = L.send(g, id, trait, from.from); if (!r) return; save(); note(r, r === 'ok' && `Eine neue Kopie von dir ist unterwegs nach ${s.name}.`); if (r !== 'full') close(); } }, w ? 'Vorgemerkt' : `Kopie losschicken, ${from.cost} Erz`),
      h('p', { class: 'muted small', text: !trait ? 'Wähle zuerst ein Wesen.' : `Flug: ${years(from.time)}, Ankunft im Jahr ${g.year + from.time + (g.ore < from.cost ? Math.ceil((from.cost - g.ore) / L.income(g)) : 0)}` + (g.ore < from.cost ? ` (erst sparen, ${waitOre(from.cost)})` : '') + '. Jede weitere Kopie wird teurer.' }));
    return res;
  }
  function farView() {
    const f = g.far, res = [head(h('i', { class: 'sun' }), 'Hinter der Kimm', 'Auf keiner Karte ist hier ein Stern')];
    if (f.arr != null && g.year >= f.arr) return [...res, h('p', { class: 'says', text: FAR })];
    if (f.sent != null) return [...res, h('p', { class: 'note', text: `${f.name} ist unterwegs und kommt im Jahr ${f.arr} an.` })];
    const x = L.farFlight(g);
    return [...res, h('p', { text: 'Elf Stunden dunkel, dann ein Schlag Licht. So blinkt ein Leuchtturm. Jemand sollte nachsehen, bevor das letzte Schiff da ist: Vielleicht ist dort noch jemand, der ein Zuhause sucht.' }), h('button', { class: 'btn btn-primary btn-big', type: 'button', disabled: !!L.wanted(g, { far: true }), onClick: () => { const r = L.sendFar(g); if (r) { save(); note(r, r === 'ok' && 'Der weiteste Flug von allen hat begonnen.'); if (r !== 'full') close(); } } }, L.wanted(g, { far: true }) ? 'Vorgemerkt' : `Eine letzte Kopie schicken, ${T.farCost} Erz`), h('p', { class: 'muted small', text: `Sie startet von ${starName(x.from)} und braucht ${years(x.time)}.` })];
  }
  function postView() {
    const text = (e) => ({ land: () => [`${g.sys[e.star].copy.name} landet auf ${starName(e.star)}`, ''], settled: () => [`${people(e.k)} von der ${SHIPS[e.ship].name} ziehen nach ${starName(e.star)}`, SHIPS[e.ship].settled], ship: () => [`Die ${SHIPS[e.ship].name} erreicht den Hafen`, SHIPS[e.ship].hello], gone: () => [`Die ${SHIPS[e.ship].name} fliegt mit ${people(e.n)} Leuten weiter`, ''], letter: () => [`${g.sys[e.star].copy.name}, ${starName(e.star)}`, LETTERS[e.i]], klopf: () => ['Das Klopfen', KLOPF[e.n - 1]], far: () => ['Hinter der Kimm', FAR], ask: () => { const a = g.asks.find((x) => x.id === e.id); return [`${g.sys[e.star].copy.name}: ${ASKS[a.ask].title}`, a.opt == null ? 'Wartet noch auf dich.' : `${ASKS[a.ask].opts[a.opt].label}. ${ASKS[a.ask].opts[a.opt].then}`]; }, hunger: () => [`Auf ${starName(e.star)} fehlt etwas`, ''], left: () => [`1.000 Leute ziehen von ${starName(e.star)} weiter`, ''], stubborn: () => [`${g.sys[e.star].copy.name}, ${starName(e.star)}`, SAY.stubborn], note: () => [`${g.sys[e.star].copy.name}, ${starName(e.star)}`, SAY[e.key]] })[e.kind]?.();
    const l = g.log.slice().reverse().map((e) => ({ e, t: text(e) })).filter((x) => x.t);
    return [head(face(null), 'Logbuch', l.length ? '' : 'Noch ist nichts passiert.'), h('div', { class: 'stack' }, l.map(({ e, t }) => h('div', { class: 'post' }, h('small', { class: 'muted', text: `Jahr ${e.year}` }), h('b', { text: t[0] }), t[1] ? h('p', { class: 'says small-s', text: t[1] }) : null)))];
  }

  /* ---------------- Auffrischen ---------------- */
  function refresh() {
    const v = L.supply(g), goal = L.ideaGoal(g), x = L.tasks(g), m = firstMiss(x);
    yearEl.textContent = g.year;
    sOre.v.textContent = num(g.ore); sOre.sub.textContent = `+${num(L.income(g))}`;
    sFr.v.textContent = v.cap - v.used; sFr.sub.textContent = ` von ${v.cap}`;
    sId.v.textContent = goal ? num(Math.min(g.ideas, goal)) : 'alle'; sId.sub.textContent = goal ? `/${goal}` : '';
    sPl.v.textContent = L.people(g); sPl.sub.textContent = 'Tausend';
    playB.textContent = playing ? 'Anhalten' : 'Zeit laufen lassen';
    goalEl.replaceChildren(...buildGoal());
    g.wants.forEach((w, i) => {
      const c = L.wantCost(g, w), n = w.far ? 'Letzter Flug' : w.horch ? `Horchposten (${starName(w.star)})` : w.to != null ? `Kopie nach ${starName(w.to)}` : `${BUILD[w.b].name} (${starName(w.star)})`;
      if (c != null) goalEl.append(h('div', { class: 'want' }, h('span', { text: i ? `Danach: ${n}, ${c} Erz` : `Spart auf: ${n}, ${num(Math.min(g.ore, c))} von ${c}` }), h('button', { class: 'link', type: 'button', text: 'Streichen', onClick: () => { L.forget(g, i); save(); refresh(); } })));
    });
    const n = g.asks.filter((a) => a.opt == null).length;
    postB.replaceChildren('Logbuch', ...(n ? [h('i', { class: 'badge-n', text: n })] : []));
    map.draw(g, ['sys', 'star'].includes(view?.kind) ? view.id : null, !view && m?.tip && x.ship.id < 2 ? m.tip.to ?? m.tip.star : null);
    map.move(g.year + frac);
    sheetEl.hidden = !view;
    if (view) {
      const y = sheetEl.scrollTop;
      sheetEl.setAttribute('data-kind', view.kind);
      if (view.kind === 'star' && g.sys[view.id]) view = { kind: 'sys', id: view.id };
      sheetEl.replaceChildren(...{ sys: () => sysView(view.id), star: () => starView(view.id), far: farView, goal: goalView, post: postView }[view.kind]());
      sheetEl.scrollTop = y;
    }
  }

  /* ---------------- Anfang, Hilfe, Ende ---------------- */
  function explain(k) {
    const v = L.supply(g), goal = L.ideaGoal(g), rate = L.ideaRate(g, v);
    const t = {
      ore: ['Erz', [`Alle Kopien teilen sich ein Lager: ${num(g.ore)} Erz, ${one(L.income(g))} dazu im Jahr.`, 'Es kommt aus Minen. Alles, was du baust, und jede neue Kopie kostet Erz.']],
      freight: ['Frachter', [`${v.used} von ${v.cap} Frachtern sind unterwegs, ${v.cap - v.used} sind frei.`, 'Sie fahren von selbst Nahrung und Gas dorthin, wo etwas fehlt. Eine Einheit über einen Sprung braucht einen Frachter. Wer nah beieinander baut, spart Frachter. Werften bauen neue.']],
      idea: ['Ideen', [`${num(g.ideas)} Ideen, ${one(rate)} dazu im Jahr.` + (goal ? ` Bei ${goal} suchst du dir eine neue Technik aus.` : ' Du kennst schon alle Techniken.'), 'Je 1.000 Leute, denen nichts fehlt, bringen eine Idee im Jahr. Auch Landungen und erfüllte Wünsche zählen.', ...Object.entries(g.techs).map(([id]) => `${TECH[id].name}: ${TECH[id].desc}`)]],
      people: ['Leute', [`${people(L.people(g))} Leute haben ein Zuhause.`, `Insgesamt wollen ${people(total())} hierher.`]],
    }[k];
    playing = resume = false;
    show({ title: t[0], body: h('div', { class: 'stack' }, t[1].map((x) => h('p', { text: x }))), actions: [{ label: 'Gut', kind: 'primary' }] });
  }
  const showIntro = () => show({ title: 'Hinter der Kimm', dismissible: false, body: h('div', { class: 'stack intro' }, INTRO.map((t) => h('p', { text: t })), h('p', { class: 'muted small', text: 'Kimm heißt an der Küste die Linie, an der Himmel und Meer sich treffen.' })), actions: [{ label: 'Anfangen', kind: 'primary', onClick: () => { g.intro = true; save(); } }] });
  function showHelp() {
    playing = resume = false;
    const li = (k, t) => h('li', {}, icon(k), h('span', { text: t }));
    show({
      title: 'So geht es',
      body: h('div', { class: 'stack' },
        h('p', { text: 'Gib den Leuten auf den Schiffen ein Zuhause. Unten steht immer, was für das nächste Schiff noch fehlt. Tippe auf den Vorschlag, und du landest am richtigen Bauplatz.' }),
        h('ul', { class: 'supply' }, li('place', 'Häuser stehen auf milden und rauen Welten.'), li('food', 'Alle brauchen Nahrung.'), li('gas', 'Raue Welten brauchen zusätzlich Gas zum Heizen.'), li('freight', 'Frachter verteilen beides von selbst. Fehlt einer Welt lange etwas, ziehen Leute weiter.'), li('ore', 'Erz bezahlt alles. Reicht es nicht, wird vorgemerkt.'), li('idea', 'Zufriedene Leute bringen Ideen. Ab 6.000 Leuten wird eine Welt zur Stadt und bringt mehr.'), li('haus', 'Stehen zwei gleiche Gebäude in einem System, bringt jedes 1 mehr (Minen, Felder, Gewächshäuser, Häuser).')),
        h('p', { text: 'Die Punkte unter einem Stern zeigen, was es dort gibt:' }), h('div', { class: 'legend' }, Object.entries(BODIES).map(([k, b]) => h('span', { class: 'dots' }, h('i', { class: 'd-' + k }), b.name))),
        h('p', { text: 'Zeichen am Stern: + die Kopie hat nichts zu tun, ! den Leuten fehlt etwas, ? sie hat eine Frage an dich.' }),
        h('p', { class: 'muted small', text: `Probeversion. Himmel: ${SKY[g.sky].name}. ${SKY[g.sky].desc} Karte Nummer ${g.seed}. Solange das Spiel zu ist, steht die Zeit.` })),
      actions: [{ label: 'Neu anfangen', kind: 'ghost', onClick: () => { setTimeout(async () => { if (await confirmDialog('Das laufende Spiel geht dabei verloren.', { title: 'Neue Karte?', ok: 'Neu anfangen' })) showNew(); }, 0); } }, { label: 'Zurück', kind: 'primary' }],
    });
  }
  const open3 = () => Math.min(T.levels, Number(prefs.get('mg:kimm2:level', '0')) || 0);
  const LEVELS = ['Ruhige See', 'Frische Brise', 'Steife Brise', 'Sturm'];
  /** Drei Karten zur Wahl, jede mit eigener Besonderheit, dazu die freigespielten Schwierigkeiten. */
  function showNew() {
    const maps = []; for (let i = 0; maps.length < 3 && i < 60; i++) { const q = L.createGame(newSeed()); if (!maps.some((m) => m.sky === q.sky)) maps.push({ seed: q.seed, sky: q.sky }); }
    let level = open3(), d;
    const body = h('div', { class: 'stack' });
    const paint = () => body.replaceChildren(...(open3() ? [h('div', { class: 'mandates' }, LEVELS.slice(0, open3() + 1).map((n, i) => h('button', { class: 'btn seg' + (i === level ? ' on' : ''), type: 'button', 'aria-pressed': String(i === level), onClick: () => { level = i; paint(); } }, n))), h('p', { class: 'muted small', text: level ? `Die Schiffe kommen ${Math.round(level * T.levelAt * 100)} % früher und warten ${Math.min(5, level * T.levelWait)} Jahre kürzer.` : 'Der normale Kalender.' })] : []), h('h3', { text: 'Welcher Himmel?' }), ...maps.map((m) => h('button', { class: 'btn option', type: 'button', onClick: () => { d.close(); restart(m.seed, m.sky, level); } }, h('b', { text: SKY[m.sky].name }), h('span', { text: SKY[m.sky].desc }))));
    paint();
    d = show({ title: 'Neue Karte', body, actions: [{ label: 'Doch nicht', kind: 'ghost' }] });
  }
  function restart(seed, sky, level) { queue.length = 0; g = L.createGame(seed, { sky, level }); g.intro = true; frac = 0; playing = false; save(); close(); pump(); }
  function showEnd() {
    const all = total(), p = g.done.people, best = Math.max(p, Number(prefs.get('mg:kimm2:best', '0')) || 0);
    prefs.set('mg:kimm2:best', String(best));
    const lv = g.level || 0, unlocked = g.done.rank >= 3 && lv >= open3() && lv < T.levels;
    if (unlocked) prefs.set('mg:kimm2:level', String(lv + 1));
    const e = ENDS[g.done.rank], next = T.ranks[g.done.rank], gone = g.ships.filter((s) => s.state === 'gone');
    show({
      title: p >= all ? 'Alle haben ein Zuhause' : e[0], dismissible: false,
      body: h('div', { class: 'stack' }, h('p', { class: 'end-n num' }, h('b', { text: people(p) }), ` von ${people(all)} Leuten`), says(p >= all ? ENDS[3][1] : e[1]),
        unlocked ? h('p', { class: 'note', text: `Neue Stufe freigeschaltet: ${LEVELS[lv + 1]}.` }) : null, h('ul', { class: 'facts' }, g.left ? h('li', { text: `Weitergezogen, weil etwas fehlte: ${people(g.left)}` }) : null, h('li', { text: `${Object.keys(g.sys).length - 1} Kopien von dir, ${Object.keys(g.techs).length} neue Techniken` }), h('li', { text: `Bestwert bisher: ${people(best)}` }), gone.length ? h('li', { text: `Weitergeflogen: ${gone.map((s) => SHIPS[s.id].name).join(', ')}` }) : null, next ? h('li', { text: `Ab ${people(next)} Leuten: „${ENDS[g.done.rank + 1][0]}“` }) : null, !g.far ? h('li', { text: 'Was da klopft, weißt du noch nicht.' }) : g.far.sent == null ? h('li', { text: 'Ganz oben brennt noch ein fremdes Licht.' }) : null)),
      actions: [{ label: 'Weiterbauen', kind: 'ghost' }, { label: 'Neue Karte', kind: 'primary', onClick: () => setTimeout(showNew, 0) }],
    });
  }

  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal && view) close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); save(); } });
  refresh();
  requestAnimationFrame(frame);
  if (!g.intro) showIntro(); else pump();
  return { get g() { return g; }, start, stop, open, close, refresh, year };
}
