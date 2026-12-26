// In-memory stand-in for the psst-room worker: same pure routing code as the real worker, no network.
// `legacy: true` behaves like the first relay-only deployment (plain broadcast, no welcome frame).
import { MAX_SOCKETS, normalizeClientId, parseEnvelope, route, presence, hostGone, welcomeFrame, errorFrame, refuseClaim, grantFrame } from '../../workers/psst-room/src/routing.js';

export function createMemoryRoom({ legacy = false, delay = 0, silentMs = null } = {}) {
  const socks = new Set(); // {id, host, deliver(text), closeWith(code), dead}
  let hostKey = null;
  let vault = null;
  let hostSeen = Date.now();
  let claimedAt = -Infinity;
  const later = (fn) => (delay ? setTimeout(fn, delay) : setImmediate(fn));
  const peers = () => [...socks].filter((s) => !s.replaced).map((s) => ({ id: s.id, host: s.host, s }));
  const push = (list) => {
    for (const d of list) {
      const p = peers().find((q) => q.id === d.id);
      if (p && !p.s.dead) later(() => p.s.deliver(d.data));
    }
  };

  function claim(s, env) {
    const now = Date.now();
    const old = [...socks].filter((o) => o.host && o !== s);
    // `silentMs`: how long this room waits for a silent host (scaled to the real limit, tests have no 8 s)
    const silent = now - hostSeen;
    const code = refuseClaim(env, { hasVault: !!vault, hostPresent: s.host || old.length > 0, silentMs: silentMs === null ? silent : silent >= silentMs ? Infinity : 0, sinceClaimMs: now - claimedAt });
    if (code) return later(() => s.deliver(errorFrame(code)));
    claimedAt = now;
    hostKey = env.hostKey;
    for (const o of old) {
      o.host = false;
      o.replaced = true;
      socks.delete(o);
      if (!o.dead) later(() => o.closeWith(4003));
    }
    later(() => s.deliver(grantFrame(vault)));
  }

  const room = {
    get vault() {
      return vault;
    },
    log: [], // every frame that reached a socket: {to, text}
    get sockets() {
      return peers().length;
    },
    /** Simulate a network drop for one client (the server notices a bit later or at once). */
    drop(id, code = 1006) {
      for (const s of socks) if (s.id === id && !s.replaced) room.kill(s, code);
    },
    kill(s, code = 1006) {
      if (!socks.has(s)) return;
      socks.delete(s);
      const was = peers();
      later(() => s.closeWith(code));
      if (!legacy && !s.replaced) {
        push(presence('leave', s.id, [...was, { id: s.id, host: false }]));
        if (s.host) push(hostGone(s.id, was));
      }
    },
    /** Socket goes silent but stays "connected" (iOS after screen lock): frames are lost both ways. */
    blackhole(id) {
      for (const s of socks) if (s.id === id) s.dead = true;
    },
    transport() {
      return {
        connect(code, cid, h) {
          const s = {
            id: legacy ? cid : normalizeClientId(cid),
            host: false,
            dead: false,
            replaced: false,
            deliver: (text) => {
              room.log.push({ to: s.id, text });
              h.onMessage(text);
            },
            closeWith: (c) => h.onClose(c),
          };
          later(() => {
            if (!legacy) {
              for (const old of [...socks].filter((x) => x.id === s.id)) {
                old.replaced = true;
                socks.delete(old);
                later(() => old.closeWith(4002));
              }
              if (peers().length >= MAX_SOCKETS) {
                socks.add(s);
                s.replaced = true;
                h.onOpen();
                later(() => s.deliver(errorFrame('full')));
                later(() => s.closeWith(4001));
                return;
              }
            }
            socks.add(s);
            h.onOpen();
            if (!legacy) {
              later(() => s.deliver(welcomeFrame(s.id, { hosted: !!hostKey, hostPresent: peers().some((p) => p.host), count: peers().length })));
              push(presence('join', s.id, peers()));
            }
          });
          return {
            send(text) {
              if (s.dead || !socks.has(s)) return;
              later(() => {
                if (s.dead || !socks.has(s)) return;
                if (legacy) {
                  for (const o of socks) if (o !== s && !o.dead) later(() => o.deliver(text));
                  return;
                }
                const env = parseEnvelope(text);
                if (!env) return;
                if (s.host) hostSeen = Date.now();
                if (env.t === 'vault') {
                  if (s.host) vault = env.snap ? JSON.parse(JSON.stringify(env.snap)) : null;
                  return;
                }
                if (env.t === 'host-claim') return claim(s, env);
                const res = route(env, s.id, peers(), env.t === 'host-hello' ? hostKey : null);
                if (res.becomeHost) {
                  for (const o of socks) o.host = false;
                  s.host = true;
                  hostSeen = Date.now();
                  hostKey = res.becomeHost.key;
                }
                push(res.deliver);
              });
            },
            close() {
              room.kill(s, 1000);
            },
          };
        },
      };
    },
  };
  return room;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Poll until fn() is truthy (or throw after `ms`). */
export async function until(fn, ms = 1500, what = 'condition') {
  const t0 = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error('timeout waiting for ' + what);
    await sleep(2);
  }
}
