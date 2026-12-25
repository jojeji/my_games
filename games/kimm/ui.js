// Hinter der Kimm: Oberfläche. Karte in der Mitte, Uhr unten, Einzelheiten in einem Blatt, das von unten kommt.
// Liest vom Rest der Welt nur g.known, nie g.sys (außer dem Hafen).
import { h, svgIcon, prefs } from '../../engine/ui/dom.js';
import { openModal, confirmDialog } from '../../engine/ui/modal.js';
import { createToaster } from '../../engine/ui/toast.js';
import { newSeed } from '../../engine/kit/rng.js';
import { TUNE as T } from './tune.js';
import { TRAITS, MANDATES, BODIES, RICH, INSIGHTS, ASKS, INTRO } from './data.js';
import * as L from './logic.js';
import { createMap } from './map.js';

const YEAR_MS = 750;
const num = (x) => Math.round(x).toLocaleString('de-DE');
const one = (x) => (Math.round(x * 10) / 10).toLocaleString('de-DE');
const years = (n) => (n === 1 ? '1 Jahr' : `${n} Jahre`);
const inYears = (n) => (n === 1 ? '1 Jahr' : `${n} Jahren`);
const people = (k) => num(k * 1000);
const face = (trait, cls = '') => { const i = svgIcon(trait ? TRAITS[trait].emblem : '<path d="M9 20 10.500 9h3L15 20M9.500 9V5.500h5V9M8 5.500 12 3l4 2.500"/>', 'face ' + cls); i.style.setProperty('--c', trait ? TRAITS[trait].color : '#ffd27a'); return i; };
const btn = (text, onClick, cls = '', disabled = false) => h('button', { class: 'btn ' + cls, type: 'button', disabled, onClick }, text);

export function mount({ root, game, store }) {
  let g = game;
  let playing = false, fast = false, frac = 0, last = 0, sel = null, sheet = null; // sheet: { kind, id }
  let draft = { trait: null, mandate: 'feuer' };
  let modal = 0, resume = false;
  const queue = [];

  /* ---------------- Gerüst ---------------- */
  const yearEl = h('b', { class: 'num' }), arkEl = h('span'), oreEl = h('b', { class: 'num' }), incEl = h('small', { class: 'num' }), plEl = h('b', { class: 'num' }), barI = h('i');
  const hdr = h('header', { class: 'kh' },
    h('div', { class: 'kh-row' },
      h('div', { class: 'kh-year' }, h('small', { text: 'Jahr' }), yearEl),
      h('div', { class: 'kh-chip' }, h('small', { text: 'Erz im Hafen' }), h('span', {}, oreEl, ' ', incEl)),
      h('div', { class: 'kh-chip' }, h('small', { text: 'Plätze für die Arche' }), h('span', {}, plEl)),
      h('button', { class: 'btn btn-ghost help', type: 'button', 'aria-label': 'Hilfe und Neustart', text: '?', onClick: () => showHelp() })),
    h('div', { class: 'ark' }, h('div', { class: 'bar' }, barI), arkEl));
  const map = createMap({ onPick: (id) => open(id ? 'star' : 'home', id) });
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const homeB = btn('Hafen', () => open('home', 0), 'nav'), postB = btn('Post', () => open('post'), 'nav');
  const playB = h('button', { class: 'btn btn-primary play', type: 'button', onClick: () => (playing ? stop() : start()) });
  const fastB = h('button', { class: 'btn btn-ghost fast', type: 'button', 'aria-pressed': 'false', text: '×1', onClick: () => { fast = !fast; fastB.textContent = fast ? '×3' : '×1'; fastB.setAttribute('aria-pressed', String(fast)); fastB.setAttribute('aria-label', fast ? 'Tempo dreifach' : 'Tempo normal'); } });
  const foot = h('footer', { class: 'kf' }, hint, h('div', { class: 'kf-row' }, homeB, playB, fastB, postB));
  const sheetEl = h('section', { class: 'sheet', hidden: true, 'aria-label': 'Einzelheiten' });
  const toasts = h('div', { class: 'toasts' });
  root.classList.add('kimm');
  root.append(hdr, h('main', { class: 'sky' }, map.el), foot, sheetEl, toasts);
  const toast = createToaster(toasts, { max: 2 });

  const save = () => store.save(g);
  const show = (o) => { modal++; return openModal({ ...o, onClose: () => { modal--; o.onClose?.(); pump(); } }); };

  /* ---------------- Uhr ---------------- */
  function start() {
    if (g.done) return showEnd();
    if (modal || queue.length || g.techPick.length) return pump();
    close();
    playing = true;
    refresh();
  }
  function stop() { playing = resume = false; refresh(); }
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(100, ts - last);
    last = ts;
    if (playing) {
      frac += dt / (YEAR_MS / (fast ? 3 : 1));
      if (frac >= 1) { frac = 0; year(); }
    }
    map.move(g.year + frac);
  }
  function year() {
    const got = L.step(g);
    save();
    for (const m of got) {
      if (m.kind === 'home') {
        toast(jobDone(m.job), { kind: 'good', title: 'Im Hafen' });
        queue.push({ home: true });
      } else if (m.stop) queue.push(m);
      else toast(m.text.length > 90 ? m.text.slice(0, 88) + ' …' : m.text, { title: `Post von ${m.from}`, ms: 6000 });
    }
    if (queue.length || g.techPick.length || g.done) {
      // Nach Post läuft die Uhr von selbst weiter, außer es gibt jetzt etwas zu entscheiden oder zu planen.
      resume = playing && !queue.some((m) => m.home || ['arrive', 'feuer', 'siedlung', 'refuse'].includes(m.kind));
      playing = false;
    }
    refresh();
    pump();
  }
  /** Zeigt nacheinander, was angekommen ist. */
  function pump() {
    if (modal) return;
    refresh();
    const i = queue.findIndex((m) => !m.home);
    if (i >= 0) return showMail(queue.splice(i, 1)[0]);
    if (g.techPick.length) return showInsight();
    if (g.done) { queue.length = 0; if (!g.endSeen) { g.endSeen = true; save(); showEnd(); } return; }
    if (queue.length) { queue.length = 0; if (!g.sys[0].job) open('home', 0); return; }
    if (resume && g.sys[0].job && !sheet) start();
    resume = false;
  }
  const jobDone = (j) => (j.k === 'probe' ? `${j.name} ist unterwegs nach ${g.stars[j.to].name}.` : j.k === 'fracht' ? `Bauteile sind unterwegs nach ${g.stars[j.to].name}.` : `${jobName(j)} ist fertig.`);
  const jobName = (j) => ({ mine: `Mine: ${g.stars[0].bodies[j.body]?.name}`, werft: 'Werft', teleskop: 'Teleskop', probe: `Sonde nach ${g.stars[j.to]?.name}`, fracht: `Fracht nach ${g.stars[j.to]?.name}`, feuer: 'Leuchtfeuer', siedlung: 'Siedlung' })[j.k];

  /* ---------------- Post ---------------- */
  const stamp = (m) => (m.year < 0 ? `geschrieben ${years(-m.year)} vor Beginn, angekommen Jahr ${m.at}` : m.year === m.at ? `Jahr ${m.year}` : `geschrieben Jahr ${m.year}, angekommen Jahr ${m.at}`);
  function letter(m) {
    return h('div', { class: 'letter' },
      h('div', { class: 'from' }, face(m.kind === 'ark' ? null : m.trait), h('div', {}, h('b', { text: m.from + (m.star ? `, ${g.stars[m.star].name}` : '') }), h('small', { text: stamp(m) }))),
      m.head ? h('p', { class: 'head', text: m.head + (m.answered ? ' So hattest du es gewünscht.' : '') }) : null,
      h('p', { class: 'says', text: m.kind === 'ask' ? ASKS[m.ask].text : m.text }));
  }
  function showMail(m) {
    if (m.kind === 'ask') return showAsk(m);
    const titles = { ark: 'Funk von der Arche', arrive: 'Angekommen', feuer: 'Ein neues Leuchtfeuer', siedlung: 'Häuser unter fremdem Himmel', launch: 'Eine neue Sonde', result: 'Entschieden', refuse: 'Antwort auf deinen Funk' };
    const extra = m.kind === 'feuer' && !L.arkView(g).net.seen.has(m.star) ? h('p', { class: 'note', text: 'Von hier aus reißt die Kette noch ab: Zwischen Hafen und diesem Feuer fehlt ein Sprung.' }) : null;
    show({ title: titles[m.kind] || 'Post', body: h('div', { class: 'stack' }, letter(m), extra), actions: [{ label: 'Weiter', kind: 'primary' }] });
  }
  function showAsk(m) {
    const a = ASKS[m.ask], lag = g.stars[m.star].lag, ok = L.answerInTime(g, m), at = g.year + lag;
    const guess = a.opts[L.defaultOf(m.ask, m.trait)].label;
    const wait = m.sent != null ? 'Deine Antwort ist unterwegs.'
      : ok ? `Deine Antwort käme im Jahr ${at} an. ${m.from} wartet bis Jahr ${m.until}.`
      : `Deine Antwort käme im Jahr ${at} an, ${m.from} wartet aber nur bis Jahr ${m.until}. ` + (m.until <= g.year ? `Dort ist es längst entschieden, du weißt es nur noch nicht.` : `Du kannst nur noch abwarten.`) + ` ${m.from} ist ${TRAITS[m.trait].name}, das spricht für „${guess}“.`;
    let d;
    const pick = (i) => { const y = L.answer(g, m.id, i); save(); d.close(); if (y) toast(`Kommt im Jahr ${y} bei ${m.from} an.`, { title: 'Antwort gesendet' }); };
    d = show({
      title: a.title,
      body: h('div', { class: 'stack' }, letter(m), h('p', { class: 'note', text: wait }),
        ok && m.sent == null ? a.opts.map((o, i) => h('button', { class: 'btn option', type: 'button', onClick: () => pick(i) }, h('b', { text: o.label }), h('span', { text: o.hint }))) : null),
      actions: [{ label: ok && m.sent == null ? 'Später antworten' : 'Weiter', kind: ok && m.sent == null ? 'ghost' : 'primary' }],
    });
  }
  function showInsight() {
    let d;
    d = show({
      title: 'Eine Einsicht', dismissible: false,
      body: h('div', { class: 'stack' }, h('p', { text: 'Aus dem Bericht lässt sich etwas lernen. Du kannst eine Richtung verfolgen. Im Hafen gilt sie sofort, deine Kopien erfahren davon per Funk.' }),
        g.techPick[0].map((id) => h('button', { class: 'btn option', type: 'button', onClick: () => { L.pickInsight(g, id); save(); d.close(); } }, h('b', { text: INSIGHTS[id].name }), h('span', { text: INSIGHTS[id].desc })))),
    });
  }

  /* ---------------- Blätter ---------------- */
  function open(kind, id = null) { playing = resume = false; sheet = { kind, id }; sel = kind === 'star' ? id : null; draft = { trait: null, mandate: 'feuer' }; refresh(); sheetEl.scrollTop = 0; }
  function close() { sheet = null; sel = null; refresh(); }
  const head = (icon, title, sub) => h('div', { class: 'sheet-head' }, icon, h('div', {}, h('h2', { text: title }), sub ? h('p', { class: 'muted', text: sub }) : null), h('button', { class: 'btn btn-ghost x', type: 'button', 'aria-label': 'Schließen', text: '✕', onClick: close }));
  const pips = (n, max) => h('span', { class: 'pips', 'aria-label': `Stufe ${n} von ${max}` }, Array.from({ length: max }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
  const act = (job) => () => { if (L.setHomeJob(g, job)) { save(); refresh(); } };

  function jobCard(s) {
    if (!s.job) return h('p', { class: 'note', text: 'Hier wird gerade nichts gebaut. Such dir ein Vorhaben aus.' });
    const j = s.job, p = L.plan(g, s, j), building = j.left > 0;
    const q = building ? 1 - j.left / j.time : Math.min(1, s.ore / p.cost);
    const wait = Math.ceil((p.cost - s.ore) / Math.max(0.1, L.income(g, s)));
    return h('div', { class: 'job' }, h('div', { class: 'row' }, h('b', { text: jobName(j) }), h('span', { class: 'num', text: building ? `im Bau, noch ${years(j.left)}` : `spart, noch etwa ${years(Math.max(1, wait))}` })),
      h('div', { class: 'bar' }, h('i', { style: { width: Math.round(q * 100) + '%' } })),
      h('small', { class: 'muted', text: building ? 'Das Erz ist bezahlt. Der Hafen baut immer nur eins, danach kannst du wieder wählen.' : `${num(s.ore)} von ${p.cost} Erz. Der Bau beginnt von selbst, sobald es reicht. Bis dahin kannst du noch wechseln.` }),
      building ? null : btn('Doch nicht', () => { L.cancelHomeJob(g); save(); refresh(); }, 'btn-ghost'));
  }
  function buildHome() {
    const s = g.sys[0], locked = s.job?.left > 0;
    const row = (job, title, desc, lv, max) => {
      const p = L.plan(g, s, job);
      const on = s.job && s.job.k === job.k && s.job.body === job.body && s.job.to === job.to;
      return h('li', { class: 'build' + (on ? ' on' : '') }, h('div', {}, h('b', { text: title }), max ? pips(lv, max) : null, h('small', { text: desc })),
        p ? h('button', { class: 'btn', type: 'button', disabled: locked || on, onClick: act(job), 'aria-label': `${title} für ${p.cost} Erz` }, h('b', { class: 'num', text: p.cost + ' Erz' }), h('small', { text: `Bau ${years(p.time)}` }), locked || on ? null : h('small', { text: s.ore >= p.cost ? 'startet sofort' : `erst sparen, ${Math.ceil((p.cost - s.ore) / L.income(g, s))} J` })) : h('span', { class: 'muted', text: 'fertig' }));
    };
    const mult = L.hasTech(g, 'bohrer') ? T.bohrer : 1;
    const mines = g.stars[0].bodies.map((b, i) => ({ b, i })).filter((x) => x.b.rich).map(({ b, i }) => {
      const l = s.lv[i], cur = l ? T.mine.out[l - 1] : 0, next = T.mine.out[l];
      return row({ k: 'mine', body: i }, `Mine: ${b.name}`, next ? `${RICH[s.rich[i]]}, bringt +${one((next - cur) * s.rich[i] * mult)} Erz im Jahr` : `${RICH[s.rich[i]]}, voll ausgebaut`, l, 3);
    });
    const scope = T.teleskop.reach;
    const homes = Object.values(g.known).filter((k) => k.id && g.stars[k.id].life);
    return [head(face(null), 'Hafen', `${num(s.ore)} Erz, +${one(L.income(g, s))} im Jahr`), jobCard(s),
      h('ul', { class: 'builds' }, mines,
        row({ k: 'teleskop' }, 'Teleskop', scope[s.teleskop] ? `Zeigt, was bei Sternen bis ${scope[s.teleskop]} Lichtjahre Entfernung liegt` : 'Sieht jeden Stern auf der Karte', s.teleskop, 3),
        row({ k: 'werft' }, 'Werft', s.werft > 1 ? 'Sonden sind billiger und schneller' : 'Sonden werden 30 % billiger und 20 % schneller', s.werft, 2),
        homes.map((k) => row({ k: 'fracht', to: k.id }, `Fracht nach ${g.stars[k.id].name}`, `Bringt dort ${T.fracht.cost} Erz, kommt etwa im Jahr ${g.year + T.fracht.time + L.flight(g, 0, k.id, null, s.werft)} an`))),
      h('p', { class: 'muted small', text: 'Für eine neue Kopie tippe auf der Karte auf einen Stern.' })];
  }

  const traitCard = (id, on, onClick) => h('button', { class: 'trait' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), onClick }, face(id), h('div', {}, h('b', { text: TRAITS[id].name[0].toUpperCase() + TRAITS[id].name.slice(1) }), h('span', { class: 'plus', text: TRAITS[id].plus }), h('span', { class: 'minus', text: TRAITS[id].minus })));
  const mandates = (cur, pick, list = ['feuer', 'minen', 'siedlung'], tag = () => null) => h('div', { class: 'mandates' }, list.map((m) => h('button', { class: 'btn seg' + (m === cur ? ' on' : ''), type: 'button', 'aria-pressed': String(m === cur), onClick: () => pick(m) }, MANDATES[m].name, tag(m))));

  function bodiesOf(id, k) {
    const s = g.stars[id];
    return h('ul', { class: 'bodies' }, s.bodies.map((b, i) => {
      const mine = BODIES[b.k].mine, life = b.k === 'mild' || b.k === 'rau';
      return h('li', {}, h('i', { class: 'planet ' + b.k }), h('div', {}, h('b', { text: BODIES[b.k].name }), h('small', { text: mine ? `Erz: ${RICH[k ? k.rich[i] : b.rich]}` : life ? `Platz für ${people(T.cap[b.k])} je Ausbaustufe` : 'nichts zu holen' })),
        k && mine ? pips(k.lv[i], 3) : k && life ? pips(k.siedlung, 3) : null);
    }));
  }
  function chainNote(id) {
    const v = L.arkView(g);
    if (v.lit.has(id)) return v.net.seen.has(id) ? 'Die Arche kann bis hierher folgen.' : 'Das Leuchtfeuer brennt, aber die Kette vom Hafen hierher hat noch eine Lücke.';
    return [...v.net.seen].some((a) => L.dist(g.stars[a], g.stars[id]) <= L.range(g)) ? 'Ein Leuchtfeuer hier würde direkt an deine Kette anschließen.' : 'Ein Leuchtfeuer hier hätte noch keinen Anschluss. Dazwischen fehlt mindestens ein weiteres.';
  }

  function buildStar(id) {
    const s = g.stars[id], k = g.known[id];
    return k ? buildStation(s, k) : buildTarget(s);
  }
  function buildTarget(s) {
    const id = s.id, me = g.sys[0], seen = L.isScanned(g, id);
    const out = [head(h('i', { class: 'planet big ' + (seen && s.life ? s.life : 'star') }), s.name, `${one(L.dist(s, g.stars[0]))} Lichtjahre, Funk braucht ${years(s.lag)}`)];
    if (seen) out.push(bodiesOf(id));
    else out.push(h('p', { text: s.hope ? 'Das Licht verrät Wasser. Vielleicht gibt es dort eine lebende Welt, vielleicht nur nassen Fels. Ein besseres Teleskop oder eine Kopie vor Ort weiß mehr.' : 'Von hier aus ist nur ein Lichtpunkt zu sehen.' }));
    out.push(h('p', { class: 'note', text: chainNote(id) }));
    const ship = g.ships.find((x) => x.to === id && x.knownAt <= g.year) || null;
    if (ship) out.push(h('p', { class: 'note', text: ship.arr > g.year ? `${ship.copy.name} (${TRAITS[ship.copy.trait].name}) ist unterwegs und landet im Jahr ${ship.arr}. Die erste Nachricht kommt um Jahr ${ship.arr + s.lag}.` : `${ship.copy.name} müsste seit Jahr ${ship.arr} dort sein. Die erste Nachricht kommt um Jahr ${ship.arr + s.lag}.` }));
    const planned = Object.values(g.known).find((x) => x.trips?.includes(id)) || g.orders.find((o) => o.type === 'trip' && o.to === id);
    if (planned) out.push(h('p', { class: 'note', text: 'Eine deiner Stationen soll schon jemanden hierher schicken.' }));
    if (ship || g.done) return out;

    if (seen && !s.life && draft.mandate === 'siedlung') draft.mandate = 'feuer';
    const onHome = me.job?.k === 'probe' && me.job.to === id;
    if (onHome) return [...out, h('h3', { text: 'Sonde im Hafen' }), jobCard(me)];
    out.push(h('h3', { text: 'Wen schickst du?' }), h('div', { class: 'traits' }, g.cand.map((t) => traitCard(t, draft.trait === t, () => { draft.trait = t; refresh(); }))),
      h('h3', { text: 'Mit welchem Auftrag?' }), mandates(draft.mandate, (m) => { draft.mandate = m; refresh(); }, seen && !s.life ? ['feuer', 'minen'] : undefined), h('p', { class: 'muted small', text: MANDATES[draft.mandate].desc }));
    const p = L.plan(g, me, { k: 'probe', to: id });
    const locked = me.job?.left > 0;
    const go = h('button', { class: 'btn btn-primary btn-big', type: 'button', disabled: !draft.trait || locked, onClick: () => { if (L.setHomeJob(g, { k: 'probe', to: id, trait: draft.trait, mandate: draft.mandate })) { save(); toast(me.job?.left > 0 ? 'Die Sonde wird gebaut.' : 'Der Hafen spart jetzt auf die Sonde.', { kind: 'good' }); close(); } } }, `Kopie losschicken, ${p.cost} Erz`);
    out.push(go);
    const fly = draft.trait && L.flight(g, 0, id, draft.trait, me.werft);
    out.push(h('p', { class: 'muted small', text: locked ? `Der Hafen baut noch: ${jobName(me.job)}, noch ${years(me.job.left)}.` : fly ? `${years(p.time)} Bau, ${years(fly)} Flug, dann ${years(s.lag)}, bis du davon erfährst.` + (me.ore < p.cost ? ' Es fehlt noch Erz, der Hafen spart darauf.' : '') : 'Wähle zuerst ein Wesen.' }));
    const via = Object.values(g.known).filter((x) => x.id && L.dist(g.stars[x.id], s) < s.lag).sort((a, b) => L.dist(g.stars[a.id], s) - L.dist(g.stars[b.id], s)).slice(0, 3);
    if (via.length) out.push(h('h3', { text: 'Oder von unterwegs' }), h('p', { class: 'muted small', text: 'Eine Station kann selbst jemanden schicken. Sie bezahlt mit eigenem Erz und braucht eine Werft. Wer dabei herauskommt, erfährst du erst hinterher.' }),
      ...via.map((x) => h('button', { class: 'btn option', type: 'button', onClick: () => { const at = L.sendOrder(g, x.id, { type: 'trip', to: id, mandate: draft.mandate }); save(); toast(`Kommt im Jahr ${at} bei ${x.copy.name} an.`, { title: 'Funkspruch gesendet' }); close(); } },
        h('b', { text: `${x.copy.name} bei ${g.stars[x.id].name} bitten` }), h('span', { text: `Funk ${years(g.stars[x.id].lag)}, Entfernung ${one(L.dist(g.stars[x.id], s))} Lichtjahre` + (x.copy.trait === 'eigensinnig' ? '. Hört vermutlich nicht.' : '') }))));
    return out;
  }
  function buildStation(s, k) {
    const age = g.year - k.year;
    const next = g.orders.filter((o) => o.star === s.id);
    const life = Object.values(g.known).filter((x) => x.id && x.id !== s.id && g.stars[x.id].life);
    const order = (o) => { const at = L.sendOrder(g, s.id, o); save(); toast(`Kommt im Jahr ${at} bei ${k.copy.name} an.`, { title: 'Funkspruch gesendet' }); refresh(); };
    const t = TRAITS[k.copy.trait];
    // Solange ein Auftrag offen ist, lässt sich auch der bisherige wieder anklicken: Dann fliegt ein Widerruf hinterher.
    const open = L.openMandate(g, s.id), cur = open || { mandate: k.mandate, to: k.fracht };
    const same = (a, m, to = null) => a.mandate === m && (m !== 'fracht' || a.to === to);
    const tag = (m, to) => (open && (same(open, m, to) ? h('small', { text: 'zuletzt gefunkt' }) : same({ mandate: k.mandate, to: k.fracht }, m, to) ? h('small', { text: 'bisher bekannt' }) : null)) || null;
    const about = (o) => (o.type === 'answer' ? 'Deine Antwort' : o.type === 'trip' ? `„Schick jemanden nach ${g.stars[o.to].name}“` : `„${MANDATES[o.mandate].name}“`);
    return [head(face(k.copy.trait), `${k.copy.name} bei ${s.name}`, `Stand Jahr ${k.year}` + (age ? `, also vor ${inYears(age)}` : '')),
      h('p', { class: 'who' }, h('b', { text: t.name[0].toUpperCase() + t.name.slice(1) + '. ' }), `${t.plus} ${t.minus}`),
      h('p', { class: 'num', text: `Damals ${num(k.ore)} Erz im Lager, +${one(k.inc)} im Jahr` + (k.twin ? ', zu zweit' : '') + '.' }),
      bodiesOf(s.id, k),
      h('div', { class: 'tags' }, h('span', { class: k.feuer ? 'on' : '', text: k.feuer ? 'Leuchtfeuer brennt' : 'kein Leuchtfeuer' }), h('span', { class: k.werft ? 'on' : '', text: k.werft ? 'Werft' : 'keine Werft' }), k.matten === 'geschont' ? h('span', { class: 'on', text: 'Matten leuchten' }) : null),
      h('p', { class: 'note', text: chainNote(s.id) }),
      ...next.map((o) => h('p', { class: 'note', text: `${about(o)} ist unterwegs und kommt im Jahr ${o.at} an.` })),
      ...(g.done ? [] : [h('h3', { text: 'Funkspruch: neuer Auftrag' }),
        mandates(cur.mandate, (m) => { if (m !== cur.mandate) order({ type: 'mandate', mandate: m }); }, g.stars[s.id].life ? ['feuer', 'minen', 'siedlung'] : ['feuer', 'minen'], tag),
        ...life.map((x) => h('button', { class: 'btn seg wide' + (same(cur, 'fracht', x.id) ? ' on' : ''), type: 'button', 'aria-pressed': String(same(cur, 'fracht', x.id)), onClick: () => { if (!same(cur, 'fracht', x.id)) order({ type: 'mandate', mandate: 'fracht', to: x.id }); } }, `Nachschub an ${g.stars[x.id].name} liefern`, tag('fracht', x.id))),
        open ? h('p', { class: 'note', text: 'Vertippt? Zurückholen geht nicht, aber du kannst einen anderen Auftrag hinterherfunken, auch den bisherigen. Bis der ankommt, gilt der erste.' }) : null,
        h('p', { class: 'muted small', text: `Funk braucht ${years(s.lag)} hin und ${years(s.lag)} zurück.` + (k.copy.trait === 'eigensinnig' ? ` ${k.copy.name} wird sich vermutlich nicht daran halten.` : '') })])];
  }
  function buildPost() {
    const list = g.inbox.slice(-60).reverse();
    return [head(face(null), 'Post', list.length ? null : 'Noch nichts angekommen.'), h('div', { class: 'stack' }, list.filter((m) => m.kind !== 'home').map((m) => h('div', { class: 'post' }, letter(m), m.kind === 'ask' && m.sent == null && L.answerInTime(g, m) ? btn('Antworten', () => showAsk(m), 'btn-primary') : null)))];
  }

  /* ---------------- Auffrischen ---------------- */
  const openAsks = () => g.inbox.filter((m) => m.kind === 'ask' && m.sent == null && L.answerInTime(g, m)).length;
  function refresh() {
    const s = g.sys[0], v = L.arkView(g), left = T.years - g.year;
    yearEl.textContent = g.year;
    oreEl.textContent = num(s.ore);
    incEl.textContent = `+${one(L.income(g, s))}`;
    plEl.textContent = `${people(v.total)} von ${people(T.sleepers)}`;
    barI.style.width = ((g.year / T.years) * 100).toFixed(1) + '%';
    arkEl.textContent = left > 0 ? `Arche in ${inYears(left)}` : 'Die Arche ist da';
    playB.textContent = g.done ? 'Wie es ausging' : playing ? 'Anhalten' : 'Zeit starten';
    const n = openAsks();
    postB.replaceChildren('Post', ...(n ? [h('i', { class: 'badge-n', text: n })] : []));
    homeB.replaceChildren('Hafen', ...(!s.job && !g.done ? [h('i', { class: 'badge-n', text: '!' })] : []));
    const never = !s.sent && !s.job && !Object.keys(g.known).length;
    hint.textContent = g.done ? 'Dieses Spiel ist vorbei. Unter ? kannst du neu anfangen.' : never ? 'Tippe auf einen nahen Stern und schicke deine erste Kopie los.' : s.job ? `Hafen: ${jobName(s.job)}, ${s.job.left > 0 ? 'noch ' + years(s.job.left) : 'spart Erz'}` : 'Der Hafen hat gerade nichts zu tun.';
    map.draw(g, sel);
    map.move(g.year + frac);
    // Der gewählte Stern soll über dem Blatt sichtbar bleiben.
    const up = sel != null ? map.fraction(g.stars[sel]) : 0;
    map.el.style.transform = up > 0.22 ? `translateY(${(-(up - 0.17) * map.el.clientHeight).toFixed(0)}px)` : '';
    sheetEl.hidden = !sheet;
    if (sheet) {
      const y = sheetEl.scrollTop;
      sheetEl.replaceChildren(...{ home: buildHome, star: () => buildStar(sheet.id), post: buildPost }[sheet.kind]().filter(Boolean));
      sheetEl.scrollTop = y;
    }
  }

  /* ---------------- Anfang, Hilfe, Ende ---------------- */
  function showIntro() {
    show({ title: 'Hinter der Kimm', body: h('div', { class: 'stack intro' }, INTRO.map((t) => h('p', { text: t })), h('p', { class: 'muted small', text: 'Kimm heißt an der Küste die Linie, an der Himmel und Meer sich treffen.' })), actions: [{ label: 'Anfangen', kind: 'primary', onClick: () => { g.intro = true; save(); } }] });
  }
  function showHelp() {
    playing = resume = false;
    show({
      title: 'So geht es',
      body: h('div', { class: 'stack' },
        h('p', { text: `Im Jahr ${T.years} kommt die Arche am Hafen an. Sie folgt Leuchtfeuern, die höchstens ${one(L.range(g))} Lichtjahre auseinanderliegen. Die feinen Linien auf der Karte zeigen, welche Sterne nah genug beieinander sind.` }),
        h('p', { text: 'Häuser gibt es nur auf lebenden Welten. Es zählt, was bis zum Schluss am Hafen bekannt ist: Ein Feuer in 12 Lichtjahren Entfernung muss zwölf Jahre vorher brennen.' }),
        h('p', { text: 'Der Hafen baut immer ein Vorhaben. Reicht das Erz nicht, spart er darauf. Jede weitere Sonde wird teurer, deine Stationen können aber eigene bauen.' }),
        h('p', { text: 'Jede Kopie entscheidet selbst, wenn deine Antwort zu lange braucht. Nah am Hafen kannst du führen. Weit draußen zählt, wen du geschickt hast.' }),
        h('p', { text: 'Gestrichelter Ring: vielleicht eine lebende Welt. Grüner Ring: milde Welt. Türkiser Ring: raue Welt mit weniger Platz.' }),
        h('p', { class: 'muted small', text: `Probeversion, Karte Nummer ${g.seed}. Solange das Spiel zu ist, steht die Zeit.` })),
      actions: [{ label: 'Neu anfangen', kind: 'ghost', onClick: () => { setTimeout(async () => { if (await confirmDialog('Das laufende Spiel geht dabei verloren.', { title: 'Neue Karte?', ok: 'Neu anfangen' })) restart(newSeed()); }, 0); } }, { label: 'Zurück', kind: 'primary' }],
    });
  }
  function restart(seed) { queue.length = 0; g = L.createGame(seed); g.intro = true; frac = 0; playing = false; save(); close(); }
  function showEnd() {
    const d = g.done, p = d.places;
    const best = Math.max(p, Number(prefs.get('mg:kimm:best', '0')) || 0);
    prefs.set('mg:kimm:best', String(best));
    const title = p >= T.sleepers ? 'Alle sind angekommen' : p >= T.sleepers / 2 ? 'Viele sind angekommen' : p > 0 ? 'Einige sind angekommen' : 'Die Arche fliegt weiter';
    const text = p >= T.sleepers ? 'Die Arche folgt deinen Feuern, eins nach dem anderen, bis unter einen fremden Himmel. Imke Thaden weckt sie in Gruppen von hundert. Die Frau aus Reihe neun fragt als Erstes, wo man hier etwas pflanzen kann.'
      : p > 0 ? `Die Arche folgt deinen Feuern. Für ${people(p)} stehen Betten bereit. Die anderen schlafen weiter, und das Schiff nimmt Kurs auf Sterne, für die es noch keine Namen hat. Imke Thaden funkt: „Mach das Licht nicht aus. Vielleicht kommen wir zurück.“`
      : 'Die Arche bremst, sucht den Himmel ab und findet keinen Weg, der bis zu einem Haus führt. Imke Thaden bedankt sich trotzdem für das Licht im Hafen. Dann wird das Schiff langsam wieder ein Stern unter anderen.';
    const lateF = d.late.filter((x) => x.kind === 'feuer').length, lateH = d.late.length - lateF;
    const facts = [`${d.copies} ${d.copies === 1 ? 'Station' : 'Stationen'} gegründet`, `Bestwert bisher: ${people(best)} Plätze`];
    if (d.matten) facts.push(d.matten === 1 ? 'Auf einer Welt leuchten die Matten noch' : `Auf ${d.matten} Welten leuchten die Matten noch`);
    if (d.dark) facts.push(d.dark === 1 ? 'Auf einer Welt ist das Wasser dunkel geworden' : `Auf ${d.dark} Welten ist das Wasser dunkel geworden`);
    show({
      title,
      body: h('div', { class: 'stack' }, h('p', { class: 'end-n num' }, h('b', { text: people(p) }), ` von ${people(T.sleepers)}`), h('p', { class: 'says', text }), h('ul', { class: 'facts' }, facts.map((f) => h('li', { text: f }))),
        d.late.length ? h('div', { class: 'note' }, h('p', { text: 'Noch unterwegs, zu spät für die Arche:' }), h('ul', { class: 'facts' }, d.late.map((x) => h('li', { text: `${x.from} bei ${g.stars[x.star].name}: ${x.kind === 'feuer' ? 'Leuchtfeuer brennt' : 'Häuser fertig'} seit Jahr ${x.year}, du erfährst es im Jahr ${x.at}` })))) : null),
      actions: [{ label: 'Gleiche Karte', kind: 'ghost', onClick: () => restart(g.seed) }, { label: 'Neue Karte', kind: 'primary', onClick: () => restart(newSeed()) }],
    });
  }

  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal && sheet) close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); save(); } });
  refresh();
  requestAnimationFrame(frame);
  if (!g.intro) showIntro(); else pump();
  return { get g() { return g; }, start, stop, open, refresh, year };
}
