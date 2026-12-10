// Pi mal Daumen: die Spielbildschirme. Zeigt die Ansicht (views.js), die das Gerät vom Host bekommt, je nach Rolle und Phase.
// Der Bildschirm wird nur neu gebaut, wenn sich Zug, Phase oder Rolle ändern (sonst nur aktualisiert): sonst bräche ein laufendes Ziehen ab.
//
// session = { view, act(t, extra), remaining(), connection(), isHost } (engine/party/client.js)
import { h, txt, setCls } from '../../engine/ui/dom.js';
import { createScale, poleLabels } from './scale.js';
import { zonePoints, distance } from './logic.js';
import { confetti } from '../../engine/party/confetti.js';

const SLIDE_MS = 110;
const VERDICT = ['Daneben!', 'Knapp daneben', 'Ganz gut!', 'Sehr nah!', 'Volltreffer!'];
const fmtTarget = (t) => (Array.isArray(t) ? `${t[0]} / ${t[1]}` : String(t));
const fmtNum = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: n % 1 ? 1 : 0 });
const ptsText = (n) => `${n} ${n === 1 ? 'Punkt' : 'Punkte'}`;
const pairText = (pairs) => pairs.map((p) => `${p.links} ↔ ${p.rechts}`).join(' × ');

export function createPlayView(ctx) {
  let cur = null; // { key, el, update(v), destroy() }
  let timerIv = null;
  let lastPhaseKey = '';
  let lastTickSec = null;

  const fb = () => ctx.feedback;

  function keyOf(v) {
    const z = v.zug || {};
    return JSON.stringify([
      v.kind, v.phase, v.role, z.id, z.dims, z.pairs, z.myTip ? z.myTip.locked : null, !!z.myAdjust, z.sprecher === v.you.name,
      v.you.isHost && z.giverConnected, v.canNext, v.over, z.swapped,
    ]);
  }

  /* ---------- Bausteine ---------- */

  function header(v, session) {
    const info = h('div', { class: 'hdr-info' });
    const score = h('span', { class: 'chip score' });
    const upd = (vv) => {
      txt(info, vv.phase === 'ende' ? 'Spielende' : `Runde ${vv.round}/${vv.rounds} · Zug ${vv.turn}/${vv.turns}`);
      if (vv.form === 'ffa') {
        const me = vv.players.find((p) => p.me);
        txt(score, me ? `${me.score} P` : '');
        score.hidden = !me;
      } else {
        txt(score, `Wir: ${vv.team.points} P`);
        score.hidden = false;
      }
    };
    upd(v);
    const menu = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Menü', text: '⋯', onClick: () => ctx.openMenu() });
    return { el: h('header', { class: 'play-hdr' }, info, score, menu), update: upd };
  }

  function timerBar() {
    const fill = h('i');
    const label = h('span', { class: 'timer-t' });
    const el = h('div', { class: 'timer', role: 'timer' }, h('div', { class: 'timer-bar' }, fill), label);
    return {
      el,
      tick(v, session) {
        if (!v.timer) {
          el.hidden = true;
          return;
        }
        el.hidden = false;
        const ms = session.remaining();
        const frac = v.timer.totalMs ? Math.max(0, Math.min(1, ms / v.timer.totalMs)) : 0;
        fill.style.width = (frac * 100).toFixed(1) + '%';
        const s = Math.ceil(ms / 1000);
        txt(label, ms <= 0 ? (v.timer.soft ? 'Zeit!' : '0 s') : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`);
        setCls(el, 'low', ms > 0 && ms <= 5000);
        setCls(el, 'over', ms <= 0);
        if (!v.timer.soft && ms > 0 && ms <= 5000 && s !== lastTickSec) {
          lastTickSec = s;
          fb().tick(s <= 1);
        }
      },
    };
  }

  function giverChip(z, v) {
    const me = z.giver === v.you.name;
    return h('div', { class: 'giver', style: { '--pc': z.giverColor } }, h('i'), me ? 'Dein Zug' : `Hinweis von ${z.giver}`, z.giverConnected ? null : h('small', { class: 'off', text: ' (offline)' }));
  }

  function lockedLine(v) {
    const el = h('div', { class: 'locked-line' });
    const upd = (vv) => {
      const z = vv.zug;
      el.replaceChildren();
      if (!z) return;
      const done = vv.phase === 'nachjustieren' ? z.adjustDone || [] : z.locked || [];
      const raters = vv.players.filter((p) => p.name !== z.giver);
      el.append(h('small', { text: `${done.length} von ${raters.length} fest` }));
      el.append(h('div', { class: 'chips' }, raters.map((p) => h('span', { class: 'chip mini' + (done.includes(p.name) ? ' done' : '') + (p.connected ? '' : ' off'), style: { '--pc': p.color } }, h('i'), p.name + (done.includes(p.name) ? ' ✓' : '')))));
    };
    upd(v);
    return { el, update: upd };
  }

  function hintBubble(z) {
    return z.hint ? h('div', { class: 'hint-bubble' }, h('span', { text: '»' + z.hint + '«' })) : null;
  }

  /** Spielfläche + Zustand aus der Ansicht ableiten. */
  function scaleState(v, extra = {}) {
    const z = v.zug;
    const me = v.you.name;
    const cloud = z.cloud ? z.cloud.map((c) => ({ ...c, me: c.name === me })) : null;
    const s = { cloud, noHint: false };
    if (z.target !== undefined) {
      s.target = z.target;
      s.zones = true;
      s.zoneLabels = z.dims === 1;
    }
    if (z.shared !== undefined && z.shared !== null) s.shared = z.shared;
    if (z.myTip && z.myTip.v !== null && !cloud) {
      s.mine = z.myTip.v;
      s.mineColor = v.you.color;
    }
    if (v.phase === 'aufloesung' && v.form === 'ffa' && z.result && z.result.finals && z.result.finals[me] !== undefined) {
      s.mine = z.result.finals[me];
      s.mineColor = v.you.color;
      s.mineLabel = 'Du';
    }
    return { ...s, ...extra };
  }

  function once(btn, fn) {
    btn.addEventListener('click', () => {
      if (btn.dataset.busy) return;
      fb().unlock();
      btn.dataset.busy = '1';
      fn();
      setTimeout(() => delete btn.dataset.busy, 1500);
    });
    return btn;
  }
  const btn = (text, cls, fn, extra = {}) => once(h('button', { class: 'btn ' + cls, type: 'button', text, ...extra }), fn);

  /* ---------- Bildschirme ---------- */

  function build(v, session) {
    const z = v.zug;
    const tv = v.role === 'anzeige';
    const me = v.you.name;
    const isGiver = v.role === 'hinweisgeber';
    const ref = z ? z.id : null;
    const act = (t, extra = {}) => session.act(t, { ref, ...extra });
    const hdr = header(v, session);
    const timer = timerBar();
    const title = h('h2', { class: 'instr' });
    const sub = h('p', { class: 'sub' });
    const stage = h('section', { class: 'stage' });
    const actions = h('footer', { class: 'actionbar' });
    const updaters = [hdr.update];
    const root = h('main', { class: 'view play' + (tv ? ' tv' : '') + ' ph-' + v.phase }, hdr.el, timer.el, h('div', { class: 'scroll' }, stage), actions);

    if (v.phase === 'ende') return buildEnd(v, session, root, stage, actions, updaters, timer);

    const say = (t, s) => {
      txt(title, t);
      txt(sub, s || '');
      sub.hidden = !s;
    };
    stage.append(giverChip(z, v), title, sub);

    // Spielfläche
    let scale = null;
    let interactive = null;
    if (v.phase === 'geheim' && v.role === 'rater' && !(z.myTip && z.myTip.locked)) interactive = 'mine';
    if (v.phase === 'nachjustieren' && v.role === 'rater' && !z.myAdjust) interactive = 'mine';
    const isSprecher = v.phase === 'diskussion' && z.sprecher === me && v.role === 'rater';
    if (isSprecher) interactive = 'shared';

    let lastSlide = 0;
    let slideTimer = null;
    const onMove = (val) => {
      if (interactive === 'shared') {
        const t = Date.now();
        clearTimeout(slideTimer);
        if (t - lastSlide >= SLIDE_MS) {
          lastSlide = t;
          act('slide', { v: val });
        } else slideTimer = setTimeout(() => act('slide', { v: val }), SLIDE_MS);
      }
      refreshButtons();
    };
    const onEnd = (val) => {
      if (interactive === 'mine' && v.phase === 'geheim') act('tip', { v: val });
      if (interactive === 'shared') act('slide', { v: val });
      refreshButtons();
    };
    scale = createScale({ dims: z.dims, interactive, onMove, onEnd });
    if (interactive === 'mine' && z.myTip && z.myTip.v !== null) scale.setValue(z.myTip.v);
    if (interactive === 'shared' && z.shared !== undefined) scale.setValue(z.shared);
    const scaleBox = poleLabels(z.dims, z.pairs, scale.el);
    stage.append(scaleBox);
    const hb = hintBubble(z);
    if (hb) stage.insertBefore(hb, scaleBox);

    let refreshButtons = () => {};
    const extraState = () => (interactive === 'mine' ? { mineColor: v.you.color } : {});
    updaters.push((vv) => {
      const st = scaleState(vv, extraState());
      if (interactive === 'mine') delete st.mine;
      if (interactive === 'shared') delete st.shared;
      if (interactive === 'mine' && vv.phase === 'nachjustieren') st.noHint = true;
      scale.update(st);
    });
    ctx.onPos = (m) => {
      if (!cur || m.ref !== ref || v.phase !== 'diskussion' || isSprecher) return;
      const st = scaleState(session.view || v);
      st.shared = m.v;
      scale.update(st);
    };

    /* --- Phase Hinweis --- */
    if (v.phase === 'hinweis') {
      if (isGiver) {
        say('Du bist dran!', 'Sag laut EINEN Begriff, der für dich genau beim Ziel liegt. Keine Zahlen, keine Wörter von der Skala.');
        let input = null;
        if (v.settings.typeHint) {
          input = h('input', { class: 'input', type: 'text', maxLength: 40, placeholder: 'Hinweis eintippen (optional)', 'aria-label': 'Hinweis (optional)', autocomplete: 'off', enterKeyHint: 'done' });
          stage.append(h('label', { class: 'hint-in' }, input, h('small', { class: 'hint', text: 'Für den Fernseher und den Rückblick am Ende. Sagen musst du ihn trotzdem laut.' })));
        }
        actions.append(
          btn('Hinweis gesagt', 'btn-primary btn-xl', () => act('hint', { text: input ? input.value : '' })),
          z.swapped ? null : btn('Anderes Paar', 'btn-ghost', () => act('swap')),
        );
      } else if (tv) {
        say(`${z.giver} überlegt sich einen Hinweis …`, 'Gleich gibt es einen Begriff. Gut zuhören!');
      } else {
        say(`${z.giver} überlegt sich einen Hinweis …`, `Gleich sagt ${z.giver} laut einen Begriff. Hör gut zu, dann tippst du geheim, wo er auf der Skala liegt.`);
        if (v.you.isHost && !z.giverConnected) actions.append(btn(`${z.giver} ist offline: Zug überspringen`, 'btn-ghost', () => ctx.confirm(`Den Zug von ${z.giver} überspringen?`, 'Überspringen', () => act('skip'))));
      }
    }

    /* --- Phase Geheimtipp --- */
    if (v.phase === 'geheim') {
      const ll = lockedLine(v);
      updaters.push(ll.update);
      if (interactive === 'mine') {
        say(z.hint ? `Wo liegt »${z.hint}«?` : 'Wo liegt der Hinweis?', 'Tippe geheim auf die Skala und dann auf „Fest“. Nichts verraten!');
        const fest = btn('Fest', 'btn-primary btn-xl', () => {
          if (scale.value === null) return;
          scale.locked = true;
          act('lock', { v: scale.value });
        });
        refreshButtons = () => {
          fest.disabled = scale.value === null;
        };
        refreshButtons();
        actions.append(fest);
      } else if (v.role === 'rater') {
        say('Fest! Warte auf die anderen …', 'Noch nichts verraten. Gleich seht ihr alle Tipps.');
      } else if (isGiver) {
        say('Die anderen tippen geheim.', 'Psst! Nichts verraten, auch keine Grimassen.');
      } else {
        say('Alle tippen geheim …', z.hint ? `Wo liegt »${z.hint}«?` : '');
      }
      stage.append(ll.el);
      if (isGiver || v.you.isHost) actions.append(btn('Zug ungültig', 'btn-ghost small', () => ctx.confirm('Regelverstoß beim Hinweis? Der Zug zählt dann nicht, das Ziel wird gezeigt.', 'Zug ungültig', () => act('void'))));
      if (v.you.isHost) actions.append(btn('Nicht mehr warten', 'btn-ghost small', () => act('forward')));
    }

    /* --- Phase Diskussion (Gemeinsam) --- */
    if (v.phase === 'diskussion') {
      if (isSprecher) {
        say('Diskutiert! Du stellst den gemeinsamen Tipp ein.', 'Der Regler „Wir“ steht in der Mitte eurer Tipps. Schiebt ihn gemeinsam dorthin, wo ihr euch einig seid, dann „Festlegen“.');
        actions.append(btn('Festlegen', 'btn-primary btn-xl', () => {
          scale.locked = true;
          act('commit', { v: scale.value });
        }));
      } else if (isGiver) {
        say('Jetzt schweigen!', 'Die anderen diskutieren. Du darfst nichts sagen und keine Miene verziehen.');
      } else if (tv) {
        say('Diskutiert!', `${z.sprecher} stellt den gemeinsamen Tipp ein.`);
      } else {
        say('Diskutiert!', `Seht euch die Punktwolke an und überzeugt die anderen. ${z.sprecher} stellt den gemeinsamen Tipp „Wir“ ein.`);
      }
      if (!isSprecher && v.you.isHost && !(v.players.find((p) => p.name === z.sprecher) || {}).connected) {
        actions.append(btn('Festlegen (Sprecher offline)', 'btn-ghost', () => act('commit')));
      }
      if (isGiver || v.you.isHost) actions.append(btn('Zug ungültig', 'btn-ghost small', () => ctx.confirm('Regelverstoß beim Hinweis? Der Zug zählt dann nicht, das Ziel wird gezeigt.', 'Zug ungültig', () => act('void'))));
    }

    /* --- Phase Nachjustieren (Jeder gegen jeden) --- */
    if (v.phase === 'nachjustieren') {
      const ll = lockedLine(v);
      updaters.push(ll.update);
      if (interactive === 'mine') {
        const secret = z.myTip ? z.myTip.v : null;
        say('Nachjustieren oder standhaft bleiben?', secret === null
          ? 'Du hast nicht geheim getippt. Setze jetzt deinen Tipp.'
          : 'Du siehst jetzt alle Geheimtipps. Bleibst du bei deinem und triffst gut (3+ Punkte), gibt es +1.');
        if (secret !== null) scale.setValue(secret);
        const stay = btn('Ich bleibe dabei', 'btn-primary btn-xl', () => {
          scale.locked = true;
          act('adjust', { v: null });
        });
        const move = btn('Neu festlegen', 'btn-xl', () => {
          scale.locked = true;
          act('adjust', { v: scale.value });
        });
        refreshButtons = () => {
          const moved = scale.value !== null && (secret === null || distance(scale.value, secret) >= 0.5);
          move.disabled = !moved;
          stay.disabled = secret === null;
        };
        refreshButtons();
        actions.append(stay, move);
      } else if (v.role === 'rater') {
        say('Entschieden. Warte auf die anderen …', '');
      } else if (isGiver) {
        say('Jetzt schweigen!', 'Die anderen entscheiden, ob sie nachjustieren.');
      } else {
        say('Nachjustieren oder standhaft bleiben?', '');
      }
      stage.append(ll.el);
      if (v.you.isHost) actions.append(btn('Nicht mehr warten', 'btn-ghost small', () => act('forward')));
    }

    /* --- Phase Auflösung --- */
    if (v.phase === 'aufloesung') {
      const r = z.result;
      const res = h('div', { class: 'result' });
      if (!r.valid) {
        say('Zug ungültig', 'Keine Punkte. Hier lag das Ziel.');
      } else if (v.form === 'coop') {
        const pts = r.teamPts;
        say(VERDICT[pts], `Gemeinsamer Tipp: ${pts} ${pts === 1 ? 'Punkt' : 'Punkte'}`);
        const rows = (z.cloud || []).map((c) => ({ ...c, d: distance(c.v, z.target) })).sort((a, b) => a.d - b.d);
        if (rows.length) {
          const best = rows[0];
          res.append(h('p', { class: 'res-line', text: `Bester Geheimtipp: ${best.name} (${zonePoints(best.d, z.dims)} ${zonePoints(best.d, z.dims) === 1 ? 'Punkt' : 'Punkte'})` }));
        }
      } else {
        const mine = r.points[me];
        say(isGiver ? `Dein Hinweis: ${r.giverPts} ${r.giverPts === 1 ? 'Punkt' : 'Punkte'}` : mine === undefined ? 'Auflösung' : VERDICT[Math.min(4, mine - (r.bonus[me] || 0))], isGiver ? 'Der Schnitt der anderen, aufgerundet.' : mine === undefined ? '' : `Du bekommst ${mine} ${mine === 1 ? 'Punkt' : 'Punkte'}${r.bonus[me] ? ' (mit +1 standhaft)' : ''}.`);
        const rows = Object.entries(r.points).filter(([n]) => n !== z.giver).sort((a, b) => b[1] - a[1]);
        res.append(h('ul', { class: 'res-list' }, rows.map(([n, p]) => {
          const pl = v.players.find((x) => x.name === n) || {};
          return h('li', { class: n === me ? 'me' : '', style: { '--pc': pl.color } }, h('i'), h('span', { text: n }), r.bonus[n] ? h('small', { text: 'standhaft +1' }) : null, h('b', { text: `${p} P` }));
        }), h('li', { class: 'giver-row', style: { '--pc': z.giverColor } }, h('i'), h('span', { text: `${z.giver} (Hinweis)` }), h('b', { text: `${r.giverPts} P` }))));
      }
      stage.append(res);
      if (v.canNext) actions.append(btn(v.turn >= v.turns && v.round >= v.rounds ? 'Zum Ergebnis' : 'Weiter', 'btn-primary btn-xl', () => act('next')));
      else if (!tv) actions.append(h('p', { class: 'wait', text: `Gleich geht es weiter. ${z.giver} tippt auf „Weiter“.` }));
    }

    if (!actions.children.length) actions.hidden = true;

    return {
      el: root,
      update(vv) {
        v = vv; // eslint-disable-line no-param-reassign
        for (const fn of updaters) fn(vv);
      },
      tick: (vv) => timer.tick(vv, session),
      destroy() {
        clearTimeout(slideTimer);
        ctx.onPos = null;
      },
    };
  }

  function buildEnd(v, session, root, stage, actions, updaters, timer) {
    const e = v.end;
    const tv = v.role === 'anzeige';
    if (v.form === 'coop') {
      const avg = e.team.avg;
      const rec = ctx.record(v.settings.surface, avg, e.team.zuege, v.players.length);
      stage.append(h('section', { class: 'panel end-hero' },
        h('p', { class: 'eyebrow', text: e.endedEarly ? 'Spiel beendet' : 'Geschafft!' }),
        h('h2', { class: 'big', text: ptsText(e.team.points) }),
        h('p', { text: e.team.zuege ? `${fmtNum(avg)} ${avg === 1 ? 'Punkt' : 'Punkte'} pro Zug (${e.team.zuege} Züge)` : 'Keine gültigen Züge.' }),
        rec ? h('p', { class: 'record' + (rec.isNew ? ' new' : ''), text: rec.isNew ? 'Neuer Rekord auf diesem Handy!' : `Rekord auf diesem Handy: ${fmtNum(rec.avg)} pro Zug` }) : null));
      if (avg >= 2.5) ctx.celebrate();
    } else {
      const top = e.ranking[0];
      stage.append(h('section', { class: 'panel end-hero' },
        h('p', { class: 'eyebrow', text: e.endedEarly ? 'Spiel beendet' : 'Gewonnen hat' }),
        h('h2', { class: 'big', text: e.ranking.filter((r) => r.rank === 1).map((r) => r.name).join(' & ') }),
        h('p', { text: ptsText(top.points) })));
      stage.append(h('section', { class: 'panel' }, h('h3', { text: 'Rangliste' }),
        h('ol', { class: 'rank' }, e.ranking.map((r) => h('li', { class: r.name === v.you.name ? 'me' : '', style: { '--pc': r.color } }, h('span', { class: 'rk', text: r.rank + '.' }), h('i'), h('span', { text: r.name }), h('b', { text: `${r.points} P` }))))));
      ctx.celebrate();
    }
    const A = e.awards;
    const award = (icon, t, a, what) => (a ? h('li', {}, h('span', { class: 'aw-i', text: icon }), h('div', {}, h('b', { text: t }), h('span', { text: a.names.join(' & ') }), h('small', { text: what(a.value) }))) : null);
    const list = [
      award('🔮', 'Gedankenleser', A.gedankenleser, (x) => `Geheimtipps im Schnitt ${fmtNum(x)} vom Ziel`),
      award('💬', 'Bester Hinweisgeber', A.hinweisgeber, (x) => `${fmtNum(x)} ${x === 1 ? 'Punkt' : 'Punkte'} pro eigenem Zug`),
      award('🐺', 'Einzelgänger', A.einzelgaenger, (x) => `im Schnitt ${fmtNum(x)} von den anderen weg`),
    ].filter(Boolean);
    if (list.length) stage.append(h('section', { class: 'panel' }, h('h3', { text: 'Auszeichnungen' }), h('ul', { class: 'awards' }, list)));
    if (e.history.length) {
      stage.append(h('section', { class: 'panel' }, h('h3', { text: 'Rückblick' }),
        h('ol', { class: 'recap' }, e.history.map((x) => h('li', { class: x.valid ? '' : 'invalid' },
          h('div', { class: 'rc-top' }, h('b', { text: x.giver }), h('span', { class: 'rc-pts', text: x.valid ? `${x.pts} P` : 'ungültig' })),
          h('div', { class: 'rc-pair', text: pairText(x.pairs) }),
          h('div', { class: 'rc-hint', text: (x.hint ? `»${x.hint}«` : 'ohne eingetippten Hinweis') + ` · Ziel ${fmtTarget(x.target)}` + (x.shared !== undefined && x.shared !== null && x.valid ? ` · Wir ${fmtTarget(x.shared)}` : '') }))))));
    }
    if (v.you.isHost) {
      actions.append(
        btn('Nochmal spielen', 'btn-primary btn-xl', () => ctx.rematch()),
        h('div', { class: 'row2' }, btn('Zur Lobby', '', () => ctx.toLobby()), btn('Raum schließen', 'btn-danger', () => ctx.closeRoom())),
      );
    } else if (!tv) {
      actions.append(h('p', { class: 'wait', text: 'Der Gastgeber kann gleich eine neue Runde starten.' }), btn('Raum verlassen', 'btn-ghost', () => ctx.leave()));
    } else actions.hidden = true;
    return { el: root, update: (vv) => updaters.forEach((fn) => fn(vv)), tick: (vv) => timer.tick(vv, session), destroy() {} };
  }

  /* ---------- Töne bei Phasenwechseln ---------- */

  function sounds(v, prevKey) {
    const z = v.zug || {};
    const pk = `${z.id}|${v.phase}`;
    if (pk === prevKey) return pk;
    lastTickSec = null;
    if (v.phase === 'hinweis' && v.role === 'hinweisgeber') fb().yourTurn();
    else if (v.phase === 'geheim') fb().go();
    else if (v.phase === 'diskussion' || v.phase === 'nachjustieren') fb().reveal();
    else if (v.phase === 'aufloesung' && z.result) {
      const pts = !z.result.valid ? 0 : v.form === 'coop' ? z.result.teamPts : (z.result.points[v.you.name] ?? z.result.giverPts);
      if (pts >= 3) fb().win();
      else if (pts >= 1) fb().correct();
      else fb().miss();
    }
    return pk;
  }

  return {
    render(session) {
      const v = session.view;
      const key = keyOf(v);
      lastPhaseKey = sounds(v, lastPhaseKey);
      if (cur && cur.key === key) {
        cur.update(v);
        return cur.el;
      }
      if (cur) cur.destroy();
      ctx.stopCelebrate();
      cur = build(v, session);
      cur.key = key;
      cur.update(v);
      cur.tick(v);
      if (!timerIv) timerIv = setInterval(() => cur && ctx.currentSession() && ctx.currentSession().view && cur.tick(ctx.currentSession().view), 250);
      return cur.el;
    },
    pos(m) {
      if (ctx.onPos) ctx.onPos(m);
    },
    stop() {
      if (cur) cur.destroy();
      cur = null;
      clearInterval(timerIv);
      timerIv = null;
      lastPhaseKey = '';
      ctx.stopCelebrate();
    },
  };
}
