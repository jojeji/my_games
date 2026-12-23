// Replikator UI: header, tabs Vorstoß | Fabrik | Bauplan | Archiv | Mehr. DOM is built once per tab, updates only write changes.
import { h, txt, setCls, setDisabled, setHidden, setStyle, svgIcon } from '../../engine/ui/dom.js';
import { mountApp } from '../../engine/ui/app.js';
import { ICONS } from '../../engine/ui/icons.js';
import { openModal, confirmDialog } from '../../engine/ui/modal.js';
import { holdRepeat } from '../../engine/ui/hold.js';
import { buildSettingsPanel } from '../../engine/ui/settings.js';
import { formatNumber, formatCompact, formatDuration, setNotation } from '../../engine/format.js';
import * as L from './logic.js';
import { TUNE as T } from './tune.js';
import { MACHINES, MODULES, MOD, TRAITS, UNLOCKS, LOG, ZONES } from './data.js';
import { createArena } from './arena.js';

const small = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
const fmt = (x) => (x < 100 ? small(x) : formatNumber(x));
const fmtC = (x) => (x < 100 ? small(x) : formatCompact(x));
const int = (x) => formatNumber(Math.floor(x));
const title = (t, sub) => h('h3', { class: 'section-title' }, t, sub ? h('small', { text: sub }) : null);
const bar = (cls = '') => { const i = h('i'); const el = h('div', { class: 'bar ' + cls }, i); return { el, set: (v) => setStyle(i, 'width', (Math.max(0, Math.min(1, v)) * 100).toFixed(1) + '%') }; };
const lines = (n) => h('div', { class: 'talk' }, (LOG[n] || []).map(([who, t]) => h('p', { class: who === 'R-1' ? 'r1' : 'wr' }, h('b', { text: who }), t)));
const kindName = { angriff: 'Angriff', schutz: 'Schutz', nutzen: 'Nutzen' };

export function mountReplikator({ root, runtime, offline }) {
  const g = runtime.logic;
  const S = () => g.state;
  const ctx = { runtime, g };
  setNotation(S().settings.notation);

  /* ---------------- dialogs ---------------- */
  let dialog = false;
  const show = (o) => { dialog = true; return openModal({ ...o, onClose: () => { dialog = false; o.onClose?.(); } }); };
  const breaks = []; // breakthroughs waiting for their dialog
  function showBreak(n) {
    const u = UNLOCKS[n];
    show({
      title: 'Durchbruch!', dismissible: false,
      body: h('div', { class: 'stack' },
        h('p', { class: 'break-zone', text: `${L.zoneInfo(n).name} liegt hinter dir.` }),
        h('div', { class: 'break-gain' }, h('b', { text: `Fabrik ×${T.breakMult}` }), h('b', { text: `Flotte ×${String(T.breakAtk).replace('.', ',')}` }), h('b', { text: 'Tanks voll' })),
        u ? h('div', { class: 'card' }, h('b', { text: 'Neu: ' + u[0] }), h('p', { class: 'muted', text: u[1] })) : null,
        lines(n),
        h('p', { class: 'muted', text: `Vor dir: ${L.zoneInfo(n + 1).name}. ${L.traitsOf(n + 1).map((k) => TRAITS[k].name).join(' und ')}.` })),
      actions: [{ label: 'Weiter', kind: 'primary' }],
    });
  }
  function showPick() {
    const opts = S().picks[0];
    let m;
    m = show({
      title: 'Wähle ein Modul', dismissible: false,
      body: h('div', { class: 'stack' }, opts.map((id) => h('button', { class: 'card pick k-' + MOD[id].kind, type: 'button', onClick: () => { g.pick(id); m.close(); ctx.toast(`${MOD[id].name} liegt im Bauplan bereit.`, { kind: 'good' }); } },
        h('b', { text: MOD[id].name }), h('span', { text: MOD[id].desc }), h('small', { class: 'muted', text: L.moduleText(id, 1) }))),
      h('p', { class: 'muted small', text: 'Das andere Modul kannst du später noch bekommen.' })),
    });
  }

  g.emit = (type, p) => runtime.bus.emit(type, p);
  runtime.on('break', (p) => breaks.push(p.n));
  runtime.on('drop', (p) => ctx.toast(MOD[p.id].desc, { title: `Modul gefunden: ${MOD[p.id].name}`, kind: 'good', ms: 6000 }));
  runtime.on('crack', (p) => ctx.toast(`Die Barriere hat jetzt ${p.c === 1 ? 'einen Riss' : p.c + ' Risse'}. Dafür gibt es Daten.`, { kind: 'good' }));
  runtime.on('fight-end', (r) => { if (r.win && r.grade) ctx.toast(`Grad ${r.grade} geschafft. Fabrik und Flotte sind dauerhaft stärker.`, { title: 'Stern verdient', kind: 'good' }); runtime.save(); });
  runtime.on('offline', (x) => { if (x.seconds >= 600) showOffline(x); });
  function showOffline(x) {
    const full = x.after.tank;
    show({
      title: 'Willkommen zurück',
      body: h('div', { class: 'stack' },
        h('p', { text: `Du warst ${formatDuration(x.realSeconds)} weg.` + (x.capped ? ` Gezählt sind ${formatDuration(x.seconds)}.` : '') }),
        h('div', { class: 'break-gain' }, h('b', { text: `+${fmt(x.after.matter - x.before.matter)} Materie` }), h('b', { text: `${full} von ${T.tankMax} Tanks` })),
        h('p', { class: 'muted', text: 'Gebaut und erobert wurde nichts. Das ist deine Aufgabe.' })),
      actions: [{ label: 'Los', kind: 'primary' }],
    });
  }

  /* ---------------- header ---------------- */
  const header = {
    build() {
      const val = h('b', { class: 'hdr-val num' }), rate = h('span', { class: 'hdr-rate num' }), data = h('b', { class: 'num' });
      const pips = Array.from({ length: T.tankMax }, () => h('i', { class: 'pip' }));
      const tank = h('small', { class: 'tank-t num' });
      const el = h('div', { class: 'hdr-inner' }, h('div', { class: 'hdr-top' },
        h('div', { class: 'hdr-cur' }, val, h('div', { class: 'hdr-sub' }, h('span', { class: 'hdr-label', text: 'Materie' }), rate)),
        h('div', { class: 'hdr-right' }, h('span', { class: 'chip' }, h('small', { text: 'Daten' }), data), h('span', { class: 'tanks', 'aria-label': 'Tanks' }, h('span', { class: 'pips' }, pips), tank))));
      return {
        el,
        update() {
          const s = S();
          txt(val, fmt(s.matter));
          txt(rate, `+${fmtC(L.income(s))}/s`);
          txt(data, int(s.data));
          pips.forEach((p, i) => setCls(p, 'full', i < s.tank));
          txt(tank, s.tank >= T.tankMax ? 'Tanks voll' : `Tank in ${formatDuration(T.tankEvery - s.tankT)}`);
          if (!dialog && !document.querySelector('.modal-overlay')) {
            if (breaks.length) showBreak(breaks.shift());
            else if (s.picks.length && !s.fight) showPick();
          }
        },
      };
    },
  };

  /* ---------------- Vorstoß ---------------- */
  function buildAttack() {
    const name = h('b', { class: 'zone-name' }), num = h('span', { class: 'badge' });
    const traits = h('div', { class: 'stack traits' });
    const dots = Array.from({ length: 10 }, (_, i) => h('i', { class: 'dot' + (i === 9 ? ' dot-bar' : '') }));
    const canvas = h('canvas', { class: 'arena', 'aria-hidden': 'true' });
    const draw = createArena(canvas);
    const eBar = bar('b-enemy'), hBar = bar('b-hull'), eT = h('span'), hT = h('span');
    const goT = h('small');
    const go = h('button', { class: 'btn btn-primary btn-big go', type: 'button', onClick: () => { if (!g.attack()) ctx.toast('Gerade nicht möglich.'); } }, h('span', { text: 'Vorstoß starten' }), goT);
    const cmd = [0, 1].map((k) => h('button', { class: 'btn cmd', type: 'button', onClick: () => g.command(k) }));
    const back = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Rückzug', onClick: () => g.retreat() });
    const fast = h('button', { class: 'btn btn-ghost', type: 'button', onClick: () => { S().fast = !S().fast; } });
    const live = h('div', { class: 'btn-row' }, cmd, back);
    const rep = h('div', { class: 'card report' }, h('b', { class: 'rep-title' }), h('div', { class: 'rep-body' }));
    const werft = [['atk', 'Angriff', 'Durchbricht Sektoren schneller.'], ['hull', 'Hülle', 'Hält länger durch.']].map(([k, n, d]) => {
      const lv = h('small', { class: 'gen-rate' }), cost = h('span', { class: 'buy-cost num' });
      const b = h('button', { class: 'btn btn-buy', type: 'button', 'aria-label': n + ' ausbauen' }, h('span', { class: 'buy-top', text: `+${Math.round((T.werftPow - 1) * 100)} %` }), cost);
      holdRepeat(b, () => g.buyWerft(k));
      return { k, lv, cost, b, el: h('div', { class: 'card gen' }, h('div', { class: 'gen-info' }, h('b', { class: 'gen-name', text: n }), lv, h('small', { class: 'gen-rate', text: d })), b) };
    });
    const el = h('div', { class: 'stack' },
      h('div', { class: 'card stack zone' }, h('div', { class: 'row' }, name, num), traits, h('div', { class: 'dots' }, dots),
        h('div', { class: 'arena-box' }, canvas), h('div', { class: 'duel' }, h('div', {}, hT, hBar.el), h('div', {}, eT, eBar.el)), go, live, fast),
      rep, title('Werft', 'bleibt für immer'), werft.map((w) => w.el));
    let zKey = '', rKey = null;
    return {
      el,
      update() {
        const s = S(), f = s.fight;
        const z = f ? f.z : s.zone, gr = f ? f.grade : 0;
        const key = z + ':' + gr;
        if (key !== zKey) {
          zKey = key;
          const zi = L.zoneInfo(z);
          txt(name, zi.name + (gr ? `, Grad ${gr}` : ''));
          txt(num, 'Zone ' + z);
          const tr = L.traitsOf(z, gr);
          traits.replaceChildren(...(tr.length ? tr : ['none']).map((k) => h('p', { class: 'trait' }, h('b', { text: TRAITS[k].name + ': ' }), TRAITS[k].text, ' ', h('span', { class: 'muted', text: TRAITS[k].hint }))));
        }
        dots.forEach((d, i) => { setCls(d, 'done', f && f.grade ? i + 1 < f.i : i < s.best); setCls(d, 'now', !!f && f.i === i + 1); });
        const isBar = f ? f.i >= L.BAR : s.best >= 9;
        draw(f, (f ? f.plan : s.plan).slice(0, L.slots(s)).filter(Boolean).map((id) => MOD[id].kind), isBar);
        txt(hT, f ? `Flotte ${Math.ceil(f.hull * 100)} %` + (f.sh > 0.005 ? ` + Schild ${Math.ceil(f.sh * 100)} %` : '') : 'Flotte bereit');
        txt(eT, f ? (isBar ? 'Barriere ' : `Sektor ${f.i} `) + Math.ceil(f.e * 100) + ' %' : s.best >= 9 ? `Barriere, ${s.crack} von 3 Rissen` : `Nächstes Ziel: Sektor ${s.best + 1}`);
        hBar.set(f ? f.hull : 1);
        eBar.set(f ? f.e : 1);
        setHidden(go, !!f);
        setHidden(live, !f);
        txt(goT, s.tank >= 1 ? `mit Tank: Ausbeute ×${T.tankMult}` : 'ohne Tank: normale Ausbeute');
        cmd.forEach((b, k) => {
          setHidden(b, L.broken(s) < 3);
          if (!f) return;
          setDisabled(b, f.cd[k] > 0 || f.fly > 0);
          txt(b, (k ? 'Notreparatur' : 'Salve') + (f.cd[k] > 0 ? ` ${Math.ceil(f.cd[k])} s` : ''));
        });
        setHidden(fast, L.broken(s) < 7);
        txt(fast, s.fast ? 'Tempo ×2 ist an' : 'Tempo ×2 ist aus');
        const r = g.last;
        setHidden(rep, !r || !!f);
        if (r && r !== rKey) {
          rKey = r;
          const [t, b] = rep.children;
          t.textContent = r.win ? (r.grade ? 'Grad geschafft' : 'Barriere gefallen') : r.retreat ? 'Rückzug' : r.at >= L.BAR ? `Gescheitert: Barriere noch bei ${Math.ceil(r.left * 100)} %` : `Gescheitert in Sektor ${r.at}`;
          b.replaceChildren(
            h('p', { text: `+${fmt(r.data)} Daten, +${fmt(r.loot)} Materie` + (r.crackData ? `, +${fmt(r.crackData)} Daten für den neuen Riss` : '') }),
            ...(!r.win && !r.retreat ? L.diagnosis(S(), r.plan, r.z, r.grade, r.at >= L.BAR).map((x) => h('p', { class: 'warn', text: x })) : []),
            ...(!r.win && !r.retreat ? [h('p', { class: 'muted', text: r.t < 15 ? 'Kurzer Kampf: Es fehlt vor allem Hülle.' : r.left > 0.4 ? 'Langer Kampf: Es fehlt vor allem Angriff.' : 'Knapp. Ein paar Stufen oder ein anderer Plan reichen.' }), h('button', { class: 'btn btn-ghost', type: 'button', text: 'Bauplan ändern', onClick: () => ctx.select('plan') })] : []));
        }
        for (const w of werft) {
          const c = L.werftPrice(s, w.k);
          txt(w.lv, `Stufe ${s.werft[w.k]}, gesamt ${fmt(w.k === 'atk' ? L.stats(s).atk : L.stats(s).hull)}`);
          txt(w.cost, fmtC(c));
          setDisabled(w.b, s.matter < c);
        }
      },
    };
  }

  /* ---------------- Fabrik ---------------- */
  function buildFactory() {
    let mode = 1;
    const modes = [[1, '×1'], [10, '×10'], [Infinity, 'Max']].map(([m, t]) => { const b = h('button', { class: 'seg', type: 'button', text: t, onClick: () => (mode = m) }); return [m, b]; });
    const auto = h('input', { type: 'checkbox', class: 'switch-input', 'aria-label': 'Bauautomat' });
    auto.addEventListener('change', () => (S().auto.mach = auto.checked));
    const autoRow = h('label', { class: 'card row auto-sw' }, h('span', { class: 'row-main' }, h('b', { text: 'Bauautomat' }), h('small', { text: 'Gibt höchstens ein Zehntel der Materie aus, nur solange du da bist.' })), h('span', { class: 'switch' }, auto, h('i', { class: 'switch-track' })));
    const rows = MACHINES.map(([n, d], i) => {
      const am = h('b', { class: 'gen-amount num' }), rt = h('span', { class: 'gen-rate' }), pb = bar(), top = h('span', { class: 'buy-top' }), cost = h('span', { class: 'buy-cost num' });
      const b = h('button', { class: 'btn btn-buy', type: 'button', 'aria-label': n + ' kaufen' }, top, cost);
      holdRepeat(b, () => g.buyMachine(i, mode));
      return { i, am, rt, pb, top, cost, b, el: h('div', { class: 'card gen' }, h('div', { class: 'gen-info' }, h('div', { class: 'gen-head' }, h('b', { class: 'gen-name', text: n }), am), rt, h('small', { class: 'gen-rate', text: d }), h('div', { class: 'gen-bundle' }, pb.el)), b) };
    });
    const repT = h('p'), repB = h('button', { class: 'btn btn-primary btn-block', type: 'button', onClick: async () => {
      const n = L.repGain(S());
      if (n > 0 && (await confirmDialog(`Materie und Maschinen beginnen von vorn. Du bekommst ${int(n)} Kopien. Werft, Module und Daten bleiben. Gib deine Materie vorher in der Werft aus.`, { title: 'Replizieren?', ok: 'Replizieren' }))) { const k = g.replicate(); if (k) ctx.toast(`+${int(k)} Kopien. Die Fabrik läuft ab jetzt schneller.`, { kind: 'good' }); }
    } });
    const rep = h('div', { class: 'card stack' }, h('div', { class: 'row' }, h('b', { text: 'Replikation' })), repT, repB);
    const el = h('div', { class: 'stack' }, h('div', { class: 'buymode' }, h('div', { class: 'segmented' }, modes.map((m) => m[1])), h('span', { class: 'muted small', text: `Alle ${T.machStep} Stück: ×2` })), h('div', { class: 'gens' }, rows.map((r) => r.el)), autoRow, rep);
    return {
      el,
      update() {
        const s = S();
        for (const [m, b] of modes) setCls(b, 'active', m === mode);
        const gm = L.globalMult(s);
        for (const r of rows) {
          const vis = L.machVisible(s, r.i);
          setHidden(r.el, !vis);
          if (!vis) continue;
          const mx = L.machMax(s, r.i);
          const n = Math.max(1, mode === Infinity ? mx : Math.min(mode, mx));
          txt(r.am, String(s.mach[r.i]));
          txt(r.rt, s.mach[r.i] ? `${fmtC(L.machRate(s, r.i) * gm)}/s` : `je ${fmtC(T.machRate[r.i] * gm)}/s`);
          r.pb.set((s.mach[r.i] % T.machStep) / T.machStep);
          txt(r.top, '+' + n);
          txt(r.cost, fmtC(L.machPrice(s, r.i, n)));
          setDisabled(r.b, mx < 1);
        }
        setHidden(autoRow, L.broken(s) < 2);
        if (auto.checked !== s.auto.mach) auto.checked = s.auto.mach;
        setHidden(rep, L.broken(s) < 1);
        const n = L.repGain(s);
        const now = 1 + T.copyMult * s.copies, then = 1 + T.copyMult * (s.copies + n);
        txt(repT, `${int(s.copies)} Kopien: Fabrik ×${fmt(now)}.` + (n ? ` Danach ×${fmt(then)}, also ${(then / now).toFixed(2).replace('.', ',')}-mal so schnell wie jetzt.` : ` Ab ${fmt(T.repAt)} Materie in diesem Lauf lohnt es sich.`));
        txt(repB, s.fight ? 'Erst den Vorstoß beenden' : n ? `Replizieren: +${int(n)} Kopien` : 'Noch keine Kopien');
        setDisabled(repB, !n || !!s.fight);
      },
    };
  }

  /* ---------------- Bauplan ---------------- */
  function buildPlan() {
    let sel = 0;
    const slotBs = Array.from({ length: 5 }, (_, i) => h('button', { class: 'slot', type: 'button', onClick: () => (sel = i) }, h('small', { text: 'Platz ' + (i + 1) }), h('b')));
    const lock = h('p', { class: 'warn', text: 'Während eines Vorstoßes ist der Bauplan gesperrt.' });
    const info = h('p', { class: 'muted small', text: 'Platz antippen, dann ein Modul einbauen. Umbauen kostet nichts, auch die Daten bekommst du voll zurück.' });
    const clear = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Platz leeren', onClick: () => g.setSlot(sel, null) });
    const all = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Alle Daten zurück', onClick: () => { let n = 0; for (const id of Object.keys(S().mods)) n += g.refund(id); ctx.toast(n ? `${int(n)} Daten sind wieder frei.` : 'Es sind keine Daten verbaut.'); } });
    const even = h('button', { class: 'btn', type: 'button', text: 'Gleichmäßig ausbauen', onClick: () => {
      const s = S(); let k = 0;
      for (;;) { const ids = s.plan.slice(0, L.slots(s)).filter(Boolean); if (!ids.length) break; const id = ids.reduce((a, b) => (s.mods[b] < s.mods[a] ? b : a)); if (!g.levelUp(id)) break; k++; }
      ctx.toast(k ? `${k} Stufen verteilt.` : 'Dafür reichen die Daten nicht.');
    } });
    const plans = [0, 1, 2].map((k) => { const t = h('small'); const ld = h('button', { class: 'btn', type: 'button', onClick: () => ctx.toast(g.loadPlan(k) ? `Plan ${k + 1} geladen.` : 'Dieser Plan ist noch leer.') }, 'Plan ' + (k + 1)); const sv = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Speichern', 'aria-label': `Plan ${k + 1} speichern`, onClick: () => { g.savePlan(k); ctx.toast(`Plan ${k + 1} gespeichert.`, { kind: 'good' }); } }); return { t, el: h('div', { class: 'row plan-row' }, ld, t, sv) }; });
    const plansBox = h('div', { class: 'card stack' }, h('b', { text: 'Gespeicherte Pläne' }), plans.map((p) => p.el));
    const cards = MODULES.map((m) => {
      const lv = h('span', { class: 'upg-lvl' }), eff = h('p', { class: 'upg-eff' });
      const put = h('button', { class: 'btn', type: 'button', onClick: () => { if (g.setSlot(sel, m.id)) { const s = S(); const free = s.plan.slice(0, L.slots(s)).indexOf(null); if (free >= 0) sel = free; } } });
      const up = h('button', { class: 'btn btn-buy', type: 'button', 'aria-label': m.name + ' ausbauen' });
      holdRepeat(up, () => g.levelUp(m.id));
      const back = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Zurück', 'aria-label': `Daten aus ${m.name} zurückholen`, onClick: () => g.refund(m.id) });
      return { m, lv, eff, put, up, back, el: h('div', { class: 'card upg k-' + m.kind }, h('div', { class: 'upg-head' }, h('b', { class: 'upg-name', text: m.name }), lv), h('p', { class: 'upg-desc', text: m.desc }), eff, h('div', { class: 'btn-row mod-row' }, put, up, back)) };
    });
    const el = h('div', { class: 'stack' }, h('div', { class: 'slots' }, slotBs), lock, info, h('div', { class: 'btn-row' }, even, clear, all), plansBox, title('Module'), cards.map((c) => c.el));
    let order = '';
    return {
      el,
      update() {
        const s = S(), n = L.slots(s), busy = !!s.fight;
        if (sel >= n) sel = 0;
        slotBs.forEach((b, i) => {
          const id = i < n ? s.plan[i] : null;
          setCls(b, 'sel', i === sel); setCls(b, 'locked', i >= n); setDisabled(b, i >= n);
          for (const k of Object.keys(kindName)) setCls(b, 'k-' + k, !!id && MOD[id].kind === k);
          txt(b.lastChild, i >= n ? `ab Zone ${[1, 1, 2, 4, 6][i]}` : id ? MOD[id].name : 'frei');
        });
        setHidden(lock, !busy);
        setHidden(info, busy);
        for (const b of [clear, all, even]) setDisabled(b, busy);
        setHidden(plansBox, L.broken(s) < 6);
        plans.forEach((p, k) => txt(p.t, s.plans[k] ? s.plans[k].filter(Boolean).map((id) => MOD[id].name).join(', ') : 'leer'));
        const inPlan = s.plan.slice(0, n);
        const o = cards.filter((c) => s.mods[c.m.id]).sort((a, b) => inPlan.includes(b.m.id) - inPlan.includes(a.m.id)).map((c) => c.m.id).join();
        if (o !== order && !el.querySelector('button:active')) { // built-in modules first; never while a finger is down
          order = o;
          for (const id of o.split(',')) el.append(cards.find((c) => c.m.id === id).el);
        }
        for (const c of cards) {
          const l = s.mods[c.m.id];
          setHidden(c.el, !l);
          if (!l) continue;
          const at = inPlan.indexOf(c.m.id);
          setCls(c.el, 'owned', at >= 0);
          const ms = L.mastery(s, c.m.id);
          txt(c.lv, `Stufe ${l}` + (ms ? `, Meister ${ms}` : '') + (at >= 0 ? `, Platz ${at + 1}` : ''));
          txt(c.eff, L.moduleText(c.m.id, l));
          txt(c.put, at === sel ? 'Eingebaut' : `Auf Platz ${sel + 1}`);
          setDisabled(c.put, busy || at === sel);
          txt(c.up, `Ausbauen: ${int(L.lvlPrice(l))} Daten`);
          setDisabled(c.up, busy || s.data < L.lvlPrice(l));
          setDisabled(c.back, busy || l < 2);
        }
      },
    };
  }

  /* ---------------- Archiv ---------------- */
  function buildArchive() {
    const head = h('p'), list = h('div', { class: 'stack' }), mods = h('div', { class: 'ach-grid' }), log = h('div', { class: 'stack' }), hint = h('p', { class: 'muted' });
    const el = h('div', { class: 'stack' }, h('div', { class: 'card stack' }, h('b', { class: 'ach-count', text: 'Sammlung' }), head, hint), title('Barrieren'), list, title('Module'), mods, title('Protokoll'), log);
    let key = '';
    return {
      el,
      update() {
        const s = S();
        const k = [s.zone, L.starCount(s), Object.keys(s.mods).length, !!s.fight, Object.keys(s.mods).map((id) => L.mastery(s, id)).join('')].join('|');
        if (k === key) return;
        key = k;
        const st = L.starCount(s), own = Object.keys(s.mods).length;
        txt(head, `${s.zone - 1} Barrieren, ${st} Sterne, ${own} von ${MODULES.length} Modulen. Sterne: Fabrik +${Math.round(T.starProd * st * 100)} %, Flotte +${Math.round(T.starFleet * st * 100)} %.`);
        txt(hint, L.broken(s) < 4 ? 'Nach vier Durchbrüchen kannst du besiegte Barrieren in höheren Graden angreifen und Sterne sammeln.' : 'Steckst du fest? Ein höherer Grad einer alten Barriere bringt einen Stern, der für immer zählt.');
        list.replaceChildren(...Array.from({ length: s.zone - 1 }, (_, i) => s.zone - 1 - i).map((z) => {
          const n = s.stars[z] || 0, can = L.broken(s) >= 4 && n < T.maxStars;
          return h('div', { class: 'card row' }, h('div', { class: 'row-main' }, h('b', { text: L.zoneInfo(z).name }), h('span', { class: 'stars', text: '★'.repeat(n) + '☆'.repeat(T.maxStars - n) }), h('small', { text: can ? `Grad ${n + 1}: ${L.traitsOf(z, n + 1).map((t) => TRAITS[t].name).join(', ')}` : n >= T.maxStars ? 'Vollständig' : '' })),
            can ? h('button', { class: 'btn', type: 'button', text: 'Angreifen', disabled: !!s.fight, onClick: () => { if (g.attack(z)) ctx.select('attack'); } }) : null);
        }));
        if (s.zone === 1) list.append(h('p', { class: 'muted', text: 'Noch keine Barriere gefallen.' }));
        mods.replaceChildren(...MODULES.map((m) => h('div', { class: 'ach' + (s.mods[m.id] ? ' done' : '') }, h('b', { text: s.mods[m.id] ? m.name : 'Unbekannt' }), h('small', { text: s.mods[m.id] ? (L.broken(s) >= 5 ? `Meisterschaft ${L.mastery(s, m.id)}` : kindName[m.kind]) : 'Noch nicht gefunden' }))));
        log.replaceChildren(...LOG.slice(0, s.zone).map((_, i) => h('div', { class: 'card' }, lines(i))).reverse());
      },
    };
  }

  function buildMore() {
    const rows = [['Spielzeit', () => formatDuration(S().time.played)], ['davon abwesend', () => formatDuration(S().time.offline)], ['Vorstöße', () => String(S().tries)], ['Durchbrüche', () => String(S().zone - 1)], ['Replikationen', () => String(S().reps)], ['Materie insgesamt', () => fmt(S().totalMatter)], ['Daten insgesamt', () => int(S().dataTotal)]].map(([n, f]) => { const v = h('b', { class: 'num' }); return { v, f, el: h('div', { class: 'stat-row' }, h('span', { text: n }), v) }; });
    const set = buildSettingsPanel(ctx);
    const el = h('div', { class: 'stack' }, title('Statistik'), h('div', { class: 'card stats' }, rows.map((r) => r.el)), title('Einstellungen'), set.el,
      h('a', { class: 'btn btn-block', href: '../replikator-klassik/', text: 'Alte Fassung öffnen' }), h('p', { class: 'muted small', text: 'Dein alter Spielstand liegt dort unverändert.' }));
    return { el, update() { for (const r of rows) txt(r.v, r.f()); } };
  }

  const tabs = [
    { id: 'attack', label: 'Vorstoß', icon: 'jump', dot: () => S().tank >= T.tankMax, build: buildAttack },
    { id: 'factory', label: 'Fabrik', icon: 'gen', build: buildFactory },
    { id: 'plan', label: 'Bauplan', icon: 'layers', dot: () => S().plan.slice(0, L.slots(S())).includes(null) && Object.keys(S().mods).length > S().plan.filter(Boolean).length, build: buildPlan },
    { id: 'archive', label: 'Archiv', icon: 'achievements', build: buildArchive },
    { id: 'more', label: 'Mehr', icon: 'more', build: buildMore },
  ];
  mountApp({ root, gameId: L.SAVE_ID, header, tabs, ctx });
  if (offline && offline.seconds >= 600) showOffline(offline);
  if (!S().seen.log) {
    S().seen.log = 1;
    show({ title: 'Replikator', body: h('div', { class: 'stack' }, lines(0), h('p', { text: 'Deine Fabrik macht Materie. Damit baust du in der Werft eine Flotte und brichst durch Barrieren. Scheiterst du, ändere den Bauplan.' })), actions: [{ label: 'Starten', kind: 'primary' }] });
  }
}
