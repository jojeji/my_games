// The live picture of an attempt (canvas, display only: it reads the fight and never changes it).
const COL = { angriff: '#ff8f6b', schutz: '#38d6f2', nutzen: '#ffd166' };
export function createArena(canvas) {
  const c = canvas.getContext('2d');
  let w = 0, h = 0, last = 0, shake = 0, prevHull = 1, spark = [];
  const stars = Array.from({ length: 40 }, (_, i) => [((i * 73) % 100) / 100, ((i * 37) % 100) / 100, 0.3 + ((i * 17) % 10) / 14]);
  function size() {
    const r = canvas.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (r.width && (Math.abs(w - r.width) > 1 || Math.abs(h - r.height) > 1)) {
      w = r.width; h = r.height;
      canvas.width = w * d; canvas.height = h * d;
      c.setTransform(d, 0, 0, d, 0, 0);
    }
  }
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return function draw(f, kinds, bar) {
    size();
    if (!w) return;
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, now - last);
    last = now;
    c.clearRect(0, 0, w, h);
    for (const [x, y, s] of stars) {
      const xx = ((x - (calm ? 0 : now * 0.02 * s * (f && f.fly > 0 ? 9 : 1))) % 1 + 1) % 1;
      c.fillStyle = `rgba(200,220,255,${0.25 * s})`;
      c.fillRect(xx * w, y * h, f && f.fly > 0 ? 9 * s : 1.6, 1.6);
    }
    const cy = h / 2, fx = w * 0.2, ex = w * 0.8;
    if (f && f.hull < prevHull - 0.004) shake = 1;
    prevHull = f ? f.hull : 1;
    shake = Math.max(0, shake - dt * 4);
    const sy = calm ? 0 : Math.sin(now * 50) * shake * 2;
    // fleet: one ship per module
    const n = Math.max(1, kinds.length);
    const pos = kinds.map((k, i) => [fx + (i % 2 ? -16 : 6), cy + (i - (n - 1) / 2) * 21 + sy, k]);
    const fighting = f && f.fly <= 0;
    if (fighting && !calm) for (const [x, y, k] of pos) {
      if (k === 'nutzen' || Math.sin(now * 9 + y) < 0.1) continue;
      c.strokeStyle = COL[k]; c.globalAlpha = 0.75; c.lineWidth = k === 'angriff' ? 2 : 1;
      c.beginPath(); c.moveTo(x + 12, y); c.lineTo(ex - (bar ? 34 : 18), cy + (y - cy) * 0.4); c.stroke(); c.globalAlpha = 1;
      if (Math.random() < 0.3) spark.push([ex - (bar ? 32 : 16), cy + (y - cy) * 0.4, -40 - Math.random() * 60, (Math.random() - 0.5) * 90, 0.4]);
    }
    for (const [x, y, k] of pos) {
      c.fillStyle = COL[k];
      c.beginPath(); c.moveTo(x + 13, y); c.lineTo(x - 8, y - 7); c.lineTo(x - 3, y); c.lineTo(x - 8, y + 7); c.closePath(); c.fill();
    }
    if (f && f.sh > 0) {
      c.strokeStyle = `rgba(56,214,242,${Math.min(0.9, 0.25 + f.sh)})`; c.lineWidth = 2;
      c.beginPath(); c.ellipse(fx, cy, 42, 24 + n * 10, 0, 0, 7); c.stroke();
    }
    // resistance: the barrier is a wall of segments that go out, a sector is a cluster
    const e = f ? (f.fly > 0 ? 1 : f.e) : 1;
    const glow = 0.55 + 0.25 * Math.sin(now * 2);
    if (bar) {
      const seg = 12;
      for (let i = 0; i < seg; i++) {
        const on = i / seg < e;
        const a = ((i * 5) % seg);
        c.fillStyle = on ? `rgba(155,140,255,${glow})` : 'rgba(155,140,255,0.1)';
        c.fillRect(ex - 14 + Math.abs(a - 5.5) * 2, 8 + (a * (h - 16)) / seg, 22, (h - 16) / seg - 3);
      }
    } else if (f) {
      const m = Math.ceil(e * 9);
      for (let i = 0; i < m; i++) {
        const an = i * 2.4 + now * (calm ? 0 : 0.5);
        const x = ex + (f.fly > 0 ? f.fly * 60 : 0) + Math.cos(an) * (6 + i * 3), y = cy + Math.sin(an) * (6 + i * 3.4);
        c.fillStyle = '#9b8cff';
        c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill();
      }
    }
    spark = spark.filter((p) => (p[4] -= dt) > 0).slice(-60);
    for (const p of spark) {
      p[0] += p[2] * dt; p[1] += p[3] * dt;
      c.fillStyle = `rgba(255,220,160,${p[4] * 2})`;
      c.fillRect(p[0], p[1], 2, 2);
    }
  };
}
