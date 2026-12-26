// The three tools: a laser that heats and scorches, a CNC router that carves and throws
// chips, and the original pen. Each one says how a stroke marks the sheet, and draws its head.

export const TOOLS = {
  laser: { name: 'Laser', width: 'Beam width', force: 'Power', on: 'Beam on', off: 'Beam off' },
  cnc: { name: 'CNC', width: 'Bit width', force: 'Depth', on: 'Cutting', off: 'Bit raised' },
  pen: { name: 'Pen', width: 'Pen width', force: '', on: 'Pen down', off: 'Pen up' },
};
export const MATERIALS = {
  Birch: { c: '#e3cba3', base: [227, 203, 163], grain: '#a9793f', floor: '#b98d56', lit: '#fbeacb', deep: '#6d4a24', burn: '#24120a', scorch: '96,46,12', chips: ['#f0dcb6', '#dcbd8b', '#c9a26b', '#f7e8cb'] },
  Walnut: { c: '#7a5238', base: [122, 82, 56], grain: '#38200f', floor: '#4f321f', lit: '#b58a68', deep: '#22130a', burn: '#0f0704', scorch: '20,8,2', chips: ['#a5785a', '#8a5f44', '#6a452e', '#bd9474'] },
  // black skin over a white core, as used for engraved machine plates
  Black: { c: '#17181a', base: [23, 24, 26], grain: '#2c2e31', floor: '#e9e9e4', lit: '#ffffff', deep: '#8b8b87', burn: '#e4e4df', scorch: '150,150,150', chips: ['#f4f4f0', '#dcdcd7', '#26272a', '#ffffff'], dark: true },
};

function random(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** A sheet of material with its grain, drawn once per size. */
export function sheet(name, w, h) {
  const m = MATERIALS[name], q = 5, c = canvas(w * q, h * q), g = c.getContext('2d'), R = random(name.length * 97);
  g.fillStyle = m.c; g.fillRect(0, 0, c.width, c.height); g.scale(q, q);
  if (!m.dark) {
    for (let i = 0; i < 9; i++) {                                    // broad tonal bands
      const y = R() * h, b = 8 + R() * 30, f = g.createLinearGradient(0, y - b, 0, y + b); f.addColorStop(0, '#0000'); f.addColorStop(.5, R() > .5 ? '#0000000d' : '#ffffff14'); f.addColorStop(1, '#0000');
      g.fillStyle = f; g.fillRect(0, y - b, w, 2 * b);
    }
    const knot = [w * .77, h * .3], bend = (x, y) => { const dx = (x - knot[0]) / 34, dy = (y - knot[1]) / 12; return Math.sign(dy || 1) * 6 * Math.exp(-dx * dx - dy * dy * .5); };
    g.strokeStyle = m.grain;
    for (let y = -4; y < h + 4; y += .5 + R() * 1.7) {
      g.globalAlpha = .05 + R() * R() * .3; g.lineWidth = .1 + R() * .28; g.beginPath(); const a = R() * 9, s = .008 + R() * .012;
      for (let x = 0; x <= w + 6; x += 6) { const yy = y + Math.sin(x * s + a) * .9 + Math.sin(x * .021 + y * .05) * 1.6 + bend(x, y); x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
    }
    for (let i = 0; i < w * h / 26; i++) { g.globalAlpha = .1 + R() * .2; g.lineWidth = .12; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1 + R() * 3.5, y + (R() - .5) * .2); g.stroke(); }   // pores
  } else for (let i = 0; i < 2600; i++) { g.globalAlpha = R() * .16; g.fillStyle = '#fff'; g.fillRect(R() * w, R() * h, .2, .2); }
  return c;
}

/* ---------- How a stroke marks the sheet: drawn in passes, all strokes of a pass together ---------- */

export const PASSES = { laser: 2, cnc: 4, pen: 1 };
export function mark(c, tool, pass, path, { nib, force, material, ink, ends }) {
  const m = MATERIALS[material], put = (style, w, dx = 0) => { c.save(); c.translate(dx, dx); c.strokeStyle = style; c.lineWidth = w; c.stroke(path); c.restore(); };
  c.lineCap = c.lineJoin = 'round';
  if (tool === 'pen') return put(ink, nib);
  if (tool === 'laser') {
    if (pass) return put(m.burn, nib);
    const k = .35 + force * 1.1, s = Math.sqrt(nib / .5);              // browning spreads with power
    put(`rgba(${m.scorch},${.05 * k})`, nib + 4.2 * s * k); put(`rgba(${m.scorch},${.1 * k})`, nib + 2 * s * k); put(`rgba(${m.scorch},${.26 * k})`, nib + .8 * s * k);
    for (const [x, y] of ends || []) { const r = nib + 1.1 * s * k, f = c.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${m.scorch},${.45 * k})`); f.addColorStop(1, `rgba(${m.scorch},0)`); c.fillStyle = f; c.fillRect(x - r, y - r, 2 * r, 2 * r); }   // the beam dwells where it starts and stops
    return;
  }
  const d = nib * (.1 + force * .2);                                   // light from the top left
  if (pass === 0) put(m.lit, nib, d * .8);
  if (pass === 1) put(m.deep, nib);
  if (pass === 2) put(m.floor, nib * .82, d * .75);
  if (pass === 3) put('rgba(255,255,255,.16)', nib * .22, nib * .2);
}

/* ---------- Heat: a small simulation of the heat equation over the sheet ---------- */

export class Heat {
  constructor(w, h) { this.q = 1.3; this.w = Math.ceil(w / this.q) + 2; this.h = Math.ceil(h / this.q) + 2; this.a = new Float32Array(this.w * this.h); this.b = new Float32Array(this.w * this.h); this.c = canvas(this.w, this.h); this.img = new ImageData(this.w, this.h); this.debt = 0; this.peak = 0; }
  clear() { this.a.fill(0); this.peak = 0; }
  add(x, y, v) {                                                       // shared between the four nearest cells
    x = x / this.q + .5; y = y / this.q + .5; const i = Math.floor(x), j = Math.floor(y), u = x - i, z = y - j; if (i < 1 || j < 1 || i > this.w - 3 || j > this.h - 3) return;
    const k = j * this.w + i, a = this.a; a[k] += v * (1 - u) * (1 - z); a[k + 1] += v * u * (1 - z); a[k + this.w] += v * (1 - u) * z; a[k + this.w + 1] += v * u * z; this.peak = 1;
  }
  step(dt) {
    if (!this.peak) return; this.debt = Math.min(this.debt + dt * 60, 4);
    for (; this.debt >= 1; this.debt--) {
      const { a, b, w, h } = this; let top = 0;
      for (let j = 1; j < h - 1; j++) for (let k = j * w + 1, e = k + w - 2; k < e; k++) { const v = a[k]; const n = (v + .15 * (a[k - 1] + a[k + 1] + a[k - w] + a[k + w] - 4 * v)) * .984; b[k] = n; if (n > top) top = n; }
      this.a = b; this.b = a; this.peak = top > .012 ? top : 0; if (!this.peak) this.a.fill(0);
    }
  }
  draw(cx, camera) {
    if (!this.peak && !camera) return; const d = this.img.data, a = this.a;
    for (let i = 0, k = 0; i < a.length; i++, k += 4) {
      const v = Math.min(1, a[i] * (camera ? 1.15 : .9)), s = camera ? Math.sqrt(v) : v;
      if (camera) { d[k] = 255 * Math.min(1, s * 2.1 + .05); d[k + 1] = 255 * Math.max(0, Math.min(1, s * 1.9 - .75)); d[k + 2] = 255 * Math.max(0, Math.min(1, s < .45 ? .16 + s * 1.2 : s < .8 ? 1.4 - s * 1.75 : (s - .8) * 4)); d[k + 3] = 236; }
      else { d[k] = 255; d[k + 1] = 40 + 170 * v; d[k + 2] = 10 + 90 * v * v; d[k + 3] = 255 * Math.min(.85, v * 1.5); }
    }
    this.c.getContext('2d').putImageData(this.img, 0, 0); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'medium';
    cx.drawImage(this.c, -this.q, -this.q, this.w * this.q, this.h * this.q);
  }
}

/* ---------- Sawdust: every chip has a birth, a flight and a resting place ---------- */

export const FLIGHT = 0.4;
export function chips(job, nib) {
  const R = random(11), gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.283 * R()), out = []; let total = 0;
  for (const o of job.draws) for (let i = 1; i < o.pts.length; i++) total += Math.hypot(o.pts[i][0] - o.pts[i - 1][0], o.pts[i][1] - o.pts[i - 1][1]);
  const gap = Math.max(nib > 1 ? .09 : .42, total / 11000), big = Math.min(2.1, Math.sqrt(nib / .5)); let left = 0;
  for (const o of job.draws) for (let i = 1; i < o.pts.length; i++) {
    const a = o.pts[i - 1], b = o.pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), th = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (left += d; left > gap; left -= gap) {
      const u = R(), side = R() < .68 ? 1 : -1, dir = th + side * (1.57 - .5 * R()), r = nib * .55 + Math.abs(gauss()) * (R() < .7 ? 2.6 : 8) * big, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
      out.push({ t: a[2] + (b[2] - a[2]) * u, x, y, hx: x + Math.cos(dir) * r, hy: y + Math.sin(dir) * r, rx: 0, ry: 0, a: R() * 6.28, s: (R() < .55 ? .45 : .8 + R() * .7) * big * (nib > 1 ? 1.05 : .8), k: Math.floor(R() * 16) });
    }
  }
  for (const c of out) { c.rx = c.hx; c.ry = c.hy; }
  return out;
}
export function chipSprites(material) {
  const m = MATERIALS[material], R = random(5);
  return Array.from({ length: 16 }, (_, i) => {
    const c = canvas(48, 48), g = c.getContext('2d'), L = 9 + R() * 11, w = 3 + R() * 5, bow = (R() - .5) * 16; g.translate(24, 24); g.lineCap = 'round';
    const body = (dx, dy, style, lw) => { g.strokeStyle = style; g.lineWidth = lw; g.beginPath(); g.moveTo(-L + dx, dy); g.quadraticCurveTo(dx, bow + dy, L + dx, dy); g.stroke(); };
    body(2.5, 3.5, 'rgba(0,0,0,.3)', w + 1); body(0, 0, m.chips[i % 4], w); body(-.5, -w * .22, 'rgba(255,255,255,.35)', w * .25); return c;
  });
}

/* ---------- Smoke, sparks and airborne dust ---------- */

export class Air {
  constructor() { this.p = []; this.soft = canvas(64, 64); const g = this.soft.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(.5, 'rgba(255,255,255,.4)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); this.tint = {}; }
  puff(color) { if (!this.tint[color]) { const c = canvas(64, 64), g = c.getContext('2d'); g.drawImage(this.soft, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, 64, 64); this.tint[color] = c; } return this.tint[color]; }
  emit(kind, x, y, n, color, big = 1) {
    for (n = Math.floor(n + Math.random()); n > 0 && this.p.length < 170; n--) {
      const a = Math.random() * 6.28, v = Math.random();
      this.p.push(kind === 'spark' ? { kind, x, y, vx: Math.cos(a) * (12 + 40 * v), vy: Math.sin(a) * (12 + 40 * v), life: .12 + .22 * v, age: 0, size: .22 * big }
        : { kind, x: x + Math.cos(a) * .4, y: y + Math.sin(a) * .4, vx: (kind === 'smoke' ? -3 : 0) + Math.cos(a) * 3, vy: (kind === 'smoke' ? -13 : 0) + Math.sin(a) * 3.5, life: (kind === 'smoke' ? 1.1 : .45) * (.6 + v), age: 0, size: (kind === 'smoke' ? 1.6 : 1.8) * big, color });
    }
  }
  step(dt) { for (const p of this.p) { p.age += dt; p.x += (p.vx + (p.kind === 'smoke' ? Math.sin(p.age * 5 + p.y * .2) * 3 : 0)) * dt; p.y += p.vy * dt; } this.p = this.p.filter(p => p.age < p.life); }
  draw(cx) {
    for (const p of this.p) { const u = p.age / p.life;
      if (p.kind === 'spark') { cx.strokeStyle = `rgba(255,${200 - 120 * u | 0},${110 - 90 * u | 0},${1 - u})`; cx.lineWidth = p.size; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * .025, p.y - p.vy * .025); cx.stroke(); continue; }
      const r = p.size * (1 + u * (p.kind === 'smoke' ? 4.5 : 2.2)); cx.globalAlpha = (p.kind === 'smoke' ? .3 : .34) * (1 - u) * Math.min(1, u * 8); cx.drawImage(this.puff(p.color), p.x - r, p.y - r, 2 * r, 2 * r); }
    cx.globalAlpha = 1;
  }
}

/* ---------- Tool heads, drawn from the point (0,0) back along +x ---------- */

export function drawTool(cx, tool, { ink, spin, on, nib }) {
  const rr = (x, y, w, h, r, f) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fillStyle = f; cx.fill(); };
  const steel = (a, b) => { const g = cx.createLinearGradient(0, a, 0, b); g.addColorStop(0, '#fbfbfa'); g.addColorStop(.35, '#d3d5d6'); g.addColorStop(1, '#76797c'); return g; };
  if (tool === 'laser') {
    cx.fillStyle = steel(-3, 3); cx.beginPath(); cx.moveTo(1.6, -.55); cx.lineTo(7, -2.5); cx.lineTo(7, 2.5); cx.lineTo(1.6, .55); cx.fill();
    rr(6.8, -2.9, 2.2, 5.8, .6, '#c79a4b'); rr(9, -3.1, 14, 6.2, 1.2, steel(-3.1, 3.1)); for (let i = 0; i < 6; i++) rr(12 + i * 1.7, -3.5, .8, 7, .3, '#2a2c2e');
    rr(9.6, -3.1, 1, 6.2, .2, on ? '#ff4a2a' : '#5c2a22');
  } else {
    const r = Math.max(.55, Math.min(1.5, nib * .55)); rr(0, -r, 7, 2 * r, r * .5, steel(-r, r));
    cx.save(); cx.beginPath(); cx.rect(.2, -r, 5, 2 * r); cx.clip(); cx.strokeStyle = '#3c3f42'; cx.lineWidth = r * .55; for (let i = -2; i < 6; i++) { const x = i * 1.7 + spin % 1.7; cx.beginPath(); cx.moveTo(x, r); cx.lineTo(x + 1.5, -r); cx.stroke(); } cx.restore();
    cx.fillStyle = '#54585c'; cx.beginPath(); cx.moveTo(6, -1.6); cx.lineTo(9, -2.8); cx.lineTo(9, 2.8); cx.lineTo(6, 1.6); cx.fill();
    rr(8.6, -3.2, 2.6, 6.4, .5, steel(-3.2, 3.2)); const f = (Math.sin(spin * 2.4) * 1.9); rr(8.8, f - .35, 2.2, .7, .2, '#5b5e61');
    rr(11.2, -4, 14, 8, 1.4, '#2b2d30'); rr(11.2, -3.4, 14, 1.2, .6, '#5a5e62'); rr(22, -4, 1.4, 8, .3, '#ff8a1f');
  }
}
