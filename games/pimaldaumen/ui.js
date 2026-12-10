// Pi mal Daumen: Bildschirme rund um das Spiel (Start, Anleitung, Beitreten, Lobby, Menü) und die Verbindung zu Host/Gast.
// Bildschirme (A.screen): start, help, join, room. Das Spiel selbst zeichnet play-view.js.
import { h } from '../../engine/ui/dom.js';
import { createNet, createWebSocketTransport, ROOM_SERVER, makeCode, makeClientId, cleanCode, CODE_RE } from '../../engine/party/net.js';
import { createClient, createLocalSession } from '../../engine/party/client.js';
import { qrSvg } from '../../engine/party/qr.js';
import { topbar, field, switchRow, section, sheet, segmented } from '../../engine/party/widgets.js';
import { confetti } from '../../engine/party/confetti.js';
import { createHostSession, MAX_NAME, GAME_ID } from './host.js';
import { MIN_PLAYERS } from './logic.js';
import { createPlayView } from './play-view.js';
import { helpContent } from './help.js';
import { ss } from './store.js';

const RESUME_MAX_AGE = 3 * 3600 * 1000;
const STATUS_TEXT = { ok: 'Online', connecting: 'Verbinde …', 'waiting-host': 'Warte auf Gastgeber …', reconnecting: 'Verbinde neu …', offline: 'Offline', full: 'Der Raum ist voll' };
const JOIN_ERRORS = {
  'not-found': ['Raum nicht gefunden', 'Prüfe den Code. Der Gastgeber muss den Raum zuerst geöffnet haben.'],
  'no-host': ['Gastgeber nicht erreichbar', 'Der Raum existiert, aber das Handy des Gastgebers ist gerade nicht verbunden. Es muss das Spiel offen lassen.'],
  full: ['Der Raum ist voll', 'Es können höchstens 20 Geräte mitspielen.'],
  offline: ['Keine Verbindung', 'Du bist offline oder der Server ist nicht erreichbar.'],
  'wrong-game': ['Anderes Spiel', 'Dieser Raum gehört zu einem anderen Spiel (z. B. Psst!). Öffne den Link oder QR-Code des Gastgebers direkt.'],
};
const REJECTED = {
  full: ['Der Raum ist voll', 'Es können höchstens 20 Geräte mitspielen.'],
  name: ['Name fehlt', 'Bitte gib einen Namen ein.'],
  kicked: ['Du wurdest entfernt', 'Der Gastgeber hat dich aus dem Raum genommen.'],
  closed: ['Der Raum ist geschlossen', 'Der Gastgeber hat das Spiel beendet.'],
  'wrong-game': JOIN_ERRORS['wrong-game'],
};
const FORM_OPTS = [{ value: 'coop', label: 'Gemeinsam' }, { value: 'ffa', label: 'Jeder gegen jeden' }];
const SURF_OPTS = [{ value: 'linie', label: 'Linie' }, { value: 'feld', label: 'Feld' }, { value: 'mix', label: 'Gemischt' }];
const ROUND_OPTS = [{ value: 0, label: 'Auto' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }];
const TEMPO_OPTS = [{ value: 'entspannt', label: 'Entspannt' }, { value: 'normal', label: 'Normal' }, { value: 'zuegig', label: 'Zügig' }];
const label = (opts, v) => (opts.find((o) => o.value === v) || {}).label || '';

const randomKey = () => {
  const a = new Uint8Array(16);
  (globalThis.crypto || { getRandomValues: (x) => x.fill(7) }).getRandomValues(a);
  return [...a].map((b) => b.toString(36).padStart(2, '0')).join('');
};
export function roomUrl(code, loc = globalThis.location) {
  const u = new URL(loc.href);
  u.search = '';
  u.hash = '';
  u.pathname = u.pathname.replace(/[^/]*$/, '');
  return `${u.origin}${u.pathname}?raum=${code}`;
}

export function mountApp({ root, store, feedback, wake }) {
  const A = { screen: 'start', back: 'start', prefs: store.prefs(), settings: store.settings() };
  const M = { role: null, code: null, net: null, client: null, host: null, session: null, join: null, tick: null, sig: '' };
  let current = null;

  /* ---------- kleine Helfer ---------- */

  const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  const dot = h('span', { class: 'mp-conn', hidden: true, role: 'status' }, h('i'), h('span', { class: 'mp-conn-text' }));
  const canvas = h('canvas', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(toasts, dot, canvas);
  function toast(text, { kind = 'info', ms = 3200 } = {}) {
    const t = h('div', { class: 'toast ' + kind, text });
    toasts.append(t);
    setTimeout(() => t.remove(), ms);
  }
  function confirm(text, ok, fn) {
    sheet({ title: 'Sicher?', body: h('p', { text }), actions: [{ label: ok, kind: 'primary', onClick: fn }, { label: 'Abbrechen', kind: 'ghost' }] });
  }
  let stopConfetti = null;
  const fb = feedback;

  /* ---------- Rendern ---------- */

  const screens = { start, help, join: joinScreen, room };
  function render() {
    const scroller = current && current.querySelector('.scroll');
    const keep = scroller ? scroller.scrollTop : 0;
    const el = screens[A.screen]();
    if (el !== current) {
      const same = current && current.dataset.screen === el.dataset.screen;
      root.replaceChildren(el);
      current = el;
      const sc = el.querySelector('.scroll');
      if (same && sc) sc.scrollTop = keep;
    }
    updateChrome();
  }
  function go(screen) {
    A.screen = screen;
    render();
    if (screen !== 'room' || !M.session || !M.session.view || M.session.view.kind !== 'game') window.scrollTo(0, 0);
  }

  const viewSig = (v) => (v ? JSON.stringify({ ...v, now: 0, timer: v.timer ? v.timer.endsAt : null }) : '');
  function signature() {
    if (M.role === 'host') return 'H' + viewSig(M.host.viewFor(M.host.id)) + M.host.S.order.map((id) => (M.host.S.players[id].connected ? 1 : 0)).join('');
    return (M.client ? M.client.st.stage + (M.client.st.reason || '') : '') + viewSig(M.client && M.client.view);
  }
  function refresh() {
    updateChrome();
    if (A.screen !== 'room' || !M.role) return;
    const sig = signature();
    if (sig === M.sig) return;
    M.sig = sig;
    render();
  }

  function connection() {
    if (M.session) return M.session.connection();
    if (M.net) return M.net.status === 'online' ? 'ok' : M.net.status === 'offline' ? 'offline' : M.net.status === 'full' ? 'full' : M.net.status === 'connecting' ? 'connecting' : 'reconnecting';
    return 'ok';
  }
  function updateChrome() {
    const active = !!(M.role && (A.screen === 'room' || A.screen === 'join'));
    const c = connection();
    dot.hidden = !active || c === 'ok';
    dot.className = 'mp-conn ' + (c === 'ok' ? 'good' : c === 'offline' || c === 'full' ? 'bad' : 'warn');
    dot.lastChild.textContent = STATUS_TEXT[c] + (c === 'offline' ? ' – ohne Internet geht es nicht' : '');
    const tv = !!(M.session && M.session.view && M.session.view.you && M.session.view.you.display);
    document.documentElement.classList.toggle('tv-mode', tv && active && A.screen === 'room');
  }

  /* ---------- Spielansicht ---------- */

  const recordMemo = new Map();
  const play = createPlayView({
    feedback: fb,
    confirm,
    openMenu: () => menu(),
    rematch: () => {
      try {
        M.host.rematch();
      } catch (e) {
        toast(e.message || 'Neustart fehlgeschlagen.', { kind: 'warn' });
      }
    },
    toLobby: () => M.host && M.host.backToLobby(),
    closeRoom: () => closeRoomConfirm(),
    leave: () => leaveRoom(),
    currentSession: () => M.session,
    record(surface, avg, zuege, players) {
      const key = `${M.code}|${surface}|${avg}|${zuege}`;
      if (!recordMemo.has(key)) {
        const isNew = store.saveRecord(surface, avg, zuege, players);
        const r = store.record(surface);
        recordMemo.set(key, r ? { ...r, isNew } : null);
      }
      return recordMemo.get(key);
    },
    celebrate() {
      if (stopConfetti) return;
      stopConfetti = confetti(canvas);
      setTimeout(() => {
        if (stopConfetti) stopConfetti();
        stopConfetti = null;
      }, 4000);
    },
    stopCelebrate() {
      if (stopConfetti) stopConfetti();
      stopConfetti = null;
    },
  });

  /* ---------- Sitzung ---------- */

  const server = () => {
    try {
      return globalThis.PSST_ROOM_URL || localStorage.getItem('psst:server') || ROOM_SERVER;
    } catch {
      return ROOM_SERVER;
    }
  };
  const transport = () => createWebSocketTransport({ base: server() });
  const clientId = () => {
    let id = ss.get('cid');
    if (!id) {
      id = makeClientId();
      ss.set('cid', id);
    }
    return id;
  };

  function teardown() {
    if (M.tick) clearInterval(M.tick);
    if (M.host) M.host.stop();
    if (M.client) M.client.stop();
    if (M.net) M.net.close();
    play.stop();
    Object.assign(M, { role: null, code: null, net: null, client: null, host: null, session: null, join: null, tick: null, sig: '' });
    ss.del('guest');
    updateChrome();
    wake.off();
  }
  function exit() {
    teardown();
    history.replaceState(null, '', location.pathname);
    go('start');
  }

  function startHost({ code, hostKey, hostId, snapshot = null, name, tries = 0 }) {
    const net = createNet({ transport: transport(), code, clientId: hostId, isHost: true, expectTraffic: () => !!(M.host && Object.values(M.host.S.players).some((p) => !p.isHost && p.connected)) });
    const host = createHostSession({
      net, code, hostKey, hostId,
      settings: { ...A.settings },
      avoid: () => store.played(),
      storage: {
        save: (s) => {
          store.saveMpHost(s);
          if (s.state && s.state.used) store.addPlayed(s.state.used);
        },
        clear: () => store.clearMpHost(),
      },
      onUpdate: refresh,
      onTaken: () => {
        if (tries > 6) return exit();
        teardown();
        startHost({ code: makeCode(), hostKey: randomKey(), hostId: makeClientId(), name, tries: tries + 1 });
        go('room');
      },
    });
    Object.assign(M, { role: 'host', code, net, host, session: createLocalSession(host) });
    if (!snapshot) host.addSelf(name);
    else host.restore(snapshot);
    M.tick = setInterval(() => host.tick(), 100);
    net.on('status', refresh);
    net.connect();
  }
  function createRoom(name) {
    store.saveName(name);
    teardown();
    startHost({ code: makeCode(), hostKey: randomKey(), hostId: makeClientId(), name });
    go('room');
  }
  function resume() {
    const snap = store.mpHost();
    if (!snap || snap.game !== GAME_ID || !snap.code || Date.now() - snap.savedAt > RESUME_MAX_AGE) {
      store.clearMpHost();
      return false;
    }
    teardown();
    try {
      startHost({ code: snap.code, hostKey: snap.hostKey, hostId: snap.hostId, snapshot: snap });
      go('room');
      return true;
    } catch (e) {
      teardown();
      store.clearMpHost();
      toast('Der Raum konnte nicht fortgesetzt werden: ' + (e.message || e), { kind: 'warn' });
      go('start');
      return false;
    }
  }
  function closeRoomConfirm() {
    confirm('Den Raum für alle schließen? Das Spiel ist dann vorbei.', 'Raum schließen', () => {
      if (M.host) M.host.endRoom();
      setTimeout(exit, 60);
    });
  }
  function leaveRoom() {
    if (M.role === 'guest' && M.client) M.client.leave();
    exit();
  }

  function openJoin(code, { kind = 'player', auto = null } = {}) {
    teardown();
    const net = createNet({ transport: transport(), code, clientId: clientId() });
    const client = createClient({ net });
    Object.assign(M, { role: 'guest', code, net, client, join: { stage: 'connecting', info: null, error: null, kind, auto } });
    net.on('status', refresh);
    net.on('message', (m) => {
      if (m.t === 'pos' && m.from === net.hostId) play.pos(m);
    });
    client.onUpdate(refresh);
    net.connect();
    go('join');
    client.probe().then(
      (info) => {
        if (M.client !== client) return;
        if (info.game !== GAME_ID) {
          M.join.stage = 'error';
          M.join.error = 'wrong-game';
        } else {
          M.join.stage = 'info';
          M.join.info = info;
          if (kind === 'display') return doJoin({ kind: 'display' });
          if (auto && auto.name && (!info.running || info.rejoin.some((n) => n.toLowerCase() === auto.name.toLowerCase()))) return doJoin({ name: auto.name, kind: 'player' });
        }
        if (A.screen === 'join') render();
      },
      (e) => {
        if (M.client !== client) return;
        M.join.stage = 'error';
        M.join.error = e.code || 'offline';
        if (A.screen === 'join') render();
      },
    );
  }
  function doJoin(args) {
    if (args.kind !== 'display') {
      store.saveName(args.name);
      ss.set('guest', JSON.stringify({ code: M.code, name: args.name, kind: 'player' }));
    } else ss.set('guest', JSON.stringify({ code: M.code, kind: 'display' }));
    M.session = M.client;
    M.client.join({ ...args, game: GAME_ID });
    go('room');
  }

  async function shareLink(code) {
    const url = roomUrl(code);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Pi mal Daumen', text: `Komm in meinen Raum ${code} bei Pi mal Daumen`, url });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      /* weiter */
    }
    toast(ok ? 'Link kopiert.' : url, { kind: ok ? 'good' : 'info', ms: ok ? 3000 : 8000 });
  }

  /* ---------- Bildschirme ---------- */

  const page = (screen, cls, ...children) => {
    const el = h('main', { class: 'view page ' + cls }, ...children);
    el.dataset.screen = screen;
    return el;
  };

  function logo() {
    return h('div', { class: 'logo', 'aria-hidden': 'true', innerHTML: `<svg viewBox="0 0 120 60" width="120" height="60"><rect x="4" y="30" width="112" height="14" rx="7" fill="url(#lg)"/><defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#4f7cff"/><stop offset="1" stop-color="#ff7a45"/></linearGradient></defs>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<line x1="${10 + i * 10}" y1="46" x2="${10 + i * 10}" y2="${i % 5 ? 50 : 54}" stroke="#1d1b2f" stroke-width="1.6"/>`).join('')}<path d="M74 8 l0 22" stroke="#1d1b2f" stroke-width="3"/><circle cx="74" cy="12" r="10" fill="#f4b400" stroke="#1d1b2f" stroke-width="3"/><text x="74" y="16.5" text-anchor="middle" font-size="12" font-weight="800" fill="#1d1b2f">π</text></svg>` });
  }

  function start() {
    const nameIn = h('input', { class: 'input', type: 'text', maxLength: MAX_NAME, value: store.name(), placeholder: 'Dein Name', 'aria-label': 'Dein Name', autocomplete: 'off', enterKeyHint: 'done' });
    const codeIn = h('input', { class: 'input code-in', type: 'text', maxLength: 8, placeholder: 'CODE', 'aria-label': 'Raumcode', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
    codeIn.addEventListener('input', () => (codeIn.value = cleanCode(codeIn.value)));
    const needName = () => {
      const n = nameIn.value.trim();
      if (!n) {
        toast('Wie heißt du?', { kind: 'warn' });
        nameIn.focus();
        return null;
      }
      return n;
    };
    const code = () => {
      const c = cleanCode(codeIn.value);
      if (!CODE_RE.test(c)) {
        toast('Der Raumcode hat 5 Zeichen.', { kind: 'warn' });
        codeIn.focus();
        return null;
      }
      return c;
    };
    const p = A.prefs;
    const setPref = (k, v) => {
      A.prefs = { ...A.prefs, [k]: v };
      store.savePrefs(A.prefs);
      render();
    };
    const firstTime = !store.seenHelp();
    return page('start', 'start',
      h('div', { class: 'scroll' },
        h('header', { class: 'hero' }, logo(), h('h1', { text: 'Pi mal Daumen' }), h('p', { text: 'Das Schätzspiel für die Runde. Einer kennt das Ziel, alle anderen schätzen.' })),
        h('button', { class: 'btn btn-help' + (firstTime ? ' attention' : ''), type: 'button', onClick: () => openHelp('start') }, h('b', { text: 'So geht’s' }), h('small', { text: firstTime ? 'Neu hier? Erst lesen, dauert 2 Minuten.' : 'Anleitung und Regeln' })),
        section('Dein Name', nameIn),
        section('Neuen Raum erstellen',
          h('p', { class: 'hint', text: 'Dein Handy rechnet das Spiel, du spielst ganz normal mit. Die anderen scannen einen QR-Code. Jeder braucht sein eigenes Handy und Internet.' }),
          h('button', { class: 'btn btn-primary btn-xl', type: 'button', text: 'Raum erstellen', onClick: () => { const n = needName(); if (n) { fb.unlock(); createRoom(n); } } })),
        section('Einem Raum beitreten',
          h('p', { class: 'hint', text: 'Meist reicht es, den QR-Code des Gastgebers mit der Kamera zu scannen.' }),
          codeIn,
          h('button', { class: 'btn btn-xl', type: 'button', text: 'Beitreten', onClick: () => { const n = needName(); const c = n && code(); if (c) { fb.unlock(); store.saveName(n); openJoin(c, { auto: { name: n } }); } } }),
          h('button', { class: 'link', type: 'button', text: 'Als Anzeige beitreten (Fernseher, Tablet)', onClick: () => { const c = code(); if (c) openJoin(c, { kind: 'display' }); } })),
        section('Einstellungen',
          switchRow('Töne', 'Signale beim Phasenwechsel und in den letzten Sekunden.', p.sound, (v) => setPref('sound', v)),
          switchRow('Vibration', 'Wenn du dran bist.', p.vibrate, (v) => setPref('vibrate', v))),
        h('p', { class: 'note center' }, h('a', { href: '../../', text: '‹ Zur Spielesammlung' })),
      ));
  }

  function openHelp(back) {
    A.back = back;
    store.markHelp();
    go('help');
  }
  function help() {
    return page('help', 'help-page', topbar('So geht’s', () => go(A.back)), h('div', { class: 'scroll' }, helpContent(),
      h('button', { class: 'btn btn-primary btn-xl', type: 'button', text: A.back === 'room' ? 'Zurück zum Spiel' : 'Alles klar!', onClick: () => go(A.back) })));
  }

  function errorCard([title, text], actions) {
    return h('div', { class: 'error-card', role: 'alert' }, h('h2', { text: title }), h('p', { text }), h('div', { class: 'stack' }, actions));
  }

  function joinScreen() {
    const J = M.join;
    const back = () => exit();
    if (!J || J.stage === 'connecting') return page('join', 'join', topbar('Beitreten', back), h('div', { class: 'scroll' }, h('div', { class: 'wait big', role: 'status' }, h('span', { class: 'spinner' }), `Verbinde mit Raum ${M.code} …`)));
    if (J.stage === 'error') {
      return page('join', 'join', topbar('Beitreten', back), h('div', { class: 'scroll' }, errorCard(JOIN_ERRORS[J.error] || JOIN_ERRORS.offline, [
        h('button', { class: 'btn btn-primary btn-xl', type: 'button', text: 'Erneut versuchen', onClick: () => openJoin(M.code, { kind: J.kind, auto: J.auto }) }),
        h('button', { class: 'btn btn-xl', type: 'button', text: 'Zurück', onClick: back })])));
    }
    const info = J.info;
    if (info.full) return page('join', 'join', topbar(`Raum ${M.code}`, back), h('div', { class: 'scroll' }, errorCard(JOIN_ERRORS.full, [h('button', { class: 'btn btn-xl', type: 'button', text: 'Zurück', onClick: back })])));
    const nameIn = h('input', { class: 'input', type: 'text', maxLength: MAX_NAME, value: store.name(), placeholder: 'Dein Name', 'aria-label': 'Dein Name', autocomplete: 'off', enterKeyHint: 'done' });
    const joinNew = () => {
      const n = nameIn.value.trim();
      if (!n) {
        toast('Wie heißt du?', { kind: 'warn' });
        nameIn.focus();
        return;
      }
      fb.unlock();
      doJoin({ name: n, kind: 'player' });
    };
    const tvBtn = h('button', { class: 'link', type: 'button', text: 'Als Anzeige beitreten (Fernseher, Tablet)', onClick: () => doJoin({ kind: 'display' }) });
    return page('join', 'join',
      topbar(`Raum ${M.code}`, back),
      h('div', { class: 'scroll' },
        h('p', { class: 'hint', text: info.hostName ? `${info.hostName} hat dich zu Pi mal Daumen eingeladen.` : 'Du wurdest zu Pi mal Daumen eingeladen.' }),
        info.running && info.rejoin.length ? section('Das Spiel läuft schon', h('p', { class: 'hint', text: 'Warst du schon dabei? Tippe auf deinen Namen:' }),
          h('div', { class: 'stack' }, info.rejoin.map((n) => h('button', { class: 'btn btn-xl', type: 'button', text: n, onClick: () => doJoin({ name: n, kind: 'player' }) })))) : null,
        section(info.running ? 'Neu dazukommen' : 'Dein Name', nameIn,
          info.running ? h('p', { class: 'hint', text: 'Du rätst sofort mit und gibst ab der nächsten Runde Hinweise.' }) : null,
          h('button', { class: 'btn btn-primary btn-xl', type: 'button', text: 'Mitspielen', onClick: joinNew })),
        h('button', { class: 'btn btn-help', type: 'button', onClick: () => openHelp('join') }, h('b', { text: 'So geht’s' }), h('small', { text: 'Anleitung lesen' })),
        tvBtn));
  }

  function settingsPanel(s, L) {
    const set = (k, v) => {
      A.settings = { ...A.settings, [k]: v };
      store.saveSettings(A.settings);
      L.setSettings({ [k]: v });
    };
    return section('Spiel',
      field('Spielform', s.form === 'ffa' ? 'Jede Person sammelt eigene Punkte. Nachjustieren nach der Punktwolke, +1 für Standhafte.' : 'Ihr spielt zusammen. Es zählt der gemeinsame Tipp nach der Diskussion.',
        segmented(FORM_OPTS, s.form, (v) => set('form', v), { label: 'Spielform' })),
      field('Spielfläche', s.surface === 'feld' ? 'Zwei Skalen über Kreuz. Schwerer!' : s.surface === 'mix' ? 'Jeder dritte Zug ist ein Feld.' : 'Eine Skala zwischen zwei Polen.',
        segmented(SURF_OPTS, s.surface, (v) => set('surface', v), { label: 'Spielfläche' })),
      field('Runden', 'In jeder Runde gibt jede Person einmal den Hinweis. Auto: 2 Runden, ab 7 Leuten 1.',
        segmented(ROUND_OPTS, s.rounds, (v) => set('rounds', v), { label: 'Runden' })),
      field('Tempo', 'Wie viel Zeit die Uhren lassen.', segmented(TEMPO_OPTS, s.tempo, (v) => set('tempo', v), { label: 'Tempo' })),
      switchRow('Hinweis eintippen', 'Der Hinweis kann zusätzlich eingetippt werden (für Anzeige und Rückblick).', s.typeHint, (v) => set('typeHint', v)),
      switchRow('Party-Paare', 'Zusätzliche Paare für Erwachsene (z. B. „peinlich beim ersten Date ↔ perfekt fürs erste Date“).', s.party, (v) => set('party', v)),
      switchRow('Über uns', 'Paare über eure Runde selbst (z. B. „würde ich nie tun ↔ habe ich diese Woche getan“). Am besten unter Freunden.', s.uns, (v) => set('uns', v)));
  }

  function hostLobby() {
    const host = M.host;
    const S = host.S;
    const L = host.lobby;
    const chk = host.check();
    const players = S.order.map((id) => S.players[id]).filter((p) => p.kind === 'player');
    const displays = S.order.filter((id) => S.players[id].kind === 'display').length;
    const row = (p, i) => h('li', { class: p.connected ? '' : 'off' },
      h('span', { class: 'ord', text: String(i + 1) }),
      h('i', { class: 'mp-dot' + (p.connected ? ' on' : '') }),
      h('span', { class: 'nm', text: p.name + (p.isHost ? ' (du)' : '') }),
      h('button', { class: 'icon-btn small', type: 'button', 'aria-label': `${p.name} nach oben`, text: '▲', disabled: i === 0, onClick: () => L.move(p.id, -1) }),
      h('button', { class: 'icon-btn small', type: 'button', 'aria-label': `${p.name} nach unten`, text: '▼', disabled: i === players.length - 1, onClick: () => L.move(p.id, 1) }),
      p.isHost ? h('span', { class: 'icon-btn small ghost' }) : h('button', { class: 'icon-btn small', type: 'button', 'aria-label': `${p.name} entfernen`, text: '×', onClick: () => confirm(`${p.name} aus dem Raum entfernen?`, 'Entfernen', () => L.kick(p.id)) }));
    return page('room', 'lobby',
      topbar('Lobby', () => closeRoomConfirm(), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Anleitung', text: '?', onClick: () => openHelp('room') })),
      h('div', { class: 'scroll' },
        h('section', { class: 'panel invite' },
          h('h2', { text: 'Mitspieler einladen' }),
          h('div', { class: 'qr-box', innerHTML: qrSvg(roomUrl(M.code), { label: 'QR-Code zum Beitreten' }) }),
          h('p', { class: 'hint center', text: 'Mit der Handy-Kamera scannen oder den Code eingeben:' }),
          h('div', { class: 'room-code', 'aria-label': 'Raumcode ' + M.code.split('').join(' '), text: M.code }),
          h('div', { class: 'row2' },
            h('button', { class: 'btn', type: 'button', text: 'Link teilen', onClick: () => shareLink(M.code) }),
            h('button', { class: 'btn', type: 'button', text: 'Code kopieren', onClick: async () => { try { await navigator.clipboard.writeText(M.code); toast('Code kopiert.', { kind: 'good' }); } catch { toast(M.code); } } })),
          displays ? h('p', { class: 'hint center', text: `${displays} ${displays === 1 ? 'Anzeige' : 'Anzeigen'} verbunden.` }) : h('p', { class: 'hint center', text: 'Fernseher: Link im Browser öffnen und „Als Anzeige“ wählen.' })),
        section(`Spieler · ${players.length}`,
          h('ol', { class: 'player-list' }, players.map(row)),
          h('p', { class: 'hint', text: 'Die Reihenfolge ist die Reihenfolge, in der ihr den Hinweis gebt. Setzt euch am besten auch so hin.' })),
        settingsPanel(S.settings, L),
        h('p', { class: 'note', text: 'Tipp: Bildschirm anlassen. Ein gesperrtes Handy verliert die Verbindung und kommt beim Entsperren zurück.' })),
      h('footer', { class: 'actionbar' },
        chk.errors.length ? h('small', { class: 'mp-note err', role: 'alert', text: chk.errors[0] }) : null,
        h('button', { class: 'btn btn-primary btn-xl', type: 'button', text: 'Spiel starten', disabled: !chk.ok, onClick: () => {
          fb.unlock();
          try {
            host.startGame();
          } catch (e) {
            toast(e.message || 'Start fehlgeschlagen.', { kind: 'warn' });
          }
        } })));
  }

  function settingsSummary(s) {
    return [label(FORM_OPTS, s.form), label(SURF_OPTS, s.surface), s.rounds ? `${s.rounds} ${s.rounds === 1 ? 'Runde' : 'Runden'}` : 'Runden: Auto', `Tempo ${label(TEMPO_OPTS, s.tempo)}`, s.party ? 'Party-Paare' : null, s.uns ? 'Über uns' : null].filter(Boolean).join(' · ');
  }

  function guestLobby(v) {
    if (v.you.display) {
      return page('room', 'tv tv-lobby',
        h('section', { class: 'tv-main' }, logo(), h('h1', { text: 'Pi mal Daumen' }), h('p', { class: 'tv-small', text: 'Raum' }), h('div', { class: 'room-code tv-code', text: v.code }),
          h('div', { class: 'qr-box tv-qr', innerHTML: qrSvg(roomUrl(v.code), { label: 'QR-Code zum Beitreten' }) }),
          h('p', { class: 'tv-small', text: `Warte auf den Start durch ${v.hostName || 'den Gastgeber'} …` })),
        h('aside', { class: 'tv-side' }, h('h2', { text: `Spieler · ${v.players.length}` }), h('ol', { class: 'tv-players' }, v.players.map((p) => h('li', { text: p.name }))), h('p', { class: 'tv-small', text: settingsSummary(v.settings) })));
    }
    return page('room', 'lobby',
      topbar('Lobby', () => leaveRoom(), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Anleitung', text: '?', onClick: () => openHelp('room') })),
      h('div', { class: 'scroll' },
        h('section', { class: 'panel' }, h('h2', { text: `Raum ${v.code}` }), h('p', { class: 'hint', text: `Du bist ${v.you.name}. ${v.hostName ? v.hostName + ' ist Gastgeber.' : ''}` }), h('p', { class: 'hint', text: settingsSummary(v.settings) })),
        section(`Spieler · ${v.players.length}`, h('ol', { class: 'player-list' }, v.players.map((p, i) => h('li', { class: p.connected ? '' : 'off' }, h('span', { class: 'ord', text: String(i + 1) }), h('i', { class: 'mp-dot' + (p.connected ? ' on' : '') }), h('span', { class: 'nm', text: p.name + (p.me ? ' (du)' : '') }))))),
        v.players.length < MIN_PLAYERS ? h('p', { class: 'hint center', text: `Es braucht mindestens ${MIN_PLAYERS} Spieler.` }) : null,
        h('div', { class: 'wait', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Warte auf den Start durch den Gastgeber …'),
        h('button', { class: 'btn btn-help', type: 'button', onClick: () => openHelp('room') }, h('b', { text: 'So geht’s' }), h('small', { text: 'Anleitung lesen, bis es losgeht' }))));
  }

  function room() {
    if (!M.role) return page('room', '', h('div', { class: 'scroll' }, h('p', { class: 'note', text: 'Kein Raum aktiv.' }), h('button', { class: 'btn', type: 'button', text: 'Zurück', onClick: () => go('start') })));
    const session = M.session;
    const st = M.client && M.client.st;
    if (M.role === 'guest' && st && (st.stage === 'rejected' || st.stage === 'closed')) {
      play.stop();
      const card = st.stage === 'closed' ? REJECTED.closed : REJECTED[st.reason] || ['Beitritt nicht möglich', String(st.reason || '')];
      return page('room', '', topbar('Raum', () => exit()), h('div', { class: 'scroll' }, errorCard(card, [h('button', { class: 'btn btn-xl', type: 'button', text: 'Zum Start', onClick: () => exit() })])));
    }
    const v = session && session.view;
    if (!v) return page('room', '', topbar('Raum', () => leaveRoom()), h('div', { class: 'scroll' }, h('div', { class: 'wait big', role: 'status' }, h('span', { class: 'spinner' }), M.role === 'host' ? 'Raum wird vorbereitet …' : 'Trete bei …')));
    if (v.kind === 'closed') return page('room', '', h('div', { class: 'scroll' }, errorCard(REJECTED.closed, [h('button', { class: 'btn btn-xl', type: 'button', text: 'Zum Start', onClick: () => exit() })])));
    wake.on();
    if (v.kind === 'lobby') {
      play.stop();
      return M.role === 'host' ? hostLobby() : guestLobby(v);
    }
    const el = play.render(session);
    el.dataset.screen = 'room';
    return el;
  }

  /* ---------- Menü im Spiel ---------- */

  function menu() {
    const host = M.host;
    const items = [];
    let body;
    if (host) {
      const S = host.S;
      const rows = S.order.map((id) => S.players[id]).map((p) => h('li', { class: p.connected ? '' : 'off' }, h('i', { class: 'mp-dot' + (p.connected ? ' on' : '') }),
        h('span', { text: p.kind === 'display' ? 'Anzeige' : p.name + (p.isHost ? ' (du)' : '') }), h('small', { text: p.connected ? 'online' : 'offline' })));
      body = h('div', { class: 'stack' },
        h('div', { class: 'qr-box small', innerHTML: qrSvg(roomUrl(M.code), { label: 'QR-Code' }) }),
        h('div', { class: 'room-code small', text: M.code }),
        h('button', { class: 'btn', type: 'button', text: 'Link teilen', onClick: () => shareLink(M.code) }),
        h('ul', { class: 'devices' }, rows));
      items.push({ label: 'So geht’s', onClick: () => openHelp('room') });
      if (S.game && !S.game.over) items.push({ label: 'Spiel beenden', kind: 'danger', onClick: () => confirm('Das Spiel jetzt beenden? Ihr seht dann das Ergebnis.', 'Beenden', () => host.intent('end')) });
      items.push({ label: 'Raum schließen', kind: 'danger', onClick: () => closeRoomConfirm() });
    } else {
      body = h('p', { class: 'hint', text: `Raum ${M.code}. Wenn du die Verbindung verlierst, öffne den Link wieder und tippe auf deinen Namen.` });
      items.push({ label: 'So geht’s', onClick: () => openHelp('room') });
      items.push({ label: 'Raum verlassen', kind: 'danger', onClick: () => confirm('Den Raum verlassen?', 'Verlassen', () => leaveRoom()) });
    }
    items.push({ label: 'Schließen', kind: 'ghost' });
    sheet({ title: 'Menü', body, actions: items });
  }

  /* ---------- Start ---------- */

  function boot() {
    const params = new URLSearchParams(location.search);
    const code = cleanCode(params.get('raum') || '');
    let guest = null;
    try {
      guest = JSON.parse(ss.get('guest') || 'null');
    } catch {
      guest = null;
    }
    if (CODE_RE.test(code)) {
      const auto = guest && guest.code === code ? guest : null;
      if (auto && auto.kind === 'display') openJoin(code, { kind: 'display' });
      else openJoin(code, { auto });
      return;
    }
    if (guest && CODE_RE.test(guest.code)) {
      openJoin(guest.code, guest.kind === 'display' ? { kind: 'display' } : { auto: guest });
      return;
    }
    const snap = store.mpHost();
    if (snap && Date.now() - snap.savedAt < RESUME_MAX_AGE && resume()) return;
    render();
  }
  window.addEventListener('popstate', () => {
    if (A.screen === 'help') go(A.back);
  });
  boot();
  return { A, M, go, render, toast };
}
