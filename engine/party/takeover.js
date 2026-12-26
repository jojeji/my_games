// Party games: a guest device that goes on as host when the host's phone is gone (app minimised, screen locked, battery empty).
// The host leaves its state with the room (`vault`); the first device that notices the loss claims it (`host-claim`), the room decides (routing.js).
// Every device waits a little random time on top, so usually only one claims. DOM-free.
const DEFAULTS = { graceMs: 5000, spreadMs: 1500, retryMs: 5000, checkMs: 500 };

/**
 * @param {object} deps
 *   net, active() -> may this device take over now (joined, game running, page visible)?, makeKey() -> new hostKey, onGrant(snap, hostKey)
 */
export function createTakeover({ net, active, makeKey, onGrant, now = () => Date.now(), random = Math.random, opts = {} }) {
  const o = { ...DEFAULTS, ...opts };
  let claimAt = null; // when to claim; null = the host is there (or we are not able to judge)
  let key = null;
  const possible = () => !!net.takeover && active();
  const timer = setInterval(() => {
    if (net.status !== 'online' || net.hostAlive || !possible()) {
      claimAt = null;
      return;
    }
    const t = now();
    if (claimAt === null) claimAt = t + o.graceMs + random() * o.spreadMs;
    if (t < claimAt) return;
    key = makeKey();
    claimAt = t + o.retryMs;
    net.send({ to: 'host', t: 'host-claim', hostKey: key });
  }, o.checkMs);
  const off = net.on('message', (m) => {
    if (m.t !== 'vault-grant' || !key || !m.snap) return;
    const k = key;
    stop();
    onGrant(m.snap, k);
  });
  function stop() {
    clearInterval(timer);
    off();
  }
  return { possible, stop };
}
