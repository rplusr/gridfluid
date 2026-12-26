// The proportion system. No letter owns a width: each takes it from the class it belongs to.
//
// Heights every letter lines up on
//   700 capitals and figures · 500 lowercase · 0 baseline · -195 tails · 740 ascenders
//   360 the waist: B E F H K S 3 8      320 the big-bowl line: P R G
//   275 the lowercase bar: a e          200 the low bar: A 4
//
// Shared curves
//   C G are O, opened. c e are o, opened. P and R have one bowl. b d p q have one bowl.
//   9 is 6 turned upside down. h n m u r have one shoulder. Every open end stops at the
//   same share of its curve (`open`).

export const ROUND = 4 / 3 * Math.tan(Math.PI / 8);   // 0.5523: every quarter curve is a true ellipse
const OPEN = 0.74;               // how much of the last quarter an open letter keeps

// Half-widths, measured from the middle of the letter to the middle of the stroke.
export const MONO = {
  slab: true,
  O: 218, D: 205, H: 200, B: 192, E: 188, S: 196, T: 218, A: 226, X: 212, M: 212, W: 236, Z: 200, J: 165,
  o: 204, b: 196, n: 186, a: 180, s: 178, v: 200, x: 192, z: 184, w: 234, m: 222, k: 186,
  fig: 194, corner: 270, dip: 270, mid: 470, wmid: 350,
};
// Proportional cut. Built on the round O at 0.88 of the cap height and o as a near circle.
export const SANS = {
  slab: false,
  O: 308, D: 270, H: 254, B: 218, E: 200, S: 222, T: 254, A: 290, X: 262, M: 306, W: 430, Z: 226, J: 160,
  o: 246, b: 238, n: 206, a: 194, s: 184, v: 222, x: 210, z: 194, w: 350, m: 352, k: 204,
  fig: 216, corner: 350, dip: 190, mid: 700, wmid: 500,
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
  const S = (a, h, mid) => { const u = n(a * 0.95), t = n(mid + (h - mid) / 2), b = n(mid / 2);
    return `${from(c, h, c + u, t)} H ${c - u} ${t} C ${c - u} ${n(t - (t - mid) * .66)} ${n(c - .52 * u)} ${n(mid + .16 * u)} ${c} ${mid} C ${n(c + .52 * a)} ${n(mid - .16 * a)} ${c + a} ${n(b + (mid - b) * .66)} ${c + a} ${b} V ${c} 0 ${to(c, 0, c - a, b)}`; };
  const turn = s => s.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${600 - x} ${700 - y}`);
  let l, r, m, k;

  // Capitals
  k = p.corner;
  g.O = O(p.O, 700, k);
  g.Q = g.O + `\nM ${c + n(p.O * .2)} 185 L ${c + n(p.O * .96)} -60`;
  g.C = C(p.O, 700, k);
  { const b = Math.min(k, 270); g.G = `${from(c, 700, c + p.O, 700 - k)} H ${c - p.O} ${700 - k} ${side(c - p.O, 700 - k, k)}V ${c} 0 H ${c + p.O} ${b} L ${c + p.O} 320 L ${c + 15} 320`; }
  l = c - p.D; r = c + p.D; m = r - n(p.D * 1.24);
  g.D = `M ${l} 0 L ${l} 700 L ${m} 700 H ${r} ${700 - k} ${side(r, 700 - k, k)}V ${m} 0 Z`;
  l = c - p.B; r = c + p.B; m = r - 190;
  g.B = `M ${l} 360 L ${m} 360 H ${r} 180 V ${m} 0 L ${l} 0 L ${l} 700 L ${m - 20} 700 H ${r - 24} 530 V ${m - 20} 360`;
  g.P = `M ${l} 0 L ${l} 700 L ${m} 700 H ${r} 510 V ${m} 320 L ${l} 320`;
  g.R = g.P + `\nM ${m} 320 L ${r + 8} 0`;
  l = c - p.E; r = c + p.E;
  g.E = `M ${r} 700 L ${l} 700 L ${l} 0 L ${r} 0\nM ${l} 360 L ${r - 42} 360`;
  g.F = `M ${r} 700 L ${l} 700 L ${l} 0\nM ${l} 360 L ${r - 42} 360`;
  g.L = `M ${l} 700 L ${l} 0 L ${r} 0`;
  l = c - p.H; r = c + p.H;
  g.H = `M ${l} 700 L ${l} 0\nM ${r} 700 L ${r} 0\nM ${l} 360 L ${r} 360`;
  g.N = `M ${l} 0 L ${l} 700 L ${r} 0 L ${r} 700`;
  g.U = `M ${l} 700 L ${l} 240 V ${c} 0 H ${r} 240 L ${r} 700`;
  g.T = `M ${c - p.T} 700 L ${c + p.T} 700\nM ${c} 700 L ${c} 0`;
  g.I = p.slab ? `M 150 700 L 450 700\nM 300 700 L 300 0\nM 150 0 L 450 0` : `M 300 700 L 300 0`;
  r = c + p.J - 15; m = r - p.J;
  g.J = `M ${p.slab ? `${m - 20} 700 L ${r}` : r} 700 L ${r} 200 V ${m} 0 ${to(m, 0, m - p.J, 200)}`;
  l = c - p.B; r = c + p.B;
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
  g.c = C(p.o, 500, 250);
  l = c - p.o; r = c + p.o;
  g.e = `M ${l + 2} 275 L ${r} 275 V ${c} 500 H ${l} 250 V ${c} 0 ${to(c, 0, r, 250, .7)}`;
  l = c - p.b; r = c + p.b;
  const bowl = (x, z) => `M ${x} 250 V ${c} 500 H ${z} 250 V ${c} 0 H ${x} 250`;
  g.b = `M ${l} 740 L ${l} 0\n${bowl(l, r)}`;
  g.p = `M ${l} 500 L ${l} -195\n${bowl(l, r)}`;
  g.d = `M ${r} 740 L ${r} 0\n${bowl(r, l)}`;
  g.q = `M ${r} 500 L ${r} -195\n${bowl(r, l)}`;
  g.g = `${bowl(r, l)}\nM ${r} 500 L ${r} 0 V ${c} -195 ${to(c, -195, l, 0, .62)}`;
  l = c - p.n; r = c + p.n;
  const arch = (a, b) => `M ${a} 295 V ${n((a + b) / 2) + 5} 500 H ${b} 295 L ${b} 0`;
  g.n = `M ${l} 500 L ${l} 0\n${arch(l, r)}`;
  g.h = `M ${l} 740 L ${l} 0\n${arch(l, r)}`;
  g.u = `M ${l} 500 L ${l} 205 V ${c - 5} 0 H ${r} 205\nM ${r} 500 L ${r} 0`;
  l = c - p.m; r = c + p.m;
  g.m = `M ${l} 500 L ${l} 0\n${arch(l, c)}\n${arch(c, r)}`;
  { const x = p.slab ? 255 : 195, w = p.slab ? p.n : p.n - 22;
    g.r = `${p.slab ? `M 135 500 L ${x} 500 L ${x} 0\nM 125 0 L 425 0` : `M ${x} 500 L ${x} 0`}\nM ${x} 295 V ${x + w - 14} 500 ${to(x + w - 14, 500, x + 2 * w - 20, 330, .5)}`; }
  l = c - p.a; r = c + p.a; m = c + 5;
  g.a = `${from(m, 500, l + 8, 320, .78)} H ${r} 325 L ${r} 0\nM ${r} 275 L ${m - 20} 275 H ${l} 138 V ${m - 20} 0 H ${r} 160`;
  g.s = S(p.s, 500, 256);
  g.v = `M ${c - p.v} 500 L ${c} 0 L ${c + p.v} 500`;
  g.y = `M ${c - p.v} 500 L ${c} 0\nM ${c + p.v} 500 L ${n(c - p.v * .39)} -195`;
  g.x = `M ${c - p.x + 5} 500 L ${c + p.x} 0\nM ${c + p.x - 5} 500 L ${c - p.x} 0`;
  g.z = `M ${c - p.z + 6} 500 L ${c + p.z - 6} 500 L ${c - p.z} 0 L ${c + p.z} 0`;
  g.w = `M ${c - p.w} 500 L ${c - n(p.w * .52)} 0 L ${c} ${p.wmid} L ${c + n(p.w * .52)} 0 L ${c + p.w} 500`;
  l = c - p.k; r = c + p.k;
  { const y0 = 185, t = .32; g.k = `M ${l} 740 L ${l} 0\nM ${r - 14} 500 L ${l} ${y0}\nM ${n(l + t * (r - 14 - l))} ${n(y0 + t * (500 - y0))} L ${r + 6} 0`; }
  if (p.slab) {
    g['ı'] = `M 150 500 L 300 500 L 300 0\nM 120 0 L 480 0`;
    g.l = `M 150 740 L 300 740 L 300 0\nM 120 0 L 480 0`;
    g.j = `M 190 500 L 370 500 L 370 -30 V 215 -195 L 140 -195\nO 370 680 28`;
    g.f = `M 505 740 L 420 740 H 265 585 L 265 0\nM 110 500 L 480 500`;
    g.t = `M 255 680 L 255 155 V 410 0 L 490 0\nM 105 500 L 480 500`;
  } else {
    g['ı'] = `M 300 500 L 300 0`;
    g.l = `M 300 740 L 300 0`;
    g.j = `M 300 500 L 300 -50 V 155 -195 L 125 -195\nO 300 680 28`;
    g.f = `M 450 740 L 425 740 H 280 595 L 280 0\nM 165 500 L 435 500`;
    g.t = `M 265 670 L 265 145 V 410 0 L 440 0\nM 150 500 L 435 500`;
  }
  g.i = `${g['ı']}\nO 300 680 28`;

  // Figures share one width
  const f = p.fig; l = c - f; r = c + f; k = Math.min(p.corner, 280);
  g[0] = O(f, 700, k) + `\nM ${c - 78} 245 L ${c + 78} 455`;
  g[1] = `M ${c - 150} 575 L ${c + 10} 700 L ${c + 10} 0\nM ${c - 160} 0 L ${c + 180} 0`;
  { const a = f - 12, x = c + a, px = c - 60, py = 150, t = .8;      // the neck runs straight into the foot
    g[2] = `${from(c, 700, c - a, 505)} H ${x} 505 C ${x} 405 ${n(px + t * (px - l))} ${n(py + t * py)} ${px} ${py} L ${l} 0 L ${r} 0`; }
  { const a = f - 22; g[3] = `${from(c - 5, 700, c - 5 - a, 530)} H ${c - 5 + a} 530 V ${c - 5} 360 L ${c - 75} 360\nM ${c - 5} 360 H ${r} 180 V ${c - 5} 0 ${to(c - 5, 0, l, 180)}`; }
  g[4] = `M ${c + 85} 0 L ${c + 85} 700 L ${l - 14} 200 L ${r + 14} 200`;
  g[5] = `M ${r - 24} 700 L ${l + 34} 700 L ${l + 14} 390 C ${l + 58} 425 ${c - 72} 445 ${c - 5} 445 H ${r} 222 V ${c - 5} 0 ${to(c - 5, 0, l, 200)}`;
  g[6] = `M ${c + 100} 700 C ${c - 30} 555 ${l} 385 ${l} 218 V ${c} 0 H ${r} 218 V ${c} 436 H ${l} 218`;
  g[9] = turn(g[6]);
  g[7] = `M ${l} 700 L ${r} 700 L ${c - 80} 0`;
  { const a = f - 22; g[8] = `M ${c} 360 H ${c - a} 530 V ${c} 700 H ${c + a} 530 V ${c} 360\nM ${c} 360 H ${l} 180 V ${c} 0 H ${r} 180 V ${c} 360`; }

  // Letters made from letters
  g['Ø'] = g.O + `\nM ${c - n(p.O * .94)} -50 L ${c + n(p.O * .94)} 750`;
  g['ø'] = g.o + `\nM ${c - p.o + 8} -45 L ${c + p.o - 8} 545`;
  g['Ð'] = g['Đ'] = g.D + `\nM ${c - p.D - 72} 360 L ${c + 10} 360`;
  g['đ'] = g.d + `\nM ${c + p.b - 175} 625 L ${c + p.b + 78} 625`;
  g['þ'] = g.b.replace(/L (\d+) 0\n/, 'L $1 -195\n');
  g['Þ'] = `M ${c - p.B} 700 L ${c - p.B} 0\nM ${c - p.B} 550 L ${c + p.B - 190} 550 H ${c + p.B} 360 V ${c + p.B - 190} 170 L ${c - p.B} 170`;
  g['Ł'] = g.L + `\nM ${c - p.E - 72} 275 L ${c + 25} 440`;
  g['ł'] = g.l + `\nM ${c - 120} 290 L ${c + 120} 440`;
  g['$'] = g.S + `\nM ${c} 790 L ${c} -90`;
  g['¢'] = g.c + `\nM ${c} 610 L ${c} -110`;
  g['¥'] = g.Y + `\nM ${c - 170} 260 L ${c + 170} 260\nM ${c - 170} 130 L ${c + 170} 130`;
  { const a = f + 10, x = 25, q = s => s; g['€'] = `${from(c + x, 700, c + x + a, 700 - k)} H ${c + x - a} ${700 - k} ${side(0, 700 - k, k) && `L ${c + x - a} ${k} `}V ${c + x} 0 ${to(c + x, 0, c + x + a, k)}\nM ${c + x - a - 72} 415 L ${c + 80} 415\nM ${c + x - a - 72} 285 L ${c + 55} 285`; }
  return g;
}
