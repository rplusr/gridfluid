import { SHEET, ALT, source, compile } from './font.js';
const named = ch => ch === ALT['&'] ? 'alternate &' : ch;
import { TOOLS, MATERIALS, PASSES, FLIGHT, sheet, mark, Heat, chips, chipSprites, Air, drawTool } from './tools.js';

const $ = id => document.getElementById(id);
const INKS = { Blue: '#1d4fe0', Black: '#17181a', Red: '#d8322f', White: '#f4f4f2' };
const PAPERS = { White: '#f5f5f2', Grey: '#d9d9d6', Black: '#0c0c0d' };
const DOWN = 0.09;                       // seconds to lower or raise the pen
const ACC = 1800, JOLT = 0.04;           // mm/s², and how briskly corners are taken

const S = {
  mode: 'sheet', letter: 'g', speed: 50, nib: 50, ink: 'Blue', paper: 'White',
  tool: 'laser', material: 'Birch', force: 50, heat: false, dust: true,
  machine: true, points: false, travel: false, frac: 0.27, playing: true,
  text: '[GRIDFLUID]\n^MODEL^ Line Cutter {1}\n^LINE^ One stroke & lift\nCell width {600}\nDrawn in CODE',
};
let job, T = 0, last = 0, layers = [], layerDone = 0, view;
let wood, woodKey, heat, air = new Air(), bits = [], sprites, spritesFor, dust, dustDone = 0, spin = 0, seenT = 0;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- Layout: characters to strokes on paper, in mm ---------- */

const portrait = () => innerWidth < 600;
const compiled = new Map();
const code = ch => {
  if (!compiled.has(ch)) { const s = source(ch); compiled.set(ch, s && compile(s)); }
  return compiled.get(ch);
};

function layout() {
  const [w, h] = portrait() ? [210, 297] : [297, 210];
  const items = [], guides = [];
  const put = (ch, strokes, x, y, s) => items.push({ ch, strokes, x, y, s });

  if (S.mode === 'sheet') {
    const cols = portrait() ? 10 : 15, rows = Math.ceil(SHEET.length / cols), m = 12;
    const cw = (w - 2 * m) / cols, rh = (h - 2 * m) / rows, s = Math.min(cw / 760, rh / 1290);
    SHEET.forEach((ch, i) => put(ch, code(ch), m + (i % cols) * cw + (cw - 600 * s) / 2, m + Math.floor(i / cols) * rh + rh / 2 + 345 * s, s));
    for (let c = 0; c <= cols; c++) guides.push([m + c * cw, m - 2, m + c * cw, h - m + 2]);
    for (let r = 0; r <= rows; r++) guides.push([m - 2, m + r * rh, w - m + 2, m + r * rh]);
    return { w, h, items, guides, cw, rh, m, cols, feed: 130 };
  }
  if (S.mode === 'letter') {
    const s = Math.min(h / 1420, w / 900), x = w / 2 - 300 * s, y = h / 2 + 330 * s;
    if (code(S.letter)) put(S.letter, code(S.letter), x, y, s);
    return { w, h, items, guides, big: { x, y, s }, feed: 75 };
  }

  // Words. [x] draws a box, {x} a pill, ^x^ sets small raised letters.
  const lines = S.text.split('\n').map(line => {
    const run = []; let x = 0;
    for (const part of line.match(/\[[^\]]+\]|\{[^}]+\}|\^[^^]+\^|[^[{^]+|./g) || []) {
      const kind = part.length > 2 && { '[': 'box', '{': 'pill', '^': 'small' }[part[0]];
      const body = [...(kind ? part.slice(1, -1) : part)], k = kind === 'small' ? 0.56 : 1;
      const frame = kind === 'box' || kind === 'pill', x0 = x;
      if (frame) x += kind === 'box' ? 90 : 170;
      for (const ch of body) {
        if (ch !== ' ') run.push({ ch, strokes: code(ch) || code('?'), x, y: k < 1 ? 700 * (1 - k) : 0, k });
        x += (k < 1 ? 690 : 640) * k;
      }
      if (frame) {
        x += (kind === 'box' ? 90 : 170) - 40;
        const top = 860, bot = -160;
        let l = x0, r = x;
        const R = kind === 'box' ? 90 : (top - bot) / 2;
        if (kind === 'pill' && r - l < top - bot) { const c = (l + r) / 2; l = c - R; r = c + R; }
        const n = v => Math.round(v);
        run.push({ ch: kind === 'box' ? 'Box' : 'Pill', frame: true, x: 0, y: 0, k: 1, strokes: compile(
          `M ${n(l + R)} ${top} L ${n(r - R)} ${top} H ${n(r)} ${top - R} L ${n(r)} ${bot + R} V ${n(r - R)} ${bot} L ${n(l + R)} ${bot} H ${n(l)} ${bot + R} L ${n(l)} ${top - R} V ${n(l + R)} ${top}`) });
      }
    }
    return { run, w: Math.max(x - 40, 1), tall: run.some(r => r.frame) };
  });
  while (lines.length > 1 && !lines.at(-1).run.length) lines.pop();
  const LEAD = 1330, block = (lines.length - 1) * LEAD + 700;
  const s = Math.min((w - 44) / Math.max(...lines.map(l => l.w)), (h - 60) / block, 0.022);
  let y = h / 2 - block * s / 2 + 700 * s;
  for (const l of lines) {
    const x = w / 2 - l.w * s / 2;
    for (const r of l.run) put(r.ch, r.strokes, x + r.x * s, y - r.y * s, s * r.k);
    y += LEAD * s;
  }
  return { w, h, items, guides, feed: 90 };
}

/* ---------- Motion: strokes to a timed path a real machine could follow ---------- */

const at = (p, t) => {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]];
};

// Give each point a time: slow for corners, speed up on straights, never exceed the feed.
function schedule(pts, feed, t0) {
  const n = pts.length, v = new Float64Array(n), d = new Float64Array(n);
  for (let i = 1; i < n; i++) d[i] = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (let i = 1; i < n - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const cos = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (d[i] * d[i + 1] || 1);
    const h = Math.sqrt(Math.max(0, (1 + Math.min(1, cos)) / 2));
    v[i] = Math.min(feed, h > 0.99999 ? feed : Math.sqrt(ACC * JOLT * h / (1 - h)));
  }
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * ACC * d[i]));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * ACC * d[i + 1]));
  let t = t0; pts[0][2] = t;
  for (let i = 1; i < n; i++) pts[i][2] = t += 2 * d[i] / Math.max(v[i] + v[i - 1], 4);
  return t;
}

function plan() {
  const L = layout(), ops = []; let t = 0, pen = [4, 4];
  const travel = to => {
    const d = Math.hypot(to[0] - pen[0], to[1] - pen[1]), n = Math.max(2, Math.ceil(d / 2)), pts = [];
    for (let i = 0; i <= n; i++) pts.push([pen[0] + (to[0] - pen[0]) * i / n, pen[1] + (to[1] - pen[1]) * i / n, 0]);
    ops.push({ kind: 'move', t0: t, pts, t1: t = schedule(pts, L.feed * 2.5, t) }); pen = to;
  };
  L.items.forEach((it, item) => it.strokes.forEach((st, line) => {
    const pts = [], path = new Path2D(), X = x => it.x + x * it.s, Y = y => it.y - y * it.s;
    st.segs.forEach((g, i) => {
      const p = g.p, len = Math.hypot(p[6] - p[0], p[7] - p[1]) * it.s;
      if (!i) { path.moveTo(X(p[0]), Y(p[1])); pts.push([X(p[0]), Y(p[1]), 0, g.token]); }
      if (g.kind === 'line') path.lineTo(X(p[6]), Y(p[7]));
      else path.bezierCurveTo(X(p[2]), Y(p[3]), X(p[4]), Y(p[5]), X(p[6]), Y(p[7]));
      const n = Math.min(90, Math.max(g.kind === 'line' ? 6 : 12, Math.ceil(len / 0.6)));
      for (let k = 1; k <= n; k++) { const q = at(p, k / n); pts.push([X(q[0]), Y(q[1]), 0, g.token]); }
    });
    if (!pts.length) return;
    travel(pts[0]);
    ops.push({ kind: 'down', t0: t, t1: t += DOWN, item, line });
    ops.push({ kind: 'draw', t0: t, pts, path, item, line, t1: t = schedule(pts, L.feed, t) });
    ops.push({ kind: 'up', t0: t, t1: t += DOWN, item, line }); pen = pts.at(-1);
  }));
  travel([4, 4]);
  return { ...L, ops, total: t, draws: ops.filter(o => o.kind === 'draw') };
}

// First op still running at time t.
function opAt(t) {
  let a = 0, b = job.ops.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (job.ops[m].t1 < t) a = m + 1; else b = m; }
  return a;
}
function pointAt(op, t) {
  const p = op.pts; let a = 1, b = p.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (p[m][2] < t) a = m + 1; else b = m; }
  const u = Math.min(1, Math.max(0, (t - p[a - 1][2]) / (p[a][2] - p[a - 1][2] || 1)));
  return { i: a, x: p[a - 1][0] + (p[a][0] - p[a - 1][0]) * u, y: p[a - 1][1] + (p[a][1] - p[a - 1][1]) * u };
}

/* ---------- Drawing ---------- */

const cv = $('bed'), cx = cv.getContext('2d');
const PAD = { l: 13, r: 13, t: 15, b: 15 };

function size() {
  const W = job.w + PAD.l + PAD.r, H = job.h + PAD.t + PAD.b, box = cv.parentElement;
  let w = box.clientWidth;
  if (innerWidth >= 900) w = Math.min(w, box.clientHeight * W / H);
  const dpr = Math.min(devicePixelRatio || 1, 2.5);
  cv.style.width = w + 'px'; cv.style.height = w * H / W + 'px';
  cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr * H / W);
  view = { k: cv.width / W, px: W / w };          // device px per mm, mm per css px
  const fresh = () => Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
  layers = Array.from({ length: PASSES[S.tool] }, fresh); layerDone = 0; dust = fresh(); dustDone = 0;
  const key = S.material + job.w; if (woodKey !== key) { wood = sheet(S.material, job.w, job.h); woodKey = key; }
  if (spritesFor !== S.material) { sprites = chipSprites(S.material); spritesFor = S.material; }
}
const paperSpace = c => c.setTransform(view.k, 0, 0, view.k, PAD.l * view.k, PAD.t * view.k);
const how = o => ({ nib: nibMM(), force: S.force / 100, material: S.material, ink: INKS[S.ink], ends: o && [o.pts[0], o.pts.at(-1)] });
const nibMM = () => S.nib / 100 * (S.mode === 'letter' ? 5 : 1);
const dark = () => S.tool === 'pen' ? S.paper === 'Black' : !!MATERIALS[S.material].dark;

function rr(x, y, w, h, r, fill) { cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fillStyle = fill; cx.fill(); }

function drawMachineBase() {
  const { w, h } = job;
  cx.setTransform(view.k, 0, 0, view.k, 0, 0);
  cx.fillStyle = S.tool === 'cnc' ? '#8d9194' : '#37393c'; cx.fillRect(0, 0, w + 26, h + 30);
  if (S.tool === 'cnc') for (let y = 4; y < h + 30; y += 15) { cx.fillStyle = '#74787b'; cx.fillRect(0, y, w + 26, 3.4); cx.fillStyle = '#4e5154'; cx.fillRect(0, y + .9, w + 26, 1.6); cx.fillStyle = '#b9bcbe'; cx.fillRect(0, y + 3.4, w + 26, .3); }
  if (S.tool === 'laser') {                          // honeycomb bed
    cx.strokeStyle = '#55595d'; cx.lineWidth = .35; cx.beginPath(); const a = 2.2, q = a * Math.sqrt(3);
    for (let j = 0, y = 0; y < h + 32; y += a * 1.5, j++) for (let x = j % 2 ? q / 2 : 0; x < w + 28; x += q) { if (x > 17 && x < w + 9 && y > 19 && y < h + 11) continue; cx.moveTo(x, y - a); cx.lineTo(x + q / 2, y - a / 2); cx.lineTo(x + q / 2, y + a / 2); cx.moveTo(x, y - a); cx.lineTo(x - q / 2, y - a / 2); }
    cx.stroke();
  }
  cx.setTransform(view.k, 0, 0, view.k, PAD.l * view.k, PAD.t * view.k);
  if (S.machine) for (const y of [-9.5, h + 5.5]) {
    rr(-8, y, w + 16, 4, 2, '#1f2022'); rr(-7, y + 1.2, w + 14, 0.8, 0.4, '#85888c');
  }
  rr(0.8, 1.2, w, h, 1, '#0005');
  if (S.tool === 'pen') return rr(0, 0, w, h, 0.8, PAPERS[S.paper]);
  rr(1.6, 2.2, w, h, 1, '#0006'); cx.drawImage(wood, 0, 0, w, h);
  cx.lineWidth = 0.5; cx.strokeStyle = '#fff5'; cx.beginPath(); cx.moveTo(0.2, h); cx.lineTo(0.2, 0.2); cx.lineTo(w, 0.2); cx.stroke();
}
function drawClamps() {
  const { w, h } = job;
  for (const [x, y] of [[-6, 16], [w - 6, 16], [-6, h - 24], [w - 6, h - 24]]) {
    rr(x + .8, y + 1.2, 12, 8, 1.6, '#0005'); rr(x, y, 12, 8, 1.6, '#303336'); rr(x + .6, y + .5, 10.8, .7, .35, '#6b6f73');
    cx.beginPath(); cx.arc(x + 6, y + 4, 2.1, 0, 7); cx.fillStyle = '#c4c7c9'; cx.fill(); cx.beginPath(); for (let i = 0; i < 6; i++) cx.lineTo(x + 6 + 1.1 * Math.cos(i * 1.047), y + 4 + 1.1 * Math.sin(i * 1.047)); cx.fillStyle = '#3b3e41'; cx.fill();
  }
}

function drawGuides(op, p) {
  const tone = dark() ? '#ffffff' : '#101820';
  cx.lineWidth = view.px; cx.strokeStyle = tone; cx.fillStyle = tone; cx.setLineDash([]);
  cx.globalAlpha = 0.16; cx.beginPath();
  for (const [a, b, c, d] of job.guides) { cx.moveTo(a, b); cx.lineTo(c, d); }
  cx.stroke();
  if (job.big && job.items.length) {
    const { x, y, s } = job.big, f = Math.max(5, 13 * view.px);
    cx.font = `400 ${f}px "DM Mono",monospace`; cx.textBaseline = 'middle';
    const l = x - 14 * s, r = x + 614 * s;
    for (const [v, name] of [[700, '700'], [500, '500'], [0, '0'], [-240, '−240']]) {
      cx.globalAlpha = 0.35; cx.setLineDash(v ? [2, 2] : []);
      cx.beginPath(); cx.moveTo(l, y - v * s); cx.lineTo(r, y - v * s); cx.stroke();
      cx.globalAlpha = 0.7; cx.textAlign = 'right'; cx.fillText(name, l - 5, y - v * s);
    }
    cx.setLineDash([]); cx.globalAlpha = 0.35; cx.beginPath();
    for (let v = -200; v <= 900; v += 50) { cx.moveTo(l, y - v * s); cx.lineTo(l - (v % 100 ? 1.5 : 3), y - v * s); }
    cx.moveTo(l, y - 920 * s); cx.lineTo(l, y + 220 * s); cx.moveTo(r, y - 920 * s); cx.lineTo(r, y + 220 * s); cx.stroke();
    let a = 1e9, b = -1e9;
    for (const o of job.draws) for (const q of o.pts) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); }
    const dy = y + 290 * s, label = `Width ${Math.round((b - a) / s)}`;
    cx.globalAlpha = 0.7; cx.textAlign = 'center'; cx.fillText(label, (a + b) / 2, dy);
    const tw = cx.measureText(label).width / 2 + 3, mid = (a + b) / 2;
    cx.beginPath(); cx.moveTo(a, dy - 2.5); cx.lineTo(a, dy + 2.5); cx.moveTo(b, dy - 2.5); cx.lineTo(b, dy + 2.5);
    if (mid - tw > a) { cx.moveTo(a, dy); cx.lineTo(mid - tw, dy); cx.moveTo(mid + tw, dy); cx.lineTo(b, dy); }
    cx.stroke();
  }
  cx.globalAlpha = 1;
}

function drawPoints(done, op) {
  const big = S.mode === 'letter', r = big ? 1.5 : Math.max(0.35, 1.3 * view.px);
  const paper = '#f7f7f4', ink = S.tool === 'pen' ? INKS[S.ink] : '#1d4fe0', line = dark() ? '#fff' : '#101820';
  const nodes = [];
  cx.lineWidth = view.px; cx.strokeStyle = line; cx.globalAlpha = 0.5; cx.beginPath();
  for (let d = 0; d <= done && d < job.draws.length; d++) {
    const o = job.draws[d], it = job.items[o.item]; if (d === done && op !== o) break;
    const X = x => it.x + x * it.s, Y = y => it.y - y * it.s, tok = d === done ? o.pts[pointAt(o, T).i][3] : 1e9;
    for (const g of it.strokes[o.line].segs) {
      const p = g.p; if (g.token > tok) break;
      nodes.push([X(p[0]), Y(p[1])]); if (d < done) nodes.push([X(p[6]), Y(p[7])]);
      if (g.kind === 'curve') for (const [a, b] of [[0, 2], [6, 4]]) {
        cx.moveTo(X(p[a]), Y(p[a + 1])); cx.lineTo(X(p[b]), Y(p[b + 1]));
        cx.moveTo(X(p[b]) + r * 0.5, Y(p[b + 1])); cx.arc(X(p[b]), Y(p[b + 1]), r * 0.5, 0, 7);
      }
    }
  }
  cx.stroke(); cx.globalAlpha = 1; cx.fillStyle = paper; cx.strokeStyle = ink; cx.lineWidth = r * 0.6;
  for (const [x, y] of nodes) { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke(); }
}

function drawGantry(x, y, up) {
  const h = job.h, bx = x + 13, lift = up * 2.2;
  // beam across the bed
  rr(bx + 2.2, -11, 9, h + 22, 1.5, '#0003');
  const g = cx.createLinearGradient(bx, 0, bx + 9, 0);
  g.addColorStop(0, '#f0f0ee'); g.addColorStop(0.25, '#cfd0d0'); g.addColorStop(1, '#8f9295');
  rr(bx, -11, 9, h + 22, 1.5, g);
  rr(bx + 3.6, -5, 1.8, h + 10, 0.9, '#3a3c3f');
  for (const e of [-12, h + 3]) { rr(bx - 2, e, 13, 9, 2, '#1f2022'); cx.beginPath(); cx.arc(bx + 4.5, e + 4.5, 1.4, 0, 7); cx.fillStyle = '#6d7074'; cx.fill(); }
  if (S.tool !== 'pen') {
    cx.lineCap = 'round'; cx.strokeStyle = '#0003'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(x + 5 + lift, y + lift); cx.lineTo(x + 18, y - 7 + lift); cx.stroke();
    rr(bx - 4 + 1.2, y - 20 + 1.8, 18, 18, 2.5, '#0004'); rr(bx - 4, y - 20, 18, 18, 2.5, '#2a2c2e'); rr(bx - 3.2, y - 19.4, 16.4, 1, .5, '#5b5e62');
    cx.save(); cx.translate(x, y - (S.tool === 'cnc' ? lift : 0)); cx.rotate(-Math.PI * .19); drawTool(cx, S.tool, { spin, on: !up, nib: nibMM() }); cx.restore(); return;
  }
  // pen shadow stays on the paper while the pen lifts
  cx.lineCap = 'round'; cx.strokeStyle = '#0003'; cx.lineWidth = 2.6;
  cx.beginPath(); cx.moveTo(x + 2 + lift, y - 1 + lift); cx.lineTo(x + 15, y - 8 + lift); cx.stroke();
  // carriage
  rr(bx - 3 + 1, y - 17 + 1.4, 15, 15, 2.5, '#0004');
  rr(bx - 3, y - 17, 15, 15, 2.5, '#2a2c2e'); rr(bx - 2.2, y - 16.4, 13.4, 1, 0.5, '#5b5e62');
  // pen, tip exactly on the point
  cx.save(); cx.translate(x, y - lift); cx.rotate(-Math.PI * 0.19);
  cx.fillStyle = '#c9cacb'; cx.beginPath(); cx.moveTo(0, -0.25); cx.lineTo(4, -1.3); cx.lineTo(4, 1.3); cx.lineTo(0, 0.25); cx.fill();
  rr(4, -2, 17, 4, 1, '#f3f3f1'); rr(4, 0.6, 17, 1.4, 0.7, '#bdbfc0'); rr(4, -2, 2.4, 4, 0.6, INKS[S.ink]); rr(19.5, -2.3, 5, 4.6, 1.2, INKS[S.ink]);
  rr(10, -3.2, 4, 6.4, 1.2, '#1b1c1e');
  cx.restore();
}

// Glowing line behind the beam, cooling from white to red, over the spreading heat.
function drawHeat(op, pos) {
  cx.save(); cx.beginPath(); cx.rect(0, 0, job.w, job.h); cx.clip(); heat.draw(cx, S.heat); cx.restore(); if (S.heat || still) return;
  const span = 0.55 * rate(), w = nibMM(); cx.lineCap = 'round';
  for (let i = opAt(Math.max(0, T - span)), e = opAt(T); i <= e; i++) {
    const o = job.ops[i]; if (o.kind !== 'draw') continue;
    for (let k = 1; k < o.pts.length; k++) {
      const a = o.pts[k - 1], b = o.pts[k]; if (b[2] < T - span) continue; if (a[2] >= T) break;
      const v = 1 - (T - Math.min(T, b[2])) / span, end = b[2] > T ? [pos.x, pos.y] : b;
      cx.strokeStyle = `rgba(255,${60 + 180 * v * v | 0},${10 + 190 * v ** 5 | 0},${v * .95})`; cx.lineWidth = w * (.75 + .35 * v); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(end[0], end[1]); cx.stroke();
    }
  }
}

const chip = (c, b, x, y, s, a) => { c.save(); c.translate(x, y); c.rotate(a); c.drawImage(sprites[b.k], -1.1 * s, -1.1 * s, 2.2 * s, 2.2 * s); c.restore(); };
const bornBy = t => { let a = 0, b = bits.length; while (a < b) { const m = (a + b) >> 1; bits[m].t <= t ? a = m + 1 : b = m; } return a; };
function drawDust() {
  const landed = bornBy(T - FLIGHT), c = dust.getContext('2d');
  if (landed < dustDone) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, dust.width, dust.height); dustDone = 0; }
  if (dustDone < landed) { paperSpace(c); for (; dustDone < landed; dustDone++) { const b = bits[dustDone]; chip(c, b, b.rx, b.ry, b.s, b.a); } }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(dust, 0, 0); paperSpace(cx);
  for (let i = landed, e = bornBy(T); i < e; i++) { const b = bits[i], u = (T - b.t) / FLIGHT, k = 1 - (1 - u) ** 2, h = Math.sin(u * Math.PI); chip(cx, b, b.x + (b.rx - b.x) * k, b.y + (b.ry - b.y) * k - h * 2.5, b.s * (1 + h * .7), b.a + (1 - u) * 9); }
}
const settle = () => { for (const b of bits) { b.rx = b.hx; b.ry = b.hy; } dustDone = Infinity; };

// Everything that lives in real time: heat spreading, smoke, a turning bit.
function react(dt) {
  if (S.tool === 'pen') return false;
  const jump = T < seenT || T - seenT > rate() * .2 + .02;
  if (T < seenT && T === 0) settle();
  if (jump) { heat.clear(); air.p = []; }
  else if (T > seenT) {
    const w = nibMM(), big = Math.sqrt(w / .5), steps = Math.min(60, Math.max(2, Math.ceil((T - seenT) * job.feed / 1))), was = [];
    let at, dist = 0;
    for (let i = 1; i <= steps; i++) { const t = seenT + (T - seenT) * i / steps, o = job.ops[opAt(t)]; if (o.kind !== 'draw') { at = null; continue; } const p = pointAt(o, t), d = at ? Math.hypot(p.x - at.x, p.y - at.y) : .2; dist += d; if (S.tool === 'laser') heat.add(p.x, p.y, d * (.35 + S.force / 70) * Math.min(3, big)); at = p; }
    if (at && !still) {
      if (S.tool === 'laser') { air.emit('smoke', at.x, at.y, dt * (14 + S.force * .45), dark() ? '#c9ccd0' : '#6f6a66', big * .9); air.emit('spark', at.x, at.y, dt * (6 + S.force * .5), '', big); }
      else if (S.dust) air.emit('dust', at.x, at.y, dt * 26, MATERIALS[S.material].chips[0], big * .8);
    }
    if (S.tool === 'cnc') spin += dt * 31;
  }
  seenT = T; heat.step(dt); air.step(dt);
  return heat.peak > 0 && S.tool === 'laser' || air.p.length > 0;
}

let shown = '';
function render() {
  const oi = opAt(T), op = job.ops[oi];
  let done = 0; { let a = 0, b = job.draws.length; while (a < b) { const m = (a + b) >> 1; if (job.draws[m].t1 <= T) a = m + 1; else b = m; } done = a; }
  const wipe = c => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); };
  if (done < layerDone) { layers.forEach(wipe); layerDone = 0; }
  if (layerDone < done) {
    layers.forEach((l, k) => { const c = l.getContext('2d'); paperSpace(c); for (let d = layerDone; d < done; d++) mark(c, S.tool, k, job.draws[d].path, how(job.draws[d])); });
    layerDone = done;
  }

  const pos = op.pts ? pointAt(op, T) : (() => { const q = op.kind === 'down' ? job.ops[oi + 1].pts[0] : job.ops[oi - 1].pts.at(-1); return { x: q[0], y: q[1] }; })();
  const u = Math.min(1, (T - op.t0) / (op.t1 - op.t0 || 1));
  const up = { draw: 0, move: 1, down: 1 - u, up: u }[op.kind];

  drawMachineBase(); drawGuides();
  if (S.travel) {
    cx.strokeStyle = dark() ? '#fff' : '#101820'; cx.globalAlpha = 0.45; cx.lineWidth = view.px; cx.setLineDash([1.4, 1.4]); cx.beginPath();
    for (let i = 0; i <= oi; i++) if (job.ops[i].kind === 'move') { const p = job.ops[i].pts, e = i === oi ? [pos.x, pos.y] : p.at(-1); cx.moveTo(p[0][0], p[0][1]); cx.lineTo(e[0], e[1]); }
    cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1;
  }
  let live = null;
  if (op.kind === 'draw') { live = new Path2D(); live.moveTo(op.pts[0][0], op.pts[0][1]); for (let i = 1; i < pos.i; i++) live.lineTo(op.pts[i][0], op.pts[i][1]); live.lineTo(pos.x, pos.y); }
  layers.forEach((l, k) => {
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(l, 0, 0); paperSpace(cx);
    if (live) mark(cx, S.tool, k, live, { ...how(), ends: [op.pts[0]] });
  });
  if (S.tool === 'laser') drawHeat(op, pos);
  if (S.tool === 'cnc') { if (S.dust) drawDust(); drawClamps(); }
  if (S.points) drawPoints(done, op);
  if (S.machine) drawGantry(pos.x, pos.y, up);
  if (S.tool === 'laser' && op.kind === 'draw' && !S.heat) {        // the spot itself
    const r = 3.2 * Math.sqrt(nibMM() / .5) * (.7 + S.force / 160), g = cx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(.14, '#fff6d8'); g.addColorStop(.3, 'rgba(255,170,60,.75)'); g.addColorStop(1, 'rgba(255,70,10,0)'); cx.fillStyle = g; cx.fillRect(pos.x - r, pos.y - r, 2 * r, 2 * r);
  }
  air.draw(cx);

  // panel
  const f = job.total ? T / job.total : 1, end = T >= job.total;
  $('progress').value = f * 1000; $('progress').parentElement.style.setProperty('--p', f * 100 + '%');
  $('progresso').textContent = `${done} of ${job.draws.length} stroke${job.draws.length === 1 ? '' : 's'}`;
  let tgt = op; for (let i = oi; !('item' in tgt) && i < job.ops.length; i++) tgt = job.ops[i];
  if (!('item' in tgt)) tgt = job.draws.at(-1);
  if (tgt) showCode(tgt.item, end || op.kind === 'up' || (op.kind === 'move' && oi === job.ops.length - 1) ? tgt.line + 1 : tgt.line, op.kind === 'draw' ? op.pts[pos.i][3] : -1);
  if (tgt) { const c = job.items[tgt.item].ch; $('now').textContent = `${end ? 'Drew' : 'Drawing'} ${c.length > 3 || c === 'Box' ? 'a ' + c.toLowerCase() : named(c)}`; }
  $('where').textContent = end ? 'Finished' : `${up > 0.5 ? TOOLS[S.tool].off : TOOLS[S.tool].on}, x ${pos.x.toFixed(1)}  y ${(job.h - pos.y).toFixed(1)} mm`;
}

const svgPath = (st, f = v => v) => {
  let d = ''; st.segs.forEach((g, i) => { const p = g.p.map((v, k) => f(v, k % 2)); if (!i) d += `M${p[0]} ${p[1]}`; d += g.kind === 'line' ? `L${p[6]} ${p[7]}` : `C${p.slice(2).join(' ')}`; }); return d;
};
const flip = (v, y) => Math.round((y ? -v : v) * 100) / 100;

function showCode(item, line, token) {
  const it = job.items[item], key = it.ch + item;
  if (shown !== key) {
    shown = key; 
    const box = $('lines'); box.replaceChildren(...it.strokes.map(st => {
      const d = document.createElement('div');
      d.append(...st.tokens.flatMap(t => { const s = document.createElement('span'); s.textContent = t; return [s, ' ']; })); return d;
    })); box.scrollTop = 0;
    const frame = [...it.ch].length > 1;
    $('glyph').innerHTML = frame ? `<rect x="0" y="-700" width="600" height="600" rx="${it.ch === 'Box' ? 60 : 300}"/>` : it.strokes.map(s => `<path d="${svgPath(s, flip)}"/>`).join('');
  }
  const paths = $('glyph').children;
  [...$('lines').children].forEach((d, i) => {
    d.className = i < line ? 'done' : i === line ? 'line' : '';
    if (paths[i] && paths[i].tagName === 'path') paths[i].setAttribute('class', i < line ? '' : i === line ? 'hot' : 'todo');
    [...d.children].forEach((s, k) => s.className = i === line && k === token ? 'hot' : '');
    if (i === line) { const b = $('lines'); if (d.offsetTop - b.offsetTop + d.offsetHeight > b.scrollTop + b.clientHeight) b.scrollTop = d.offsetTop - b.offsetTop; }
  });
}

/* ---------- Clock ---------- */

const rate = () => 0.1 * 200 ** (S.speed / 100);   // 0.1x to 20x
let raf = 0;
function tick(now) {
  raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.playing) { T = Math.min(job.total, T + dt * rate()); if (T >= job.total) setPlay(false); }
  const alive = react(dt); render(); if (S.playing || alive) kick();
}
function kick() { if (!raf) { if (!S.playing && performance.now() - last > 100) last = performance.now(); raf = requestAnimationFrame(tick); } }
function setPlay(on) {
  S.playing = on; if (on) { if (T >= job.total) T = 0; last = performance.now(); }
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
  $('playicon').setAttribute('d', on ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5l11 7-11 7z'); kick();
}
function rebuild(frac = 0, play = true) { job = plan(); shown = ''; heat = new Heat(job.w, job.h); air.p = []; bits = S.tool === 'cnc' ? chips(job, nibMM()) : []; size(); T = seenT = frac * job.total; setPlay(play && job.items.length > 0); }

/* ---------- Controls ---------- */

function sync() {
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === S.mode));
  document.querySelectorAll('.only').forEach(e => e.hidden = !e.classList.contains(S.mode));
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === S.tool));
  document.querySelectorAll('[data-for]').forEach(e => e.hidden = !e.dataset.for.split(' ').includes(S.tool));
  $('widthname').textContent = TOOLS[S.tool].width; $('forcename').textContent = TOOLS[S.tool].force; $('force').value = S.force;
  cv.style.touchAction = S.tool === 'cnc' ? 'pan-y' : 'manipulation';
  for (const k of ['machine', 'points', 'travel', 'heat', 'dust']) $(k).setAttribute('aria-pressed', S[k]);
  $('text').value = S.text; $('letter').value = S.letter; $('speed').value = S.speed; $('nib').value = S.nib; tiles();
  swatches('inks', INKS, 'ink', 'Ink'); S.tool === 'pen' ? swatches('papers', PAPERS, 'paper', 'Paper') : swatches('papers', Object.fromEntries(Object.entries(MATERIALS).map(([n, m]) => [n, m.c])), 'material', 'Material');
}
function tiles() {
  const r = rate(); $('speedo').textContent = (r < 1 ? r.toFixed(1) : r < 10 ? +r.toFixed(1) : Math.round(r)) + '×';
  $('forceo').textContent = S.tool === 'cnc' ? (S.force / 25).toFixed(1) + ' mm' : S.force + '%'; $('force').parentElement.style.setProperty('--p', S.force + '%');
  $('nibo').textContent = +nibMM().toFixed(2) + ' mm';
  $('speed').parentElement.style.setProperty('--p', S.speed + '%'); $('nib').parentElement.style.setProperty('--p', (S.nib - 15) / 1.35 + '%');
}
function swatches(id, set, key, noun) {
  $(id).classList.toggle('sq', key !== 'ink'); $(id).setAttribute('aria-label', noun);
  $(id).replaceChildren(...Object.entries(set).map(([name, c]) => {
    const b = document.createElement('button'); b.style.setProperty('--c', c); b.setAttribute('aria-label', `${noun}: ${name}`); b.title = `${name} ${noun.toLowerCase()}`; b.setAttribute('aria-pressed', S[key] === name);
    b.onclick = () => {
      S[key] = name;                      // never leave invisible ink on the paper
      if (key === 'paper') { if (name === 'Black' && S.ink !== 'Red') S.ink = 'White'; if (name !== 'Black' && S.ink === 'White') S.ink = 'Black'; }
      else if (key === 'ink' && name === 'White') S.paper = 'Black'; else if (key === 'ink' && S.paper === 'Black' && name !== 'Red') S.paper = 'White';
      sync(); repaint();
    }; return b;
  }));
}
function repaint() { size(); kick(); }
function mode(m) { S.mode = m; S.points = m === 'letter'; if (m === 'letter') S.speed = Math.min(S.speed, 40); else if (S.speed === 40) S.speed = 50; sync(); rebuild(); }
function letter(ch) { if (!ch || !code(ch)) return false; S.letter = ch; $('letter').value = ch; rebuild(); return true; }

document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => mode(b.dataset.mode));
$('play').onclick = () => setPlay(!S.playing);
$('restart').onclick = () => { T = 0; setPlay(true); };
$('next').onclick = () => { setPlay(false); const o = job.draws.find(o => o.t1 > T + 1e-6); T = o ? o.t1 : job.total; kick(); };
$('back').onclick = () => { setPlay(false); const o = job.draws.findLast(o => o.t0 < T - 1e-6); T = o ? o.t0 : 0; kick(); };
let resume = false;
$('progress').addEventListener('pointerdown', () => { resume = S.playing; setPlay(false); });
$('progress').addEventListener('change', () => { if (resume && T < job.total) setPlay(true); resume = false; });
$('progress').addEventListener('pointercancel', () => { if (resume) setPlay(true); resume = false; });
$('progress').oninput = e => { T = e.target.value / 1000 * job.total; kick(); };
$('speed').oninput = e => { S.speed = +e.target.value; tiles(); };
$('nib').oninput = e => { S.nib = +e.target.value; tiles(); if (S.tool === 'cnc') bits = chips(job, nibMM()); repaint(); };
$('force').oninput = e => { S.force = +e.target.value; tiles(); repaint(); };
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { if (S.tool === b.dataset.tool) return; S.tool = b.dataset.tool; sync(); rebuild(T >= job.total ? 0 : T / job.total, S.playing || T >= job.total); });
for (const k of ['machine', 'points', 'travel', 'heat', 'dust']) $(k).onclick = () => { S[k] = !S[k]; sync(); kick(); };
let wait; $('text').oninput = e => {
  S.text = e.target.value; clearTimeout(wait);
  const bad = [...new Set([...S.text].filter(c => c.trim() && !'[]{}^'.includes(c) && !code(c)))];
  note(bad.length ? `Not in the font yet, drawn as ?: ${bad.join(' ')}` : '');
  wait = setTimeout(() => rebuild(), 450);
};
document.querySelectorAll('[data-wrap]').forEach(b => b.onclick = () => {
  const t = $('text'), a = t.selectionStart, z = t.selectionEnd, [l, r] = b.dataset.wrap, mid = t.value.slice(a, z).trim() || 'A';
  t.setRangeText(l + mid + r, a, z, 'end'); t.focus(); t.dispatchEvent(new Event('input'));
});
$('letter').onfocus = e => e.target.select();
$('letter').oninput = e => { const v = [...e.target.value.normalize('NFC')].at(-1); if (!v) return; note(letter(v) ? '' : `${v} is not in the font yet.`); e.target.select(); };
const stepLetter = d => letter(SHEET[(SHEET.indexOf(S.letter) + d + SHEET.length) % SHEET.length]);
$('prevl').onclick = () => stepLetter(-1); $('nextl').onclick = () => stepLetter(1);
// Drag across the sheet to brush the sawdust away.
let brush = null, brushed = false;
const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * view.px - PAD.l, (e.clientY - r.top) * view.px - PAD.t]; };
cv.onpointerdown = e => { brushed = false; if (S.tool === 'cnc' && S.dust) brush = spot(e); };
addEventListener('pointerup', () => { brush = null; }); addEventListener('pointercancel', () => { brush = null; });
cv.onpointermove = e => {
  if (!brush) return; const [x, y] = spot(e), mx = x - brush[0], my = y - brush[1], go = Math.hypot(mx, my); if (go < 1.2) return; brushed = true;
  const n = Math.ceil(go / 5), R = 11;
  for (let s = 1; s <= n; s++) { const px = brush[0] + mx * s / n, py = brush[1] + my * s / n;
    for (let i = 0, end = Math.min(dustDone, bits.length); i < end; i++) { const b = bits[i], dx = b.rx - px, dy = b.ry - py, d = Math.hypot(dx, dy); if (d > R) continue; const f = (R - d) * (.5 + (i % 7) / 9); b.rx += mx / go * f + dx / (d || 1) * f * .35; b.ry += my / go * f + dy / (d || 1) * f * .35; b.a += f * .2; } }
  brush = [x, y]; const c = dust.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, dust.width, dust.height); dustDone = 0; kick();
};
cv.onclick = e => {
  if (S.mode !== 'sheet' || brushed) return;
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * view.px - PAD.l - job.m, y = (e.clientY - r.top) * view.px - PAD.t - job.m;
  const c = Math.floor(x / job.cw), ch = c >= 0 && c < job.cols && y >= 0 && SHEET[Math.floor(y / job.rh) * job.cols + c];
  if (ch) { S.letter = ch; mode('letter'); }
};
addEventListener('keydown', e => { if (e.key === ' ' && !/INPUT|TEXTAREA|BUTTON|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); $('play').click(); } });
const note = t => $('note').textContent = t;

/* ---------- Output: the whole drawing, whatever the playhead ---------- */

const n3 = v => +v.toFixed(3), esc = c => c.replace(/[&<>"]/g, m => `&#${m.charCodeAt()};`);
export const toSVG = () => `<svg xmlns="http://www.w3.org/2000/svg" width="${job.w}mm" height="${job.h}mm" viewBox="0 0 ${job.w} ${job.h}" fill="none" stroke="${S.tool === 'pen' ? INKS[S.ink] : '#000'}" stroke-width="${nibMM()}" stroke-linecap="round" stroke-linejoin="round">\n` +
  job.items.map(it => `<g aria-label="${esc(named(it.ch))}">${it.strokes.map(s => `<path d="${svgPath(s, (v, y) => n3(y ? it.y - v * it.s : it.x + v * it.s))}"/>`).join('')}</g>`).join('\n') + '\n</svg>\n';
export const toGcode = () => {
  const depth = (S.force / 25).toFixed(1), P = { pen: { note: 'M3 S0 lifts the pen, M3 S90 lowers it', up: ['M3 S0', 'G4 P0.1'], down: ['M3 S90', 'G4 P0.1'], end: [] },
    laser: { note: `Laser at ${S.force}% power, S0 to S1000`, up: ['M5'], down: [`M4 S${S.force * 10}`], end: [] },
    cnc: { note: `Router, ${depth} mm deep, Z0 on top of the material, 5 mm clearance`, up: ['G0 Z5'], down: [`G1 Z-${depth} F300`], begin: ['M3 S12000', 'G4 P2'], end: ['M5'] } }[S.tool];
  const q = p => `X${n3(p[0])} Y${n3(job.h - p[1])}`, feed = S.tool === 'cnc' ? 900 : job.feed * 60;
  return ['; Single-line machine, millimetres, origin bottom left', `; ${P.note}. Check speeds and power for your machine and material before running`, 'G21', 'G90', ...P.up, ...(P.begin || []),
    ...job.draws.flatMap(o => [`; ${named(job.items[o.item].ch)} ${o.line + 1}`, `G0 ${q(o.pts[0])}`, ...P.down, ...o.pts.slice(1).map((p, i) => `G1 ${q(p)}${i ? '' : ' F' + feed}`), ...P.up]), ...P.end, 'G0 X0 Y0', ''].join('\n');
};

let save = null;
async function out(name, data, type) {
  try {
    if (save) { await save.save({ filename: name, data }); note(`${name} saved.`); }
    else if (!window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); note(`${name} saved.`); }
    else { await navigator.clipboard.writeText(data); note('Copied. Paste it into a new file.'); }
  } catch { note('That was not saved. Try again.'); }
}
$('svg').onclick = () => out('single-line.svg', toSVG(), 'image/svg+xml');
$('gcode').onclick = () => out('single-line.gcode', toGcode(), 'text/plain');
const verb = v => { $('svg').textContent = v + ' SVG'; $('gcode').textContent = v + ' G-code'; };
if (window.claude) { verb('Copy'); window.claude.use?.('downloads').then(d => { if (d) { save = d; verb('Save'); } }).catch(() => {}); }

/* ---------- Start ---------- */

{ // the title is set in the font itself
  const word = 'Single-line machine', t = $('title'); t.setAttribute('viewBox', `-20 -780 ${word.length * 600 + 40} 1010`);
  t.style.width = '100%';
  t.innerHTML = [...word].map((c, i) => c === ' ' ? '' : `<g transform="translate(${i * 600})">${code(c).map(s => `<path d="${svgPath(s, flip)}"/>`).join('')}</g>`).join('');
}
function start(saved) {
  Object.assign(S, saved || {});
  if (!saved && matchMedia('(prefers-reduced-motion:reduce)').matches) { S.playing = false; S.frac = 1; }
  sync(); rebuild(S.frac, S.playing);
  let was = portrait();
  new ResizeObserver(() => { if (was !== portrait()) { was = portrait(); rebuild(T / job.total, S.playing); } else repaint(); }).observe(cv.parentElement);
  document.fonts?.ready.then(kick);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ ...S, frac: T / job.total }));
hot?.ready ? hot.ready(d => start(d?.mode ? d : null)) : start(hot?.data?.mode ? hot.data : null);
