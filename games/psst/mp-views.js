// Psst! multiplayer screens: renders the VIEW a device received (views.js) for its role.
// Erklärer: Karte + Richtig/Überspringen. Wächter: Karte + großer Buzzer. Rater/Zuschauer: Uhr, Team, Punkte, nie die Karte.
// Anzeige (Fernseher): große Punktetafel im Querformat, nie die aktuelle Karte.
//
// `session` = { view, act(t, extra), remaining() -> ms, connection(), isHost, host? } (client.js)
import { h, txt, setCls, setStyle } from '../../engine/ui/dom.js';
import { formatPoints } from './logic.js';
import { wordToggle } from './word-toggle.js';
import { tapKinds, TOMATE_GAP_MS } from './views.js';
import { BUZZ_FIRST_MS } from './host.js';
import { sheet } from '../../engine/party/widgets.js';
import { zugFlash, showFlash, clearFlash, rainCloud, teamConfetti, jubelPicker, showJubel, clearJubel, showTomate, clearTomate } from './cheer.js';

const RESULT_LABEL = { richtig: 'Richtig', uebersprungen: 'Übersprungen', buzzer: 'Buzzer', offen: 'Zeit war um, noch nicht gewertet' };
const RESULT_ICON = { richtig: '✓', uebersprungen: '↷', buzzer: '✕', offen: '…' };

/** Stable text of what is on screen: equal signature = no need to rebuild the DOM. The running clock is not part of it. */
export function viewSignature(v) {
  if (!v) return '';
  const c = { ...v };
  if (c.timer) c.timer = c.timer.endsAt == null ? { left: c.timer.leftMs } : { run: 1, total: c.timer.totalMs };
  return JSON.stringify(c);
}

export function createMpViews(ctx) {
  let timer = null;
  let live = null;
  let buzzSheet = null; // { seq, sheet }
  let pickSheet = null; // Jeder gegen jeden: { ref, sheet } "Wer hat es erraten?" on the Erklärer's device
  let stopConfetti = null;
  let lastSec = null;
  let tomateAt = -Infinity; // last Tomate anybody threw (the next one has to wait)
  let prev = null; // previous view, for sounds

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    live = null;
    if (buzzSheet) {
      buzzSheet.sheet.close();
      buzzSheet = null;
    }
    if (stopConfetti) {
      stopConfetti();
      stopConfetti = null;
    }
    closePick();
    prev = null;
    clearFlash();
    clearJubel();
    clearTomate();
  }
  function closePick() {
    if (!pickSheet) return;
    const p = pickSheet;
    pickSheet = null;
    p.sheet.close();
  }

  const fb = () => ctx.feedback;
  const tcStyle = (v, i) => ({ '--tc': (v.teams[i] || v.teams[0]).color });
  const teamName = (v, i) => (v.teams[i] || {}).name || '';
  /** Who plays the Erklärer of team `i`: his name, with Geteilte Handys the team (the device does not know who holds it). */
  const speaker = (v, name, i) => (v.shared ? teamName(v, i) : name);

  /* ---------- building blocks ---------- */

  function banner(v) {
    if (v.over) return null;
    const b = v.banner;
    if (b.verlaengerung) return h('div', { class: 'banner warn', text: 'Verlängerungsrunde nach Gleichstand' });
    if (b.lastRound) return h('div', { class: 'banner', text: 'Punkteziel erreicht – die Runde wird zu Ende gespielt' });
    if (b.mode === 'runden') return h('div', { class: 'banner soft', text: `Runde ${b.round} von ${b.rounds}` });
    return h('div', { class: 'banner soft', text: `Runde ${b.round}` });
  }
  const miniScores = (v) =>
    h('ul', { class: 'mini-scores' }, v.teams.map((t) => h('li', { style: { '--tc': t.color } }, h('span', { class: 'dot' }), h('span', { class: 'nm', text: t.name }), h('b', { text: String(t.score) }))));
  const tabooList = (card, cls = '') => h('ul', { class: 'taboo ' + cls, 'aria-label': 'Tabuwörter' }, card.t.map((w) => h('li', { text: w })));

  /** Menu button for the Gastgeber (room code, devices, end game). */
  const hostMenuBtn = (session) => (session.isHost ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Gastgeber-Menü', text: '⋯', onClick: () => ctx.openHostMenu() }) : null);

  /** Buttons are locked until the next view arrives (a guest's tap needs a round trip); unlocked again after 1.5 s in case it got lost. */
  function once(btn, fn) {
    btn.addEventListener('click', () => {
      if (btn.dataset.busy) return;
      fb().unlock();
      fn();
      if (!btn.isConnected) return;
      btn.dataset.busy = '1';
      btn.classList.add('busy');
      setTimeout(() => {
        delete btn.dataset.busy;
        btn.classList.remove('busy');
      }, 1500);
    });
    return btn;
  }

  /* ---------- router ---------- */

  function render(session) {
    if (timer) clearInterval(timer);
    timer = null;
    live = null;
    const v = session.view;
    if (stopConfetti) {
      stopConfetti();
      stopConfetti = null;
    }
    const before = prev;
    prev = v;
    // sound cues on phase changes
    if (before && v) cues(before, v);
    if (!(v && v.kind === 'game' && ['laeuft', 'pausiert'].includes(v.phase)) || (v.zug && v.zug.pause === 'buzzer')) clearTomate();
    const needBuzz = v && v.kind === 'game' && v.role !== 'anzeige' && v.zug && v.zug.pause === 'buzzer' && v.phase === 'pausiert';
    if (!needBuzz && buzzSheet) {
      buzzSheet.sheet.close();
      buzzSheet = null;
    }
    // the picker belongs to one card on the Erklärer's screen: gone as soon as the card or the phase changes
    if (pickSheet && !(v && v.kind === 'game' && v.role === 'erklaerer' && v.phase === 'laeuft' && v.card && v.card.id === pickSheet.ref)) closePick();
    if (v && v.kind === 'game') {
      if (v.role === 'anzeige') return tv(v, session);
      if (v.phase === 'laeuft' || v.phase === 'pausiert' || v.phase === 'bereit') ctx.wakeOn();
      switch (v.phase) {
        case 'bereit': return handover(v, session);
        case 'laeuft':
        case 'pausiert': return zugScreen(v, session, needBuzz);
        case 'vorbei': return timeUp(v, session);
        case 'zusammenfassung': return summary(v, session);
        case 'tabelle': return scoreboard(v, session);
        case 'ende': return finale(v, session);
        default: return h('main', { class: 'page' }, 'Unbekannte Phase');
      }
    }
    return h('main', { class: 'page' }, h('p', { class: 'note', text: 'Lade …' }));
  }

  function cues(a, b) {
    if (b.kind !== 'game' || a.kind !== 'game' || b.role === 'anzeige') return;
    if (b.phase === 'vorbei' && a.phase !== 'vorbei') fb().timeUp();
    if (b.zug && b.zug.pause === 'buzzer' && !(a.zug && a.zug.pause === 'buzzer')) fb().buzzer();
    if (b.phase === 'ende' && a.phase !== 'ende' && b.outcome === 'win') fb().fanfare(); // the losing devices stay silent
    if (b.role === 'rater' || b.role === 'zuschauer') {
      const f = zugFlash(a, b);
      if (f) showFlash(f);
    }
  }

  /* ---------- handover: every device shows its own role for the coming Zug ---------- */

  const ROLE_ICON = { erklaerer: '\u{1F4AC}', rater: '\u{1F914}', waechter: '\u{1F6A8}', zuschauer: '\u{1F440}' };
  const ROLE_TITLE = { erklaerer: 'Du erklärst!', rater: 'Du rätst!', waechter: 'Du bist Wächter!', zuschauer: 'Du schaust zu' };
  const ROLE_TITLE_SHARED = { erklaerer: 'Dieses Handy erklärt!', rater: 'Ihr ratet!', waechter: 'Ihr seid Wächter!', zuschauer: 'Ihr schaut zu' };

  function handoverHint(v, who) {
    const secs = v.settings.turnSecs;
    if (v.shared) {
      return {
        erklaerer: `Einer von euch nimmt dieses Handy und erklärt, die anderen aus ${who} raten. Wechselt euch ab. Der Zug dauert ${secs} Sekunden, die Karte bleibt bis „Bereit“ verdeckt.`,
        waechter: `Gleich seht ihr die Karte. Drückt den Buzzer, wenn bei ${who} ein Tabuwort fällt. Niemand aus dem ratenden Team darf mitlesen.`,
        zuschauer: 'In diesem Zug hat dieses Handy keine Aufgabe.',
        rater: `Die Karte erscheint auf dem Handy „${v.turn.erklaerer}“. Wer erklärt, nimmt dieses, alle anderen raten.`,
      }[v.role];
    }
    return {
      erklaerer: `Zug: ${secs} Sekunden. Die Karte bleibt verdeckt, bis du „Bereit“ tippst.`,
      waechter: `Gleich siehst du die Karte. Drück den Buzzer, wenn ${who} ein Tabuwort sagt.`,
      zuschauer: `${who} erklärt. In diesem Zug hast du keine Aufgabe.`,
      rater: `${who} erklärt. Du siehst die Karte nicht, hör gut zu.`,
    }[v.role];
  }

  function handover(v, session) {
    const t = v.turn;
    const team = v.teams[t.team];
    const ffa = v.form === 'ffa';
    const me = v.role === 'erklaerer';
    const who = speaker(v, t.erklaerer, t.team);
    const guards = v.teams.filter((_, i) => i !== t.team).map((x) => x.name).join(' & ');
    const line = (label, name, of = '') => h('p', { class: 'role' }, h('small', { text: label }), h('b', { text: name }), of ? h('span', { class: 'of', text: `(${of})` }) : null);
    const roles = [];
    if (ffa) {
      roles.push(line('Erklärer', me ? 'Du' : t.erklaerer), line('Wächter', v.role === 'waechter' ? 'Du' : t.waechter), line('Raten', t.raters.map((n) => (n === v.you.name ? 'Du' : n)).join(', ')));
    } else if (v.shared) {
      roles.push(line('Erklärt', team.name, team.players.length > 1 ? (me ? 'dieses Handy' : `Handy „${t.erklaerer}“`) : ''));
      roles.push(line('Wächter', t.waechter ? teamName(v, t.guardTeam) : guards, t.waechter && v.teams[t.guardTeam].players.length > 1 ? `Handy „${t.waechter}“` : ''));
    } else {
      roles.push(line('Erklärer', me ? 'Du' : t.erklaerer, team.name));
      roles.push(line('Wächter', t.waechter ? (v.role === 'waechter' ? 'Du' : t.waechter) : `alle von ${guards}`));
    }
    const extra = [];
    if (session.isHost && v.warn) {
      const title = v.warn.kind === 'ffa' ? `Nur noch ${v.warn.n} Spieler verbunden – Jeder gegen jeden braucht 3.`
        : v.shared ? `Kein Handy verbunden: ${v.warn.names.join(', ')}.` : `Zu wenig Spieler verbunden: ${v.warn.names.join(', ')} (jedes Team braucht 2).`;
      extra.push(h('div', { class: 'mp-warn' },
        h('b', { text: title }),
        v.warn.blocked
          ? h('div', { class: 'stack tight' },
            h('p', { class: 'hint', text: `Ohne ${v.shared ? 'Handy' : 'genug Mitspieler'} lässt sich dieser Zug nicht spielen. Warte auf die Rückkehr oder setze den Zug aus (es gibt 0 Punkte).` }),
            h('button', { class: 'btn', type: 'button', text: 'Zug aussetzen', onClick: () => session.act('zug-aussetzen') }))
          : h('p', { class: 'hint', text: v.shared ? 'Dieses Team kann gerade nicht buzzern. Es sollte wieder verbunden sein, bevor es an der Reihe ist.' : 'Dieser Zug ist nicht betroffen. Bevor das Team an der Reihe ist, sollten wieder Spieler zurück sein.' })));
    }
    if (session.isHost && !me && v.erklaerer && !v.erklaerer.connected && !(v.shared && v.warn && v.warn.blocked)) {
      extra.push(h('div', { class: 'mp-warn' },
        h('b', { text: v.shared ? `Das Handy „${t.erklaerer}“ ist offline.` : `${t.erklaerer} ist offline.` }),
        h('div', { class: 'stack tight' },
          v.shared ? null : h('button', { class: 'btn', type: 'button', text: `Für ${t.erklaerer} starten`, onClick: () => session.act('bereit') }),
          h('button', { class: 'btn', type: 'button', text: v.shared ? 'Anderes Handy des Teams nehmen' : ffa ? 'Anderen Erklärer wählen' : 'Anderen Erklärer aus dem Team wählen', onClick: () => session.host.substitute() }))));
    }
    const eyebrow = ffa ? 'Deine Rolle' : `${v.shared ? 'Eure' : 'Deine'} Rolle · ${teamName(v, v.you.team)}`;
    return h('main', { class: 'handover role-' + v.role, style: tcStyle(v, t.team) },
      h('div', { class: 'mp-topline' }, banner(v), hostMenuBtn(session)),
      h('div', { class: 'ho-main' },
        h('div', { class: 'mp-role', role: 'status', style: ffa ? {} : tcStyle(v, v.you.team) },
          h('span', { class: 'mp-role-icon', 'aria-hidden': 'true', text: ROLE_ICON[v.role] }),
          h('p', { class: 'eyebrow', text: eyebrow }),
          h('h1', { text: (v.shared ? ROLE_TITLE_SHARED : ROLE_TITLE)[v.role] })),
        h('p', { class: 'hint', text: handoverHint(v, who) }),
        h('div', { class: 'roles' }, roles),
        v.shared && v.role === 'rater'
          ? once(h('button', { class: 'btn', type: 'button', text: 'Lieber auf diesem Handy erklären' }), () => session.act('hier-erklaeren', { ref: t.erklaerer }))
          : null,
        ...extra),
      miniScores(v),
      me
        ? once(h('button', { class: 'btn btn-team btn-xxl', type: 'button', text: 'Bereit' }), () => session.act('bereit'))
        : h('div', { class: 'mp-wait', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), `Warte auf ${who} …`),
    );
  }

  /* ---------- Zug ---------- */

  function zugScreen(v, session, buzzOpen) {
    const z = v.zug;
    const team = v.teams[z.team];
    const paused = v.phase === 'pausiert';
    const role = v.role;
    const secEl = h('span', { class: 'sec', text: String(Math.ceil(session.remaining() / 1000)) });
    const barEl = h('i');
    const scoreEl = h('b', { text: formatPoints(z.points) });
    live = { secEl, barEl, total: v.timer.totalMs, role };
    const ffa = v.form === 'ffa';
    const who = speaker(v, z.erklaerer, z.team);
    // Geteilte Handys: the chip in front names the explaining team, the line continues it
    const whoText = v.shared ? { erklaerer: 'Hier wird erklärt', rater: 'Ihr ratet', waechter: 'erklärt · ihr passt auf', zuschauer: 'erklärt · ihr schaut zu' }[role] : role === 'erklaerer' ? 'Du erklärst' : `${z.erklaerer} erklärt`;
    const top = h('header', { class: 'zug-top' },
      ffa ? null : h('span', { class: 'chip-team', text: team.name }),
      h('span', { class: 'who', text: whoText }),
      h('span', { class: 'live-score', title: 'Punkte in diesem Zug' }, scoreEl),
      role === 'erklaerer' ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Pause', text: '⏸', disabled: paused, onClick: () => session.act('pause') }) : null,
      hostMenuBtn(session));
    const clock = h('div', { class: 'clock' }, secEl, h('span', { class: 'bar' }, barEl));
    let body;
    if (role === 'erklaerer') body = erklaererBody(v, session, paused, buzzOpen);
    else if (role === 'waechter') body = waechterBody(v, session, paused, buzzOpen);
    else body = [...raterBody(v, role), tomateBtn(v, session)];
    const main = h('main', { class: 'zug mp-zug role-' + role, style: tcStyle(v, z.team) }, top, clock, ...body);
    if (paused && !buzzOpen) {
      main.append(h('div', { class: 'pause-cover' },
        h('div', { class: 'pause-box' },
          h('h2', { text: 'Pausiert' }),
          h('p', { text: `Noch ${Math.ceil(session.remaining() / 1000)} Sekunden.` }),
          role === 'erklaerer' || session.isHost
            ? h('button', { class: 'btn btn-team btn-xl', type: 'button', text: 'Weiter', onClick: () => session.act('fortsetzen') })
            : h('p', { class: 'hint', text: `${who} macht gleich weiter.` }))));
    }
    lastSec = Math.ceil(session.remaining() / 1000);
    updateClock(session);
    if (v.phase === 'laeuft') timer = setInterval(() => loop(session), 100);
    if (buzzOpen) openBuzzDialog(v, session);
    return main;
  }

  function erklaererBody(v, session, paused, buzzOpen) {
    const card = v.card;
    const si = v.skip || { free: 0, unlimited: false, penalty: 0 };
    const skipSub = si.unlimited ? 'unbegrenzt frei' : si.free > 0 ? `noch ${si.free} frei` : si.penalty ? `−${si.penalty} Punkt` : 'kein Abzug';
    const cardEl = h('article', { class: 'card' + (!card ? ' hidden-card' : ''), 'aria-live': 'polite' },
      card ? h('button', { class: 'flag', type: 'button', 'aria-label': 'Karte melden', text: '⚑', disabled: buzzOpen, onClick: () => {
        const wasRunning = v.phase === 'laeuft';
        if (wasRunning) session.act('pause');
        ctx.openReport({ id: card.id, w: card.w }, { onClose: () => { if (wasRunning) session.act('fortsetzen'); } });
      } }) : null,
      h('h2', { class: 'word', text: card ? card.w : '…' }),
      card ? tabooList(card) : null);
    const ref = card ? card.id : '';
    const dis = paused || !card;
    const raters = v.form === 'ffa' ? v.zug.raters : [];
    // Jeder gegen jeden: with several Rater the Erklärer names who guessed it (the picker is a dialog on this device); with one Rater it is automatic
    const richtigBtn = raters.length > 1
      ? h('button', { class: 'btn-act ok', type: 'button', disabled: dis, onClick: () => { fb().unlock(); openPicker(v, session); } }, h('span', { class: 'big', text: 'Richtig' }), h('small', { text: 'Wer hat’s erraten?' }))
      : once(h('button', { class: 'btn-act ok', type: 'button', disabled: dis }, h('span', { class: 'big', text: 'Richtig' })), () => { session.act('richtig', { ref }); fb().correct(); });
    return [
      cardEl,
      h('div', { class: 'actions' },
        richtigBtn,
        once(h('button', { class: 'btn-act skip', type: 'button', disabled: dis }, h('span', { class: 'big', text: 'Überspringen' }), h('small', { text: skipSub })), () => { session.act('ueberspringen', { ref }); fb().skip(); }),
      ),
    ];
  }

  /** Jeder gegen jeden: big buttons with the names of the Rater. The intent carries the card `ref` and the Rater's name. */
  function openPicker(v, session) {
    if (pickSheet || !v.card) return;
    const ref = v.card.id;
    const body = h('div', { class: 'pick-grid' }, v.zug.raters.map((name) => h('button', {
      class: 'btn btn-xl pick-btn', type: 'button', text: name,
      onClick: () => {
        closePick();
        session.act('richtig', { ref, guesser: name });
        fb().correct();
      },
    })));
    const sh = sheet({ title: 'Wer hat es erraten?', cls: 'pick-sheet', body, actions: [{ label: 'Abbrechen', kind: 'ghost' }], onClose: () => { if (pickSheet && pickSheet.sheet === sh) pickSheet = null; } });
    pickSheet = { ref, sheet: sh };
  }

  function waechterBody(v, session, paused, buzzOpen) {
    const card = v.card;
    const cardEl = h('article', { class: 'card mp-card-watch' + (!card ? ' hidden-card' : '') },
      h('p', { class: 'mp-eyebrow', text: v.shared ? `${teamName(v, v.zug.team)} erklärt – ihr passt auf` : `${v.zug.erklaerer} erklärt – du passt auf` }),
      h('h2', { class: 'word', text: card ? card.w : '…' }),
      card ? tabooList(card) : null);
    const ref = card ? card.id : '';
    return [
      cardEl,
      h('p', { class: 'mp-count', text: `Erraten: ${v.zug.guessed}` }),
      once(h('button', { class: 'btn-act buzz mp-buzz', type: 'button', disabled: paused || !card || buzzOpen }, h('span', { class: 'big', text: 'Buzzer' }), h('small', { text: 'Tabuwort gesagt' })),
        () => session.act('buzzer', { ref })),
      tomateBtn(v, session),
    ];
  }

  /** Opponents of the Erklärer: throw a Tomate onto his Karte. Locked while the last one may still be dripping. */
  function tomateBtn(v, session) {
    if (!v.tomaten) return null;
    const { left } = v.tomaten;
    const wait = tomateAt + TOMATE_GAP_MS - performance.now();
    const can = left > 0 && v.phase === 'laeuft';
    const btn = h('button', { class: 'btn mp-tomate', type: 'button', disabled: !can || wait > 0 }, h('span', { 'aria-hidden': 'true', text: '\u{1F345} ' }), left > 0 ? `Tomate werfen (noch ${left})` : 'Keine Tomaten mehr');
    if (can && wait > 0) setTimeout(() => { btn.disabled = false; }, wait);
    return once(btn, () => session.act('tomate'));
  }

  /** Somebody threw a Tomate: it covers the Karte of the Erklärer, the Rater and the Anzeige see who it was. */
  function tomate(m, session) {
    const v = session && session.view;
    if (!v || v.kind !== 'game' || v.phase !== 'laeuft') return;
    tomateAt = performance.now();
    if (v.role === 'erklaerer') {
      const card = document.querySelector('.mp-zug .card');
      if (card) showTomate(card, m.name);
      fb().splat();
    } else if (v.role === 'rater' || v.role === 'anzeige') showFlash({ kind: 'tomato', text: '\u{1F345}', label: `${m.name} wirft eine Tomate!` });
  }

  function raterLine(v, role) {
    const z = v.zug;
    if (v.shared) return role === 'rater' ? 'Euer Team erklärt – ihr ratet' : `${teamName(v, z.team)} erklärt – ihr schaut zu`;
    if (v.form === 'ffa') return `${z.erklaerer} erklärt – du rätst`;
    return role === 'rater' ? `Du rätst mit ${z.erklaerer}` : `${z.erklaerer} erklärt – du schaust zu`;
  }

  function raterBody(v, role) {
    const z = v.zug;
    return [
      h('div', { class: 'mp-rater' },
        h('p', { class: 'mp-eyebrow', text: raterLine(v, role) }),
        h('p', { class: 'mp-count-big' }, h('small', { text: 'Erraten' }), h('b', { text: String(z.guessed) })),
        h('p', { class: 'mp-zug-points' + (z.points < 0 ? ' neg' : ''), text: `Punkte in diesem Zug: ${formatPoints(z.points)}` }),
        h('p', { class: 'hint', text: role !== 'rater' ? (v.tomaten ? 'Wirf im richtigen Moment eine Tomate auf die Karte!' : 'In diesem Zug hast du keine Aufgabe.') : v.shared ? `Die Karte steht auf dem Handy „${z.erklaerer}“.` : 'Die Karte sehen nur Erklärer und Wächter. Hör gut zu!' }),
        v.zug.pause === 'buzzer' ? h('p', { class: 'mp-pause-note', text: 'Pause – Buzzer!' }) : null),
    ];
  }

  function updateClock(session) {
    if (!live) return;
    const ms = session.remaining();
    const s = Math.ceil(ms / 1000);
    txt(live.secEl, String(s));
    setStyle(live.barEl, 'width', Math.min(100, (100 * ms) / live.total) + '%');
    setCls(live.secEl, 'low', s <= 10);
    setCls(live.barEl, 'low', s <= 10);
    return s;
  }
  function loop(session) {
    const s = updateClock(session);
    if (s !== lastSec) {
      lastSec = s;
      if (live && live.role === 'erklaerer' && s <= 10 && s > 0) fb().tick(s <= 3);
    }
  }

  function openBuzzDialog(v, session) {
    const z = v.zug;
    if (buzzSheet && buzzSheet.seq === z.buzz.seq) return;
    if (buzzSheet) buzzSheet.sheet.close();
    const pen = v.settings.buzzPenalty;
    const ref = z.buzz.seq;
    const act = (t) => () => { session.act(t, { ref }); };
    const card = v.card;
    const mine = !!z.buzz.mine;
    const who = z.buzz.by || 'Der Wächter';
    const open = 'Die Uhr steht. Wer zuerst tippt, entscheidet.';
    const note = h('p', { class: 'hint', role: 'status', text: mine ? 'Die Uhr steht. Du darfst zuerst entscheiden.' : `Die Uhr steht. ${who} darf zuerst entscheiden …` });
    const s = sheet({
      title: 'Buzzer!',
      cls: 'buzz-sheet',
      dismissible: false,
      body: h('div', { class: 'buzz-body' },
        h('p', { class: 'hint', text: `${z.buzz.by || 'Ein Wächter'}: „Tabuwort gesagt!“` }),
        card ? h('p', { class: 'buzz-word', text: card.w }) : null,
        card ? tabooList(card, 'small') : null,
        note),
      actions: [
        { label: pen ? `Bestätigt (−${pen} Punkt)` : 'Bestätigt (kein Abzug)', kind: 'danger', onClick: act('buzzer-bestaetigen') },
        { label: 'Einspruch – weiter mit dieser Karte', kind: 'primary', onClick: act('einspruch-weiter') },
        { label: 'Einspruch – neue Karte', kind: 'primary', onClick: act('einspruch-neu') },
      ],
    });
    buzzSheet = { seq: z.buzz.seq, sheet: s };
    // Vorrecht of the device that buzzed: the others wait (a tap meant for Überspringen must not land here); the host checks it too
    const btns = [...s.el.querySelectorAll('.sheet-actions button')];
    if (!mine) btns.forEach((b) => { b.disabled = true; });
    setTimeout(() => {
      txt(note, open);
      btns.forEach((b) => { b.disabled = false; });
    }, BUZZ_FIRST_MS + 50);
  }

  /* ---------- Zeit um / Zusammenfassung / Tafel / Ende ---------- */

  function timeUp(v, session) {
    const z = v.zug;
    const me = v.role === 'erklaerer';
    const btn = h('button', { class: 'btn btn-team btn-xxl', type: 'button', text: 'Zur Zusammenfassung', disabled: true });
    once(btn, () => session.act('zusammenfassung'));
    setTimeout(() => { if (!btn.dataset.busy) btn.disabled = false; }, 800); // a late Richtig tap must not land here
    return h('main', { class: 'timeup', style: tcStyle(v, z.team) },
      h('div', { class: 'mp-topline' }, hostMenuBtn(session)),
      h('div', { class: 'ho-main' },
        h('p', { class: 'eyebrow', text: teamName(v, z.team) }),
        h('h1', { class: 'zeit', text: 'Zeit um!' }),
        h('p', { class: 'tally' }, h('b', { text: String(z.guessed) }), ' richtig · ', h('b', { text: String(z.skipped) }), ' übersprungen · ', h('b', { text: String(z.buzzed) }), ' Buzzer'),
        h('p', { class: 'hint', text: 'Das letzte Wort noch rechtzeitig erraten? Das könnt ihr gleich in der Zusammenfassung werten.' })),
      me || session.isHost ? btn : h('div', { class: 'mp-wait', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), `${speaker(v, z.erklaerer, z.team)} sieht sich die Zusammenfassung an …`),
    );
  }

  /** Jeder gegen jeden: who guessed a card. Only the Erklärer changes it (several Rater); everybody sees it. */
  function guesserRow(v, session, e, i, editable) {
    const raters = v.zug.raters;
    if (!editable || raters.length < 2) return h('div', { class: 'guess-chips' }, h('small', { text: `Erraten von ${e.guesser || raters[0] || '?'}` }));
    return h('div', { class: 'guess-chips', role: 'radiogroup', 'aria-label': `Erraten von, ${e.w}` },
      h('small', { text: 'Erraten von' }),
      raters.map((name) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': String(e.guesser === name), class: 'chip-pick' + (e.guesser === name ? ' on' : ''), text: name,
        onClick: () => session.act('korrektur', { index: i, result: 'richtig', guesser: name }),
      })));
  }

  function summary(v, session) {
    const z = v.zug;
    const me = v.role === 'erklaerer';
    const editable = me;
    const who = speaker(v, z.erklaerer, z.team);
    const ffa = v.form === 'ffa';
    const rows = v.words.map((e, i) => {
      const ptxt = e.result === 'uebersprungen' ? (e.free ? 'frei, 0 Punkte' : e.points ? `${formatPoints(e.points)} Punkt` : '0 Punkte') : `${formatPoints(e.points)} Punkt${Math.abs(e.points) === 1 ? '' : 'e'}`;
      const tog = wordToggle(e);
      return h('li', { class: 'sum-row r-' + e.result },
        h('div', { class: 'sum-line' },
          tog.word,
          editable
            ? h('div', { class: 'tri', role: 'radiogroup', 'aria-label': `Ergebnis für ${e.w}` }, ['richtig', 'uebersprungen', 'buzzer'].map((r) => h('button', {
              type: 'button', role: 'radio', 'aria-checked': String(e.result === r), 'aria-label': RESULT_LABEL[r], class: 'tri-btn t-' + r + (e.result === r ? ' on' : ''), text: RESULT_ICON[r],
              onClick: () => session.act('korrektur', { index: i, result: e.open && e.result === r ? 'offen' : r }), // a second tap on the last card takes the score back
            })))
            : h('span', { class: 'tri-static t-' + e.result, 'aria-label': RESULT_LABEL[e.result], text: RESULT_ICON[e.result] })),
        h('div', { class: 'sum-sub' },
          h('span', { text: e.result === 'offen' ? RESULT_LABEL.offen : `${RESULT_LABEL[e.result]} · ${ptxt}` }),
          editable ? h('button', { class: 'mini-link', type: 'button', text: '⚑ melden', 'aria-label': `Karte ${e.w} melden`, onClick: () => ctx.openReport({ id: e.id, w: e.w }) }) : null),
        tog.list,
        ffa && e.result === 'richtig' ? guesserRow(v, session, e, i, editable) : null);
    });
    return h('main', { class: 'page summary', style: tcStyle(v, z.team) },
      h('header', { class: 'sum-head' },
        h('div', { class: 'mp-topline' }, hostMenuBtn(session)),
        h('p', { class: 'eyebrow', text: ffa ? `Zusammenfassung · ${z.erklaerer}` : `Zusammenfassung · ${teamName(v, z.team)}${z.erklaerer && !v.shared ? ' (' + z.erklaerer + ')' : ''}` }),
        h('h1', { class: 'sum-total' }, h('span', { text: formatPoints(z.points) }), h('small', { text: ' Punkte' })),
        h('p', { class: 'hint', text: editable ? 'Falsch getippt? Tippe auf das richtige Symbol: ✓ richtig, ↷ übersprungen, ✕ Buzzer.' + (ffa ? ' Bei ✓ kannst du ändern, wer erraten hat.' : '') + (v.words.some((e) => e.result === 'offen') ? ' War das letzte Wort noch rechtzeitig erraten, tippe dort auf ✓.' : '') : `${who} prüft die Karten und bestätigt.` }),
        rows.length ? h('p', { class: 'hint', text: 'Tippe auf ein Wort, um seine Tabuwörter zu sehen.' }) : null),
      h('div', { class: 'scroll' }, rows.length ? h('ul', { class: 'sum-list' }, rows) : h('p', { class: 'note', text: 'In diesem Zug wurde keine Karte gespielt.' })),
      h('footer', { class: 'actionbar' },
        z.missing && (me || session.isHost) ? h('small', { class: 'mp-note err', role: 'alert', text: `Bei ${z.missing === 1 ? 'einer Karte' : z.missing + ' Karten'} fehlt noch, wer erraten hat.` }) : null,
        me || session.isHost
          ? once(h('button', { class: 'btn btn-team btn-xl', type: 'button', text: me ? 'Bestätigen' : `Für ${who} bestätigen`, disabled: !!z.missing }), () => session.act('bestaetigen'))
          : h('div', { class: 'mp-wait', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), `Warte auf ${who} …`)),
    );
  }

  function scoreRows(v) {
    const lead = Math.max(...v.teams.map((t) => t.score));
    const target = v.banner.target;
    return v.teams.map((t, i) => h('li', { class: 'score-row' + (t.score === lead ? ' lead' : ''), style: { '--tc': t.color } },
      h('span', { class: 'dot' }),
      h('div', { class: 'sr-main' }, h('b', { text: t.name }), target ? h('span', { class: 'bar' }, h('i', { style: { width: Math.max(0, Math.min(100, (100 * t.score) / target)) + '%' } })) : null),
      v.last && v.last.deltas && v.last.deltas[i] !== undefined && (v.form === 'ffa' || v.last.team === i) ? h('span', { class: 'delta', text: formatPoints(v.last.deltas[i]) }) : null,
      h('b', { class: 'sr-score', text: String(t.score) })));
  }

  function scoreboard(v, session) {
    const target = v.banner.target;
    let msg = null;
    if (v.over) msg = h('div', { class: 'banner', text: 'Das Spiel ist entschieden!' });
    else if (v.banner.verlaengerung) msg = h('div', { class: 'banner warn', text: 'Gleichstand! Es folgt eine Verlängerungsrunde.' });
    else if (v.banner.lastRound) msg = h('div', { class: 'banner', text: 'Punkteziel erreicht – die Runde wird zu Ende gespielt.' });
    else if (target) msg = h('div', { class: 'banner soft', text: `Ziel: ${target} Punkte` });
    if (v.last && v.last.aussetzer) msg = h('div', { class: 'banner warn', text: `Der Zug von ${(!v.shared && v.last.erklaerer) || teamName(v, v.last.team)} wurde ausgesetzt.` });
    const nextTeam = v.over ? v.last.team : v.next.team;
    return h('main', { class: 'page', style: tcStyle(v, nextTeam) },
      h('header', { class: 'sum-head' },
        h('div', { class: 'mp-topline' }, hostMenuBtn(session)),
        h('p', { class: 'eyebrow', text: 'Punktestand' }),
        h('h1', { text: 'Punktetafel' })),
      h('div', { class: 'scroll' }, msg, h('ul', { class: 'score-list' }, scoreRows(v)),
        v.words && v.words.length ? h('p', { class: 'hint center', text: 'Erraten: ' + v.words.filter((w) => w.result === 'richtig').map((w) => w.w).join(', ') }) : null),
      h('footer', { class: 'actionbar' },
        v.canWeiter
          ? once(h('button', { class: 'btn btn-team btn-xl', type: 'button', text: v.over ? 'Zum Ergebnis' : `Weiter: ${teamName(v, v.next.team)}${v.next.erklaerer && !v.shared ? ' (' + v.next.erklaerer + ')' : ''}` }), () => session.act('weiter'))
          : h('div', { class: 'mp-wait', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), `Gleich geht’s weiter – ${v.weiterNames.slice(-1)[0] || 'der Gastgeber'} tippt auf „Weiter“.`),
        session.isHost && !v.over ? h('button', { class: 'link', type: 'button', text: 'Spiel beenden', onClick: () => ctx.confirm('Das Spiel jetzt beenden? Der aktuelle Punktestand entscheidet.', 'Beenden', () => session.act('beenden')) }) : null),
    );
  }

  /** Somebody else tapped a Jubel or a Trost: show it at the same spot of this display. */
  function jubel(m, session) {
    const v = session && session.view;
    if (!v || v.kind !== 'game' || v.phase !== 'ende') return;
    showJubel(m, (v.teams[m.unit] || v.teams[v.winners[0]]).color);
  }

  /** A player taps anywhere on the final screen (except on a button). */
  const tapKind = { win: 'konfetti', lose: 'traenen' }; // kept for the next games
  let jubelAt = 0;
  function onCheerTap(ev, v, session) {
    if (ev.target.closest('button') || performance.now() - jubelAt < 120) return;
    jubelAt = performance.now();
    fb().unlock();
    const pos = { e: tapKind[v.outcome], x: ev.clientX / window.innerWidth, y: ev.clientY / window.innerHeight };
    const mine = v.teams[v.form === 'ffa' ? v.teams.findIndex((t) => t.players[0] === v.you.name) : v.you.team];
    showJubel(pos, (mine || v.teams[v.winners[0]]).color);
    session.act('jubel', pos);
  }

  function finale(v, session) {
    const names = v.winners.map((i) => teamName(v, i));
    const color = v.teams[v.winners[0]].color;
    const canvas = h('canvas', { class: 'confetti', 'aria-hidden': 'true' });
    const lost = v.outcome === 'lose';
    const won = v.outcome === 'win';
    const many = v.winners.length > 1;
    if (!lost) setTimeout(() => { if (canvas.isConnected) stopConfetti = teamConfetti(canvas, v.winners.map((i) => v.teams[i].color)); }, 50);
    const ffa = v.form === 'ffa';
    const table = h('table', { class: 'stats' },
      h('thead', {}, h('tr', {}, h('th', { text: ffa ? 'Spieler' : 'Team' }), h('th', { text: 'Punkte' }), h('th', { title: ffa ? 'erklärt' : 'richtig', text: '✓' }),
        ffa ? h('th', { title: 'erraten', text: '★' }) : null, h('th', { title: 'übersprungen', text: '↷' }), h('th', { title: 'Buzzer', text: '✕' }))),
      h('tbody', {}, v.standings.map((r) => h('tr', { class: v.winners.includes(r.team) ? 'win' : '', style: { '--tc': r.color } },
        h('td', {}, h('span', { class: 'dot' }), ' ', r.name), h('td', { text: String(r.score) }), h('td', { text: String(r.guessed) }),
        ffa ? h('td', { text: String(r.solved || 0) }) : null, h('td', { text: String(r.skipped) }), h('td', { text: String(r.buzzed) })))));
    const head = lost ? `Diesmal nicht! Gewonnen ${many ? 'haben' : 'hat'}` : many ? 'Unentschieden' : won ? (ffa ? 'Du hast gewonnen!' : 'Ihr habt gewonnen!') : 'Gewonnen!';
    return h('main', { class: 'finale' + (lost ? ' lost' : ''), style: { '--tc': color }, onPointerdown: v.outcome ? (ev) => onCheerTap(ev, v, session) : null },
      lost ? null : canvas,
      h('div', { class: 'ho-main' },
        lost ? rainCloud() : h('p', { class: 'trophy', 'aria-hidden': 'true', text: '\u{1F3C6}' }),
        h('p', { class: 'eyebrow', text: head }),
        h('h1', { text: names.join(' & ') }),
        v.outcome ? jubelPicker(tapKinds(v.outcome), tapKind[v.outcome], (id) => { tapKind[v.outcome] = id; }) : null,
        v.outcome ? h('p', { class: 'jubel-hint', text: won ? 'Jubel aussuchen und aufs Display tippen: Die anderen sehen ihn genau dort.' : 'Lass es raus: Bild aussuchen und aufs Display tippen. Die anderen sehen es genau dort.' }) : null,
        h('p', { class: 'final-score', text: `${v.teams[v.winners[0]].score} Punkte` }),
        v.best ? h('p', { class: 'best', text: ffa ? `Bester Erklärer: ${v.best.name} mit ${v.best.guessed} richtigen Karten` : `Bester Erklärer: ${v.best.name} (${teamName(v, v.best.team)}) mit ${v.best.guessed} richtigen Karten` }) : null,
        table,
        ffa ? h('p', { class: 'hint', text: '✓ erklärt · ★ erraten · ↷ übersprungen · ✕ Buzzer' }) : null),
      session.isHost
        ? h('div', { class: 'stack' },
          h('button', { class: 'btn btn-team btn-xl', type: 'button', text: ffa ? 'Nochmal mit denselben Spielern' : 'Nochmal mit denselben Teams', onClick: () => ctx.rematch() }),
          h('button', { class: 'btn btn-xl', type: 'button', text: 'Zurück zur Lobby', onClick: () => ctx.toLobby() }),
          h('button', { class: 'link', type: 'button', text: 'Raum schließen', onClick: () => ctx.closeRoom() }))
        : h('div', { class: 'stack' },
          h('div', { class: 'mp-wait', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Der Gastgeber startet die nächste Partie …'),
          h('button', { class: 'link', type: 'button', text: 'Raum verlassen', onClick: () => ctx.leave() })),
    );
  }

  /* ---------- Anzeige (Fernseher) ---------- */

  function tvScore(v) {
    const lead = Math.max(...v.teams.map((t) => t.score));
    return h('ol', { class: 'tv-scores' + (v.teams.length > 10 ? ' huge many' : v.teams.length > 5 ? ' many' : '') }, v.teams.map((t, i) => h('li', { class: (t.score === lead && lead > 0 ? 'lead ' : '') + (v.zug && v.zug.team === i && v.phase !== 'tabelle' ? 'active' : ''), style: { '--tc': t.color } },
      h('span', { class: 'tv-dot' }), h('span', { class: 'tv-name', text: t.name }), h('b', { class: 'tv-pts', text: String(t.score) }))));
  }

  function tv(v, session) {
    const z = v.zug;
    const t = v.turn;
    const teamIdx = z ? z.team : t.team;
    const left = [];
    let cls = 'tv tv-' + v.phase;
    const roundLine = h('p', { class: 'tv-eyebrow', text: v.banner.mode === 'runden' ? `Runde ${v.banner.round} von ${v.banner.rounds}` : `Runde ${v.banner.round}${v.banner.target ? ' · Ziel ' + v.banner.target : ''}` });
    if (v.phase === 'bereit') {
      if (v.form === 'ffa') {
        left.push(roundLine, h('p', { class: 'tv-small', text: 'Als Nächstes erklärt' }), h('h1', { class: 'tv-team', text: t.erklaerer }),
          h('p', { class: 'tv-small', text: `Wächter: ${t.waechter}` }), h('p', { class: 'tv-small', text: `Raten: ${t.raters.join(', ')}` }));
      } else {
        left.push(roundLine, h('p', { class: 'tv-small', text: 'Als Nächstes' }), h('h1', { class: 'tv-team', text: teamName(v, t.team) }), h('p', { class: 'tv-who', text: v.shared ? 'erklärt gleich …' : `${t.erklaerer} erklärt gleich …` }),
          h('p', { class: 'tv-small', text: `Wächter: ${(v.shared && t.waechter ? teamName(v, t.guardTeam) : t.waechter) || v.teams.filter((_, i) => i !== t.team).map((x) => x.name).join(' & ')}` }));
      }
    } else if (v.phase === 'laeuft' || v.phase === 'pausiert') {
      const secEl = h('div', { class: 'tv-clock', text: String(Math.ceil(session.remaining() / 1000)) });
      const barEl = h('i');
      live = { secEl, barEl, total: v.timer.totalMs, role: 'anzeige' };
      const buzz = v.phase === 'pausiert' && z.pause === 'buzzer';
      const ffa = v.form === 'ffa';
      left.push(roundLine, h('h1', { class: 'tv-team', text: ffa ? z.erklaerer : teamName(v, z.team) }), h('p', { class: 'tv-who', text: ffa ? `Wächter: ${t.waechter}` : v.shared ? 'erklärt' : `${z.erklaerer} erklärt` }),
        secEl, h('div', { class: 'bar tv-bar' }, barEl),
        h('p', { class: 'tv-count' }, 'Erraten: ', h('b', { text: String(z.guessed) })));
      if (buzz) left.push(h('div', { class: 'tv-pause buzz', role: 'status' }, h('b', { text: 'Pause – Buzzer!' }), z.buzz.by ? h('span', { text: `${z.buzz.by} hat gebuzzert` }) : null));
      else if (v.phase === 'pausiert') left.push(h('div', { class: 'tv-pause', role: 'status' }, h('b', { text: 'Pause' })));
      lastSec = Math.ceil(session.remaining() / 1000);
      updateClock(session);
      if (v.phase === 'laeuft') timer = setInterval(() => loop(session), 100);
    } else if (v.phase === 'vorbei') {
      left.push(roundLine, h('h1', { class: 'tv-team', text: teamName(v, z.team) }), h('div', { class: 'tv-timeup', text: 'Zeit um!' }),
        h('p', { class: 'tv-count' }, h('b', { text: String(z.guessed) }), ' erraten'));
    } else if (v.phase === 'zusammenfassung' || v.phase === 'tabelle') {
      const ffa = v.form === 'ffa';
      left.push(roundLine, h('h1', { class: 'tv-team', text: ffa ? z.erklaerer : teamName(v, z.team) }),
        h('p', { class: 'tv-who' }, ffa || v.shared ? '' : `${z.erklaerer}: `, h('b', { text: formatPoints(z.points) + ' Punkte' })),
        h('ul', { class: 'tv-words' }, (v.words || []).map((w) => h('li', { class: 'r-' + w.result }, h('span', { class: 'ic', text: RESULT_ICON[w.result] }), w.w + (w.guesser ? ` (${w.guesser})` : '')))));
      if (v.phase === 'tabelle' && v.banner.lastRound) left.push(h('p', { class: 'tv-small', text: 'Punkteziel erreicht – die Runde wird zu Ende gespielt.' }));
    } else if (v.phase === 'ende') {
      cls += ' tv-win';
      const names = v.winners.map((i) => teamName(v, i));
      const canvas = h('canvas', { class: 'confetti', 'aria-hidden': 'true' });
      setTimeout(() => { if (canvas.isConnected) stopConfetti = teamConfetti(canvas, v.winners.map((i) => v.teams[i].color)); }, 50);
      left.push(canvas, h('p', { class: 'tv-eyebrow', text: v.winners.length > 1 ? 'Unentschieden' : 'Gewonnen!' }), h('h1', { class: 'tv-team', text: names.join(' & ') }),
        h('p', { class: 'tv-who', text: `${v.teams[v.winners[0]].score} Punkte` }), v.best ? h('p', { class: 'tv-small', text: `Bester Erklärer: ${v.best.name} mit ${v.best.guessed} richtigen Karten` }) : null);
    }
    return h('main', { class: cls, style: tcStyle(v, teamIdx) },
      h('section', { class: 'tv-main' }, ...left),
      h('aside', { class: 'tv-side' }, h('p', { class: 'tv-eyebrow', text: 'Punkte' }), tvScore(v), h('p', { class: 'tv-code', text: 'Raum ' + v.code })));
  }

  return { render, stop, jubel, tomate, viewSignature };
}
