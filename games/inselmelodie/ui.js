// Oberfläche: Bildschirme der Inselkette. Logik liegt in session.js/world.js/music.js (DOM-frei).
// Layout-Regel: Der Papagei hat überall einen EIGENEN Platz im Layout (Spalte oder Zeile) und liegt nie über Inhalt.
import { h } from '../../engine/ui/dom.js';
import { confirmDialog, openModal } from '../../engine/ui/modal.js';
import { ISLANDS, islandById, findTask, say, NAME_IDEAS, ANIMALS, PRAISE, MAP_SAY, LINES, WEIHNACHTSHEFT, heftSaison } from './world.js';
import {
  createRun, noteGameNotes, record, islandOpen, islandDone, nextTask, taskDone, starsTotal, COLLECT,
  defaultProgress, islandShown, pendingReveal, weakestTask, allDone, echoMotifs, starsFor,
  masteryGate, unmastered, songStages, MASTER_STARS, islandMastered, reviewList, FEST_DAYS,
} from './session.js';
import { createStaff } from './staff.js';
import { createKeyboard } from './keyboard.js';
import { createMap } from './map-view.js';
import { initFx, burst, buzz, floatText, flyTo, kick, wait, setHaptics } from './fx.js';
import { noteName, sciName, calibrate, MITTEL_C } from './notes.js';
import { noteColor, parseNote, POSITIONS, parseMelody, tonesOf, bassUnder } from './music.js';
import { noteSeen, sureness, weightOf, weakest, addTime, lastDays, addTaskTime, statsReport } from './stats.js';
import { parseSongCode, toSongCode, shiftOctave, songRange, spell } from './songcode.js';
import { createTempoRun, TEMPO } from './tempo.js';
import { TOLERANCE } from './tracker.js';
import { CHECK_NOTES, CHECK, centsOf, noteResult, evaluate } from './pianocheck.js';
import { checkChord, createChordCheck, createOnset, CHORD_CHECK, CHORD_STEPS, stepCorrect } from './chord.js';
import { dailyQuests, dailyEvent, dailyWeek, dailyPool } from './daily.js';
import { sightPieces, sightRecord } from './sightread.js';

const IMG = (name) => `img/${name}.webp`;
const noteLabel = (midi) => (midi === 72 ? 'hohe C' : midi === 60 ? 'Mittel-C' : midi === 48 ? 'tiefe C' : midi > 72 && midi < 84 ? 'hohe ' + noteName(midi) : noteName(midi));
/** Satz zum Fehlgriff. Gleicher Tonname in anderer Oktave wird eigens erklärt (sonst: „Das war ein C, wir suchen das C“). */
function wrongLine(m, want) {
  if (noteName(m) === noteName(want)) {
    return m > want
      ? `Fast! Das war ein ${noteName(m)}, aber zu hoch. Das ${noteLabel(want)} liegt weiter links.`
      : `Fast! Das war ein ${noteName(m)}, aber zu tief. Das ${noteLabel(want)} liegt weiter rechts.`;
  }
  return null;
}
const COLLECT_NAMES = { muschel: 'Muschel', seestern: 'Seestern', schneckenhaus: 'Schneckenhaus', truhe: 'Schatztruhe', kristall: 'Höhlenkristall', kompass: 'Kompass', feder: 'Wolkenfeder', honig: 'Honigglas', perle: 'Perle', fernrohr: 'Sternenfernrohr', glocke: 'Echoglocke', krone: 'Felsenkrone', sanduhr: 'Sanduhr', trommel: 'Kolibritrommel', spieluhr: 'Spieluhr', trompete: 'Trompete', harfe: 'Harfe' };
const ARTIKEL = { muschel: 'eine', seestern: 'einen', schneckenhaus: 'ein', truhe: 'eine', kristall: 'einen', kompass: 'einen', feder: 'eine', honig: 'ein', perle: 'eine', fernrohr: 'ein', glocke: 'eine', krone: 'eine', sanduhr: 'eine', trommel: 'eine', spieluhr: 'eine', trompete: 'eine', harfe: 'eine' };

/** Bild mit Ersatz: fehlt die Datei, bleibt ein farbiger Kreis mit Anfangsbuchstaben. */
function pic(name, cls = '', alt = '') {
  const im = h('img', { class: 'pic ' + cls, src: IMG(name), alt, draggable: false });
  im.addEventListener('error', () => {
    im.replaceWith(h('div', { class: 'pic fallback ' + cls, text: (alt || name).slice(0, 1).toUpperCase() }));
  }, { once: true });
  return im;
}

function starRow(n, max = 3, cls = '') {
  return h('span', { class: 'stars ' + cls, 'aria-label': `${n} von ${max} Sternen` },
    ...Array.from({ length: max }, (_, i) => h('span', { class: i < n ? 'st on' : 'st', text: '★' })));
}

const ICONS = {
  back: '<path d="M15 5l-7 7 7 7" />',
  play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  ear: '<path d="M6 10a6 6 0 1 1 12 0c0 3-2 4-3 5s-1 3-3 4M9 10a3 3 0 0 1 6 0" />',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  album: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 15l5-5 4 4 3-3 4 4"/>',
  check: '<path d="M5 13l4 4 10-10"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  piano: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M13 5v14M18 5v14"/><path d="M6 5v8h3V5M11 5v8h3V5M16 5v8h3V5" fill="currentColor"/>',
  note: '<circle cx="8" cy="17" r="3" fill="currentColor"/><path d="M11 17V4l8 3"/>',
  fish: '<path d="M3 12c4-6 11-6 15 0-4 6-11 6-15 0zM18 12l3-3v6z"/><circle cx="8" cy="11" r="1" fill="currentColor"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  mysongs: '<circle cx="7" cy="17" r="3" fill="currentColor"/><path d="M10 17V4l7 3"/><path d="M18 13v8M14 17h8"/>',
  daily: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M9 15l2 2 4-4"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7M8 11h7"/>',
  meadow: '<path d="M3 20h18"/><path d="M7 20c0-5 2-8 5-10M12 20c0-6 1-9 4-12M17 20c0-3 1-5 3-6"/><circle cx="8" cy="8" r="2.5" fill="currentColor"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  metro: '<path d="M8 21h8l-2-17h-4z"/><path d="M12 15l5-8"/>',
};
const icon = (k) => {
  const s = h('span', { class: 'ico', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;
  return s;
};

// Meldungen der Tagesaufgaben: als Einblendung nur über der Karte (dort liegt oben nichts zum Lesen), sonst im Ergebnisfenster oder später auf der Karte
const TOAST_OK = new Set(['map-screen']);

export function mountApp(root, { progress: p, save, audio, mic, backup }) {
  let cleanup = null;
  let wake = null;
  const stack = [];
  initFx(document.body, { vibrate: p.settings.haptics });
  mic.setTolerance?.(TOLERANCE[p.settings.tolerance] || {});
  mic.setNoteOffsets?.(p.calib.notes || null);

  const B = () => p.birdName || 'Papagei';
  const sayB = (k, v = {}) => say(k, { B: B(), ...v });
  const fill = (t, v) => t.replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');
  const turns = {};
  /** nächste Variante eines Satzes (reihum) */
  const pick = (k, v = {}) => { const arr = LINES[k]; const i = (turns[k] = ((turns[k] ?? -1) + 1) % arr.length); return fill(arr[i], v); };

  let screenCls = '';
  function setScreen(node, cls, dir = 'fwd') {
    cleanup?.();
    cleanup = null;
    screenCls = cls || '';
    root.replaceChildren(h('div', { class: `screen ${cls || ''} enter-${dir}` }, node));
    document.querySelectorAll('.quest-toast').forEach((t) => t.remove());
    if (TOAST_OK.has(screenCls)) setTimeout(flushQuests, 500);
  }
  function go(fn, ...args) {
    audio.sfx.tap();
    stack.push([fn, args]);
    history.pushState({ d: stack.length }, '');
    fn(...args);
  }
  function back() {
    if (stack.length > 1) history.back();
    else showMap();
  }
  function home() {
    stack.length = 0;
    stack.push([showMap, []]);
    history.pushState({ d: 1 }, '');
    showMap();
  }
  addEventListener('popstate', () => {
    if (!p.birdName) { stack.length = 0; stack.push([showWelcome, []]); showWelcome(); return; }
    if (stack.length > 1) stack.pop();
    const [fn, args] = stack[stack.length - 1] || [showMap, []];
    fn(...args);
  });

  async function keepAwake(on) {
    try {
      if (on && !wake) wake = await navigator.wakeLock?.request('screen');
      if (!on && wake) { await wake.release(); wake = null; }
    } catch { /* nicht schlimm */ }
  }

  /** Papagei mit Sprechblase. Die Blase steht NEBEN (row) oder ÜBER (col) dem Vogel, nie über fremdem Inhalt. */
  function parrot(mood, text, cls = '') {
    const bubble = h('div', { class: 'bubble', text });
    const img = pic('papagei-' + mood, 'bird', B());
    const box = h('div', { class: 'parrot ' + cls }, img, bubble);
    box.say = (t, m) => {
      bubble.textContent = t;
      kick(bubble, 'in', 400);
      if (m && img.tagName === 'IMG') img.src = IMG('papagei-' + m);
      if (m) kick(box, 'hop', 600);
    };
    img.addEventListener('click', () => { kick(box, 'hop', 600); audio.sfx.tap(); });
    return box;
  }

  function topbar({ title, onBack = back, right = [] }) {
    return h('header', { class: 'topbar' },
      onBack ? h('button', { class: 'icon-btn', 'aria-label': 'Zurück', onClick: () => { audio.sfx.tap(); onBack(); } }, icon('back')) : h('span'),
      h('h1', { text: title }),
      h('div', { class: 'right' }, ...right.filter(Boolean)));
  }
  const starPill = () => h('span', { class: 'pill star-pill' }, h('span', { class: 'st on', text: '★' }), h('b', { text: String(starsTotal(p)) }));

  // ---- Eingabe: Bildschirm-Tastatur oder Mikrofon -------------------------
  async function listen(kbdHost, range, handler0, { labels, taskId = null }) {
    const touch = p.settings.input !== 'mic';
    // Übungszeit: alle 5 s, solange die Seite sichtbar ist und in den letzten 45 s gespielt wurde
    let lastInput = performance.now();
    const handler = (m, ev) => { lastInput = performance.now(); handler0(m, ev); };
    let ticks = 0;
    const timer = setInterval(() => {
      if (document.hidden || performance.now() - lastInput > 45000) return;
      addTime(p, 5);
      if (taskId) addTaskTime(p, taskId, 5);
      daily({ t: 'time', secs: 5 });
      if (++ticks % 6 === 0) save();
    }, 5000);
    const kbd = createKeyboard(kbdHost, {
      lo: range[0], hi: range[1], labels, playable: touch,
      onKey: (m) => { audio.note(m); handler(m); },
    });
    if (!touch) {
      const err = await mic.start(p.calib.offset);
      if (err) kbdHost.prepend(h('div', { class: 'mic-err', text: err + ' In den Einstellungen kannst du auf die Bildschirm-Tastatur umstellen.' }));
      mic.onNote = handler;
      kbdHost.classList.add('listening');
    }
    const prev = cleanup;
    cleanup = () => { prev?.(); clearInterval(timer); save(); if (!touch) mic.stop(); mic.setContext(null); keepAwake(false); };
    keepAwake(true);
    return kbd;
  }

  // ---- Start: Papagei benennen ---------------------------------------------
  function showWelcome(rename = false) {
    const pr = parrot('neutral', rename ? `Wie soll ich ab jetzt heißen? Gerade heiße ich ${B()}.` : say('hello'), 'big row');
    const input = h('input', { class: 'name-input', type: 'text', maxLength: 14, placeholder: 'Name für den Papagei', value: rename ? p.birdName : '', autocomplete: 'off', enterKeyHint: 'done' });
    const ok = h('button', { class: 'btn primary big', text: 'Fertig', onClick: done });
    async function done() {
      const n = input.value.trim().replace(/\s+/g, ' ').slice(0, 14);
      if (!n) { kick(input, 'shake', 400); input.focus(); return; }
      input.blur();
      p.birdName = n;
      save();
      audio.sfx.collect();
      burst(pr.querySelector('.bird'), '#ffc21a', 24, 160);
      pr.say(sayB(rename ? 'renamed' : 'named'), 'jubel');
      ok.disabled = true;
      await wait(1900);
      if (rename) back(); else home();
    }
    input.addEventListener('keydown', (e) => e.key === 'Enter' && done());
    const title = h('div', { class: 'logo' }, ...[...'Inselmelodie'].map((c, i) => h('span', { text: c, style: { animationDelay: i * 0.06 + 's' } })));
    setScreen(h('div', { class: 'welcome' },
      title,
      pr,
      h('div', { class: 'name-box' },
        input,
        h('div', { class: 'chips' }, ...NAME_IDEAS.map((n) => h('button', { class: 'chip', text: n, onClick: () => { input.value = n; audio.sfx.tap(); kick(input, 'flash', 400); } }))),
        ok)), 'welcome-screen');
  }

  // ---- Inselkarte -------------------------------------------------------------
  function islandStars(isl) {
    let have = 0, max = 0;
    for (const t of isl.tasks) if (t.kind === 'song' || t.kind === 'game' || t.kind === 'echo') { max += 3; have += p.tasks[t.id]?.stars || 0; }
    return { have, max };
  }

  let greeted = false;
  function showMap() {
    const host = h('div', { class: 'map-host' });
    const coach = parrot('zeigt', '', 'map-coach row');
    const finished = allDone(p);
    const nx = nextTask(p) || weakestTask(p);
    const fresh = !Object.keys(p.tasks).length;
    const goLabel = fresh ? 'Los geht’s' : finished || nx?.mastery ? 'Sterne sammeln' : 'Weiter üben';
    const goBtn = h('button', { class: 'btn primary big go' }, icon('play'), h('span', { class: 'go-txt' }, goLabel, h('small', { text: nx ? nx.task.title : '' })));
    goBtn.hidden = !nx;
    setScreen(h('div', { class: 'map-wrap' },
      host,
      h('header', { class: 'map-top' },
        h('div', { class: 'logo small', text: 'Inselmelodie' }),
        h('div', { class: 'right' },
          starPill(),
          dailyBtn(),
          h('button', { class: 'icon-btn', 'aria-label': 'Liederbuch', onClick: () => go(showBook) }, icon('book')),
          h('button', { class: 'icon-btn', 'aria-label': 'Album', onClick: () => go(showAlbum) }, icon('album')),
          h('button', { class: 'icon-btn', 'aria-label': 'Einstellungen', onClick: () => go(showMore) }, icon('gear')))),
      h('div', { class: 'map-bottom' }, coach, goBtn)), 'map-screen', 'fade');

    const pending = pendingReveal(p);
    const map = createMap(host, {
      islands: ISLANDS,
      boatAt: p.boat,
      reached: p.revealed[p.revealed.length - 1] || 'i0',
      audio,
      state: (isl, idx) => ({
        open: islandOpen(p, idx), soon: !!isl.soon, done: islandDone(p, isl),
        revealed: islandShown(p, idx), ...islandStars(isl),
      }),
      onTap: (isl, idx) => tapIsland(isl, idx),
    });
    cleanup = () => map.destroy();

    const here = islandById(p.boat);
    let line = fresh ? MAP_SAY.start : finished ? MAP_SAY.allDone : nx?.mastery ? fill(MAP_SAY.mastery, { I: nx.island.name, T: nx.task.title, S: String(MASTER_STARS) }) : fill(MAP_SAY.here, { I: (nx?.island || here).name });
    if (!greeted && !fresh) line = pick('welcome') + ' ' + line;
    if (!greeted && !fresh && !dailyQuests(p).some((q) => q.done)) line += ' Oben im Kalender warten deine Tagesaufgaben.';
    greeted = true;
    coach.say(line);

    async function sailTo(isl) {
      if (p.boat === isl.id) return;
      coach.say(fill(MAP_SAY.sailTip, { I: isl.name }), 'zeigt');
      await map.travel(isl.id, { fast: true });
      p.boat = isl.id;
      save();
    }
    async function tapIsland(isl, idx) {
      if (map.busy) return;
      if (isl.soon) { coach.say(sayB('soon'), 'staunt'); buzz(20); return; }
      if (!islandShown(p, idx)) {
        const prev = ISLANDS[idx - 1];
        coach.say(islandDone(p, prev) ? fill(MAP_SAY.lockedStars, { I: prev.name, S: String(MASTER_STARS) }) : fill(MAP_SAY.locked, { I: prev.name }), 'staunt');
        buzz(20);
        return;
      }
      await sailTo(isl);
      go(showIsland, isl.id);
    }
    goBtn.addEventListener('click', async () => {
      if (map.busy) { map.hurry(); return; }
      if (!nx) return;
      await sailTo(nx.island);
      stack.push([showIsland, [nx.island.id]]);
      history.pushState({ d: stack.length }, '');
      go(showTask, nx.task.id);
    });

    // Hochkant: die Blase klappt nach einer Weile ein (Inseln bleiben frei), Tippen auf den Papagei zeigt sie wieder
    const bubble = coach.querySelector('.bubble');
    let tuckT = 0;
    const tuck = () => { clearTimeout(tuckT); tuckT = setTimeout(() => coach.classList.add('tucked'), 6000); };
    coach.addEventListener('click', () => { coach.classList.remove('tucked'); tuck(); });
    const say0 = coach.say;
    coach.say = (t, m) => { coach.classList.remove('tucked'); say0(t, m); tuck(); };
    tuck();
    void bubble;

    if (p.collectShow) {
      // die Feier des Sammelstücks wurde (z. B. durch Neu laden) verpasst: zuerst nachholen, die Fahrt folgt danach
      showCollect(p.collectShow);
    } else if (pending) {
      (async () => {
        await wait(700);
        coach.say(fill(MAP_SAY.sailTip, { I: pending.name }), 'jubel');
        await map.travel(pending.id);
        p.boat = pending.id;
        p.revealed.push(pending.id);
        save();
        await map.reveal(pending, ISLANDS.indexOf(pending));
        audio.sfx.unlock();
        coach.say(fill(MAP_SAY.arrived, { I: pending.name }), 'jubel');
        await wait(1200);
        goBtn.classList.add('pulse');
      })();
    } else if (finished && p.finale !== ISLANDS.length) {
      p.finale = ISLANDS.length;
      save();
      setTimeout(() => showFinale(), 600);
    }
  }

  /** Alle Inseln geschafft: einmalige Feier. */
  function showFinale() {
    audio.sfx.collect();
    setTimeout(() => audio.sfx.win(), 500);
    const overlay = h('div', { class: 'overlay' },
      h('div', { class: 'result card pop-in finale' },
        h('h2', { text: 'Alle Inseln geschafft!' }),
        h('div', { class: 'finale-row' }, ...Object.values(COLLECT).map((c, i) => pic(c, 'finale-pic spin-in', COLLECT_NAMES[c]))),
        parrot('jubel', fill(MAP_SAY.finale, {}), 'row'),
        h('button', { class: 'btn primary big', text: 'Juhu!', onClick: () => overlay.remove() })),
      confetti());
    root.append(overlay);
    overlay.querySelectorAll('.finale-pic').forEach((el, i) => { el.style.animationDelay = i * 0.18 + 's'; setTimeout(() => burst(el, '#ffc21a', 14, 90), 400 + i * 180); });
  }

  // ---- Insel: Aufgaben als Pfad aus Trittsteinen -----------------------------
  function taskIcon(t) {
    if (t.kind === 'learn') return pic(ANIMALS[t.noteKey].img, 'stone-pic', ANIMALS[t.noteKey].name);
    return h('span', { class: 'stone-ico k-' + t.kind }, icon({ tour: 'piano', song: 'note', game: 'fish', echo: 'ear' }[t.kind]));
  }

  function showIsland(id) {
    const isl = islandById(id);
    const gate = masteryGate(p);
    const missing = gate && gate.island === isl ? gate.missing : [];
    const nextId = isl.tasks.find((t) => !taskDone(p, t.id))?.id || missing[0]?.id;
    const stones = isl.tasks.map((t, i) => {
      const rec = p.tasks[t.id];
      const sub = t.kind === 'song' ? (t.own ? 'Inselstück' : t.trad) : t.kind === 'game' ? 'Noten erkennen' : t.kind === 'echo' ? 'Nachspielen' : t.kind === 'learn' ? ANIMALS[t.noteKey].name : 'Rundgang';
      const state = t.id === nextId ? 'next' : rec ? 'done' : 'todo';
      return h('button', { class: `stone ${state} k-${t.kind}`, style: { '--i': i }, onClick: () => go(showTask, t.id) },
        h('span', { class: 'stone-disc' }, taskIcon(t), rec ? h('span', { class: 'stone-check' }, icon('check')) : null),
        h('span', { class: 'stone-title', text: t.title }),
        h('span', { class: 'stone-sub', text: sub }),
        t.kind === 'song' || t.kind === 'game' || t.kind === 'echo' ? starRow(rec?.stars || 0) : h('span', { class: 'stars-gap' }),
        t.kind === 'song' && rec ? stageDots(rec, t) : null,
        state === 'next' ? h('span', { class: 'next-flag', text: missing.length ? 'Mehr Sterne' : 'Hier weiter' }) : null);
    });
    const done = islandDone(p, isl);
    const msg = missing.length ? `Fast geschafft! Für die nächste Insel brauchst du überall mindestens ${MASTER_STARS} Sterne${isl.tempoGate ? ', auch im Takt (langsam)' : ''}. Noch nicht: ${missing.map((t) => `„${t.title}“`).join(', ')}.`
      : done ? (isl.bucht.some((t) => !taskDone(p, t.id)) ? 'Alles geschafft hier! In der Bucht warten noch Lieder auf dich, die man überall kennt.' : 'Alles geschafft hier! Spiel die Stücke auch im Takt: langsam und dann mittel. Dafür gibt es Abzeichen.') : isl.intro;
    const { have, max } = islandStars(isl);
    setScreen(h('div', { class: 'island-view' },
      topbar({ title: isl.name, onBack: home, right: [h('span', { class: 'pill' }, h('span', { class: 'st on', text: '★' }), ` ${have}/${max}`)] }),
      h('div', { class: 'island-body' },
        h('div', { class: 'island-side' }, pic(isl.img, 'isl-big', isl.name), parrot(done ? 'jubel' : 'neutral', msg, 'col'), tempoEntry(isl), buchtEntry(isl)),
        h('div', { class: 'trail' }, ...stones))), 'island-screen');
    drawTrail(root.querySelector('.trail'));
  }

  /** Gepunkteter Weg hinter den Trittsteinen (nach dem Layout gemessen, folgt Umbrüchen und Drehen). */
  function drawTrail(trail) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'trail-line');
    trail.prepend(svg);
    const draw = () => {
      const tr = trail.getBoundingClientRect();
      const pts = [...trail.querySelectorAll('.stone-disc')].map((d) => {
        const r = d.getBoundingClientRect();
        return [r.left - tr.left + trail.scrollLeft + r.width / 2, r.top - tr.top + trail.scrollTop + r.height / 2];
      });
      svg.setAttribute('width', trail.scrollWidth);
      svg.setAttribute('height', trail.scrollHeight);
      let d = '';
      pts.forEach(([x, y], i) => {
        if (!i) { d = `M${x},${y}`; return; }
        const [px, py] = pts[i - 1];
        const mx = (px + x) / 2, my = (py + y) / 2 - 24;
        d += ` Q${mx},${my} ${x},${y}`;
      });
      svg.innerHTML = `<path d="${d}" />`;
    };
    requestAnimationFrame(draw);
    const ro = new ResizeObserver(draw);
    ro.observe(trail);
    const prev = cleanup;
    cleanup = () => { prev?.(); ro.disconnect(); };
  }

  function showTask(taskId) {
    const { task } = findTask(taskId);
    if (p.settings.input === 'mic' && !p.calib.done && task.kind !== 'tour') return showCalibrate(() => showTask(taskId));
    if (task.kind === 'tour') return showTour(task);
    if (task.kind === 'learn') return showLearn(task);
    if (task.kind === 'echo') return showEcho(task);
    // Rhythmusmeer: sitzen die Noten, geht es im Takt weiter
    const isl0 = findTask(taskId).island;
    if (isl0.tempoGate && task.kind === 'song' && !task.noTempo && (p.tasks[task.id]?.stars || 0) >= MASTER_STARS && (p.tasks[task.id]?.tempoBy?.langsam || 0) < MASTER_STARS) return showTempo(task);
    return showPlay(task);
  }

  /** Nach einer Aufgabe: Insel geschafft -> Sammelstück -> Karte (dort fährt das Boot weiter). Sonst nächste Aufgabe der Insel. */
  function afterTask(taskId, res) {
    if (res?.collect) return showCollect(res.collect);
    const { island, task } = findTask(taskId);
    const i = island.tasks.indexOf(task);
    const nx = [...island.tasks.slice(i + 1), ...island.tasks.slice(0, i)].find((t) => !taskDone(p, t.id));
    if (nx) {
      stack[stack.length - 1] = [showTask, [nx.id]];
      showTask(nx.id);
    } else back();
  }

  // ---- Rundgang (Insel 0) ---------------------------------------------------
  function tourArt(kind) {
    const box = h('div', { class: 'tour-art art-' + kind });
    if (kind === 'groups' || kind === 'middlec') {
      const kbBox = h('div', { class: 'tour-kbd' + (innerWidth < 700 ? ' few-labels' : '') });
      box.append(kbBox);
      const kb = createKeyboard(kbBox, { lo: 48, hi: 83, labels: kind === 'middlec', playable: true, onKey: (m) => { audio.note(m); if (kind === 'middlec' && m === 60) { burst(kbBox.querySelector('.key.target'), noteColor(60), 16); buzz(15); } } });
      if (kind === 'groups') {
        kb.mark([49, 51, 61, 63, 73, 75], 'g2');
        kb.mark([54, 56, 58, 66, 68, 70, 78, 80, 82], 'g3');
        box.append(h('div', { class: 'legend' }, h('span', { class: 'lg g2', text: 'zwei' }), h('span', { class: 'lg g3', text: 'drei' })));
      } else kb.setTarget(60);
    } else if (kind === 'hand' || kind === 'lefthand') {
      box.innerHTML = handSvg(kind === 'lefthand');
      if (kind === 'lefthand') box.append(h('div', { class: 'legend' }, h('span', { class: 'lg g3', text: 'linke Hand' })));
    } else if (kind === 'lowc' || kind === 'hands') {
      const kbBox = h('div', { class: 'tour-kbd' + (innerWidth < 700 ? ' few-labels' : '') });
      box.append(kbBox);
      const kb = createKeyboard(kbBox, { lo: kind === 'lowc' ? 36 : 48, hi: kind === 'lowc' ? 71 : 67, labels: true, playable: true, onKey: (m) => { audio.note(m); if (kind === 'lowc' && m === 48) { burst(kbBox.querySelector('.key.target'), noteColor(48), 16); buzz(15); } } });
      if (kind === 'lowc') { kb.setTarget(48); kb.mark([60], 'mcb'); }
      else { kb.mark([48, 50, 52, 53, 55], 'lh'); kb.mark([60, 62, 64, 65, 67], 'rh'); }
      box.append(h('div', { class: 'legend' }, ...(kind === 'lowc'
        ? [h('span', { class: 'lg lc', text: 'tiefes C' }), h('span', { class: 'lg g2', text: 'Mittel-C' })]
        : [h('span', { class: 'lg g3', text: 'linke Hand' }), h('span', { class: 'lg g2', text: 'rechte Hand' })])));
    } else if (['shift', 'bkey', 'fiskey', 'fpos', 'dpos'].includes(kind)) {
      const kbBox = h('div', { class: 'tour-kbd' + (innerWidth < 700 ? ' few-labels' : '') });
      box.append(kbBox);
      const wide = kind === 'shift';
      const target = kind === 'bkey' ? 70 : kind === 'fiskey' ? 66 : null;
      const kb = createKeyboard(kbBox, { lo: wide ? 60 : 60, hi: wide ? 83 : 72, labels: true, playable: true, onKey: (m) => { audio.note(m); if (m === target) { burst(kbBox.querySelector('.key.target'), noteColor(m), 16); buzz(15); } } });
      if (target) kb.setTarget(target);
      if (kind === 'shift') { kb.mark(POSITIONS.C4, 'lh'); kb.mark(POSITIONS.C5, 'rh'); }
      if (kind === 'fpos') kb.mark(POSITIONS.F4, 'rh');
      if (kind === 'dpos') kb.mark(POSITIONS.D4, 'rh');
      box.append(h('div', { class: 'legend' }, ...(kind === 'shift'
        ? [h('span', { class: 'lg g3', text: 'bisher' }), h('span', { class: 'lg g2', text: 'jetzt' })]
        : target ? [h('span', { class: 'lg g2', text: noteName(target) })] : [h('span', { class: 'lg g2', text: 'rechte Hand' })])));
    } else if (['rests', 'rests2', 'eighths', 'eighths2', 'waltz', 'pickup', 'dotted'].includes(kind)) {
      const sh = h('div', { class: 'staff-host tour-staff' });
      box.append(sh);
      const ex = { rests: 'C4 P E4 P | G4 P C4:2', rests2: 'G4:2 P:2 | E4 E4 P:2', eighths: 'C4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:2', eighths2: 'C4 D4:0.5 E4:0.5 F4 G4:0.5 G4:0.5', waltz: 'C4 E4 G4 | C5:3', pickup: 'G4 | C5:2 G4 | E4:3', dotted: 'C4:1.5 D4:0.5 E4:1.5 F4:0.5 | G4:2' }[kind];
      createStaff(sh, { notes: parseMelody(ex), help: { colors: true, names: true, fingers: false } });
    } else if (kind === 'together' || kind === 'longbass') {
      const sh = h('div', { class: 'staff-host tour-staff' });
      box.append(sh);
      createStaff(sh, { notes: parseMelody(kind === 'together' ? 'E4:2+C3:2 D4:2+G3:2 | E4:4+C3:4' : 'E4+C3:4 D4 E4 F4 | E4:4+C3:4'), help: { colors: true, names: true, fingers: true } });
    } else if (['scaleup', 'scaledown', 'steps', 'leaps'].includes(kind)) {
      const sh = h('div', { class: 'staff-host tour-staff' });
      box.append(sh);
      const up = [[60, 1], [62, 2], [64, 3], [65, 1], [67, 2], [69, 3], [71, 4], [72, 5]];
      const notes = kind === 'scaleup' ? up.map(([midi, finger]) => ({ midi, beats: 1, finger }))
        : kind === 'scaledown' ? [...up].reverse().map(([midi, finger]) => ({ midi, beats: 1, finger }))
          : kind === 'steps' ? [60, 62, 64, 60, 64, 67].map((midi, i) => ({ midi, beats: 1, bar: i === 2 }))
            : [60, 67, 60, 72].map((midi) => ({ midi, beats: 1 }));
      createStaff(sh, { notes, help: { colors: true, names: true, fingers: kind.startsWith('scale') } });
    } else if (['highstaff', 'bstaff', 'fisstaff'].includes(kind)) {
      const sh = h('div', { class: 'staff-host tour-staff' });
      box.append(sh);
      const notes = kind === 'highstaff' ? POSITIONS.C5.map((midi) => ({ midi, beats: 1 }))
        : kind === 'bstaff' ? [{ midi: 71, beats: 2 }, { midi: 70, beats: 2, acc: 'b' }] : [{ midi: 65, beats: 2 }, { midi: 66, beats: 2, acc: '#' }];
      createStaff(sh, { notes, help: { colors: true, names: true, fingers: kind === 'highstaff' }, pos: 'C5' });
    } else if (kind === 'bass' || kind === 'grand' || kind === 'midc') {
      const sh = h('div', { class: 'staff-host tour-staff' });
      box.append(sh);
      const notes = kind === 'bass' ? [{ midi: 53, beats: 1 }] : kind === 'midc' ? [{ midi: 60, beats: 1 }] : [{ midi: 48, beats: 2 }, { midi: 60, beats: 2 }, { midi: 55, beats: 2 }, { midi: 67, beats: 2 }];
      createStaff(sh, { notes, help: { colors: true, names: true, fingers: true }, single: kind !== 'grand', layout: kind === 'midc' ? 'grand' : undefined });
    } else {
      box.append(pic('papagei-zeigt', 'tour-bird', B()));
    }
    return box;
  }

  /** Hand mit Fingernummern; gespiegelt = linke Hand (Daumen rechts). */
  function handSvg(mirror) {
    const F = [[40, 120, 1, -35], [92, 40, 2, -6], [137, 28, 3, 0], [182, 40, 4, 6], [222, 70, 5, 12]];
    const fx = (x) => (mirror ? 300 - x - 36 : x);
    return `<svg viewBox="-40 -10 380 240" class="hand">
      <rect x="70" y="110" width="160" height="100" rx="40" class="palm"/>
      ${F.map(([x, y, n, r]) => {
        const X = fx(x);
        const R = mirror ? -r : r;
        return `<g class="fing" style="--d:${n * 0.12}s" transform="rotate(${R} ${X + 18} ${y + 60})"><rect x="${X}" y="${y}" width="36" height="${n === 1 ? 70 : 100}" rx="18" class="finger"/><text x="${X + 18}" y="${y + 34}">${n}</text></g>`;
      }).join('')}
    </svg>`;
  }

  function showTour(task) {
    let i = 0;
    const view = h('div', { class: 'tour-card' });
    const dots = h('div', { class: 'dots' });
    const prev = h('button', { class: 'btn', text: 'Zurück', onClick: () => { if (i > 0) { i--; render(-1); audio.sfx.tap(); } } });
    const next = h('button', { class: 'btn primary', onClick: () => {
      audio.sfx.tap();
      if (i < task.cards.length - 1) { i++; render(1); return; }
      const res = record(p, task.id, 0);
      daily({ t: 'task', kind: 'tour', id: task.id, first: res.first });
      save();
      audio.sfx.win();
      afterTask(task.id, res);
    } });
    function render(dir = 0) {
      const c = task.cards[i];
      view.replaceChildren(tourArt(c.art), h('div', { class: 'tour-txt' }, h('h2', { text: c.title }), h('p', { text: c.text })));
      if (dir) kick(view, dir > 0 ? 'slide-l' : 'slide-r', 450);
      dots.replaceChildren(...task.cards.map((_, k) => h('span', { class: k === i ? 'on' : '' })));
      prev.disabled = i === 0;
      next.textContent = i < task.cards.length - 1 ? 'Weiter' : 'Los geht’s';
    }
    render();
    setScreen(h('div', { class: 'tour' }, topbar({ title: task.title }), view, h('div', { class: 'tour-nav' }, prev, dots, next)), 'tour-screen');
  }

  // ---- Neue Note kennenlernen ----------------------------------------------
  function showLearn(task) {
    const a = ANIMALS[task.noteKey];
    const label = noteLabel(task.note);
    const need = 3;
    let got = 0;
    const countNum = h('b', { class: 'count-num', text: `0/${need}` });
    const count = h('div', { class: 'count', 'aria-label': 'Treffer' }, ...Array.from({ length: need }, () => h('span')), countNum);
    const coach = parrot('zeigt', sayB('learnPlay', { N: label }), 'row coach');
    const staffHost = h('div', { class: 'staff-host single' });
    const kbHost = h('div', { class: 'kbd-host' });
    const cont = h('button', { class: 'btn primary big', text: 'Weiter', hidden: true });
    const animal = pic(a.img, 'animal', a.name);
    const card = h('div', { class: 'animal-card', style: { '--c': noteColor(task.note) } },
      animal,
      h('div', { class: 'animal-txt' },
        h('h2', {}, h('span', { class: 'big-letter', text: noteName(task.note) }), ` wie ${a.name}`),
        h('p', { text: a.where }),
        h('p', { text: a.key })));
    setScreen(h('div', { class: 'learn' },
      topbar({ title: task.title }),
      h('div', { class: 'learn-body' }, card, h('div', { class: 'learn-right' }, staffHost, h('div', { class: 'coach-row' }, coach, count, cont))),
      kbHost), 'learn-screen');
    const help = { ...p.settings.help, names: true, colors: true, fingers: true };
    const isl = findTask(task.id).island;
    const staff = createStaff(staffHost, { notes: [{ midi: task.note, beats: 1, acc: task.acc }], help, single: true, pos: isl.pos });
    let kb = null;
    let res = null;
    let since = performance.now();
    let missed = false;
    cont.addEventListener('click', () => afterTask(task.id, res));
    listen(kbHost, isl.range, onNote, { labels: p.settings.help.names, taskId: task.id }).then((k) => { kb = k; kb.setTarget(task.note); });
    mic.setContext({ want: task.note, lo: isl.range[0], hi: isl.range[1] });
    function onNote(m) {
      if (got >= need) return;
      if (m === task.note) {
        noteSeen(p, m, { firstTry: !missed, ms: performance.now() - since });
        daily({ t: 'hit', midi: m });
        since = performance.now();
        missed = false;
        got++;
        count.children[got - 1].classList.add('on');
        countNum.textContent = `${got}/${need}`;
        staff.pop(0);
        kb?.flash(m, 'good');
        burst(staff.head(0), noteColor(m), 14);
        kick(animal, 'hop', 600);
        buzz(12);
        if (got === need) {
          res = record(p, task.id, 0);
          daily({ t: 'task', kind: 'learn', id: task.id, first: res.first });
          save();
          if (p.settings.input === 'mic') mic.stop();
          audio.sfx.win();
          burst(animal, noteColor(m), 26, 170);
          coach.say(sayB('learnDone', { N: label }), 'jubel');
          cont.hidden = false;
          kick(cont, 'pop-in', 500);
        } else coach.say(got === 1 ? 'Ja! Noch zweimal.' : 'Super, noch einmal!', 'jubel');
      } else {
        missed = true;
        staff.ghost(m);
        staff.shake();
        kb?.flash(m, 'bad');
        buzz(35);
        coach.say(wrongLine(m, task.note) || `Das war ein ${noteName(m)}. Wir suchen das ${label}.`, 'staunt');
      }
    }
  }

  // ---- Stück / Notenspiel im Wartemodus ---------------------------------------
  // ---- Echo: nach Gehör nachspielen ------------------------------------------
  function showEcho(task) {
    const motifs = echoMotifs(task.pool, task.len, task.rounds, Date.now() & 0xffffffff);
    const isl = findTask(task.id).island;
    const total = motifs.reduce((a, m) => a + m.length, 0);
    let round = 0;
    let run = null;
    let misses = 0;
    let missHere = 0;
    let roundMiss = 0;
    let hearing = false;
    let timer = 0;
    const counter = h('span', { class: 'pill', text: '' });
    const again = h('button', { class: 'btn small', onClick: () => hear() }, icon('ear'), h('span', { class: 'lbl-wide', text: ' Nochmal anhören' }));
    const coach = parrot('zeigt', 'Hör gut zu!', 'col coach');
    const staffHost = h('div', { class: 'staff-host echo-staff' });
    const kbHost = h('div', { class: 'kbd-host' });
    setScreen(h('div', { class: 'play echo' },
      topbar({ title: task.title, right: [counter, again] }),
      h('div', { class: 'stage' }, h('div', { class: 'coach-col' }, coach), staffHost),
      kbHost), 'play-screen');
    let staff = null;
    let kb = null;
    listen(kbHost, isl.range, onNote, { labels: p.settings.help.names, taskId: task.id }).then((k) => { kb = k; startRound(); });
    const prev = cleanup;
    cleanup = () => { prev?.(); clearTimeout(timer); audio.stop(); };
    function startRound() {
      const notes = motifs[round];
      run = createRun(notes);
      missHere = 0;
      roundMiss = 0;
      counter.textContent = `${round + 1} / ${motifs.length}`;
      staff?.destroy?.();
      staffHost.replaceChildren();
      staff = createStaff(staffHost, { notes, help: { colors: true, names: true, fingers: false } });
      staff.groups.forEach((g, i) => g.classList.toggle('hidden-note', i > 0)); // nur der erste Ton ist verraten
      staff.setIndex(0, true);
      timer = setTimeout(hear, 500);
    }
    function hear() {
      if (!run || run.done) return;
      clearTimeout(timer);
      hearing = true;
      kb?.setTarget(null);
      coach.say('Hör zu …', 'zeigt');
      const was = audio.enabled;
      audio.enabled = true; // das Vorspielen gehört zur Aufgabe, auch wenn Effekte aus sind
      const notes = motifs[round];
      if (p.settings.input === 'mic') mic.mute(1e9);
      const dur = audio.playMelody(notes, { bpm: 84, onNote: (i) => { staff.pop(i); } });
      timer = setTimeout(() => {
        audio.enabled = was;
        hearing = false;
        if (p.settings.input === 'mic') mic.mute(500); // Nachhall des Tablets abklingen lassen
        coach.say(run.index === 0 ? `Jetzt du! Der erste Ton ist das ${noteLabel(notes[0].midi)}.` : 'Jetzt du! Weiter geht’s.', 'neutral');
        if (run.index === 0) kb?.setTarget(notes[0].midi);
        mic.setContext({ want: run.want, lo: isl.range[0], hi: isl.range[1] });
      }, dur * 1000 + 300);
    }
    function onNote(m) {
      if (hearing || !run || run.done) return;
      const r = run.input(m);
      if (r.result === 'hit') {
        kb?.setTarget(null);
        missHere = 0;
        staff.groups[r.index].classList.remove('hidden-note');
        staff.pop(r.index);
        staff.setIndex(run.index);
        burst(staff.head(r.index), noteColor(m), 10, 60);
        kb?.flash(m, 'good');
        buzz(10);
        daily({ t: 'hit', midi: m });
        mic.setContext({ want: run.want, lo: isl.range[0], hi: isl.range[1] });
        if (run.done) {
          coach.say(roundMiss ? 'Geschafft!' : 'Genau so! Super gehört.', 'jubel');
          audio.sfx.streak?.(1);
          round++;
          if (round < motifs.length) timer = setTimeout(startRound, 1100);
          else timer = setTimeout(finish, 900);
        }
      } else if (r.result === 'miss') {
        if (missHere === 0) misses++; // Noten mit Fehlgriff zählen (wie bei Stücken), nicht Runden
        missHere++;
        roundMiss++;
        staff.shake();
        kb?.flash(m, 'bad');
        buzz(30);
        const want = r.want;
        coach.say(missHere >= 3 ? `Hör noch einmal hin. Es war ${m < want ? 'höher' : 'tiefer'}.` : m < want ? 'Fast! Der Ton war höher.' : 'Fast! Der Ton war tiefer.', 'staunt');
        if (missHere >= 3) { kb?.setTarget(want); }
      }
    }
    function finish() {
      if (p.settings.input === 'mic') mic.stop();
      const st = starsFor(misses, total, true);
      const res = record(p, task.id, st);
      daily({ t: 'task', kind: 'game', id: task.id, stars: st, first: res.first, better: res.better });
      save();
      showResult(task, st, misses, res);
    }
  }

  function showPlay(task) {
    const isGame = task.kind === 'game';
    const notes = isGame ? noteGameNotes(task.pool, task.count, Date.now() & 0xffffffff, (m) => weightOf(p, m)).map((n) => (n.midi % 12 === 10 ? { ...n, acc: 'b' } : n)) : task.notes; // B mit ♭, nicht als Ais
    const run = createRun(notes, { lenient: isGame });
    const both = notes.some((n) => n.bass); // beide Hände gleichzeitig: duo.js hört zu statt des Verfolgers
    const help = { ...p.settings.help };
    if (isGame) { help.names = false; help.keys = false; help.fingers = false; } // im Notenspiel wird gelesen, nicht abgelesen
    const isl = task.island || findTask(task.id).island;
    let targetSince = performance.now();
    let lastWant = null;
    const voyage = h('div', { class: 'voyage', 'aria-hidden': 'true' },
      h('div', { class: 'voyage-sea' }, h('div', { class: 'voyage-done' })),
      pic('boot', 'voyage-boat', ''), pic(isl.img, 'voyage-goal', ''));
    const streakChip = h('span', { class: 'pill streak', hidden: true });
    const stars = starPill();
    const listenBtn = isGame ? null : h('button', { class: 'btn small', onClick: hear }, icon('ear'), h('span', { class: 'lbl-wide', text: 'Anhören' }));
    const coach = parrot('neutral', isGame ? sayB('gameStart') : sayB(both ? 'duoStart' : 'songStart'), 'col coach');
    const skipBtn = h('button', { class: 'btn small skip-note', hidden: true, onClick: skipNote, text: 'Diese Note überspringen' });
    const staffHost = h('div', { class: 'staff-host' });
    const kbHost = h('div', { class: 'kbd-host' });
    setScreen(h('div', { class: 'play' },
      topbar({ title: task.title, right: [streakChip, listenBtn, stars] }),
      voyage,
      h('div', { class: 'stage' }, h('div', { class: 'coach-col' }, coach, both ? skipBtn : null), staffHost),
      kbHost), 'play-screen');
    if (isGame) staffHost.classList.add('water');
    const staff = createStaff(staffHost, { notes, help, reveal: isGame ? 3 : 0, fish: isGame, pos: task.pos || isl.pos });
    staffHost.classList.add('lay-' + staff.layout.kind);
    let kb = null;
    let missHere = 0;
    let unheard = 0; // beide Hände: Versuche an dieser Note, bei denen etwas fehlte
    let streak = 0;
    let praise = 0;
    if (both) {
      mic.onDuo = onDuo;
      const prev = cleanup;
      cleanup = () => { prev?.(); mic.setDuo(null); mic.onDuo = null; };
    }
    listen(kbHost, isl.range, onNote, { labels: p.settings.help.names && !isGame, taskId: task.id }).then((k) => { kb = k; showTarget(); });
    function showTarget() {
      if (run.want !== lastWant) { lastWant = run.want; targetSince = performance.now(); }
      kb?.setTarget(help.keys || missHere > 0 ? run.wants : null);
      mic.setContext({ want: run.want, lo: isl.range[0], hi: isl.range[1] });
      if (both) listenBoth();
    }
    function listenBoth() {
      if (run.done) return mic.setDuo(null);
      const under = bassUnder(notes, run.index);
      mic.setDuo({ want: tonesOf(notes[run.index]), hold: under === null ? [] : [under], lo: isl.range[0], hi: isl.range[1] });
    }
    /** Mikrofon bei beiden Händen: beide Töne eines Griffs kommen zusammen an oder gar nicht. */
    function onDuo(ev) {
      if (playing || run.done) return;
      if (ev.type === 'hit') { ev.midis.forEach(onNote); return; }
      unheard++;
      skipBtn.hidden = unheard < 3;
      if (ev.type === 'wrong') { onNote(ev.midi); return; } // zählt als Fehlgriff und zeigt den falschen Ton
      if (ev.type === 'part') {
        // der erste halbe Griff ist frei: beide Hände zusammen zu treffen ist hier gerade die Übung
        if (unheard > 1) { run.fail(); missHere++; streak = 0; streakChip.hidden = true; }
        ev.have.forEach((m) => kb?.flash(m, 'good'));
        coach.say(sayB('duoPart', { H: noteLabel(ev.have[0]), N: noteLabel(ev.missing[0]) }), 'zeigt');
      } else if (unheard > 1) coach.say(sayB('duoNone'), 'staunt');
      showTarget();
    }
    function skipNote() {
      run.fail();
      missHere++;
      run.wants.forEach(onNote);
    }
    function setVoyage() {
      const f = run.index / notes.length;
      voyage.style.setProperty('--f', f);
    }
    let playing = false;
    let hearTimer = 0;
    const listenLbl = listenBtn?.querySelector('.lbl-wide');
    function stopHear() {
      if (!playing) return;
      clearTimeout(hearTimer);
      audio.stop();
      playing = false;
      listenBtn.classList.remove('on');
      if (listenLbl) listenLbl.textContent = 'Anhören';
      staff.setIndex(run.index);
      showTarget();
      coach.say(sayB(both ? 'duoStart' : 'songStart'), 'neutral');
      if (p.settings.input === 'mic') mic.mute(400);
    }
    function hear() {
      if (playing) return stopHear();
      playing = true;
      listenBtn.classList.add('on');
      if (listenLbl) listenLbl.textContent = 'Stopp';
      if (p.settings.input === 'mic') mic.mute(1e9);
      const dur = audio.playMelody(notes, { onNote: (i) => { staff.setIndex(i); staff.pop(i); kb?.setTarget(tonesOf(notes[i])); } });
      hearTimer = setTimeout(stopHear, dur * 1000 + 300);
    }
    function onNote(m) {
      if (playing) { stopHear(); return; } // eine Taste beendet nur das Vorspielen, sie wird nicht gewertet
      if (run.done) return;
      const r = run.input(m);
      if (r.result === 'part') { // eine Hand stimmt, die andere fehlt noch
        staff.got(r.index, [m]);
        kb?.flash(m, 'good');
        if (!both || p.settings.input !== 'mic') showTarget();
        return;
      }
      if (r.result === 'hit') {
        staff.got(r.index, null);
        unheard = 0;
        skipBtn.hidden = true;
        for (const x of tonesOf(notes[r.index])) {
          noteSeen(p, x, { firstTry: missHere === 0, ms: performance.now() - targetSince });
          daily({ t: 'hit', midi: x });
        }
        const head = staff.head(r.index);
        staff.clearGhost();
        burst(head, noteColor(m), 12, 70);
        staff.pop(r.index);
        kb?.flash(m, 'good');
        buzz(10);
        staff.setIndex(run.index);
        if (missHere === 0) streak++;
        missHere = 0;
        setVoyage();
        if (streak >= 3) {
          streakChip.hidden = false;
          streakChip.textContent = `🔥 ${streak}`;
          kick(streakChip, 'bump', 300);
        }
        if (streak > 0 && streak % 5 === 0) {
          audio.sfx.streak(streak / 5);
          const sr = staffHost.getBoundingClientRect();
          floatText({ x: sr.left + sr.width * 0.62, y: sr.top + sr.height * 0.5 }, `Serie ${streak}!`, '#c25e00', 'big');
          coach.say(PRAISE[praise++ % PRAISE.length], 'jubel');
        } else if (run.index === Math.floor(notes.length / 2)) coach.say('Halb geschafft!', 'jubel');
        showTarget();
        if (run.done) finish();
      } else if (r.result === 'miss') {
        missHere++;
        streak = 0;
        streakChip.hidden = true;
        staff.ghost(m);
        staff.shake();
        kb?.flash(m, 'bad');
        buzz(35);
        showTarget();
        coach.say(isGame ? pick('gameWrong') : wrongLine(m, r.want) || pick('wrong', { N: noteLabel(r.want) }), 'staunt');
      }
    }
    async function finish() {
      if (p.settings.input === 'mic') mic.stop();
      const st = run.stars();
      const res = task.extra ? { first: false, better: false, collect: null } : record(p, task.id, st);
      if (task.sight != null) sightRecord(p, task.sight, st);
      daily({ t: 'task', kind: isGame ? 'game' : 'song', id: task.id, stars: st, first: res.first, better: res.better, mine: !!task.mine, daily: task.id === 'daily-game', sight: task.sight != null, fest: res.fest, bucht: !!task.bucht });
      if (task.mine) {
        const e = p.myLieder.find((x) => x.id === task.mine);
        if (e) e.stars = Math.max(e.stars || 0, st);
      }
      save();
      stars.querySelector('b').textContent = String(starsTotal(p));
      staff.wave();
      coach.say('Geschafft!', 'jubel');
      await wait(900);
      showResult(task, st, run.misses, res);
    }
  }

  function showResult(task, nStars, misses, res) {
    audio.sfx.win();
    const row = starRow(0, 3, 'big');
    const total = starPill();
    const coach = parrot('jubel', pick(misses === 0 ? 'perfect' : nStars === 3 ? 'almost' : nStars === 2 ? 'good' : 'ok'), 'row');
    const again = h('button', { class: 'btn', text: 'Nochmal', onClick: () => { overlay.remove(); task.extra || task.fromBook ? showPlay(task) : showTask(task.id); } });
    const next = h('button', { class: 'btn primary', text: res.collect ? 'Belohnung abholen' : res.unlocked ? 'Zur neuen Insel' : 'Weiter', onClick: () => { overlay.remove(); if (res.unlocked && !res.collect) return home(); task.extra || task.fromBook ? back() : afterTask(task.id, res); } });
    const tempo = task.kind === 'song' && !task.noTempo && !res.collect ? h('button', { class: 'btn', onClick: () => { overlay.remove(); stack[stack.length - 1] = [showTempo, [task]]; showTempo(task); } }, icon('metro'), ' Im Takt') : null;
    const overlay = h('div', { class: 'overlay' },
      h('div', { class: 'result card pop-in' },
        h('div', { class: 'result-top' }, h('h2', { text: task.title }), total),
        row,
        h('p', { class: 'muted', text: misses === 0 ? 'Alle Noten auf Anhieb getroffen' : misses === 1 ? '1 Note mit Fehlgriff' : `${misses} Noten mit Fehlgriff` }),
        res.fest && task.kind === 'song' ? h('div', { class: 'result-quest' }, h('span', { text: res.fest.done ? '🏅' : '📅' }),
          h('span', {}, h('b', { text: res.fest.done ? 'Neues Abzeichen: Gefestigt! ' : `Guter Tag ${res.fest.day} von ${FEST_DAYS}. ` }),
            res.fest.done ? 'An drei Tagen gut gespielt – das sitzt.' : 'Spiel es an einem anderen Tag noch einmal, dann sitzt es.')) : null,
        coach,
        h('div', { class: 'row' }, again, tempo, next)),
      confetti());
    root.append(overlay);
    setTimeout(() => flushQuests(), 700 + nStars * 420);
    for (const b of [again, next, tempo].filter(Boolean)) { b.disabled = true; b.classList.add('wait-in'); }
    setTimeout(() => { for (const b of [again, next, tempo].filter(Boolean)) { b.disabled = false; b.classList.remove('wait-in'); kick(b, 'pop-in', 500); } }, 600 + nStars * 420);
    [...row.children].forEach((s, i) => {
      if (i >= nStars) return;
      setTimeout(() => {
        s.classList.add('on', 'pop');
        audio.sfx.star(i);
        burst(s, '#ffc21a', 10, 60);
        buzz(15);
      }, 450 + i * 420);
    });
  }

  /** Drei Punkte: Noten, Takt langsam, Takt mittel (gefüllt = geschafft). */
  function stageDots(rec, t) {
    const st = songStages(rec, t);
    return h('span', { class: 'stage-dots', 'aria-label': st.map((x) => `${x.name}: ${x.done ? 'geschafft' : 'offen'}`).join(', ') },
      ...st.map((x) => h('i', { class: x.done ? 'on' : '', title: x.name })));
  }

  // ---- Liederbuch: alle geschafften Stücke und die eigenen Lieder an einer Stelle ----
  function playFromBook(t) {
    const go2 = () => go(showPlay, { ...t, fromBook: true });
    if (p.settings.input === 'mic' && !p.calib.done) return go(showCalibrate, go2);
    go2();
  }
  function showBook() {
    const rows = (t, rec, extra) => h('div', { class: 'book-row' },
      h('div', { class: 'book-title' }, h('b', { text: t.title }), h('span', { class: 'muted small', text: extra }),
        h('span', { class: 'book-stages' }, ...songStages(rec, t).map((x) => h('span', { class: 'stage-chip' + (x.done ? ' on' : ''), text: (x.done ? '✓ ' : '') + x.name.replace('Im Takt ', 'Takt ') })))),
      h('div', { class: 'book-stars' }, starRow(rec?.stars || 0)),
      h('div', { class: 'row book-btns' },
        h('button', { class: 'btn small primary', onClick: () => (t.mine ? go(showPlay, t) : playFromBook(t)) }, icon('play'), ' Spielen'),
        t.noTempo ? null : h('button', { class: 'btn small', onClick: () => go(showTempo, t) }, icon('metro'), ' Im Takt')));
    const sections = ISLANDS.map((isl, idx) => {
      const songs = [...isl.tasks, ...isl.bucht].filter((t) => t.kind === 'song' && taskDone(p, t.id));
      if (!songs.length || !islandShown(p, idx)) return null;
      return h('section', { class: 'card book-isl' },
        h('div', { class: 'book-head' }, pic(isl.img, 'book-pic', ''), h('h2', { text: isl.name })),
        ...songs.map((t) => rows(t, p.tasks[t.id], t.bucht ? `Bucht · ${t.trad}` : t.own ? 'Inselstück' : t.trad)));
    }).filter(Boolean);
    const mine = p.myLieder.map((e) => rows(songTask(e), e, 'Mein Lied'));
    const due = reviewList(p).slice(0, 6);
    const dueCard = due.length ? h('section', { class: 'card sight-card' },
      h('div', { class: 'meadow-txt' }, h('b', { text: 'Heute festigen' }), h('span', { class: 'muted', text: `Ein Stück sitzt, wenn es an ${FEST_DAYS} verschiedenen Tagen gut klappt. Diese warten auf ihren nächsten guten Tag.` })),
      h('div', { class: 'sight-list' }, ...due.map((d) => h('button', { class: 'btn sight-btn', onClick: () => playFromBook(d.task) },
        h('span', { text: d.task.title }), h('span', { class: 'muted small', text: d.refresh ? 'auffrischen' : `${(p.tasks[d.task.id].days || []).length} von ${FEST_DAYS} Tagen` }))))) : null;
    const sight = sightPieces(p);
    const sightTask = (pc) => ({ id: `sight-${p.sight.day}-${pc.index}`, kind: 'song', extra: true, sight: pc.index, title: `Vom Blatt ${pc.index + 1}`, notes: pc.notes, pos: sight.pos, island: { range: sight.range, img: sight.island.img } });
    const sightCard = sight ? h('section', { class: 'card sight-card' },
      h('div', { class: 'meadow-txt' }, h('b', { text: 'Vom Blatt spielen' }), h('span', { class: 'muted', text: 'Jeden Tag neue Stücke, die noch niemand gespielt hat. Nur mit Noten, die du schon kennst.' })),
      h('div', { class: 'sight-list' },
        ...sight.pieces.map((pc) => h('button', { class: 'btn sight-btn', onClick: () => go(showPlay, sightTask(pc)) }, h('span', { text: `Stück ${pc.index + 1}` }), starRow(pc.stars))),
        h('button', { class: 'btn small', text: 'Noch ein neues Stück', onClick: () => { p.sight.more++; save(); showBook(); } }))) : null;
    setScreen(h('div', { class: 'more book' },
      topbar({ title: 'Liederbuch' }),
      h('div', { class: 'more-body book-body' },
        h('section', { class: 'card meadow-card' },
          h('div', { class: 'meadow-txt' }, h('b', { text: 'Spielwiese' }), h('span', { class: 'muted', text: 'Spiel einfach, was du willst. Ich zeige dir, wie deine Töne als Noten aussehen.' })),
          h('button', { class: 'btn primary', onClick: () => go(showMeadow) }, icon('meadow'), ' Frei spielen')),
        heftSaison() ? heftCard() : null,
        dueCard,
        sightCard,
        ...(sections.length ? sections : [h('section', { class: 'card' }, parrot('neutral', 'Hier sammeln sich alle Stücke, die du geschafft hast. Das erste wartet auf der Palmeninsel!', 'row'))]),
        h('section', { class: 'card book-isl' },
          h('div', { class: 'book-head' }, h('h2', { text: 'Meine Lieder' }), h('button', { class: 'btn small', text: 'Lieder verwalten', onClick: () => go(showMySongs) })),
          ...(mine.length ? mine : [h('p', { class: 'muted', text: 'Noch keine eigenen Lieder. Unter „Lieder verwalten“ kannst du welche eintippen.' })])),
        heftSaison() ? null : heftCard())), 'book-screen');
  }

  // ---- Spielwiese: frei spielen, jeder Ton erscheint als Note ----------------
  function animalFor(m) {
    const name = noteName(m);
    const k = Object.keys(ANIMALS).find((key) => parseNote(key) === m) || Object.keys(ANIMALS).find((key) => key.replace(/\d$/, '') === name);
    return k ? ANIMALS[k] : null;
  }
  function showMeadow() {
    const played = [];
    const MAX_SHOW = 6;
    if (p.settings.input === 'mic' && !p.calib.done) return showCalibrate(showMeadow);
    // Tastatur passend zum Lernstand: tiefe Oktave erst mit der linken Hand, hohe erst mit der Wolkeninsel
    const ln = learnedNotesAll();
    const range = [ln.some((m) => m < 60) ? 48 : 60, ln.some((m) => m > 72) ? 84 : 72];
    let grand = range[0] < 60;
    const big = h('div', { class: 'meadow-big', 'aria-live': 'polite' }, h('span', { class: 'mb-letter', text: '?' }));
    const coach = parrot('zeigt', 'Spiel irgendeinen Ton. Ich schreibe ihn für dich auf.', 'row coach');
    const staffHost = h('div', { class: 'staff-host meadow-staff' });
    const kbHost = h('div', { class: 'kbd-host' });
    const saveBtn = h('button', { class: 'btn small', 'aria-label': 'Als Lied speichern', disabled: true, onClick: saveSong }, icon('mysongs'), h('span', { class: 'lbl-wide', text: ' Als Lied speichern' }));
    const clearBtn = h('button', { class: 'btn small', 'aria-label': 'Neu anfangen', disabled: true, onClick: () => { played.length = 0; draw(); saveBtn.disabled = clearBtn.disabled = true; coach.say('Alles frei. Spiel los!', 'neutral'); } }, icon('undo'), h('span', { class: 'lbl-wide', text: ' Neu' }));
    setScreen(h('div', { class: 'play meadow' },
      topbar({ title: 'Spielwiese', right: [clearBtn, saveBtn] }),
      h('div', { class: 'stage' }, h('div', { class: 'coach-col meadow-side' }, big, coach), staffHost),
      kbHost), 'play-screen');
    let staff = null;
    queueMicrotask(() => draw());
    function draw() {
      staff?.destroy?.();
      staffHost.replaceChildren();
      const show = played.slice(-MAX_SHOW);
      if (!show.length) { staffHost.append(h('p', { class: 'meadow-empty', text: 'Hier erscheinen deine Noten.' })); return; }
      staff = createStaff(staffHost, { notes: show, help: { colors: true, names: true, fingers: false }, layout: grand ? 'grand' : undefined });
      // alle sichtbar lassen (nicht zur aktuellen Note scrollen), die neueste hervorheben
      staff.setIndex(0, true);
      staff.groups.forEach((g, i) => { g.classList.remove('now', 'done'); if (i < show.length - 1) g.classList.add('past'); });
      staff.groups[show.length - 1].classList.add('now');
      staff.pop(show.length - 1);
    }
    let kb = null;
    listen(kbHost, range, onNote, { labels: p.settings.help.names, taskId: 'spielwiese' }).then((k) => { kb = k; });
    mic.setContext({ want: -1, lo: 36, hi: 96 }); // keine Zielnote: jeder Ton braucht einen klaren Anschlag (Gerede wird nicht zur Note)
    let n = 0;
    function onNote(m) {
      const note = { midi: m, beats: 1, bar: false };
      if (m % 12 === 10) note.acc = 'b';
      played.push(note);
      if (played.length > 200) played.shift();
      if (m < 59) grand = true;
      draw();
      saveBtn.disabled = clearBtn.disabled = false;
      const a = animalFor(m);
      big.replaceChildren(...(a ? [pic(a.img, 'mb-pic', a.name)] : []), h('span', { class: 'mb-letter', style: { color: noteColor(m) }, text: noteName(m) }));
      kick(big, 'bump', 300);
      kb?.flash(m, 'good');
      burst(staff?.head(Math.min(played.length, MAX_SHOW) - 1), noteColor(m), 8, 50);
      buzz(8);
      n++;
      coach.say(a ? `Das ${noteLabel(m)}! ${noteName(m)} wie ${a.name}.` : `Das war ein ${noteName(m)}.`, n % 7 === 0 ? 'jubel' : 'zeigt');
    }
    function saveSong() {
      const notes = played.slice(-64).map((x) => ({ ...x }));
      if (notes.length) notes[notes.length - 1].bar = true;
      const id = storeSong(null, 'Spielwiese ' + new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }), notes);
      audio.sfx.collect();
      coach.say('Gespeichert! Jetzt kannst du ihm noch einen Namen geben.', 'jubel');
      setTimeout(() => go(showCodeEditor, id), 900);
    }
  }
  const learnedNotesAll = () => Object.keys(ANIMALS).filter((k) => taskDone(p, 'learn-' + k)).map(parseNote);

  // ---- Tagesaufgaben --------------------------------------------------------
  /** Ereignis an die Tagesaufgaben; neu geschaffte Aufgaben und der Tagesschatz bekommen eine Meldung. */
  function daily(ev) {
    const r = dailyEvent(p, ev);
    for (const q of r.done) questToast('Tagesaufgabe geschafft', questLabel(q), 'check');
    if (r.chest) questToast('Tagesschatz', 'alle drei Tagesaufgaben geschafft!', 'chest');
    if (r.done.length) save();
  }
  // Während gespielt wird, liegt nichts über Noten und Tastatur: Meldungen warten bis zum Ergebnis oder zum nächsten Bildschirm.
  const pendingQuests = [];
  function questToast(title, text, kind) {
    pendingQuests.push([title, text, kind]);
    const card = root.querySelector('.overlay .result');
    if (card) flushQuests(card);
    else if (TOAST_OK.has(screenCls)) flushQuests();
  }
  function flushQuests(card) {
    if (!pendingQuests.length) return;
    card ||= root.querySelector('.overlay .result');
    const list = pendingQuests.splice(0);
    if (card) {
      for (const [title, text, kind] of list) {
        const row = h('div', { class: 'result-quest ' + kind }, h('span', { text: kind === 'chest' ? '🎁' : '✔' }), h('span', {}, h('b', { text: title + ': ' }), text));
        const btns = card.querySelector(':scope > .row:last-child');
        if (btns) btns.before(row); else card.append(row);
        kick(row, 'pop-in', 500);
      }
      audio.sfx.unlock();
      return;
    }
    list.forEach(([title, text, kind], i) => setTimeout(() => showToast(title, text, kind), i * 900));
  }
  function showToast(title, text, kind) {
    const el = h('div', { class: 'quest-toast ' + kind, role: 'status' }, h('span', { class: 'qt-icon', text: kind === 'chest' ? '🎁' : '✔' }), h('div', {}, h('b', { text: title }), h('span', { text })));
    document.body.append(el);
    audio.sfx.unlock();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3200);
  }
  function questLabel(q) {
    if (q.kind === 'note') return `Triff das ${noteLabel(q.note)} ${q.need}-mal`;
    return q.label;
  }
  function dailyBtn() {
    const qs = dailyQuests(p);
    const n = qs.filter((q) => q.done).length;
    return h('button', { class: 'icon-btn daily-btn' + (n === qs.length ? ' all' : ''), 'aria-label': `Tagesaufgaben, ${n} von ${qs.length} geschafft`, onClick: () => go(showDaily) },
      icon('daily'), h('span', { class: 'daily-badge', text: n === qs.length ? '✔' : `${n}/${qs.length}` }));
  }
  function startDaily() {
    const d = dailyPool(p);
    if (!d) return;
    go(showPlay, { id: 'daily-game', kind: 'game', extra: true, title: 'Tagesübung', pool: d.pool, count: 12, pos: d.pos, island: { range: d.range, img: 'insel-palme' } });
  }
  /** Wohin „Los“ bei einer Aufgabe führt. */
  function questGo(q) {
    const nx = nextTask(p);
    const tempoIsl = [...ISLANDS].reverse().find((i) => i.tasks.some((t) => t.kind === 'song' && !t.noTempo && taskDone(p, t.id)));
    if (q.kind === 'new' && nx) return go(showTask, nx.task.id);
    if (q.kind === 'better') return go(showTask, q.task);
    if (q.kind === 'note' || q.kind === 'daily') return startDaily();
    if (q.kind === 'mine') return go(showMySongs);
    if (q.kind === 'tempo' && tempoIsl) return go(showIsland, tempoIsl.id);
    if (q.kind === 'time' && nx) return go(showTask, nx.task.id);
    return go(showIsland, p.boat);
  }
  function showDaily() {
    const qs = dailyQuests(p);
    const all = qs.every((q) => q.done);
    const fmt = (q) => (q.kind === 'time' ? `${Math.floor(q.have / 60)} von ${q.need / 60} Min.` : `${q.have} von ${q.need}`);
    const cards = qs.map((q) => h('div', { class: 'quest card' + (q.done ? ' done' : '') },
      h('span', { class: 'quest-check' }, q.done ? icon('check') : null),
      h('div', { class: 'quest-main' },
        h('b', { text: questLabel(q) }),
        h('div', { class: 'quest-bar' }, h('div', { style: { width: Math.round((100 * q.have) / q.need) + '%' } })),
        h('span', { class: 'muted small', text: q.done ? 'Geschafft!' : fmt(q) })),
      q.done ? null : h('button', { class: 'btn small primary', text: 'Los', onClick: () => questGo(q) })));
    const pool = dailyPool(p);
    const week = dailyWeek(p);
    const chests = (p.daily?.days || []).length;
    setScreen(h('div', { class: 'more daily-screen' },
      topbar({ title: 'Tagesaufgaben' }),
      h('div', { class: 'more-body daily-body' },
        h('section', { class: 'card daily-head' },
          parrot(all ? 'jubel' : 'zeigt', all ? 'Alle drei geschafft! Dein Tagesschatz ist eingesammelt. Morgen gibt es neue Aufgaben.' : 'Drei kleine Aufgaben für heute. Schaffst du alle drei, gibt es einen Tagesschatz.', 'row'),
          h('div', { class: 'week-chests', 'aria-label': 'Tagesschätze der letzten 7 Tage' }, ...week.map((d) => h('div', { class: 'wc' + (d.chest ? ' on' : '') + (d.today ? ' today' : '') }, h('span', { class: 'wc-dot', text: d.chest ? '🎁' : '' }), h('span', { class: 'wc-lbl', text: d.label })))),
          h('p', { class: 'muted small', text: chests ? `Schon ${chests} ${chests === 1 ? 'Tagesschatz' : 'Tagesschätze'} gesammelt. Ein Tag Pause ist kein Problem.` : 'Ein Tag Pause ist kein Problem: Hier geht nichts verloren.' })),
        h('section', { class: 'quests' }, ...cards),
        pool ? h('section', { class: 'card daily-practice' },
          h('div', {}, h('b', { text: 'Tagesübung' }), h('p', { class: 'muted small', text: 'Zwölf Noten zum Aufwärmen. Noten, die noch wackeln, kommen öfter.' })),
          h('button', { class: 'btn primary', onClick: startDaily }, icon('fish'), ' Spielen')) : null)), 'daily-screen');
  }

  // ---- Bucht: Zusatzlieder einer Insel ------------------------------------------
  function buchtEntry(isl) {
    if (!isl.bucht.length) return null;
    const open = islandDone(p, isl);
    const fresh = isl.bucht.filter((t) => !taskDone(p, t.id)).length;
    return h('button', { class: 'btn bucht-entry' + (open ? '' : ' locked'), disabled: !open, onClick: () => go(showBucht, isl.id) },
      icon('note'), h('span', { text: open ? ` Bucht: ${isl.bucht.length} Lieder${fresh ? ` (${fresh} neu)` : ''}` : ` Bucht (${isl.bucht.length} Lieder) – öffnet, wenn alles hier gespielt ist` }));
  }
  function showBucht(id) {
    const isl = islandById(id);
    const rows = isl.bucht.map((t) => songRow(t, t.trad));
    const have = isl.bucht.reduce((a, t) => a + (p.tasks[t.id]?.stars || 0), 0);
    setScreen(h('div', { class: 'more book' },
      topbar({ title: `Bucht der ${isl.name}`, right: [h('span', { class: 'pill' }, h('span', { class: 'st on', text: '★' }), ` ${have}/${isl.bucht.length * 3}`)] }),
      h('div', { class: 'more-body book-body' },
        h('section', { class: 'card meadow-card' }, parrot('zeigt', 'In der Bucht wohnen Lieder, die man überall kennt. Sie passen genau zu den Noten dieser Insel. Spiel so viele, wie du magst!', 'row')),
        h('section', { class: 'card book-isl bucht-list' }, ...rows))), 'book-screen');
  }

  /** Zeile für ein Lied, das man auch spielen darf, wenn es noch neu ist (Bucht, Weihnachtsheft). */
  function songRow(t, extra) {
    const rec = p.tasks[t.id];
    return h('div', { class: 'book-row' },
      h('div', { class: 'book-title' }, h('b', { text: t.title }), h('span', { class: 'muted small', text: extra }),
        rec ? h('span', { class: 'book-stages' }, ...songStages(rec, t).map((x) => h('span', { class: 'stage-chip' + (x.done ? ' on' : ''), text: (x.done ? '✓ ' : '') + x.name.replace('Im Takt ', 'Takt ') }))) : h('span', { class: 'stage-chip new', text: 'Neu' })),
      h('div', { class: 'book-stars' }, starRow(rec?.stars || 0)),
      h('div', { class: 'row book-btns' },
        h('button', { class: 'btn small primary', onClick: () => playFromBook(t) }, icon('play'), ' Spielen'),
        t.noTempo || !rec ? null : h('button', { class: 'btn small', onClick: () => go(showTempo, t) }, icon('metro'), ' Im Takt')));
  }

  // ---- Weihnachtsheft: Lieder aus allen Inseln, sofort spielbar ------------------
  function heftCard() {
    const ids = [...WEIHNACHTSHEFT.leicht, ...WEIHNACHTSHEFT.rhythmus];
    const played = ids.filter((id) => taskDone(p, id)).length;
    return h('section', { class: 'card meadow-card heft-card' },
      h('div', { class: 'meadow-txt' }, h('b', { text: '❄ Weihnachtsheft' }), h('span', { class: 'muted', text: `${ids.length} Lieder für den Winter. Du darfst sie alle sofort spielen.${played ? ` ${played} hast du schon gespielt.` : ''}` })),
      h('button', { class: 'btn primary', onClick: () => go(showHeft) }, icon('note'), ' Aufschlagen'));
  }
  function showHeft() {
    const known = learnedNotesAll();
    const row = (id) => {
      const { task } = findTask(id);
      const fresh = new Set(task.notes.filter((n) => n.midi != null && !known.includes(n.midi)).map((n) => n.midi)).size;
      return songRow(task, fresh ? `${fresh} ${fresh === 1 ? 'Note' : 'Noten'} noch nicht gelernt` : 'Alle Noten kennst du schon');
    };
    const list = (title, ids) => h('section', { class: 'card book-isl bucht-list' }, h('div', { class: 'book-head' }, h('h2', { text: title })), ...ids.map(row));
    const ids = [...WEIHNACHTSHEFT.leicht, ...WEIHNACHTSHEFT.rhythmus];
    const have = ids.reduce((a, id) => a + (p.tasks[id]?.stars || 0), 0);
    setScreen(h('div', { class: 'more book' },
      topbar({ title: 'Weihnachtsheft', right: [h('span', { class: 'pill' }, h('span', { class: 'st on', text: '★' }), ` ${have}/${ids.length * 3}`)] }),
      h('div', { class: 'more-body book-body' },
        h('section', { class: 'card meadow-card heft-card' }, parrot('zeigt', 'Die leichten Lieder stehen oben. Kennst du eine Note noch nicht? Die leuchtende Taste zeigt sie dir.', 'row')),
        list('Zum Losspielen', WEIHNACHTSHEFT.leicht),
        list('Im echten Rhythmus', WEIHNACHTSHEFT.rhythmus))), 'book-screen');
  }

  // ---- Im Takt spielen (Tempomodus) ----------------------------------------
  /** Knopf auf der Inselseite: alle schon geschafften Stücke im Takt spielen. */
  function tempoEntry(isl) {
    const songs = isl.tasks.filter((t) => t.kind === 'song' && !t.noTempo && taskDone(p, t.id));
    if (!songs.length) return null;
    return h('button', { class: 'btn tempo-entry', onClick: () => {
      const m = openModal({
        title: 'Im Takt spielen',
        body: h('div', { class: 'tempo-pick' },
          h('p', { class: 'muted', text: 'Die Noten laufen von allein weiter. Such dir ein Stück aus, das du schon kannst.' }),
          ...songs.map((t) => h('button', { class: 'btn tempo-song', onClick: () => { m.close(); go(showTempo, t); } },
            h('span', { text: t.title }), h('span', { class: 'tempo-st', 'aria-label': `${p.tasks[t.id]?.tempo || 0} von 3 Sternen` }, '★'.repeat(p.tasks[t.id]?.tempo || 0) + '☆'.repeat(3 - (p.tasks[t.id]?.tempo || 0)))))),
      });
    } }, icon('metro'), ' Im Takt spielen');
  }

  function showTempo(task) {
    const notes = task.notes;
    const isl = task.island || findTask(task.id).island;
    const micMode = p.settings.input === 'mic';
    const by = (task.mine ? p.myLieder.find((x) => x.id === task.mine)?.tempoBy : p.tasks[task.id]?.tempoBy) || {};
    const speedId = (by.langsam || 0) < MASTER_STARS ? 'langsam' : (by.mittel || 0) < MASTER_STARS ? 'mittel' : p.settings.tempoSpeed || 'mittel';
    p.settings.tempoSpeed = speedId;
    const speedBtns = TEMPO.speeds.map((sp) => h('button', { class: 'btn small speed' + (sp.id === speedId ? ' on' : ''), 'aria-pressed': String(sp.id === speedId), text: sp.name, onClick: () => {
      p.settings.tempoSpeed = sp.id;
      save();
      for (const b of speedBtns) { const on = b === speedBtns[TEMPO.speeds.indexOf(sp)]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    } }));
    const dots = h('div', { class: 'beat-dots', 'aria-hidden': 'true' }, ...[0, 1, 2, 3].map(() => h('i')));
    const startBtn = h('button', { class: 'btn primary', onClick: start }, icon('play'), ' Los');
    const bar = h('div', { class: 'tempo-bar' }, h('div', { class: 'row speeds' }, ...speedBtns), dots, startBtn);
    const coach = parrot('neutral', 'Jetzt laufen die Noten von allein weiter. Spiel jede Note, wenn sie leuchtet. Ein falscher Ton hält nichts an – einfach weiterspielen!', 'col coach');
    const staffHost = h('div', { class: 'staff-host' });
    const kbHost = h('div', { class: 'kbd-host' });
    setScreen(h('div', { class: 'play tempo' },
      topbar({ title: 'Im Takt: ' + task.title, right: [] }),
      bar,
      h('div', { class: 'stage' }, h('div', { class: 'coach-col' }, coach), staffHost),
      kbHost), 'play-screen');
    let staff = createStaff(staffHost, { notes, help: { ...p.settings.help, keys: false }, pos: task.pos || isl.pos });
    staffHost.classList.add('lay-' + staff.layout.kind);
    let kb = null;
    let run = null;
    let t0 = 0;
    let raf = 0;
    let shown = -1;
    let beatShown = -99;
    const prev = cleanup;
    cleanup = () => { prev?.(); cancelAnimationFrame(raf); };
    listen(kbHost, isl.range, onNote, { labels: p.settings.help.names, taskId: 'takt:' + task.id }).then((k) => { kb = k; });
    mic.setContext({ want: notes[0].midi, lo: isl.range[0], hi: isl.range[1], timed: true });

    function start() {
      const sp = TEMPO.speeds.find((x) => x.id === (p.settings.tempoSpeed || 'langsam'));
      run = createTempoRun(notes, { bpm: sp.bpm });
      staff.destroy();
      staffHost.replaceChildren();
      staff = createStaff(staffHost, { notes, help: { ...p.settings.help, keys: false }, pos: task.pos || isl.pos });
      shown = -1;
      beatShown = -99;
      startBtn.disabled = true;
      for (const b of speedBtns) b.disabled = true;
      coach.say('Ich zähle vor: 1, 2, 3, 4 …', 'zeigt');
      t0 = performance.now() + TEMPO.countIn * (60 / sp.bpm) * 1000 + 250;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    }
    function frame() {
      const t = (performance.now() - t0) / 1000;
      const spb = 60 / run.bpm;
      const beat = Math.floor(t / spb + 1e-6);
      if (beat !== beatShown && t > -TEMPO.countIn * spb - 0.01) {
        beatShown = beat;
        const k = ((beat % 4) + 4) % 4;
        [...dots.children].forEach((d, i) => d.classList.toggle('on', i === k));
        kick(dots.children[k], 'tick', 180);
        if (beat < 0) {
          coach.say(String(beat + TEMPO.countIn + 1) + (beat === -1 ? ' – los!' : ''), 'zeigt');
          if (!micMode) audio.sfx.tap(); // mit Mikrofon kein Ton aus dem Tablet (ADR 0004): nur das Licht
        } else if (beat === 0) coach.say('Spiel mit!', 'jubel');
      }
      // die Note, die gerade dran ist, leuchtet (folgt der Zeit, nicht dem Spiel)
      let idx = 0;
      while (idx + 1 < notes.length && run.times[idx + 1] - 0.04 <= t) idx++; // leuchtet genau auf dem Schlag („spiel, wenn sie leuchtet“)
      if (t >= -0.04 && idx !== shown) { shown = idx; staff.setIndex(idx); }
      for (const i of run.tick(t)) staff.groups[i]?.classList.add('t-missed');
      mic.setContext({ want: run.want ?? notes[notes.length - 1].midi, lo: isl.range[0], hi: isl.range[1], timed: true });
      if (t > run.end + 0.2 || (run.done && t > run.times[notes.length - 1] + 0.6)) return finish();
      raf = requestAnimationFrame(frame);
    }
    const GRADE = { perfekt: ['Perfekt!', '#2f8f1f'], gut: ['Gut', '#2b86d9'], knapp: ['Knapp', '#c25e00'] };
    function onNote(m, ev) {
      if (!run || run.done) return;
      const at = micMode && ev?.t ? ev.t - TEMPO.micLatency * 1000 : performance.now();
      const r = run.input(m, (at - t0) / 1000);
      if (r.type === 'hit') {
        const g = staff.groups[r.index];
        g?.classList.add('t-' + r.grade);
        daily({ t: 'hit', midi: m });
        const head = staff.head(r.index);
        burst(head, noteColor(m), r.grade === 'perfekt' ? 12 : 6, 60);
        if (head) { const b = head.getBoundingClientRect(); floatText({ x: b.left + b.width / 2, y: b.top - 10 }, GRADE[r.grade][0], GRADE[r.grade][1]); }
        kb?.flash(m, 'good');
        buzz(10);
      } else if (r.type === 'late' || r.type === 'early') {
        const head = staff.head(r.index);
        if (head) { const b = head.getBoundingClientRect(); floatText({ x: b.left + b.width / 2, y: b.top - 10 }, r.type === 'late' ? 'Zu spät' : 'Zu früh', '#c25e00'); }
      } else if (r.type === 'wrong') {
        kb?.flash(m, 'bad');
        buzz(25);
      }
    }
    async function finish() {
      cancelAnimationFrame(raf);
      const s = run.summary();
      const sp = TEMPO.speeds.find((x) => x.bpm === run.bpm);
      const rec = task.mine ? p.myLieder.find((x) => x.id === task.mine) : p.tasks[task.id];
      if (rec) {
        const before = songStages(rec, task).filter((x) => x.done).length;
        rec.tempo = Math.max(rec.tempo || 0, s.stars);
        rec.tempoBy = { ...(rec.tempoBy || {}), [sp.id]: Math.max(rec.tempoBy?.[sp.id] || 0, s.stars) };
        const after = songStages(rec, task);
        if (after.filter((x) => x.done).length > before) s.stage = after.filter((x) => x.done).pop().name;
      }
      save();
      staff.wave();
      [...dots.children].forEach((d) => d.classList.remove('on'));
      await wait(600);
      s.speed = TEMPO.speeds.find((x) => x.bpm === run.bpm);
      daily({ t: 'tempo', stars: s.stars });
      showTempoResult(task, s, () => {
        startBtn.disabled = false;
        for (const b of speedBtns) b.disabled = false;
        coach.say('Nochmal? Tipp auf Los.', 'neutral');
        [...dots.children].forEach((d) => d.classList.remove('on'));
        run = null;
      });
    }
  }

  function showTempoResult(task, s, again) {
    audio.sfx.win();
    const row = starRow(0, 3, 'big');
    const tip = s.stars === 3 ? 'Wie ein Uhrwerk! Probier doch mal die nächste Geschwindigkeit.'
      : s.tendency === 'früh' ? 'Du warst oft etwas zu früh. Warte auf das Licht – zähl leise mit.'
        : s.tendency === 'spät' ? 'Du warst oft etwas spät. Schau schon auf die nächste Note, bevor sie leuchtet.'
          : s.missed > notes3(s) ? (s.speed?.id === 'langsam' ? 'Ein paar Noten sind vorbeigelaufen. Zähl beim Einzählen leise mit und spiel genau, wenn die Note leuchtet.' : 'Ein paar Noten sind vorbeigelaufen. Langsam ist keine Schande – stell auf „Langsam“.')
            : 'Gut im Takt! Mit etwas Übung wird es noch gleichmäßiger.';
    const parts = [s.perfekt && `${s.perfekt} perfekt`, s.gut && `${s.gut} gut`, s.knapp && `${s.knapp} knapp`, s.missed && `${s.missed} verpasst`, s.wrong && `${s.wrong} daneben`].filter(Boolean);
    const close = () => { overlay.remove(); again(); };
    const overlay = h('div', { class: 'overlay' },
      h('div', { class: 'result card pop-in' },
        h('div', { class: 'result-top' }, h('h2', { text: 'Im Takt: ' + task.title }), s.speed ? h('span', { class: 'pill', text: s.speed.name }) : null),
        row,
        h('p', { class: 'muted', text: parts.join(' · ') }),
        s.stage ? h('div', { class: 'result-quest' }, h('span', { text: '🏅' }), h('span', {}, h('b', { text: 'Neues Abzeichen: ' }), s.stage)) : null,
        parrot(s.stars >= 2 ? 'jubel' : 'neutral', tip, 'row'),
        h('div', { class: 'row' },
          h('button', { class: 'btn', text: 'Nochmal', onClick: close }),
          h('button', { class: 'btn primary', text: 'Fertig', onClick: () => { overlay.remove(); back(); } }))),
      s.stars === 3 ? confetti() : null);
    root.append(overlay);
    setTimeout(() => flushQuests(), 400 + s.stars * 380);
    [...row.children].forEach((st, i) => {
      if (i >= s.stars) return;
      setTimeout(() => { st.classList.add('on', 'pop'); audio.sfx.star(i); burst(st, '#ffc21a', 10, 60); buzz(15); }, 400 + i * 380);
    });
  }
  const notes3 = (s) => Math.max(1, Math.round((s.perfekt + s.gut + s.knapp + s.missed) * 0.25));

  function confetti() {
    const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    const cols = ['#4fae2f', '#2b86d9', '#f08c12', '#e2559c', '#e2b616', '#dc3f2c'];
    for (let i = 0; i < 40; i++) {
      box.append(h('i', { style: { left: (i * 97) % 100 + '%', background: cols[i % cols.length], animationDelay: (i % 10) * 0.11 + 's', '--r': (i * 47) % 360 + 'deg' } }));
    }
    return box;
  }

  function showCollect(item) {
    audio.sfx.collect();
    buzz(30);
    const img = pic(item, 'collect-pic spin-in', COLLECT_NAMES[item]);
    const isl = ISLANDS.find((i) => COLLECT[i.id] === item);
    const ready = !isl || islandMastered(p, isl) || isl === ISLANDS[ISLANDS.length - 1];
    const missing = ready ? [] : unmastered(p, isl);
    const overlay = h('div', { class: 'overlay' },
      h('div', { class: 'result card pop-in' },
        h('h2', { text: ready ? 'Insel geschafft!' : 'Alles einmal gespielt!' }),
        h('div', { class: 'collect-glow' }, img),
        h('p', { text: `Du bekommst ${ARTIKEL[item]} ${COLLECT_NAMES[item]} für dein Inselalbum.` }),
        ready ? null : h('p', { class: 'muted', text: `Für die nächste Insel brauchst du überall mindestens ${MASTER_STARS} Sterne. Noch einmal: ${missing.map((t) => `„${t.title}“`).join(', ')}.` }),
        ready
          ? h('button', { class: 'btn primary big', onClick: () => { p.collectShow = null; save(); overlay.remove(); home(); } }, icon('map'), ' Leinen los!')
          : h('button', { class: 'btn primary big', onClick: () => { p.collectShow = null; save(); overlay.remove(); stack.length = 0; stack.push([showMap, []], [showIsland, [isl.id]]); history.pushState({ d: 2 }, ''); showIsland(isl.id); } }, icon('note'), ' Weiter üben')),
      confetti());
    root.append(overlay);
    setTimeout(() => burst(img, '#ffc21a', 26, 170), 600);
  }

  // ---- Album -------------------------------------------------------------------
  function showAlbum() {
    const hint = h('p', { class: 'album-hint bubble', text: 'Tipp ein Tier an, dann erzählt es dir, wo seine Note wohnt.' });
    const items = Object.values(COLLECT).map((c) => {
      const have = p.collect.includes(c);
      const from = ISLANDS.find((i) => COLLECT[i.id] === c);
      return h('button', { class: 'album-item' + (have ? '' : ' missing'), onClick: (e) => {
        audio.sfx.tap();
        kick(e.currentTarget, 'hop', 600);
        if (have) burst(e.currentTarget.querySelector('.album-pic'), '#ffc21a', 12, 80);
        hint.textContent = have ? `${COLLECT_NAMES[c]}: gefunden auf der ${from.name}.` : `Das gibt es, wenn du die ${from.name} schaffst.`;
        kick(hint, 'in', 400);
      } }, pic(c, 'album-pic', COLLECT_NAMES[c]), h('span', { text: have ? COLLECT_NAMES[c] : '?' }));
    });
    const animals = Object.entries(ANIMALS).filter(([, a]) => !a.bass).map(([k, a]) => {
      const have = taskDone(p, 'learn-' + k);
      return h('button', { class: 'album-item' + (have ? '' : ' missing'), disabled: !have, onClick: () => showAnimal(k) },
        pic(a.img, 'album-pic', a.name), h('span', { text: have ? `${k === 'C5' ? 'hohes C' : k[0]} · ${a.name}` : '?' }));
    });
    setScreen(h('div', { class: 'album' },
      topbar({ title: 'Inselalbum', right: [starPill()] }),
      h('div', { class: 'album-body' },
        h('h2', { text: 'Sammelstücke' }), h('div', { class: 'album-grid' }, ...items), hint,
        h('h2', { text: 'Inseltiere' }), h('div', { class: 'album-grid' }, ...animals))), 'album-screen');
  }

  /** Tierkarte aus dem Album: Merkhilfe zum Nachlesen, mit der Note im Notensystem. */
  function showAnimal(k) {
    const a = ANIMALS[k];
    const midi = { C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, H4: 71, C5: 72 }[k];
    audio.note(midi);
    const staffBox = h('div', { class: 'staff-host mini' });
    const overlay = h('div', { class: 'overlay', onClick: (e) => { if (e.target === overlay) overlay.remove(); } },
      h('div', { class: 'result card pop-in animal-modal', style: { '--c': noteColor(midi) } },
        h('div', { class: 'result-top' }, h('h2', {}, h('span', { class: 'big-letter', text: k === 'C5' ? 'hohes C' : k[0] }), ` wie ${a.name}`),
          h('button', { class: 'icon-btn', 'aria-label': 'Schließen', onClick: () => overlay.remove() }, icon('close'))),
        h('div', { class: 'animal-modal-body' }, pic(a.img, 'animal', a.name), staffBox),
        h('p', { text: a.where }), h('p', { text: a.key })));
    root.append(overlay);
    createStaff(staffBox, { notes: [{ midi, beats: 1 }], help: { colors: true, names: true, fingers: true }, single: true });
  }

  // ---- Einstellungen -----------------------------------------------------------
  function toggle(label, get, set) {
    const b = h('button', { class: 'switch', role: 'switch', 'aria-label': label });
    const sync = () => { b.setAttribute('aria-checked', String(get())); b.classList.toggle('on', get()); };
    b.addEventListener('click', () => { set(!get()); save(); sync(); audio.sfx.tap(); });
    sync();
    return h('div', { class: 'set-row' }, h('span', { text: label }), b);
  }
  function showMore() {
    const seg = h('div', { class: 'seg' },
      ...[['touch', 'Bildschirm-Tastatur'], ['mic', 'Mikrofon (Klavier)']].map(([v, l]) =>
        h('button', { class: p.settings.input === v ? 'on' : '', text: l, onClick: () => { p.settings.input = v; save(); showMore(); } })));
    const calInfo = p.calib.done ? `Verstimmung gemessen: ${p.calib.offset > 0 ? '+' : ''}${p.calib.offset.toFixed(0)} Cent` : 'Noch nicht kalibriert';
    setScreen(h('div', { class: 'more' },
      topbar({ title: 'Einstellungen' }),
      h('div', { class: 'more-body' },
        h('section', { class: 'card' },
          h('h2', { text: 'Wie hört die App zu?' }), seg,
          h('p', { class: 'muted', text: p.settings.input === 'mic' ? 'Das Tablet hört über das Mikrofon, was du auf dem Klavier spielst. Beim Spielen macht die App selbst keine Töne.' : 'Du spielst auf der Tastatur am Bildschirm. Gut zum Ausprobieren ohne Klavier.' }),
          p.settings.input === 'mic' ? h('div', { class: 'row' }, h('span', { class: 'muted', text: calInfo }), h('button', { class: 'btn', text: 'Kalibrieren', onClick: () => go(showCalibrate, null) }),
            h('button', { class: 'btn', text: 'Klavier prüfen', onClick: () => go(showPianoCheck) }),
            h('button', { class: 'btn', text: 'Zwei Töne (Probe)', onClick: () => go(showChordProbe) })) : null,
          p.settings.input === 'mic' && p.calib.notes ? h('p', { class: 'muted small', text: `Klavier-Check übernommen: ${Object.keys(p.calib.notes).length} Tasten werden einzeln angepasst.` }) : null,
          p.settings.input === 'mic' ? h('div', { class: 'tol' },
            h('b', { text: 'Erkennung' }),
            h('div', { class: 'seg' }, ...[['normal', 'Normal'], ['gross', 'Großzügig']].map(([v, l]) =>
              h('button', { class: (p.settings.tolerance || 'normal') === v ? 'on' : '', text: l, onClick: () => { p.settings.tolerance = v; mic.setTolerance(TOLERANCE[v]); save(); showMore(); } }))),
            h('p', { class: 'muted small', text: 'Großzügig hilft, wenn das Klavier etwas verstimmt ist und richtig gespielte Töne manchmal nicht zählen. Ein falscher Nachbarton zählt trotzdem als falsch.' })) : null),
        h('section', { class: 'card' },
          h('h2', { text: 'Hilfen' }),
          toggle('Farbige Noten', () => p.settings.help.colors, (v) => (p.settings.help.colors = v)),
          toggle('Notennamen', () => p.settings.help.names, (v) => (p.settings.help.names = v)),
          toggle('Fingernummern', () => p.settings.help.fingers, (v) => (p.settings.help.fingers = v)),
          toggle('Taste aufleuchten lassen', () => p.settings.help.keys, (v) => (p.settings.help.keys = v))),
        h('section', { class: 'card' },
          h('h2', { text: 'Sonstiges' }),
          toggle('Töne und Effekte', () => p.settings.sound, (v) => { p.settings.sound = v; audio.enabled = v; }),
          toggle('Vibration', () => p.settings.haptics, (v) => { p.settings.haptics = v; setHaptics(v); }),
          h('div', { class: 'row' }, h('button', { class: 'btn', text: `${B()} umbenennen`, onClick: () => go(showWelcome, true) }))),
        h('details', { class: 'card adults' },
          h('summary', { text: 'Für Erwachsene' }),
          h('div', { class: 'row' }, h('button', { class: 'btn primary', text: 'Übungsübersicht', onClick: () => go(showParents) })),
          toggle('Alle Inseln offen (zum Ausprobieren)', () => p.settings.allOpen, (v) => (p.settings.allOpen = v)),
          h('p', { class: 'muted small', text: 'Fortschritt und eigene Lieder liegen nur auf diesem Gerät. Eine Sicherung als Text kannst du dir schicken oder aufheben.' }),
          h('div', { class: 'row' },
            h('button', { class: 'btn', text: 'Sicherung kopieren', onClick: showBackupOut }),
            h('button', { class: 'btn', text: 'Sicherung einspielen', onClick: showBackupIn })),
          h('div', { class: 'row' }, h('button', { class: 'btn danger', text: 'Fortschritt löschen', onClick: async () => {
            if (await confirmDialog('Alle Sterne, Sammelstücke und der Name des Papageis werden gelöscht.', { ok: 'Löschen', danger: true })) {
              Object.assign(p, defaultProgress());
              save();
              stack.length = 0;
              stack.push([showWelcome, []]);
              history.replaceState({ d: 1 }, '');
              greeted = false;
              showWelcome();
            }
          } })),
          h('p', { class: 'muted small' }, h('a', { href: 'probe/', text: 'Mikrofon-Probe öffnen' }))))), 'more-screen');
  }

  // ---- Meine Lieder (nur auf diesem Gerät) ----------------------------------------
  const songTask = (e) => {
    const notes = parseSongCode(e.code).notes;
    return { id: 'my-' + e.id, kind: 'song', extra: true, mine: e.id, title: e.title, notes, island: { range: songRange(notes), img: 'insel-palme' } };
  };

  function showMySongs() {
    const list = p.myLieder;
    const cards = list.map((e) => {
      const n = parseSongCode(e.code).notes.length;
      return h('div', { class: 'song-card card' },
        h('div', { class: 'song-head' }, h('b', { text: e.title }), starRow(e.stars || 0), e.tempo ? h('span', { class: 'tempo-stars', title: 'Im Takt' }, icon('metro'), starRow(e.tempo)) : null),
        h('span', { class: 'muted small', text: `${n} Noten` }),
        h('div', { class: 'row song-actions' },
          h('button', { class: 'btn primary', onClick: () => go(showPlay, songTask(e)) }, icon('play'), ' Spielen'),
          h('button', { class: 'btn small', onClick: () => go(showTempo, songTask(e)) }, icon('metro'), ' Im Takt'),
          h('button', { class: 'btn small', text: 'Ändern', onClick: () => go(showCodeEditor, e.id) }),
          h('button', { class: 'icon-btn', 'aria-label': `${e.title} löschen`, onClick: async () => {
            if (await confirmDialog(`„${e.title}“ wirklich löschen?`, { ok: 'Löschen', danger: true })) {
              p.myLieder = p.myLieder.filter((x) => x !== e);
              save();
              showMySongs();
            }
          } }, icon('trash'))));
    });
    setScreen(h('div', { class: 'more mysongs' },
      topbar({ title: 'Meine Lieder' }),
      h('div', { class: 'more-body' },
        h('section', { class: 'card add-card' },
          parrot(list.length ? 'zeigt' : 'neutral', list.length ? 'Welches Lied spielen wir?' : 'Hier wohnen deine eigenen Lieder. Sie bleiben nur auf diesem Tablet.', 'row'),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', text: 'Selbst eintippen', onClick: () => go(showRecorder, null) }),
            h('button', { class: 'btn', text: 'Liedcode einfügen', onClick: () => go(showCodeEditor, null) }))),
        ...cards)), 'mysongs-screen');
  }

  function storeSong(id, title, notes) {
    const code = toSongCode(title, notes);
    const e = id && p.myLieder.find((x) => x.id === id);
    if (e) {
      if (toSongCode('', parseSongCode(e.code).notes) !== toSongCode('', notes)) { e.stars = 0; e.tempo = 0; } // andere Noten = neues Lied
      e.title = title; e.code = code;
      save();
      return e.id;
    }
    const nid = 'L' + Date.now().toString(36);
    p.myLieder.push({ id: nid, title, code, stars: 0 });
    save();
    return nid;
  }

  /** Vorschau-Notenzeile, die bei jeder Änderung neu gezeichnet wird und das Ende zeigt. */
  function previewStaff(host) {
    let st = null;
    return (notes) => {
      st?.destroy();
      host.replaceChildren();
      if (!notes.length) { host.append(h('div', { class: 'preview-empty', text: 'Noch keine Noten' })); return; }
      st = createStaff(host, { notes, help: { colors: true, names: true, fingers: false } });
      st.setIndex(Math.max(0, notes.length - 3), true);
    };
  }

  function playPreview(notes, btn) {
    if (!notes.length) return;
    audio.unlock();
    const d = audio.playMelody(notes);
    btn?.classList.add('on');
    setTimeout(() => btn?.classList.remove('on'), d * 1000 + 200);
  }

  function showCodeEditor(id) {
    const e = id && p.myLieder.find((x) => x.id === id);
    const ta = h('textarea', { class: 'code-input', placeholder: 'LIED: Titel\nG4 E4 E4:2 | F4 D4 D4:2', value: e ? e.code : '', spellcheck: false });
    const titleIn = h('input', { class: 'name-input title-input', type: 'text', maxLength: 40, placeholder: 'Titel', value: e ? e.title : '' });
    const err = h('div', { class: 'code-errors' });
    const prevHost = h('div', { class: 'staff-host preview' });
    const draw = previewStaff(prevHost);
    let parsed = { notes: [], errors: [], title: '' };
    const hearBtn = h('button', { class: 'btn small', onClick: () => playPreview(parsed.notes, hearBtn) }, icon('ear'), ' Anhören');
    const saveBtn = h('button', { class: 'btn primary', text: 'Speichern', onClick: async () => {
      const k = parsed.errors.length;
      if (k && !(await confirmDialog(`${k === 1 ? '1 Stelle' : k + ' Stellen'} im Liedcode verstehe ich nicht. Ohne diese Stellen speichern?`, { ok: 'Trotzdem speichern' }))) return;
      const title = titleIn.value.trim() || parsed.title || 'Mein Lied';
      storeSong(id, title, parsed.notes);
      audio.sfx.collect();
      back();
    } });
    const shift = (k) => { const t = shiftOctave(parsed.notes, k); if (t.length === parsed.notes.length) { ta.value = toSongCode(titleIn.value || parsed.title, t); update(); } };
    function update() {
      parsed = parseSongCode(ta.value);
      if (parsed.title && !titleIn.value) titleIn.value = parsed.title;
      err.replaceChildren(...parsed.errors.slice(0, 4).map((x) => h('div', { text: x })), ...(parsed.errors.length > 4 ? [h('div', { text: `… und ${parsed.errors.length - 4} weitere` })] : []));
      saveBtn.disabled = !parsed.notes.length;
      draw(parsed.notes);
    }
    ta.addEventListener('input', update);
    setScreen(h('div', { class: 'more' },
      topbar({ title: e ? 'Lied ändern' : 'Liedcode einfügen' }),
      h('div', { class: 'more-body code-body' },
        h('section', { class: 'card' }, titleIn, ta, err,
          h('p', { class: 'muted small', text: 'Noten mit Oktave (C4 = Mittel-C), Dauer nach dem Doppelpunkt (:2 = Halbe, :4 = Ganze), | für den Taktstrich. B, Es, Fis usw. gehen auch.' })),
        h('section', { class: 'card' }, prevHost,
          h('div', { class: 'row' }, hearBtn,
            h('button', { class: 'btn small', text: 'Oktave tiefer', onClick: () => shift(-1) }),
            h('button', { class: 'btn small', text: 'Oktave höher', onClick: () => shift(1) }), saveBtn)))), 'code-screen');
    update();
  }

  function showRecorder(id) {
    const e = id && p.myLieder.find((x) => x.id === id);
    let notes = e ? parseSongCode(e.code).notes : [];
    let len = 1;
    const titleIn = h('input', { class: 'name-input title-input', type: 'text', maxLength: 40, placeholder: 'Wie heißt dein Lied?', value: e ? e.title : '' });
    const prevHost = h('div', { class: 'staff-host preview' });
    const draw = previewStaff(prevHost);
    const kbHost = h('div', { class: 'kbd-host rec-kbd' });
    const lens = [[1, 'Viertel'], [2, 'Halbe'], [4, 'Ganze']];
    const seg = h('div', { class: 'seg len-seg' }, ...lens.map(([v, l]) => h('button', { class: v === len ? 'on' : '', text: l, onClick: (ev) => {
      len = v;
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === ev.currentTarget));
    } })));
    const hearBtn = h('button', { class: 'btn small', onClick: () => playPreview(notes, hearBtn) }, icon('ear'), ' Anhören');
    const saveBtn = h('button', { class: 'btn primary', text: 'Speichern', onClick: () => {
      if (!notes.length) return;
      if (!titleIn.value.trim()) { kick(titleIn, 'shake', 400); titleIn.focus(); return; }
      notes[notes.length - 1].bar = true;
      storeSong(id, titleIn.value.trim(), notes);
      audio.sfx.collect();
      back();
    } });
    const refresh = () => { draw(notes); saveBtn.disabled = !notes.length; };
    setScreen(h('div', { class: 'recorder' },
      topbar({ title: 'Lied eintippen', right: [hearBtn, saveBtn] }),
      h('div', { class: 'rec-top' }, titleIn, seg,
        h('button', { class: 'btn small', text: '| Takt', onClick: () => { if (notes.length) { notes[notes.length - 1].bar = !notes[notes.length - 1].bar; refresh(); } } }),
        h('button', { class: 'btn small', 'aria-label': 'Rückgängig', onClick: () => { notes.pop(); refresh(); } }, icon('undo'))),
      prevHost, kbHost), 'rec-screen');
    createKeyboard(kbHost, { lo: 48, hi: 79, labels: true, playable: true, onKey: (m) => {
      audio.note(m);
      const n = { midi: m, beats: len, bar: false };
      if ([1, 3, 6, 8, 10].includes(m % 12)) n.acc = '#';
      notes.push(n);
      refresh();
    } });
    refresh();
  }

  /** Gelernte Noten (Lernaufgabe geschafft), tief nach hoch. */
  function learnedNotes() {
    return Object.keys(ANIMALS).filter((k) => taskDone(p, 'learn-' + k)).map(parseNote).sort((a, b) => a - b);
  }
  const octaveWord = (m) => (m === 60 ? 'Mittel-C' : m === 72 ? 'hohes C' : m > 72 ? 'hoch' : m < 60 ? 'links, tief' : 'rechts');

  /** Übersicht für Erwachsene: Übungszeit der Woche, Sicherheit je Note, Extra-Runde mit den unsichersten Noten. */
  function showParents() {
    const days = lastDays(p, 7);
    const maxS = Math.max(600, ...days.map((d) => d.secs));
    const week = Math.round(days.reduce((a, d) => a + d.secs, 0) / 60);
    const learned = learnedNotes();
    const songs = ISLANDS.flatMap((i) => i.tasks).filter((t) => t.kind === 'song');
    const played = songs.filter((t) => p.tasks[t.id]);
    const known = (m) => (p.stats?.notes?.[m]?.n || 0) >= 3; // erst nach ein paar Versuchen gibt es eine Aussage
    const weak = weakest(p, learned.filter(known), 4).filter((m) => sureness(p, m) < 0.85);
    const bars = h('div', { class: 'week' }, ...days.map((d) => h('div', { class: 'day' },
      h('div', { class: 'day-bar' }, h('div', { style: { height: Math.round((d.secs / maxS) * 100) + '%' } })),
      h('span', { class: 'day-min', text: d.secs ? Math.round(d.secs / 60) + '′' : '' }),
      h('span', { class: 'day-lbl', text: d.label }))), week ? null : h('div', { class: 'week-empty', text: 'Diese Woche noch nichts geübt' }));
    const rows = learned.map((m) => {
      const a = ANIMALS[Object.keys(ANIMALS).find((k) => parseNote(k) === m)];
      const su = sureness(p, m);
      const r = p.stats?.notes?.[m];
      const word = !r || r.n < 3 ? 'noch wenig geübt' : su >= 0.85 ? 'sicher' : su >= 0.65 ? 'fast sicher' : 'übt noch';
      return h('div', { class: 'note-row' },
        pic(a.img, 'note-pic', a.name),
        h('span', { class: 'note-lbl' }, h('b', { text: noteName(m), style: { color: noteColor(m) } }), ` ${octaveWord(m)}`),
        h('div', { class: 'sure' }, known(m) ? h('div', { class: 'sure-bar ' + (su >= 0.85 ? 'ok' : su >= 0.65 ? 'mid' : 'low'), style: { width: Math.round(su * 100) + '%' } }) : null),
        h('span', { class: 'muted small', text: `${word}${r ? ` · ${r.n}×` : ''}` }));
    });
    const extra = weak.length >= 2 ? h('button', { class: 'btn primary big', onClick: () => {
      const lo = Math.min(...weak), hi = Math.max(...weak);
      const range = [lo < 60 ? 48 : 60, hi > 67 ? 72 : hi >= 60 ? 72 : 60];
      go(showPlay, { id: 'extra-game', kind: 'game', extra: true, title: 'Extra-Runde', pool: weak, count: 16, island: { range, img: 'insel-palme' } });
    } }, icon('fish'), ` Extra-Runde: ${weak.map(noteName).join(', ')}`) : h('p', { class: 'muted', text: weak.length === 1 ? `${noteName(weak[0])} übt noch – im Notenspiel kommt ${noteName(weak[0])} von selbst öfter. Die Extra-Runde gibt es ab zwei unsicheren Noten.` : learned.some(known) ? 'Noch keine unsicheren Noten: weiter so!' : 'Nach ein paar Runden sehe ich hier, welche Noten noch unsicher sind.' });
    setScreen(h('div', { class: 'more' },
      topbar({ title: 'Übungsübersicht' }),
      h('div', { class: 'more-body' },
        h('section', { class: 'card' }, h('h2', { text: `Diese Woche: ${week} Minuten` }), bars,
          h('p', { class: 'muted small', text: 'Gezählt wird nur, solange wirklich gespielt wird (nicht Karte oder Menüs).' })),
        h('section', { class: 'card' }, h('h2', { text: 'Wie sicher sind die Noten?' }),
          rows.length ? h('div', { class: 'notes-list' }, ...rows) : h('p', { class: 'muted', text: 'Noch keine Noten gelernt.' }),
          h('p', { class: 'muted small', text: 'Sicher = auf Anhieb getroffen, ohne lange zu suchen. Im Notenspiel kommen unsichere Noten von selbst öfter.' })),
        h('section', { class: 'card' }, h('h2', { text: 'Gezielt üben' }),
          h('p', { text: `${played.length} von ${songs.length} Stücken gespielt, ${starsTotal(p)} Sterne.` }), extra),
        h('section', { class: 'card' }, h('h2', { text: 'Statistik weitergeben' }),
          h('p', { class: 'muted small', text: 'Übungszeit je Tag, Insel und Aufgabe mit Sternen und Versuchen als Text. Ohne Namen; er verlässt das Tablet nur, wenn du ihn kopierst und verschickst.' }),
          h('button', { class: 'btn', text: 'Statistik kopieren', onClick: showStatsOut })))), 'more-screen');
  }
  function showStatsOut() {
    const text = JSON.stringify(statsReport(p, ISLANDS), null, 1);
    const ta = h('textarea', { class: 'backup-text', readOnly: true, value: text });
    const note = h('p', { class: 'backup-note', role: 'status' });
    openModal({ title: 'Statistik', body: h('div', {}, ta, note),
      actions: [{ label: 'Kopieren', kind: 'primary', onClick: () => {
        ta.select();
        const ok = () => { note.textContent = 'Kopiert!'; };
        const fail = () => { note.textContent = 'Automatisch kopieren ging nicht. Der Text ist markiert: lange drücken und „Kopieren“ wählen.'; };
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(ok, fail); else fail();
        return false;
      } }, { label: 'Fertig' }] });
  }

  function showBackupOut() {
    const text = backup.exportText();
    const ta = h('textarea', { class: 'backup-text', readOnly: true, value: text });
    const note = h('p', { class: 'backup-note', role: 'status' });
    openModal({ title: 'Sicherung', body: h('div', {}, h('p', { text: 'Dieser Text enthält Fortschritt, Papagei und eigene Lieder. Kopieren und z. B. per Nachricht an dich selbst schicken.' }), ta, note),
      actions: [{ label: 'Kopieren', kind: 'primary', onClick: () => {
        ta.select();
        const ok = () => { note.textContent = 'Kopiert! Jetzt z. B. in einer Nachricht an dich selbst einfügen.'; };
        const fail = () => { note.textContent = 'Automatisch kopieren ging nicht. Der Text ist markiert: lange drücken und „Kopieren“ wählen.'; };
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(ok, fail); else fail();
        return false;
      } }, { label: 'Fertig' }] });
    setTimeout(() => ta.select(), 50);
  }
  function showBackupIn() {
    const ta = h('textarea', { class: 'backup-text', placeholder: 'Sicherungstext hier einfügen' });
    const err = h('p', { class: 'error' });
    openModal({ title: 'Sicherung einspielen', body: h('div', {}, h('p', { text: 'Achtung: Der jetzige Fortschritt wird durch die Sicherung ersetzt.' }), ta, err),
      actions: [{ label: 'Einspielen', kind: 'primary', onClick: () => {
        try { backup.importText(ta.value); } catch (e) { err.textContent = /JSON|Unexpected|token/i.test(e.message) ? 'Der Text ist unvollständig oder beschädigt. Bitte die ganze Sicherung einfügen.' : e.message; return false; }
        stack.length = 0; stack.push([showMap, []]); history.replaceState({ d: 1 }, ''); greeted = false;
        p.birdName ? showMap() : showWelcome();
        return true;
      } }, { label: 'Abbrechen' }] });
  }

  // ---- Kalibrierung -------------------------------------------------------------
  function showCalibrate(then) {
    const coach = parrot('zeigt', 'Spiel das Mittel-C ein paar Mal hintereinander. Ich höre genau hin, wie dein Klavier klingt.', 'row');
    const meter = h('div', { class: 'cal-meter' }, h('div', { class: 'bar' }));
    const out = h('p', { class: 'muted', text: '' });
    const kbHost = h('div', { class: 'kbd-host' });
    const done = h('button', { class: 'btn primary big', text: 'Weiter', hidden: true, onClick: () => (then ? then() : back()) });
    setScreen(h('div', { class: 'calib' }, topbar({ title: 'Mittel-C finden' }), h('div', { class: 'calib-body' }, coach, meter, out, done), kbHost), 'calib-screen');
    const kb = createKeyboard(kbHost, { lo: 48, hi: 84, labels: false, playable: false });
    kb.setTarget(MITTEL_C);
    const samples = [];
    mic.onFrame = (f) => {
      if (samples.length >= 120) return;
      if (f.freq <= 0 || f.clarity < 0.9) return;
      const c = 1200 * Math.log2(f.freq / 261.6256);
      if (Math.abs(c) > 150) { out.textContent = 'Das klingt nach einem anderen Ton. Such das C links neben den zwei schwarzen Tasten.'; return; }
      samples.push({ freq: f.freq, midi: MITTEL_C });
      meter.firstChild.style.width = (samples.length / 120) * 100 + '%';
      if (samples.length === 120) {
        const off = calibrate(samples);
        // Einzeltöne aus dem Klavier-Check bleiben gültig, nur relativ zur neuen Grundstimmung (gemessen am C)
        const notes = p.calib.notes ? Object.fromEntries(Object.entries(p.calib.notes).map(([m, d]) => [m, d - Math.round(off - p.calib.offset)])) : undefined;
        p.calib = { offset: Math.round(off), done: true, ...(notes ? { notes } : {}) };
        mic.setNoteOffsets(notes || null);
        save();
        mic.onFrame = null;
        mic.stop();
        audio.sfx.win();
        coach.say(Math.abs(off) > 50 ? `Gefunden! Dein Klavier ist etwas ${off < 0 ? 'tiefer' : 'höher'} gestimmt als normal, das merke ich mir.` : 'Gefunden! Jetzt kenne ich dein Klavier.', 'jubel');
        out.textContent = `Verstimmung: ${off > 0 ? '+' : ''}${off.toFixed(0)} Cent (${sciName(MITTEL_C)})`;
        done.hidden = false;
      }
    };
    mic.start(0).then((err) => { if (err) out.textContent = err; });
    cleanup = () => { mic.onFrame = null; mic.stop(); };
  }

  // ---- Klavier-Check: jede Taste einzeln messen -------------------------------------
  function showPianoCheck() {
    const results = {};
    let i = 0;
    let buf = [];
    let wait = 0;
    const coach = parrot('zeigt', 'Ich prüfe jede Taste einzeln. Spiel die leuchtende Taste einmal kräftig und lass sie klingen.', 'row');
    const now = h('div', { class: 'pc-now' }, h('b', { class: 'pc-name', text: '' }), h('span', { class: 'muted pc-step', text: '' }));
    const needle = h('div', { class: 'pc-needle' });
    const meter = h('div', { class: 'pc-meter', 'aria-hidden': 'true' }, h('span', { class: 'pc-mid' }), needle, h('span', { class: 'pc-l', text: '−50' }), h('span', { class: 'pc-r', text: '+50' }));
    const fill = h('div', { class: 'pc-fill' });
    const skip = h('button', { class: 'btn small', text: 'Überspringen', onClick: () => next() });
    const out = h('div', { class: 'pc-out' });
    const kbHost = h('div', { class: 'kbd-host' });
    setScreen(h('div', { class: 'calib pc' }, topbar({ title: 'Klavier-Check' }),
      h('div', { class: 'calib-body pc-body' }, coach, h('div', { class: 'pc-row' }, now, meter, h('div', { class: 'pc-prog' }, fill), skip), out), kbHost), 'calib-screen');
    const kb = createKeyboard(kbHost, { lo: 48, hi: 79, labels: true, playable: false });
    function show() {
      const m = CHECK_NOTES[i];
      kb.setTarget(m);
      now.firstChild.textContent = noteLabel(m) === noteName(m) ? noteName(m) : noteLabel(m);
      now.lastChild.textContent = `Taste ${i + 1} von ${CHECK_NOTES.length}`;
      fill.style.width = '0%';
      needle.style.left = '50%';
      needle.classList.remove('on');
    }
    function next() {
      buf = [];
      i++;
      if (i >= CHECK_NOTES.length) return finish();
      wait = performance.now() + 400;
      show();
    }
    mic.onFrame = (f, tr) => {
      if (i >= CHECK_NOTES.length || performance.now() < wait) return;
      if (f.freq <= 0 || f.clarity < 0.9 || f.rms < (tr?.gate ?? 0.002)) return;
      const m = CHECK_NOTES[i];
      const c = centsOf(f.freq, m);
      if (Math.abs(c) > CHECK.window) return; // anderer Ton (oder die vorige Taste klingt noch)
      buf.push(c);
      needle.style.left = 50 + Math.max(-50, Math.min(50, c - p.calib.offset)) + '%';
      needle.classList.add('on');
      fill.style.width = (buf.length / CHECK.frames) * 100 + '%';
      if (buf.length >= CHECK.frames) {
        results[m] = noteResult(buf);
        kb.flash(m, 'good');
        next();
      }
    };
    function finish() {
      mic.onFrame = null;
      mic.stop();
      kb.setTarget(null);
      const ev = evaluate(results);
      if (!ev.notes.length) { coach.say('Ich habe keine Taste gehört. Ist das Mikrofon erlaubt?', 'staunt'); return; }
      const bad = ev.notes.filter((n) => n.level === 'deutlich');
      const beats = ev.notes.filter((n) => n.beats);
      audio.sfx.win();
      coach.say(bad.length ? `Fertig! ${bad.length === 1 ? 'Eine Taste ist' : bad.length + ' Tasten sind'} deutlich verstimmt. Ich kann sie mir merken.` : 'Fertig! Dein Klavier klingt gleichmäßig.', 'jubel');
      const fmt = (d) => (d > 0 ? '+' : '') + d;
      const base = ev.base;
      kbHost.remove(); // die Ergebnisse brauchen den Platz
      out.parentElement.querySelector('.pc-row')?.remove();
      out.replaceChildren(...[
        h('p', {}, h('b', { text: 'Grundstimmung: ' }), Math.abs(base) <= 10 ? `fast genau richtig (${fmt(base)} Cent).` : `${fmt(base)} Cent ${base < 0 ? 'tiefer' : 'höher'} als normal (Kammerton A = 440 Hz). ${Math.abs(base) > 30 ? 'Bei älteren Klavieren häufig; die App gleicht das aus.' : ''}`),
        h('div', { class: 'pc-grid' }, ...ev.notes.map((n) => h('div', { class: 'pc-cell ' + n.level, title: `${sciName(n.midi)}: ${fmt(n.dev)} Cent` },
          h('b', { text: noteName(n.midi), style: { color: noteColor(n.midi) } }),
          h('span', { class: 'pc-oct', text: n.midi < 60 ? 'tief' : n.midi >= 72 ? 'hoch' : 'Mitte' }),
          h('span', { class: 'pc-dev', text: fmt(n.dev) }),
          n.beats ? h('span', { class: 'pc-beat', text: '〰' }) : null))),
        h('p', { class: 'muted small', text: 'Zahlen: Abweichung einer Taste vom Rest des Klaviers in Cent (100 Cent = eine Taste). Bis 15 ist normal (grün), bis 30 leicht verstimmt (gelb), darüber deutlich (rot). 〰 = der Ton schwebt (die Saiten der Taste klingen nicht ganz gleich).' }),
        bad.length ? h('p', {}, h('b', { text: 'Deutlich verstimmt: ' }), bad.map((n) => `${sciName(n.midi)} (${fmt(n.dev)})`).join(', '), bad.length >= 4 ? '. Ein Klavierstimmer würde helfen.' : '.') : null,
        beats.length ? h('p', {}, h('b', { text: 'Schwebt: ' }), beats.map((n) => sciName(n.midi)).join(', '), '.') : null,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', text: 'Übernehmen', onClick: () => {
            p.calib = { offset: base, done: true, notes: ev.offsets };
            mic.setNoteOffsets(ev.offsets);
            save();
            audio.sfx.collect();
            back();
          } }),
          h('button', { class: 'btn', text: 'Nochmal prüfen', onClick: () => showPianoCheck() }))].filter(Boolean));
    }
    show();
    wait = performance.now() + 600;
    mic.start(0).then((err) => { if (err) coach.say(err, 'staunt'); });
    cleanup = () => { mic.onFrame = null; mic.stop(); };
  }

  // ---- Probe: zwei Töne gleichzeitig (noch nicht im Spiel, nur zum Ausprobieren am Klavier) ------------------------
  function showChordProbe() {
    const tries = [];
    let i = 0;
    let n = 0; // Versuche im Schritt
    const MAX = 3;
    const coach = parrot('zeigt', 'Eine Probe: Ich versuche, zwei Töne auf einmal zu hören. Spiel die leuchtenden Tasten genau gleichzeitig und lass sie klingen.', 'row');
    const now = h('div', { class: 'pc-now' }, h('b', { class: 'pc-name', text: '' }), h('span', { class: 'muted pc-step', text: '' }));
    const heard = h('div', { class: 'cp-heard', role: 'status' });
    const skip = h('button', { class: 'btn small', text: 'Überspringen', onClick: () => { clearTimeout(timer); busy = false; next(); } });
    const out = h('div', { class: 'pc-out' });
    const kbHost = h('div', { class: 'kbd-host' });
    setScreen(h('div', { class: 'calib pc' }, topbar({ title: 'Zwei Töne (Probe)' }),
      h('div', { class: 'calib-body pc-body' }, coach, h('div', { class: 'pc-row' }, now, heard, skip), out), kbHost), 'calib-screen');
    const kb = createKeyboard(kbHost, { lo: 48, hi: 72, labels: true, playable: false });
    const label = (m) => (m < 60 ? 'tiefes ' : '') + noteName(m);
    function show() {
      const st = CHORD_STEPS[i];
      kb.setTarget(st.play[st.play.length - 1]); // schmale Bildschirme: dorthin scrollen
      kb.mark(st.play, 'target');
      now.firstChild.textContent = 'Spiel ' + st.text;
      now.lastChild.textContent = `Schritt ${i + 1} von ${CHORD_STEPS.length}`;
      heard.replaceChildren();
      n = 0;
    }
    function next() {
      i++;
      if (i >= CHORD_STEPS.length) return finish();
      show();
    }
    const onset = createOnset();
    const t0 = performance.now() + 800; // Mikrofon-Start nicht als Anschlag zählen
    let busy = false; // Prüfung läuft oder der nächste Schritt kommt gleich: neue Anschläge zählen nicht
    let timer = 0;
    let sr = 0;
    mic.onFrame = (f) => {
      if (!onset.push(f) || busy || f.t < t0 || i >= CHORD_STEPS.length) return;
      busy = true;
      const step = i;
      const start = performance.now();
      const check = createChordCheck();
      let count = 0;
      // etwas warten: der Anschlag-Knall soll vorbei sein; dann mehrmals prüfen (Finger landen selten genau zusammen)
      const look = () => {
        const g = i === step && mic.grab(); // übersprungen, beendet oder Bildschirm verlassen
        if (!g) { busy = false; return; }
        sr = g.sr;
        const st = CHORD_STEPS[step];
        const all = check.push(checkChord(g.buf, g.sr, st.want, { offsetCents: p.calib.offset || 0 }));
        count++;
        const ms = Math.round(performance.now() - start);
        // auf langsamen Geräten mindestens so viele Prüfungen, wie ein Ton gehalten werden muss
        if (!all && (ms < CHORD_CHECK.until || count < CHORD_CHECK.hold)) { timer = setTimeout(look, CHORD_CHECK.every); return; }
        busy = false;
        judge(st, check.result(), { ms, count });
      };
      timer = setTimeout(look, CHORD_CHECK.first);
    };
    function judge(st, res, { ms, count }) {
      // keiner der Töne zu hören (Geräusch, Klopfen): kein Versuch
      if (res.every((r) => r.ratio < 1.2)) { heard.replaceChildren(h('span', { class: 'muted small', text: 'Das war kein Ton von den beiden. Nochmal!' })); return; }
      const ok = stepCorrect(st, res);
      tries.push({ step: i, play: st.play, want: st.want, ok, ratio: res.map((r) => +r.ratio.toFixed(2)), ms, count });
      n++;
      heard.replaceChildren(...res.map((r) => h('span', { class: 'cp-note ' + (r.present ? 'on' : 'off'), text: `${label(r.midi)} ${r.present ? '✓' : '✗'}` })),
        h('span', { class: 'muted small', text: ok ? ' – richtig erkannt' : ` – Versuch ${n} von ${MAX}` }));
      if (ok || n >= MAX) {
        if (ok) audio.sfx.collect?.();
        busy = true; // sonst zählt ein Anschlag in der Pause noch zum alten Schritt und überspringt den nächsten
        timer = setTimeout(() => { busy = false; next(); }, ok ? 900 : 1400);
      }
    }
    function finish() {
      mic.onFrame = null;
      mic.stop();
      kb.setTarget(null);
      kb.mark([], 'target');
      const steps = CHORD_STEPS.map((st, k) => ({ st, t: tries.filter((x) => x.step === k) }));
      const good = steps.filter((s) => s.t.some((x) => x.ok)).length;
      const first = steps.filter((s) => s.t[0]?.ok).length;
      coach.say(good === CHORD_STEPS.length ? 'Fertig! Ich habe alles richtig gehört.' : `Fertig! ${good} von ${CHORD_STEPS.length} Schritten habe ich richtig gehört.`, 'jubel');
      kbHost.remove();
      out.parentElement.querySelector('.pc-row')?.remove();
      const text = JSON.stringify({ probe: 'zwei-toene', v: 2, sr, offset: p.calib.offset || 0, tries }, null, 0);
      const ta = h('textarea', { class: 'backup-text', readOnly: true, value: text });
      const note = h('p', { class: 'backup-note', role: 'status' });
      out.replaceChildren(
        h('p', {}, h('b', { text: `Beim ersten Versuch richtig: ${first} von ${CHORD_STEPS.length}` }), `, mit bis zu ${MAX} Versuchen: ${good}.`),
        h('ul', { class: 'cp-list' }, ...steps.map(({ st, t }) => h('li', { class: t.some((x) => x.ok) ? 'ok' : 'no' },
          h('b', { text: st.text }), ' ', h('span', { class: 'muted small', text: t.length ? t.map((x) => (x.ok ? '✓' : '✗') + ' ' + x.ratio.join('/')).join(', ') : 'übersprungen' })))),
        h('p', { class: 'muted small', text: 'Zahlen: wie deutlich jeder Ton zu hören war (ab 2 zählt er). Den Text bitte kopieren und schicken, damit die Erkennung für beide Hände eingestellt werden kann. Er enthält nur diese Messwerte.' }),
        ta, note,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', text: 'Ergebnis kopieren', onClick: () => {
            ta.select();
            const fail = () => { note.textContent = 'Automatisch kopieren ging nicht. Der Text ist markiert: lange drücken und „Kopieren“ wählen.'; };
            if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => { note.textContent = 'Kopiert!'; }, fail); else fail();
          } }),
          h('button', { class: 'btn', text: 'Nochmal', onClick: () => showChordProbe() })));
    }
    show();
    mic.start(0).then((err) => { if (err) coach.say(err, 'staunt'); });
    cleanup = () => { mic.onFrame = null; mic.stop(); };
  }

  // ---- Start ---------------------------------------------------------------------
  audio.enabled = p.settings.sound;
  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  stack.length = 0;
  if (!p.birdName) {
    stack.push([showWelcome, []]);
    history.replaceState({ d: 1 }, '');
    showWelcome();
  } else {
    stack.push([showMap, []]);
    history.replaceState({ d: 1 }, '');
    showMap();
  }
  return { showMap, showIsland, showTask, get progress() { return p; } };
}
