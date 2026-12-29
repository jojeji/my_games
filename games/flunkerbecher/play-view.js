// Flunkerbecher: die Spielbildschirme. Zeigt die Ansicht (views.js), die das Gerät vom Host bekommt.
// Pro Runde wird der Bildschirm einmal gebaut und dann nur aktualisiert: sonst bräche das Schütteln oder ein gehaltener Becher ab.
//
// session = { view, act(t, extra), connection(), isHost } (engine/party/client.js)
import { h, txt, setCls, setHidden } from '../../engine/ui/dom.js';
import { TUNE } from './tune.js';
import { bidChance, bidOk, faces, heartBpm, isJokerBid, lowestBid, matches, minCount } from './logic.js';
import { cupSvg, die, faceName, setDie } from './dice.js';
import { createMotion, createShake, createTilt } from './sensor.js';
import { duration, whisperPattern } from './feel.js';

const wuerfel = (n) => `${n} Würfel`;

export function createPlayView(ctx) {
  const fb = ctx.feel;
  let cur = null; // { key, el, update(v), destroy() }
  let sample = null; // Empfänger der Sensordaten im aktuellen Bildschirm
  const motion = createMotion((x, y, z, t) => sample && sample(x, y, z, t), () => cur && cur.motion && cur.motion());

  const groupOf = (v) => (v.phase === 'wuerfeln' || v.phase === 'bieten' ? 'runde' : v.phase);
  const keyOf = (v) => [groupOf(v), v.phase === 'ende' ? 0 : v.round, v.role].join('|');

  /* ---------- Bausteine ---------- */

  function header() {
    const info = h('div', { class: 'hdr-info' });
    const el = h('header', { class: 'play-hdr' }, info, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Menü', text: '⋯', onClick: () => ctx.openMenu() }));
    return { el, update: (v) => txt(info, v.phase === 'ende' ? 'Spielende' : `Runde ${v.round} · ${wuerfel(v.total)} im Spiel`) };
  }

  function playerStrip() {
    const el = h('ul', { class: 'strip', 'aria-label': 'Spieler' });
    let sig = '';
    return {
      el,
      update(v) {
        const s = JSON.stringify([v.players, v.turn, v.phase]);
        if (s === sig) return;
        sig = s;
        el.replaceChildren(...v.players.map((p) => {
          const turn = v.turn === p.name;
          const mark = v.phase === 'wuerfeln' && p.dice ? (p.rolled ? '✓' : '…') : p.whispered ? '👂' : p.tipped ? '✓' : '';
          return h('li', { class: (turn ? 'turn ' : '') + (p.dice ? '' : p.ghost ? 'ghost ' : 'out ') + (p.connected ? '' : 'off'), style: { '--pc': p.color } },
            h('span', { class: 'nm', text: p.me ? 'Du' : p.name }),
            h('span', { class: 'mark', text: mark, title: mark === '👂' ? 'hat gelauscht' : p.tipped ? 'hat getippt' : '' }),
            h('span', { class: 'cnt', 'aria-label': p.dice ? wuerfel(p.dice) : p.ghost ? 'Geist' : 'ausgeschieden' }, p.dice ? Array.from({ length: p.dice }, () => h('i')) : p.ghost ? '👻' : 'raus'));
        }));
      },
    };
  }

  const bidLine = (b, joker) => h('div', { class: 'bid-big', 'aria-label': `${b.n} mal ${faceName(b.f, 1, joker)}` }, h('b', { text: String(b.n) }), h('span', { text: '×' }), die(b.f), isJokerBid(b.f, joker) ? h('span', { class: 'joker-tag', text: 'Joker' }) : null);

  /** Becher mit den eigenen Würfeln. Nachsehen: Finger auf den Becher oder Handy ankippen. */
  function cup() {
    const diceEl = h('div', { class: 'cup-dice' });
    const cupEl = h('div', { class: 'cup', innerHTML: cupSvg });
    const el = h('div', { class: 'cup-area', role: 'button', tabIndex: 0 }, diceEl, cupEl);
    const S = { held: false, tilted: false, hand: null, sig: '', onHold: null };
    const upd = () => {
      const open = !!S.hand && (S.held || S.tilted);
      setCls(el, 'open', open);
      el.setAttribute('aria-label', open ? 'Deine Würfel: ' + S.hand.join(', ') : S.hand ? 'Becher, halten zum Nachsehen' : 'Becher, halten zum Schütteln');
    };
    const hold = (on) => {
      if (S.held === on) return;
      S.held = on;
      if (S.onHold) S.onHold(on);
      upd();
    };
    el.addEventListener('pointerdown', (e) => {
      fb.unlock();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* egal */
      }
      hold(true);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) el.addEventListener(ev, () => hold(false));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('keydown', (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) hold(true);
    });
    el.addEventListener('keyup', (e) => (e.key === ' ' || e.key === 'Enter') && hold(false));
    return {
      el, S, upd,
      tilt(on) {
        S.tilted = on;
        upd();
      },
      jolt(k) {
        cupEl.style.transform = `translate(${(Math.random() - 0.5) * 34 * k}px, ${-8 - 26 * k}px) rotate(${(Math.random() - 0.5) * 26 * k}deg)`;
        clearTimeout(S.back);
        S.back = setTimeout(() => (cupEl.style.transform = ''), 90);
      },
      setHand(hand, curse) {
        const sig = JSON.stringify([hand, curse]);
        if (sig === S.sig) return;
        S.sig = sig;
        S.hand = hand;
        diceEl.replaceChildren(...(hand || []).map((d, i) => die(d, i === curse ? 'cursed' : '')),
          // steht nur unter dem Becher: außerhalb verriete der Hinweis der Nachbarin, wer den Fluch hat
          ...(curse === null ? [] : [h('small', { class: 'curse-tip', text: 'Lila = verflucht: springt beim Aufdecken um' })]));
        upd();
      },
    };
  }

  /* ---------- Würfeln und Bieten ---------- */

  function roundScreen(v0, session) {
    const spieler = v0.role === 'spieler';
    const geist = v0.role === 'geist';
    const hdr = header();
    const strip = playerStrip();
    const head = h('h2', { class: 'instr' });
    const sub = h('p', { class: 'sub' });
    const bidBox = h('div', { class: 'bid-box' });
    const heartEl = h('span', { class: 'heart', 'aria-hidden': 'true', text: '♥' });
    const C = spieler ? cup() : null;
    const askBtn = h('button', { class: 'btn', type: 'button', text: 'Schütteln und Ankippen erlauben', onClick: () => { fb.unlock(); motion.ask(); } });
    const secret = h('div', { class: 'secret' });
    const boo = h('div', { class: 'boo', role: 'status', hidden: true });
    const foot = h('footer', { class: 'actionbar' });
    const el = h('main', { class: 'view play' + (v0.settings.spot ? ' tight' : '') }, hdr.el, h('div', { class: 'scroll' }, strip.el, h('div', { class: 'stage' }, head, bidBox, C && C.el, sub, askBtn, secret)), foot, boo);
    const shake = createShake();
    const tilt = createTilt();
    let dead = false;
    let rolled = false;
    let holdIv = null;
    let beatT = null;
    let blinkT = null;
    let lastRef = null;
    let lastTurn = null;
    let heard = null;
    let footSig = '';
    let secretSig = '';
    let bidSig = '';
    let pick = null; // gewähltes Gebot
    let booN = v0.boo ? v0.boo.n : 0; // nach einem Neuladen nicht noch einmal erschrecken
    let booT = null;

    /* Schütteln */
    const canRoll = () => spieler && !dead && !rolled && session.view.phase === 'wuerfeln' && !session.view.hand;
    function finishRoll() {
      if (!canRoll()) return;
      const v = session.view;
      rolled = true;
      fb.land((v.players.find((p) => p.me) || {}).dice || 5);
      session.act('roll', { ref: v.ref });
      // ging die Nachricht verloren (Funkloch), darf noch einmal geschüttelt werden
      setTimeout(() => {
        if (!dead && session.view && session.view.phase === 'wuerfeln' && !session.view.hand) rolled = false;
      }, 3000);
    }
    if (C) {
      C.S.onHold = (on) => {
        clearInterval(holdIv);
        if (!canRoll()) return;
        if (on) {
          const t0 = performance.now();
          holdIv = setInterval(() => {
            const k = 0.3 + Math.random() * 0.6;
            fb.clack(k);
            C.jolt(k);
          }, TUNE.hold.everyMs);
          C.S.t0 = t0;
        } else if (performance.now() - C.S.t0 >= TUNE.hold.minMs) finishRoll();
      };
      sample = (x, y, z, t) => {
        if (canRoll()) {
          const r = shake.feed(x, y, z, t);
          if (r && r.hit) {
            fb.clack(r.hit);
            C.jolt(r.hit);
          } else if (r && r.done) finishRoll();
          return;
        }
        if (!ctx.prefs().tilt) return C.S.tilted && C.tilt(false);
        const o = tilt.feed(x, y, z, t);
        if (o !== null) C.tilt(o);
      };
      motion.start();
    }

    /* Herzklopfen: nur aus Gebot und Zahl der Würfel, die alle kennen */
    function heart(v) {
      clearTimeout(beatT);
      const bpm = v.settings.heart && v.bid && v.phase === 'bieten' ? heartBpm(bidChance(v.bid.n, v.total, v.settings.joker && !isJokerBid(v.bid.f, v.settings.joker))) : 0;
      setCls(el, 'pounding', bpm > 0);
      if (!bpm) return;
      const gap = 60000 / bpm;
      heartEl.style.animationDuration = gap + 'ms';
      const until = performance.now() + TUNE.heart.vibrateMs;
      const beat = () => {
        if (dead || performance.now() > until) return; // danach pocht nur noch das Bild
        fb.heartbeat();
        beatT = setTimeout(beat, gap);
      };
      beatT = setTimeout(beat, 700);
    }

    /* Flüsterwürfel */
    const dot = h('span', { class: 'blink', role: 'img', 'aria-label': 'Blinkzeichen' });
    function blink(value) {
      clearTimeout(blinkT);
      const p = whisperPattern(value);
      let i = 0;
      const step = () => {
        setCls(dot, 'on', i < p.length && i % 2 === 0);
        if (i < p.length) blinkT = setTimeout(step, p[i++]);
      };
      setCls(dot, 'on', false);
      blinkT = setTimeout(step, 250);
    }
    function playWhisper(value, visible) {
      if (visible || !fb.canVibrate()) blink(value);
      else fb.whisper(value);
    }
    function updSecret(v) {
      const me = v.players.find((p) => p.me);
      const on = spieler && v.settings.whisper && v.phase === 'bieten' && me && me.dice > 0;
      const sig = JSON.stringify([on, v.whisper, fb.canVibrate()]);
      if (sig === secretSig) return;
      secretSig = sig;
      secret.replaceChildren();
      setHidden(secret, !on);
      if (!on) return;
      if (!v.whisper) {
        secret.append(h('button', { class: 'btn small whisper', type: 'button', onClick: (e) => { fb.unlock(); e.currentTarget.disabled = true; session.act('whisper', { round: v.round }); setTimeout((b) => (b.disabled = false), 2500, e.currentTarget); } }, '👂 Würfel flüstern lassen'),
          h('small', { text: fb.canVibrate() ? 'Einmal pro Runde: So oft es brummt, so viele Augen hat ein fremder Würfel. Handy dabei in die Hand nehmen.' : 'Einmal pro Runde: So oft es blinkt, so viele Augen hat ein fremder Würfel. Display abschirmen.' }));
        return;
      }
      secret.append(h('div', { class: 'whisper-row' },
        h('button', { class: 'btn small whisper', type: 'button', text: fb.canVibrate() ? '👂 Noch einmal fühlen' : '👂 Noch einmal zeigen', onClick: () => playWhisper(v.whisper) }),
        fb.canVibrate() ? h('button', { class: 'btn small', type: 'button', text: 'Als Blinken', onClick: () => playWhisper(v.whisper, true) }) : null, dot));
      if (heard === null) setTimeout(() => !dead && playWhisper(v.whisper), 450);
      heard = v.whisper;
    }

    /* Geister */
    function updGhost(v) {
      const G = v.ghost;
      const on = v.phase === 'bieten';
      const targets = v.players.filter((p) => p.dice);
      const sig = JSON.stringify([on, G, !!v.bid, targets.map((p) => p.name)]);
      if (sig === secretSig) return;
      secretSig = sig;
      const once = (t, extra) => (e) => {
        fb.unlock();
        const b = e.currentTarget;
        b.disabled = true;
        setTimeout(() => (b.disabled = false), 2500);
        session.act(t, { round: v.round, ...extra });
      };
      const left = G.need - G.right;
      const score = G.returned
        ? 'Du warst schon einmal zurück. Deine Tipps zählen noch für die Auszeichnung.'
        : left > 0 ? `Noch ${left} ${left === 1 ? 'richtiger Tipp' : 'richtige Tipps'}, dann kommst du mit einem Würfel zurück.` : 'Du kommst in der nächsten Runde zurück!';
      secret.replaceChildren(...[
        h('div', { class: 'ghost-score' }, G.returned ? null : h('span', { class: 'pts', 'aria-hidden': 'true' }, Array.from({ length: G.need }, (_, i) => h('i', { class: i < G.right ? 'on' : '' }))), h('small', { text: score })),
        on && h('div', { class: 'ghost-box' }, h('b', { text: 'Dein Tipp' }),
          G.tip === null
            ? [h('small', { text: 'Stimmt das Gebot, bei dem aufgedeckt wird? Ein Tipp pro Runde. Wartest du zu lange, ist es zu spät.' }),
              v.bid ? h('div', { class: 'row2' }, h('button', { class: 'btn', type: 'button', text: 'Geflunkert', onClick: once('tip', { truth: false }) }), h('button', { class: 'btn', type: 'button', text: 'Stimmt', onClick: once('tip', { truth: true }) })) : h('small', { text: 'Gleich nach dem ersten Gebot.' })]
            : h('small', { text: G.tip ? 'Das letzte Gebot stimmt.' : 'Das letzte Gebot ist geflunkert.' })),
        on && h('div', { class: 'ghost-box' }, h('b', { text: 'Jemanden erschrecken' }),
          G.spooked
            ? h('small', { text: `Buh! ${G.spooked} hat sich hoffentlich erschreckt.` })
            : h('div', { class: 'targets' }, targets.map((p) => h('button', { class: 'btn small', type: 'button', style: { '--pc': p.color }, text: p.name, onClick: once('spook', { name: p.name }) })))),
      ].filter(Boolean));
    }
    function updBoo(v) {
      if (!v.boo || v.boo.n <= booN) return;
      booN = v.boo.n;
      boo.replaceChildren(h('span', { 'aria-hidden': 'true', text: '👻' }), h('b', { text: `Buh! ${v.boo.by} spukt.` }));
      boo.hidden = false;
      fb.boo();
      clearTimeout(booT);
      booT = setTimeout(() => (boo.hidden = true), TUNE.ghost.booMs);
    }

    /* Gebot */
    function updBid(v) {
      const sig = JSON.stringify([v.bid, v.bids]);
      if (sig === bidSig) return;
      bidSig = sig;
      bidBox.replaceChildren();
      setHidden(bidBox, !v.bid);
      if (!v.bid) return;
      const older = v.bids.slice(0, -1).slice(-3);
      bidBox.append(h('small', { text: v.bid.by === v.you.name ? 'Dein Gebot' : `${v.bid.by} bietet` }), h('div', { class: 'bid-row' }, bidLine(v.bid, v.settings.joker), heartEl));
      if (older.length) bidBox.append(h('small', { class: 'older', text: 'Davor: ' + older.map((b) => `${b.n} × ${faceName(b.f, b.n, v.settings.joker)}`).join(', ') }));
    }
    function picker(v) {
      const { joker } = v.settings;
      const low = lowestBid(v.bid, v.total, joker);
      if (!pick || !bidOk(pick, v.bid, v.total, joker)) pick = low;
      const num = h('output', { class: 'num' });
      const less = h('button', { class: 'step-btn', type: 'button', 'aria-label': 'weniger', text: '−' });
      const more = h('button', { class: 'step-btn', type: 'button', 'aria-label': 'mehr', text: '+' });
      const fs = faces(joker).map((f) => {
        const b = h('button', { class: 'face-btn', type: 'button', 'aria-label': faceName(f, 2, joker), onClick: () => choose(f) }, die(f));
        return { f, b };
      });
      const go = h('button', { class: 'btn btn-primary btn-xl', type: 'button', onClick: () => { fb.unlock(); lock(); session.act('bid', { ref: v.ref, ...pick }); } });
      const no = v.bid ? h('button', { class: 'btn btn-danger btn-xl', type: 'button', text: 'Geflunkert!', onClick: () => { fb.unlock(); lock(); session.act('doubt', { ref: v.ref }); } }) : null;
      const exact = v.bid && v.settings.spot ? h('button', { class: 'btn btn-exact btn-xl', type: 'button', text: 'Stimmt genau!', onClick: () => { fb.unlock(); lock(); session.act('spot', { ref: v.ref }); } }) : null;
      const all = [go, no, exact];
      const calls = exact ? h('div', { class: 'row2' }, no, exact) : no;
      const lock = () => {
        all.forEach((b) => b && (b.disabled = true));
        setTimeout(() => all.forEach((b) => b && (b.disabled = false)), 2000);
      };
      const min = Object.fromEntries(faces(joker).map((f) => [f, minCount(f, v.bid, v.total, joker)]));
      // Mit + gewählte Anzahl, getrennt für Zahlen und Joker: 6 × Fünf soll beim Wechsel nicht 6 × Joker werden.
      const want = { zahl: 0, joker: 0 };
      const kind = (f) => (isJokerBid(f, joker) ? 'joker' : 'zahl');
      const choose = (f) => {
        pick = { n: Math.max(min[f], want[kind(f)]), f };
        sync();
      };
      const step = (d) => {
        const n = pick.n + d;
        if (n < min[pick.f] || n > v.total) return;
        want[kind(pick.f)] = n;
        pick = { n, f: pick.f };
        sync();
      };
      less.addEventListener('click', () => step(-1));
      more.addEventListener('click', () => step(1));
      function sync() {
        txt(num, String(pick.n));
        less.disabled = pick.n <= min[pick.f];
        more.disabled = pick.n >= v.total;
        for (const { f, b } of fs) {
          b.disabled = !min[f];
          setCls(b, 'on', f === pick.f);
          b.setAttribute('aria-pressed', String(f === pick.f));
        }
        txt(go, `${pick.n} × ${faceName(pick.f, pick.n, joker)} bieten`);
      }
      if (!low) return [h('p', { class: 'hint center', text: 'Höher geht es nicht mehr.' }), calls];
      sync();
      return [h('div', { class: 'faces' }, fs.map((x) => x.b)), h('div', { class: 'picker' }, h('div', { class: 'stepper' }, less, num, more), go), calls];
    }
    function updFoot(v) {
      const mine = spieler && v.phase === 'bieten' && v.turn === v.you.name;
      const gone = v.phase === 'bieten' && v.you.isHost && v.players.find((p) => p.name === v.turn && !p.connected);
      const sig = JSON.stringify([mine ? v.ref : 0, gone ? gone.name : '']);
      if (sig === footSig) return;
      footSig = sig;
      foot.replaceChildren();
      setHidden(foot, !mine && !gone);
      if (mine) foot.append(...picker(v).filter(Boolean));
      else if (gone) foot.append(h('button', { class: 'btn btn-xl', type: 'button', text: `${gone.name} ist weg: aus dem Spiel nehmen`, onClick: () => ctx.removePlayer(gone.name) }));
    }

    function update(v) {
      hdr.update(v);
      strip.update(v);
      const mine = v.turn === v.you.name && spieler;
      if (v.phase === 'wuerfeln') {
        const open = v.players.filter((p) => p.dice && !p.rolled && p.connected).map((p) => (p.me ? 'dich' : p.name));
        if (spieler && !v.hand) {
          txt(head, 'Schüttle deinen Becher!');
          txt(sub, motion.state === 'wait' || motion.state === 'on' ? 'Handy schütteln und dann ruhig hinlegen. Oder den Becher gedrückt halten und loslassen.' : 'Den Becher gedrückt halten, dann loslassen.');
        } else {
          txt(head, spieler ? 'Sieh heimlich nach' : geist ? 'Du bist ein Geist 👻' : 'Es wird gewürfelt');
          txt(sub, (spieler ? peekHint() + ' ' : '') + (open.length ? `Warten auf ${open.join(', ')}.` : ''));
        }
      } else {
        txt(head, mine ? (v.bid ? (v.settings.spot ? 'Bieten oder aufdecken?' : 'Höher bieten oder anzweifeln?') : 'Du fängst an: dein Gebot') : `${v.turn} ist dran`);
        txt(sub, spieler ? peekHint() : v.role === 'zuschauer' ? 'Du schaust zu.' : '');
      }
      setHidden(askBtn, !(spieler && motion.state === 'ask'));
      if (C) C.setHand(v.hand, v.curse);
      updBid(v);
      if (geist) updGhost(v);
      else updSecret(v);
      updBoo(v);
      updFoot(v);
      setCls(el, 'mine', mine);
      if (v.phase === 'bieten' && v.ref !== lastRef) {
        if (mine && lastTurn !== v.turn) fb.yourTurn();
        else if (v.bid) fb.bid();
        heart(v);
        lastTurn = v.turn;
      }
      lastRef = v.ref;
    }
    const peekHint = () => (motion.state === 'on' && ctx.prefs().tilt ? 'Nachsehen: Finger auf den Becher, oder Handy flach hinlegen und zu dir ankippen.' : 'Nachsehen: Finger auf den Becher halten.');
    update(v0);
    return {
      el,
      update,
      motion: () => session.view && session.view.kind === 'game' && update(session.view),
      destroy() {
        dead = true;
        sample = null;
        clearInterval(holdIv);
        clearTimeout(beatT);
        clearTimeout(blinkT);
        clearTimeout(booT);
        fb.stop();
      },
    };
  }

  /* ---------- Aufdecken ---------- */

  function revealScreen(v0, session) {
    const R = v0.result;
    const J = v0.settings.joker;
    const T = TUNE.reveal;
    const hdr = header();
    const head = h('h2', { class: 'instr', text: R.spot ? `${R.doubter === v0.you.name ? 'Du sagst' : R.doubter + ' sagt'}: Stimmt genau!` : R.doubter === v0.you.name ? 'Du glaubst es nicht!' : `${R.doubter} glaubt es nicht!` });
    const counter = h('b', { class: 'counter', text: '?' });
    const verdict = h('div', { class: 'verdict', role: 'status', hidden: true });
    const foot = h('footer', { class: 'actionbar', hidden: true });
    const rows = [];
    const list = h('ul', { class: 'hands' }, v0.players.filter((p) => v0.hands[p.name]).map((p) => {
      const before = v0.hands[p.name].slice();
      if (R.curse && R.curse.name === p.name) before[R.curse.i] = R.curse.from;
      const ds = before.map((d) => die(d));
      ds.forEach((el, i) => rows.push({ name: p.name, i, el, v: before[i] }));
      return h('li', { style: { '--pc': p.color } }, h('span', { class: 'nm', text: p.me ? 'Du' : p.name }), h('span', { class: 'ds' }, ds));
    }));
    const el = h('main', { class: 'view play reveal covered' }, hdr.el,
      h('div', { class: 'scroll' }, head,
        h('div', { class: 'bid-box' }, h('small', { text: R.by === v0.you.name ? 'Dein Gebot' : `Gebot von ${R.by}` }), h('div', { class: 'bid-row' }, bidLine(R, J), h('span', { class: 'found' }, 'Gefunden ', counter))),
        verdict, list), foot);
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const own = v0.you.name;

    fb.drum();
    let t = T.drumMs;
    at(t, () => el.classList.remove('covered'));
    t += T.firstMs;
    if (R.curse) {
      const c = rows.find((r) => r.name === R.curse.name && r.i === R.curse.i);
      at(t, () => {
        c.el.classList.add('cursed', 'spin');
        fb.curse();
        c.el.scrollIntoView({ block: 'nearest' });
      });
      at(t + 650, () => {
        c.v = R.curse.to;
        setDie(c.el, c.v);
      });
      t += TUNE.curseMs;
    }
    const n = R.count;
    const step = Math.max(T.minStepMs, Math.min(T.stepMs, T.countMaxMs / Math.max(1, n)));
    at(t, () => txt(counter, '0'));
    for (let i = 0; i < n; i++) {
      at(t + i * step, () => {
        const r = rows.filter((x) => matches(x.v, R.f, J))[i];
        if (r) r.el.classList.add('hit');
        txt(counter, String(i + 1));
        fb.count(i);
      });
    }
    t += n * step + T.verdictMs;
    at(t, () => {
      rows.forEach((r) => !matches(r.v, R.f, J) && r.el.classList.add('miss'));
      const du = R.loser === own;
      const wer = R.doubter === own ? 'Du bekommst' : R.doubter + ' bekommt';
      verdict.append(
        h('strong', { text: R.spot ? (R.loser ? 'Daneben!' : 'Punktlandung!') : R.truth ? 'Das Gebot stimmt!' : 'Geflunkert!' }),
        h('p', { text: !R.loser ? (R.gain ? `${wer} einen Würfel zurück.` : `${wer} nichts dazu, der Becher ist noch voll.`) : `${du ? 'Du verlierst' : R.loser + ' verliert'} ${R.lost === 1 ? 'einen' : R.lost} Würfel${R.out ? ` und ${du ? 'bist' : 'ist'} raus` : ''}.` }));
      if (R.curse) {
        const whose = R.curse.name === own ? 'Dein' : `Der`;
        verdict.append(h('p', { class: 'curse-note', text: `${whose} verfluchte${R.curse.name === own ? 'r' : ''} Würfel${R.curse.name === own ? '' : ` von ${R.curse.name}`} wurde von ${R.curse.from} zu ${R.curse.to}${R.curse.turned ? ' und hat alles gedreht!' : '.'}` }));
      }
      const tips = R.tips || [];
      const good = tips.filter((x) => x.ok).map((x) => (x.name === own ? 'du' : x.name));
      if (tips.length) verdict.append(h('p', { class: 'ghost-note', text: good.length ? `👻 Richtig getippt: ${good.join(', ')}.` : '👻 Kein Geist lag richtig.' }));
      for (const n of R.back || []) verdict.append(h('p', { class: 'ghost-note', text: n === own ? 'Du kommst zurück ins Spiel!' : `${n} kommt zurück ins Spiel!` }));
      if (du && R.out && v0.players.some((p) => p.me && p.ghost) && v0.players.filter((p) => p.dice).length > 1) verdict.append(h('p', { class: 'ghost-note', text: '👻 Ab jetzt spukst du.' }));
      setCls(verdict, 'bad', du);
      verdict.hidden = false;
      if (du) fb.lose();
      else fb.safe();
      foot.hidden = false;
      const last = v0.players.filter((p) => p.dice).length <= 1;
      if (v0.canNext) foot.append(h('button', { class: 'btn btn-primary btn-xl', type: 'button', text: last ? 'Zum Ergebnis' : 'Nächste Runde', onClick: (e) => { fb.unlock(); const b = e.currentTarget; b.disabled = true; setTimeout(() => (b.disabled = false), 2000); session.act('next', { ref: v0.ref }); } }));
      else foot.append(h('p', { class: 'wait', text: `Weiter geht es, wenn ${R.loser || R.doubter} tippt.` }));
    });
    hdr.update(v0);
    return {
      el,
      update: hdr.update,
      destroy() {
        timers.forEach(clearTimeout);
        fb.stop();
      },
    };
  }

  /* ---------- Ende ---------- */

  function endScreen(v0) {
    const E = v0.end;
    const winners = E.ranking.filter((p) => p.place === 1).map((p) => p.name);
    const iWon = winners.includes(v0.you.name);
    const a = E.awards;
    const names = (x) => x.names.join(' und ');
    const aw = [
      a.spuernase && ['👃', 'Spürnase', `${names(a.spuernase)}: ${a.spuernase.n} ${a.spuernase.n === 1 ? 'Lüge' : 'Lügen'} entlarvt`],
      a.frech && ['🎭', 'Dreisteste Lüge', `${a.frech.by} bot in Runde ${a.frech.round} ${a.frech.n} × ${faceName(a.frech.f, a.frech.n, v0.settings.joker)}, hatte selbst keine und kam damit durch`],
      a.punkt && ['🎯', 'Punktlandung', `${names(a.punkt)}: ${a.punkt.n}-mal genau richtig`],
      a.geist && ['👻', 'Bester Geist', `${names(a.geist)}: ${a.geist.n} ${a.geist.n === 1 ? 'richtiger Tipp' : 'richtige Tipps'}`],
      a.ertappt && ['🙈', 'Am öftesten ertappt', `${names(a.ertappt)}: ${a.ertappt.n}-mal`],
    ].filter(Boolean);
    const hdr = header();
    hdr.update(v0);
    const el = h('main', { class: 'view play end' }, hdr.el,
      h('div', { class: 'scroll' },
        h('section', { class: 'end-hero' }, h('p', { class: 'eyebrow', text: E.endedEarly ? 'Vorzeitig beendet' : `Nach ${E.rounds} ${E.rounds === 1 ? 'Runde' : 'Runden'}` }), h('h1', { class: 'big', text: iWon && winners.length === 1 ? 'Du gewinnst!' : `${winners.join(' und ')} ${winners.length === 1 ? 'gewinnt' : 'gewinnen'}!` })),
        h('section', { class: 'panel' }, h('h2', { text: 'Rangliste' }), h('ol', { class: 'rank' }, E.ranking.map((p) => h('li', { class: p.name === v0.you.name ? 'me' : '', style: { '--pc': p.color } }, h('span', { class: 'rk', text: p.place + '.' }), h('i'), h('span', { text: p.name }), p.dice ? h('small', { text: wuerfel(p.dice) }) : null)))),
        aw.length ? h('section', { class: 'panel' }, h('h2', { text: 'Auszeichnungen' }), h('ul', { class: 'awards' }, aw.map(([i, t, d]) => h('li', {}, h('span', { class: 'aw-i', text: i }), h('div', {}, h('b', { text: t }), h('small', { text: d })))))) : null),
      h('footer', { class: 'actionbar' }, v0.you.isHost
        ? [h('button', { class: 'btn btn-primary btn-xl', type: 'button', text: 'Noch einmal', onClick: () => ctx.rematch() }), h('button', { class: 'btn', type: 'button', text: 'Zur Lobby (Einstellungen ändern)', onClick: () => ctx.toLobby() })]
        : h('p', { class: 'wait', text: 'Der Gastgeber kann ein neues Spiel starten.' })));
    if (iWon || v0.you.display) ctx.celebrate();
    if (iWon) fb.win();
    return { el, update() {}, destroy: () => ctx.stopCelebrate() };
  }

  return {
    render(session) {
      const v = session.view;
      const key = keyOf(v);
      if (!cur || cur.key !== key) {
        if (cur) cur.destroy();
        const g = groupOf(v);
        cur = null;
        cur = { key, ...(g === 'runde' ? roundScreen(v, session) : g === 'aufdecken' ? revealScreen(v, session) : endScreen(v)) };
      } else cur.update(v);
      return cur.el;
    },
    stop() {
      if (cur) cur.destroy();
      cur = null;
      sample = null;
      motion.stop();
    },
  };
}
