// The proportion system. No letter owns a width: each takes it from the class it belongs to.
//
// Heights every letter lines up on
//   700 capitals and figures · 500 lowercase · 0 baseline · -240 tails · 740 ascenders
//   360 the waist: B E F H K S 3 8      320 the big-bowl line: P R G
//   275 the lowercase bar: a e          200 the low bar: A 4
//
// Shared curves
//   C is O, opened and eased out. G is O, opened. c and e are o, opened. P and R have one bowl. b d p q have one bowl.
//   9 is 6 turned upside down, its bowl a touch fuller. h n m u r have one shoulder. Every open end stops at the
//   same share of its curve (`open`).

export const ROUND = 0.568;   // a true ellipse is 0.5523. A touch squarer looks rounder, because the eye pinches circles at the corners
const BEND = 2 / 3 * (1 - ROUND) / ROUND ** 2;   // how sharply such a curve bends at its sides, an ellipse being 1
const OPEN = 0.54;               // how much of the last quarter an open letter keeps: ends stop near 45 degrees

// Half-widths, measured from the middle of the letter to the middle of the stroke.
export const MONO = {
  slab: true, C: 242, c: 230, K: 198, foot: -130, tick: 98, hook: .74,
  O: 228, D: 214, H: 209, B: 200, E: 196, S: 206, T: 224, A: 234, X: 232, M: 212, W: 242, Z: 200, J: 190,
  o: 212, b: 204, n: 195, a: 188, s: 192, v: 226, x: 212, z: 184, w: 240, m: 245, k: 186,
  fig: 203, corner: 270, dip: 270, mid: 440, wmid: 350,
  at: { ring: 240, high: 370, eye: 106, tall: 156, mid: 330 }, ae: 243, ask: 196, pound: 145,
};
// Proportional cut. Built on the round O at 0.88 of the cap height and o as a near circle.
export const SANS = {
  slab: false, C: 344, c: 257, K: 246, foot: -60, tick: 108, hook: .74,
  O: 340, D: 290, H: 267, B: 224, E: 204, S: 228, T: 262, A: 314, X: 286, M: 334, W: 466, Z: 226, J: 178,
  o: 252, b: 244, n: 212, a: 208, s: 178, v: 240, x: 228, z: 194, w: 376, m: 392, k: 214,
  fig: 238, corner: 350, dip: 190, mid: 700, wmid: 500,
  at: { ring: 372, high: 372, eye: 164, tall: 164, mid: 328 }, ae: 402, ask: 218, pound: 160,
};

export function letters(p) {
  const c = 300, n = Math.round, g = {};
  // Part of a quarter curve from a top or bottom point (c, y) out to the side (x, ys).
  const quarter = (cx, y, x, ys, t = OPEN) => {
    const P = [[cx, y], [cx + ROUND * (x - cx), y], [x, ys - ROUND * (ys - y)], [x, ys]], m = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const a = m(P[0], P[1]), b = m(P[1], P[2]), d = m(P[2], P[3]), e = m(a, b), f = m(b, d), z = m(e, f);
    return [P[0], a, e, z].map(q => q.map(n));
  };
  const from = (...a) => { const [q0, q1, q2, q3] = quarter(...a); return `M ${q3.join(' ')} C ${[...q2, ...q1, ...q0].join(' ')}`; };   // open end, curving in to the point
  const to = (...a) => { const [, q1, q2, q3] = quarter(...a); return `C ${[...q1, ...q2, ...q3].join(' ')}`; };                         // away from the point, to an open end
  const side = (x, y0, y1) => y0 === y1 ? '' : `L ${x} ${y1} `;
  const O = (a, h, k) => `M ${c} ${h} H ${c - a} ${h - k} ${side(c - a, h - k, k)}V ${c} 0 H ${c + a} ${k} ${side(c + a, k, h - k)}V ${c} ${h}`;
  const C = (a, h, k) => `${from(c, h, c + a, h - k)} H ${c - a} ${h - k} ${side(c - a, h - k, k)}V ${c} 0 ${to(c, 0, c + a, k)}`;
  // S: two bowls and a spine. The spine leaves each bowl with that bowl's curvature and is dead straight
  // for an instant in the middle, so it bends once each way. Small bowls need more of their curve than C does.
  const S = (a, h, mid) => { const u = n(a * .94), t = n((h + mid) / 2), b = n(mid / 2), lean = .38 * h / 2 / (a + u);
    const k1 = 1 - lean * u / (t - mid), k2 = 1 - lean * a / b, s1 = u * (1 - 1.5 * BEND * k1 * k1), s2 = a * (1 - 1.5 * BEND * k2 * k2);
    return `${from(c, h, c + u, t, p.hook)} H ${c - u} ${t} C ${c - u} ${n(t - (t - mid) * k1)} ${n(c - s1)} ${n(mid + lean * s1)} ${c} ${mid} C ${n(c + s2)} ${n(mid - lean * s2)} ${c + a} ${n(b + b * k2)} ${c + a} ${b} V ${c} 0 ${to(c, 0, c - a, b, p.hook)}`; };
  const turn = s => s.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${600 - x} ${700 - y}`);
  let l, r, m, k;

  // Capitals
  k = p.corner;
  g.O = O(p.O, 700, k);
  g.Q = g.O + `\nM ${c + n(p.O * .2)} 185 L ${c + n(p.O * .96)} ${p.foot}`;
  g.C = C(p.C, 700, k);          // opening a letter takes ink off its side, so C and c start a little wider than O and o
  { const b = Math.min(k, 270); g.G = `${from(c, 700, c + p.O, 700 - k)} H ${c - p.O} ${700 - k} ${side(c - p.O, 700 - k, k)}V ${c} 0 H ${c + p.O} ${b} L ${c + p.O} 320 L ${c + 15} 320`; }
  l = c - p.D; r = c + p.D; m = r - n(p.D * 1.24);
  g.D = `M ${l} 0 L ${l} 700 L ${m} 700 H ${r} ${700 - k} ${side(r, 700 - k, k)}V ${m} 0 Z`;
  l = c - p.B; r = c + p.B; m = r - 190;
  g.B = `M ${l} 360 L ${m} 360 H ${r} 180 V ${m} 0 L ${l} 0 L ${l} 700 L ${m - 20} 700 H ${r - 24} 530 V ${m - 20} 360`;
  g.P = `M ${l} 0 L ${l} 700 L ${m} 700 H ${r} 510 V ${m} 320 L ${l} 320`;
  g.R = g.P + `\nM ${m} 320 L ${r + 8} 0`;
  l = c - p.E; r = c + p.E;
  g.E = `M ${r} 700 L ${l} 700 L ${l} 0 L ${r} 0\nM ${l} 360 L ${r - 42} 360`;
  g.F = `M ${r} 700 L ${l} 700 L ${l} 0\nM ${l} 335 L ${r - 34} 335`;      // lower than E, to hold the open foot
  g.L = `M ${l} 700 L ${l} 0 L ${r} 0`;
  l = c - p.H; r = c + p.H;
  g.H = `M ${l} 700 L ${l} 0\nM ${r} 700 L ${r} 0\nM ${l} 360 L ${r} 360`;
  g.N = `M ${l} 0 L ${l} 700 L ${r} 0 L ${r} 700`;
  g.U = `M ${l} 700 L ${l} 240 V ${c} 0 H ${r} 240 L ${r} 700`;
  g.T = `M ${c - p.T} 700 L ${c + p.T} 700\nM ${c} 700 L ${c} 0`;
  g.I = p.slab ? `M 132 700 L 468 700\nM 300 700 L 300 0\nM 132 0 L 468 0` : `M 300 700 L 300 0`;
  r = c + p.J - 15; m = r - p.J;
  g.J = `M ${p.slab ? `${m - 20} 700 L ${r}` : r} 700 L ${r} 200 V ${m} 0 ${to(m, 0, m - p.J, 200)}`;
  l = c - p.K; r = c + p.K;
  { const y0 = 250, t = .3; g.K = `M ${l} 700 L ${l} 0\nM ${r - 6} 700 L ${l} ${y0}\nM ${n(l + t * (r - 6 - l))} ${n(y0 + t * (700 - y0))} L ${r + 8} 0`; }
  g.M = `M ${c - p.M} 0 L ${c - p.M} 700 L ${c} ${p.dip} L ${c + p.M} 700 L ${c + p.M} 0`;
  g.S = S(p.S, 700, 360);
  g.V = `M ${c - p.A} 700 L ${c} 0 L ${c + p.A} 700`;
  g.A = `M ${c - p.A} 0 L ${c} 700 L ${c + p.A} 0\nM ${n(c - p.A * 5 / 7)} 200 L ${n(c + p.A * 5 / 7)} 200`;
  g.W = `M ${c - p.W} 700 L ${c - n(p.W * .52)} 0 L ${c} ${p.mid} L ${c + n(p.W * .52)} 0 L ${c + p.W} 700`;
  g.X = `M ${c - p.X + 8} 700 L ${c + p.X} 0\nM ${c + p.X - 8} 700 L ${c - p.X} 0`;
  g.Y = `M ${c - p.X} 700 L ${c} 320 L ${c + p.X} 700\nM ${c} 320 L ${c} 0`;
  g.Z = `M ${c - p.Z + 10} 700 L ${c + p.Z - 8} 700 L ${c - p.Z} 0 L ${c + p.Z} 0`;

  // Lowercase
  g.o = O(p.o, 500, 250);
  g.c = C(p.c, 500, 250);
  l = c - n(p.o * .97); r = c + n(p.o * .97);      // the bar fills e's right side, so it needs a little less width
  g.e = `M ${l + 2} 275 L ${r} 275 V ${c} 500 H ${l} 250 V ${c} 0 ${to(c, 0, r, 250)}`;
  l = c - p.b; r = c + p.b;
  const bowl = (x, z) => `M ${x} 250 V ${c} 500 H ${z} 250 V ${c} 0 H ${x} 250`;
  g.b = `M ${l} 740 L ${l} 0\n${bowl(l, r)}`;
  g.p = `M ${l} 500 L ${l} -240\n${bowl(l, r)}`;
  g.d = `M ${r} 740 L ${r} 0\n${bowl(r, l)}`;
  g.q = `M ${r} 500 L ${r} -240\n${bowl(r, l)}`;
  g.g = `${bowl(r, l)}\nM ${r} 500 L ${r} 0 V ${c} -240 ${to(c, -240, l, 0, .5)}`;
  l = c - p.n; r = c + p.n;
  const arch = (a, b) => `M ${a} 295 V ${n((a + b) / 2) + 5} 500 H ${b} 295 L ${b} 0`;
  g.n = `M ${l} 500 L ${l} 0\n${arch(l, r)}`;
  g.h = `M ${l} 740 L ${l} 0\n${arch(l, r)}`;
  g.u = `M ${l} 500 L ${l} 205 V ${c - 5} 0 H ${r} 205\nM ${r} 500 L ${r} 0`;
  l = c - p.m; r = c + p.m;
  // m's arches are half as wide, so they spring from higher up. At n's height they would come to a point
  { const y = p.slab ? 345 : 320, half = (a, b) => `M ${a} ${y} V ${n((a + b) / 2) + 3} 500 H ${b} ${y} L ${b} 0`;
    g.m = `M ${l} 500 L ${l} 0\n${half(l, c)}\n${half(c, r)}`; }
  { const x = p.slab ? 255 : 195, w = p.slab ? 164 : p.n - 22;
    g.r = `${p.slab ? `M 135 500 L ${x} 500 L ${x} 0\nM 125 0 L 425 0` : `M ${x} 500 L ${x} 0`}\nM ${x} 295 V ${x + w - 14} 500 ${to(x + w - 14, 500, x + 2 * w - 20, 330, .5)}`; }
  l = c - p.a; r = c + p.a; m = c + 5;
  // The roof leans out over the bowl and stops early; the bowl sits low, so the white can get in
  { const roof = c + n(p.a * .06), belly = c - n(p.a * .12), bar = 286;
    g.a = `${from(roof, 500, l - 6, 290, .5)} H ${r} 312 L ${r} 0\nM ${r} ${bar} L ${belly} ${bar} H ${l} ${bar / 2} V ${belly} 0 H ${r} 172`; }
  g.s = S(p.s, 500, 256);
  g.v = `M ${c - p.v} 500 L ${c} 0 L ${c + p.v} 500`;
  g.y = `M ${c - p.v} 500 L ${c} 0\nM ${c + p.v} 500 L ${n(c - p.v * .48)} -240`;
  g.x = `M ${c - p.x + 5} 500 L ${c + p.x} 0\nM ${c + p.x - 5} 500 L ${c - p.x} 0`;
  g.z = `M ${c - p.z + 6} 500 L ${c + p.z - 6} 500 L ${c - p.z} 0 L ${c + p.z} 0`;
  g.w = `M ${c - p.w} 500 L ${c - n(p.w * .52)} 0 L ${c} ${p.wmid} L ${c + n(p.w * .52)} 0 L ${c + p.w} 500`;
  l = c - p.k; r = c + p.k;
  { const y0 = 185, t = .32; g.k = `M ${l} 740 L ${l} 0\nM ${r - 14} 500 L ${l} ${y0}\nM ${n(l + t * (r - 14 - l))} ${n(y0 + t * (500 - y0))} L ${r + 6} 0`; }
  if (p.slab) {
    g['ı'] = `M 138 500 L 300 500 L 300 0\nM 108 0 L 492 0`;
    g.l = `M 138 740 L 300 740 L 300 0\nM 108 0 L 492 0`;
    g.j = `M 190 500 L 370 500 L 370 -30 V 215 -240 L 140 -240\nO 370 680 33`;
    g.f = `M 505 740 L 420 740 H 265 585 L 265 0\nM 110 500 L 480 500`;
    g.t = `M 255 680 L 255 155 V 410 0 L 490 0\nM 105 500 L 480 500`;
  } else {
    g['ı'] = `M 300 500 L 300 0`;
    g.l = `M 300 740 L 300 0`;
    g.j = `M 300 500 L 300 -50 V 155 -240 L 125 -240\nO 300 680 33`;
    g.f = `M 450 740 L 425 740 H 280 595 L 280 0\nM 165 500 L 435 500`;
    g.t = `M 265 670 L 265 145 V 410 0 L 440 0\nM 150 500 L 435 500`;
  }
  g.i = `${g['ı']}\nO 300 680 33`;

  // Figures share one width
  const f = p.fig; l = c - f; r = c + f; k = Math.min(p.corner, 280);
  g[0] = O(f, 700, k) + `\nM ${c - 78} 245 L ${c + 78} 455`;
  g[1] = `M ${c - 150} 575 L ${c + 10} 700 L ${c + 10} 0\nM ${c - 160} 0 L ${c + 180} 0`;
  if (!p.slab) g[1] = `M ${c - 135} 575 L ${c + 30} 700 L ${c + 30} 0`;      // the Sans has no use for a slab foot
  { const a = f - 12, x = c + a, px = c - 60, py = 150, t = .8;      // the neck runs straight into the foot
    g[2] = `${from(c, 700, c - a, 505)} H ${x} 505 C ${x} 405 ${n(px + t * (px - l))} ${n(py + t * py)} ${px} ${py} L ${l} 0 L ${r} 0`; }
  { const a = f + 2; g[3] = `${from(c - 5, 700, c - 5 - a, 530)} H ${c - 5 + a} 530 V ${c - 5} 360 L ${c - 75} 360\nM ${c - 5} 360 H ${r + 6} 180 V ${c - 5} 0 ${to(c - 5, 0, l - 14, 180)}`; }
  g[4] = `M ${c + 85} 0 L ${c + 85} 700 L ${l - 14} 200 L ${r + 14} 200`;
  g[5] = `M ${r - 24} 700 L ${l + 34} 700 L ${l + 14} 390 C ${l + 58} 425 ${c - 72} 445 ${c - 5} 445 H ${r} 222 V ${c - 5} 0 ${to(c - 5, 0, l, 200)}`;
  g[6] = `M ${c + 100} 700 C ${c - 30} 555 ${l} 385 ${l} 218 V ${c} 0 H ${r} 218 V ${c} 436 H ${l} 218`;
  g[9] = turn(`M ${c + 104} 700 C ${c - 28} 555 ${l} 392 ${l} 224 V ${c} 0 H ${r} 224 V ${c} 448 H ${l} 224`);      // 6 turned over, with a fuller bowl because it sits on top
  g[7] = `M ${l} 700 L ${r} 700 L ${c - 80} 0`;
  { const a = f - 22; g[8] = `M ${c} 360 H ${c - a} 530 V ${c} 700 H ${c + a} 530 V ${c} 360\nM ${c} 360 H ${l} 180 V ${c} 0 H ${r} 180 V ${c} 360`; }

  // The at sign: an eye and a ring on one centre, joined by a single hook
  { const { ring, high, eye, tall, mid } = p.at, x = c + eye, R = c + ring, L = c - ring, low = mid - tall, turnY = n(low + (R - x) * .5);
    g['@'] = `M ${x} ${mid} V ${c} ${mid + tall} H ${c - eye} ${mid} V ${c} ${low} H ${x} ${mid}\nM ${x} ${mid + n(tall * .72)} L ${x} ${turnY} V ${n((x + R) / 2)} ${low} H ${R} ${turnY} L ${R} ${mid} V ${c} ${mid + high} H ${L} ${mid} V ${c} ${mid - high} ${to(c, mid - high, R, mid, .42)}`; }

  // Joined letters: two bowls either side of one spine, ending like a and e
  { const w = p.ae, L = c - w, R = c + w, i = n(c - w / 2), j = n(c + w / 2), tail = `M ${c} ${p.slab ? 160 : 180} V ${j} 0 ${to(j, 0, R, 250)}`;
    g['æ'] = `${from(i, 500, L + 4, 290, .5)} H ${c} ${p.slab ? 345 : 320} L ${c} ${p.slab ? 160 : 180} V ${i - 10} 0 H ${L} 138 V ${i - 10} 275 L ${R} 275 V ${j} 500 H ${c} ${p.slab ? 345 : 320}\n${tail}`;
    g['œ'] = `M ${c} ${p.slab ? 345 : 320} V ${i} 500 H ${L} 250 V ${i} 0 H ${c} ${p.slab ? 160 : 180} L ${c} ${p.slab ? 345 : 320} V ${j} 500 H ${R} 275 L ${c} 275\n${tail}`; }

  // Alternate ampersand: E and t in two strokes, the t growing out of the foot of the E
  { const w = p.ask + 6, x = c - 30, R = x + w + 22; g['\ue000'] = `${from(x, 700, x + w - 18, 545)} H ${x - w + 22} 535 V ${x} 360 L ${R + 78} 360\nM ${x} 360 H ${x - w} 180 V ${x + 6} 0 H ${R} 185 L ${R} 500`; }

  g['*'] = p.slab ? `M ${c} 545 L ${c} 155\nM ${c - 169} 448 L ${c + 169} 252\nM ${c + 169} 448 L ${c - 169} 252` : `M ${c} 710 L ${c} 410\nM ${c - 130} 635 L ${c + 130} 485\nM ${c + 130} 635 L ${c - 130} 485`;      // the Mono centres it, because code uses it as an operator

  // Signs with an open end
  { const a = p.ask; g['?'] = `${from(c, 700, c - a, 535)} H ${c + a} 530 C ${c + a} 440 ${n(c + a * .72)} 400 ${n(c + a * .47)} 360 C ${n(c + a * .32)} 336 ${c} 284 ${c} 190\nO ${c} 33 33`; }
  { const a = p.pound, x = c + 25; g['£'] = `${from(x, 700, x + a, 540)} H ${x - a} 540 L ${x - a} 0\nM ${x - a - 80} 0 L ${x + a + 12} 0\nM ${x - a - 80} 345 L ${x + a - 60} 345`; }
  g['§'] = `${from(300, 700, 452, 585)} H 140 585 C 140 490 220 465 300 430 C 380 395 460 370 460 285 C 460 250 441 219 411 200\nM 189 497 C 159 478 140 447 140 410 C 140 325 220 300 300 265 C 380 230 460 205 460 115 V 300 0 ${to(300, 0, 148, 115)}`;

  // Beside a tall stem the caron becomes a tick, tucked in close
  { const t = p.tick, tick = (x, y) => `\nM ${x + 8} ${y} L ${x - 10} ${y - 125}`;
    g['ď'] = p.slab ? g.d.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${x - 30} ${y}`) + tick(c + p.b + 52, 750) : g.d + tick(c + p.b + t, 750); g['ľ'] = g.l + tick(c + t + 14, 750); g['ť'] = g.t + tick((p.slab ? 255 : 265) + t + 22, 765); g['Ľ'] = g.L + tick(c - p.E + t + 40, 710); }

  { const w = p.slab ? 218 : 312, s = p.slab ? 288 : c + 40, L = s - w, R = s + (p.slab ? 238 : 214), q = p.corner;      // half an O against an E
    g['Œ'] = `M ${R} 700 L ${s} 700 H ${L} ${700 - q} ${side(L, 700 - q, q)}V ${s} 0 L ${R} 0\nM ${s} 700 L ${s} 0\nM ${s} 360 L ${R - 36} 360`; }
  { const R = c + p.o - 6, L = c - p.o + 6, x = n(c + p.o * .38), y = 230 + 230 * Math.sqrt(2 / 3 * (R - x) / BEND / (R - c));      // leaves the bowl at the bowl's own bend
    g['ð'] = `M ${c - 105} 740 C ${x} 690 ${R} ${y} ${R} 230 V ${c} 0 H ${L} 230 V ${c} 460 H ${R} 230\nM ${c - 34} 598 L ${c + 168} 716`; }
  { const w = p.slab ? 210 : 256, u = n(w * .44); g['#'] = `M ${c - u + 34} 700 L ${c - u - 34} 0\nM ${c + u + 34} 700 L ${c + u - 34} 0\nM ${c - w + 12} 470 L ${c + w + 12} 470\nM ${c - w - 12} 230 L ${c + w - 12} 230`; }

  // Letters made from letters
  g['Ø'] = g.O + `\nM ${c - n(p.O * .94)} -50 L ${c + n(p.O * .94)} 750`;
  g['ø'] = g.o + `\nM ${c - p.o + 8} -45 L ${c + p.o - 8} 545`;
  g['Ð'] = g['Đ'] = g.D + `\nM ${c - p.D - 72} 360 L ${c + 10} 360`;
  g['đ'] = g.d + `\nM ${c + p.b - 175} 625 L ${c + p.b + 78} 625`;
  g['þ'] = g.b.replace(/L (\d+) 0\n/, 'L $1 -240\n');
  g['Þ'] = `M ${c - p.B} 700 L ${c - p.B} 0\nM ${c - p.B} 550 L ${c + p.B - 190} 550 H ${c + p.B} 360 V ${c + p.B - 190} 170 L ${c - p.B} 170`;
  g['Ł'] = g.L + `\nM ${c - p.E - 72} 275 L ${c + 25} 440`;
  g['ł'] = g.l + `\nM ${c - 120} 290 L ${c + 120} 440`;
  g['$'] = g.S + `\nM ${c} 790 L ${c} -90`;
  g['¢'] = g.c + `\nM ${c} 610 L ${c} -110`;
  g['¥'] = g.Y + `\nM ${c - 170} 260 L ${c + 170} 260\nM ${c - 170} 130 L ${c + 170} 130`;
  { const a = f + 10, x = 25, q = s => s; g['€'] = `${from(c + x, 700, c + x + a, 700 - k)} H ${c + x - a} ${700 - k} ${side(0, 700 - k, k) && `L ${c + x - a} ${k} `}V ${c + x} 0 ${to(c + x, 0, c + x + a, k)}\nM ${c + x - a - 72} 415 L ${c + 80} 415\nM ${c + x - a - 72} 285 L ${c + 55} 285`; }
  return g;
}
