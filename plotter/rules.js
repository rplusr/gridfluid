// The proportion system. No letter owns a width: each takes it from the class it belongs to.
//
// Heights every letter lines up on
//   700 capitals and figures · 500 lowercase · 0 baseline · -240 tails · 756 ascenders
//   360 the waist: B E F H K S 3 8      320 the big-bowl line: P R G
//   264 e's bar · 286 a's bowl          200 the low bar: A 4
//
// Shared curves
//   C is O, opened and eased out. G is O, opened. c and e are o, opened. P and R have one bowl. b d p q have one bowl.
//   9 is 6 turned upside down, its bowl a touch fuller. h n m u r have one shoulder, and U n u turn on O's own curve.
//   Hooks (a c e f g j r s t J C S) all end part-way round a curve; straight letters (k v w x y z) end straight. Every open end stops at the
//   same share of its curve (`open`).

export const ROUND = 0.568;   // a true ellipse is 0.5523. A touch squarer looks rounder, because the eye pinches circles at the corners
const BEND = 2 / 3 * (1 - ROUND) / ROUND ** 2;   // how sharply such a curve bends at its sides, an ellipse being 1
const OPEN = 0.54;               // how much of the last quarter an open letter keeps: ends stop near 45 degrees

// Half-widths, measured from the middle of the letter to the middle of the stroke.
// Proportional cut. Built on the round O at 0.88 of the cap height and o as a near circle.
export const SANS = {
  slab: false, C: 344, c: 257, K: 246, foot: -60, tick: 108, hook: .74,
  O: 340, D: 290, H: 267, B: 231, E: 211, S: 236, T: 250, A: 314, X: 286, M: 334, W: 452, Z: 226, J: 196,
  o: 252, b: 244, n: 212, a: 184, s: 180, v: 240, x: 228, z: 194, w: 394, m: 396, k: 198,
  fig: 238, corner: 350, dip: 190, mid: 700, wmid: 500,
  at: { ring: 372, high: 372, eye: 164, tall: 164, mid: 328 }, ae: 440, oe: 470, ask: 218, pound: 160,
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
  // S: two bowls and a spine, solved for the steadiest change of curvature from the top to the dead straight
  // middle. The best shape depends only on how wide each half is for its height, so the answers are a short table.
  const S = (a, h, mid) => {
    const T = [[.57, .536, .593, .547, .608], [.665, .523, .681, .506, .682], [.745, .512, .739, .474, .750]];
    const half = (u, H) => {
      const q = u / H, i = q < T[1][0] ? 0 : 1, m = Math.max(-.6, Math.min(1.6, (q - T[i][0]) / (T[i + 1][0] - T[i][0]))), [t, h1, h2, v] = [1, 2, 3, 4].map(k => T[i][k] + m * (T[i + 1][k] - T[i][k]));
      const y = t * H, a1 = h1 * u, a2 = h2 * (H - y), d = v * y, s = u - (u - a1) / a2 ** 2 * d * d;
      const P = [[0, H], [a1, H], [u, y + a2], [u, y]], k = p.hook, mix = (A, B) => [0, 1].map(e => A[e] + (B[e] - A[e]) * k);      // the open end is the same curve, cut short
      const A = mix(P[0], P[1]), B = mix(P[1], P[2]), C = mix(P[2], P[3]), D = mix(A, B), E = mix(B, C);
      return { H, u, y, a1, a2, d, s, sy: (y - d) / u * s, hook: [P[0], A, D, mix(D, E)] };
    };
    const U = half(n(a * .95), h - mid), B = half(a, mid), at = (o, x, y, s) => `${n(c + s * x)} ${n(mid + s * y)}`, up = q => at(U, q[0], q[1], 1), dn = q => at(B, q[0], q[1], -1);
    return `M ${up(U.hook[3])} C ${up(U.hook[2])} ${up(U.hook[1])} ${c} ${h} C ${up([-U.a1, U.H])} ${up([-U.u, U.y + U.a2])} ${up([-U.u, U.y])} C ${up([-U.u, U.y - U.d])} ${up([-U.s, U.sy])} ${c} ${mid}`
      + ` C ${dn([-B.s, B.sy])} ${dn([-B.u, B.y - B.d])} ${dn([-B.u, B.y])} C ${dn([-B.u, B.y + B.a2])} ${dn([-B.a1, B.H])} ${c} 0 C ${dn(B.hook[1])} ${dn(B.hook[2])} ${dn(B.hook[3])}`;
  };
  // A branch leaves its stem at an angle, already part of the way round its curve, so the join stays open and clean
  const spring = (x, m, top, y) => { const q = n(x - (m - x) * .1), P = [[m, top], [m + ROUND * (q - m), top], [q, y - ROUND * (y - top)], [q, y]];
    let lo = .3, hi = 1; for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2, u = 1 - t, X = u ** 3 * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t ** 3 * P[3][0]; (X - x) * Math.sign(x - m) < 0 ? lo = t : hi = t; }
    return quarter(m, top, q, y, lo); };
  const leave = (...a) => { const [q0, q1, q2, q3] = spring(...a); return `M ${a[0]} ${q3[1]} C ${[...q2, ...q1, ...q0].join(' ')}`; };
  const arrive = (...a) => { const [, q1, q2, q3] = spring(...a); return `C ${[...q1, ...q2].join(' ')} ${a[0]} ${q3[1]}`; };
  const deep = w => n(w * 350 / p.O);      // how tall O's own curve is at another width, for letters that turn like O in the Sans
  const turn = s => s.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${600 - x} ${700 - y}`);
  let l, r, m, k;

  // Capitals
  k = p.corner;
  g.O = O(p.O, 700, k);
  g.Q = g.O + `\nM ${c + n(p.O * .2)} 185 L ${c + n(p.O * .96)} ${p.foot}`;
  g.C = C(p.C, 700, k);          // opening a letter takes ink off its side, so C and c start a little wider than O and o
  g.G = `${from(c, 700, c + p.O, 700 - k)} H ${c - p.O} ${700 - k} ${side(c - p.O, 700 - k, k)}V ${c} 0 H ${c + p.O} 268 V ${c + p.O - 66} 334 L ${c + 15} 334`;      // round like O all the way to the bar
  l = c - p.D; r = c + p.D; m = r - n(p.D * (p.slab ? 1.3 : 1.42));
  g.D = `M ${l} 0 L ${l} 700 L ${m} 700 H ${r} ${700 - k} ${side(r, 700 - k, k)}V ${m} 0 Z`;
  l = c - p.B; r = c + p.B; m = r - (p.slab ? 196 : 212);
  g.B = `M ${l} 360 L ${m} 360 H ${r} 180 V ${m} 0 L ${l} 0 L ${l} 700 L ${m - 20} 700 H ${r - 24} 530 V ${m - 20} 360`;
  m = r - (p.slab ? 206 : 226);
  g.P = `M ${l} 0 L ${l} 700 L ${m} 700 H ${r} 510 V ${m} 320 L ${l} 320`;
  g.R = g.P + `\nM ${r - 176} 320 L ${r + 26} 0`;
  l = c - p.E; r = c + p.E;
  g.E = `M ${r} 700 L ${l} 700 L ${l} 0 L ${r} 0\nM ${l} 360 L ${r - 42} 360`;
  g.F = `M ${r} 700 L ${l} 700 L ${l} 0\nM ${l} 335 L ${r - 34} 335`;      // lower than E, to hold the open foot
  g.L = `M ${l} 700 L ${l} 0 L ${r - (p.slab ? 0 : 52)} 0`;
  l = c - p.H; r = c + p.H;
  g.H = `M ${l} 700 L ${l} 0\nM ${r} 700 L ${r} 0\nM ${l} 360 L ${r} 360`;
  g.N = `M ${l} 0 L ${l} 700 L ${r} 0 L ${r} 700`;
  { const y = p.slab ? 250 : deep(p.H); g.U = `M ${l} 700 L ${l} ${y} V ${c} 0 H ${r} ${y} L ${r} 700`; }
  g.T = `M ${c - p.T} 700 L ${c + p.T} 700\nM ${c} 700 L ${c} 0`;
  g.I = p.slab ? `M 132 700 L 468 700\nM 300 700 L 300 0\nM 132 0 L 468 0` : `M 300 700 L 300 0`;
  r = c + p.J - 15; m = r - p.J;
  g.J = `M ${p.slab ? `${m - 20} 700 L ${r}` : r} 700 L ${r} 200 V ${m} 0 ${to(m, 0, m - p.J, 200, .7)}`;
  l = c - p.K; r = c + p.K;
  { const y0 = 250, t = .27; g.K = `M ${l} 700 L ${l} 0\nM ${r - 6} 700 L ${l} ${y0}\nM ${n(l + t * (r - 6 - l))} ${n(y0 + t * (700 - y0))} L ${r} 0`; }
  g.M = `M ${c - p.M} 0 L ${c - p.M} 700 L ${c} ${p.dip} L ${c + p.M} 700 L ${c + p.M} 0`;
  g.S = S(p.S, 700, 360);
  g.V = `M ${c - p.A} 700 L ${c} 0 L ${c + p.A} 700`;
  g.A = `M ${c - p.A} 0 L ${c} 700 L ${c + p.A} 0\nM ${n(c - p.A * 5 / 7)} 200 L ${n(c + p.A * 5 / 7)} 200`;
  g.W = `M ${c - p.W} 700 L ${c - n(p.W * .5)} 0 L ${c} ${p.mid} L ${c + n(p.W * .5)} 0 L ${c + p.W} 700`;
  g.X = `M ${c - p.X + 8} 700 L ${c + p.X} 0\nM ${c + p.X - 8} 700 L ${c - p.X} 0`;
  g.Y = `M ${c - p.X} 700 L ${c} 320 L ${c + p.X} 700\nM ${c} 320 L ${c} 0`;
  g.Z = `M ${c - p.Z + 10} 700 L ${c + p.Z - 8} 700 L ${c - p.Z} 0 L ${c + p.Z} 0`;

  // Lowercase
  g.o = O(p.o, 500, 250);
  g.c = C(p.c, 500, 250);
  l = c - n(p.o * .97); r = c + n(p.o * .97);      // the bar fills e's right side, so it needs a little less width
  g.e = `M ${l + 1} 264 L ${r - 72} 264 H ${r} 330 V ${c} 500 H ${l} 250 V ${c} 0 C ${c + 76} 0 ${c + 158} 26 ${c + 214} 86`;
  l = c - p.b; r = c + p.b;
  const bowl = (x, z) => `M ${x} 250 V ${c} 500 H ${z} 250 V ${c} 0 H ${x} 250`;
  g.b = `M ${l} 756 L ${l} 0\n${bowl(l, r)}`;
  g.p = `M ${l} 500 L ${l} -240\n${bowl(l, r)}`;
  g.d = `M ${r} 756 L ${r} 0\n${bowl(r, l)}`;
  g.q = `M ${r} 500 L ${r} -240\n${bowl(r, l)}`;
  g.g = `${bowl(r, l)}\nM ${r} 500 L ${r} 0 V ${c} -240 ${to(c, -240, l, 0, .5)}`;
  l = c - p.n; r = c + p.n;
  const arch = (a, b) => `M ${a} 200 L ${a} 300 V ${n((a + b) / 2)} 500 H ${b} 290 L ${b} 0`;
  g.n = `M ${l} 500 L ${l} 0\n${arch(l, r)}`;
  g.h = `M ${l} 756 L ${l} 0\n${arch(l, r)}`;
  g.u = `M ${l} 500 L ${l} 210 V ${c} 0 H ${r} 200 L ${r} 300\nM ${r} 500 L ${r} 0`;
  l = c - p.m; r = c + p.m;
  // m's arches are half as wide, so they spring from higher up. At n's height they would come to a point
  { const y = p.slab ? 345 : 308, half = (a, b) => `M ${a} 200 L ${a} ${y} V ${n((a + b) / 2)} 500 H ${b} ${y} L ${b} 0`;
    g.m = `M ${l} 500 L ${l} 0\n${half(l, c)}\n${half(c, r)}`; }
  { const x = p.slab ? 255 : 195, m = n(x + p.n * .84);      // the arm of r starts inside the stem heading straight up, so its underside grows out without a corner, and it ends level like f, j and t
    g.r = `${p.slab ? `M 135 500 L ${x} 500 L ${x} 0\nM 125 0 L 425 0` : `M ${x} 500 L ${x} 0`}\nM ${x} 200 L ${x} 316 V ${m} 506 L ${m + 48} 506`; }
  // a: the roof runs over into the stem. The bowl springs off the stem like n's arch, turns once, and comes back to it
  l = c - p.a; r = c + p.a;
  g.a = `${from(c + 2, 500, l, 344, .5)} H ${r} 320 L ${r} 0\nM ${r} 250 C ${r - 48} 284 ${c + 68} 300 ${c} 300 H ${l - 2} 150 V ${c - 6} 0 H ${r} 172 L ${r} 260`;
  g.s = S(p.s, 500, 256);
  g.v = `M ${c - p.v} 500 L ${c} 0 L ${c + p.v} 500`;
  g.y = `M ${c - p.v} 500 L ${c} 0\nM ${c + p.v} 500 L ${n(c - p.v * .48)} -240`;
  g.x = `M ${c - p.x + 5} 500 L ${c + p.x} 0\nM ${c + p.x - 5} 500 L ${c - p.x} 0`;
  g.z = `M ${c - p.z + 6} 500 L ${c + p.z - 6} 500 L ${c - p.z} 0 L ${c + p.z} 0`;
  g.w = `M ${c - p.w} 500 L ${c - n(p.w * .5)} 0 L ${c} ${p.wmid} L ${c + n(p.w * .5)} 0 L ${c + p.w} 500`;
  l = c - p.k; r = c + p.k;
  { const y0 = 185, t = .24; g.k = `M ${l} 756 L ${l} 0\nM ${r - 14} 500 L ${l} ${y0}\nM ${n(l + t * (r - 14 - l))} ${n(y0 + t * (500 - y0))} L ${r - 2} 0`; }
  if (p.slab) {
    g['ı'] = `M 138 500 L 300 500 L 300 0\nM 108 0 L 492 0`;
    g.l = `M 138 740 L 300 740 L 300 0\nM 108 0 L 492 0`;
    g.j = `M 190 500 L 370 500 L 370 -90 V 230 -240 ${to(230, -240, 90, -90)}\nO 370 680 20`;
    g.f = `${from(405, 740, 545, 590)} H 265 590 L 265 0\nM 110 500 L 480 500`;
    g.t = `M 255 680 L 255 155 V 395 0 ${to(395, 0, 535, 160, .34)}\nM 105 500 L 480 500`;
  } else {
    g['ı'] = `M 300 500 L 300 0`;
    g.l = `M 300 756 L 300 0`;
    g.j = `M 300 500 L 300 -95 V 160 -240 L 128 -240\nO 300 680 20`;
    g.f = `M 442 756 L 415 756 H 280 614 L 280 0\nM 172 500 L 428 500`;
    g.t = `M 265 670 L 265 135 V 390 0 L 422 0\nM 158 500 L 422 500`;
  }
  if (!p.slab) g.join = {      // pairs drawn as one: two bars would crowd each other and leave a hole below
    tt: `M 137 670 L 137 135 V 262 0 L 280 0\nM 462 670 L 462 135 V 587 0 L 619 0\nM 30 500 L 619 500`,
    ff: `M 297 756 L 280 756 H 145 614 L 145 0\nM 607 756 L 580 756 H 445 614 L 445 0\nM 37 500 L 593 500`,
    ft: `M 297 756 L 280 756 H 145 614 L 145 0\nM 450 670 L 450 135 V 575 0 L 607 0\nM 37 500 L 607 500`,
  };
  g.i = `${g['ı']}\nO 300 680 20`;
  g['ȷ'] = g.j.split('\n')[0];

  // Figures share one width
  const f = p.fig; l = c - f; r = c + f; k = p.corner;
  g[0] = O(f, 700, k);
  g['\ue001'] = g[0] + `\nM ${c - 78} 245 L ${c + 78} 455`;
  if (p.slab) g[0] = g['\ue001'];      // code needs the slash; text has it as an option
  g[1] = `M ${c - 150} 575 L ${c + 10} 700 L ${c + 10} 0\nM ${c - 160} 0 L ${c + 180} 0`;
  if (!p.slab) g[1] = `M ${c - 135} 575 L ${c + 30} 700 L ${c + 30} 0`;      // the Sans has no use for a slab foot
  { const a = f - 12, x = c + a, m = 398 / (x - l), px = c + n(f * .12);      // the neck runs dead straight into the foot, so its line also sets where the curve lets go
    g[2] = `${from(c, 700, c - a, 505)} H ${x} 505 C ${x} 398 ${n(px + 70)} ${n((px + 70 - l) * m)} ${px} ${n((px - l) * m)} L ${l} 0 L ${r} 0`; }
  { const a = n(f * .84), b = n(f * .97), x = c - 8; g[3] = `${from(x, 700, x - a, 530, .62)} H ${x + a} 530 V ${x} 360 L ${x - 62} 360\nM ${x} 360 H ${x + b} 180 V ${x} 0 ${to(x, 0, x - b, 180, .62)}`; }
  g[4] = `M ${c + 85} 0 L ${c + 85} 700 L ${l - 14} 200 L ${r + 14} 200`;
  g[5] = `M ${r - 24} 700 L ${l + 34} 700 L ${l + 14} 366 C ${l + 62} 428 ${c - 86} 456 ${c - 5} 456 H ${r} 228 V ${c - 5} 0 ${to(c - 5, 0, l, 200)}`;
  // 6 is a round bowl with a straight stroke resting on it, touching at one point. 9 is the same, turned over, a touch fuller.
  const six = (top, h) => { const X = c + n(f * .4), q = quarter(c, 2 * h, l, h, 1); let best = null;
    for (let i = 5; i < 100; i++) { const t = i / 100, u = 1 - t, at = d => u ** 3 * q[0][d] + 3 * u * u * t * q[1][d] + 3 * u * t * t * q[2][d] + t ** 3 * q[3][d], to = d => u * u * (q[1][d] - q[0][d]) + 2 * u * t * (q[2][d] - q[1][d]) + t * t * (q[3][d] - q[2][d]);
      const e = Math.abs(to(0) * (top - at(1)) - to(1) * (X - at(0))) / Math.hypot(to(0), to(1)) / Math.hypot(X - at(0), top - at(1)); if (at(1) < top && (!best || e < best[0])) best = [e, n(at(0)), n(at(1))]; }
    return `M ${X} ${top} L ${n(best[1] + (X - best[1]) * .07)} ${n(best[2] + (top - best[2]) * .07)}\nM ${l} ${h} V ${c} 0 H ${r} ${h} V ${c} ${2 * h} H ${l} ${h}`; };
  g[6] = six(700, 222); g[9] = turn(six(700, 228));
  g[7] = `M ${l} 700 L ${r} 700 L ${c - 80} 0`;
  { const a = n(f * .8), b = n(f * .92); g[8] = `M ${c} 360 H ${c - a} 530 V ${c} 700 H ${c + a} 530 V ${c} 360\nM ${c} 360 H ${c - b} 180 V ${c} 0 H ${c + b} 180 V ${c} 360`; }

  // The at sign: an eye and a ring on one centre, joined by a single hook
  { const { ring, high, eye, tall, mid } = p.at, x = c + eye, R = c + ring, L = c - ring, low = mid - tall, turnY = n(low + (R - x) * .5);
    g['@'] = `M ${x} ${mid} V ${c} ${mid + tall} H ${c - eye} ${mid} V ${c} ${low} H ${x} ${mid}\nM ${x} ${mid} L ${x} ${turnY} V ${n((x + R) / 2)} ${low} H ${R} ${turnY} L ${R} ${mid} V ${c} ${mid + high} H ${L} ${mid} V ${c} ${mid - high} ${to(c, mid - high, R, mid, .42)}`; }

  // Joined letters: two round letters that touch at one point, ending like a and e
  { const pair = w => { const L = c - w, R = c + w, i = n(c - w / 2), j = n(c + w / 2), q = p.slab ? 40 : 68; return { L, i, e: `M ${c} 264 L ${R - q} 264 H ${R} ${264 + q} V ${j} 500 H ${c} 250 V ${j} 0 C ${n(j + (R - j) * .32)} 0 ${n(j + (R - j) * .66)} 26 ${n(R - (R - j) * .12)} 88` }; };
    { const { L, i, e } = pair(p.ae); g['æ'] = `${from(i, 500, L + 4, 290, .5)} H ${c} 250\nM ${c} 264 L ${i - 10} 264 H ${L} 132 V ${i - 10} 0 H ${c} 250\n${e}`; }
    { const { L, i, e } = pair(p.oe); g['œ'] = `M ${c} 250 V ${i} 500 H ${L} 250 V ${i} 0 H ${c} 250\n${e}`; } }      // each half stays close to the width of its own letter
  { const l = c - (p.slab ? 192 : 200), x = p.slab ? 290 : 285, a = p.slab ? 150 : 158, b = p.slab ? 202 : 218, m = n((l + x + a) / 2);
    g['ß'] = `M ${l} 0 L ${l} 580 V ${m} 756 H ${x + a} 578 V ${x - 10} 408 L ${x - 45} 408\nM ${x - 10} 408 H ${x + b} 204 V ${x} 0 L ${x - 14} 0`; }
  // Clearer I and l, for when they must not be confused
  g['\ue002'] = `M 300 756 L 300 135 V 420 0 ${to(420, 0, 540, 135)}`;
  g['\ue003'] = `M ${c - 130} 700 L ${c + 130} 700\nM ${c} 700 L ${c} 0\nM ${c - 130} 0 L ${c + 130} 0`;

  // Alternate ampersand: E and t in two strokes, the t growing out of the foot of the E
  { const w = p.ask + 6, x = c - 30, R = x + w + 22; g['\ue000'] = `${from(x, 700, x + w - 18, 545)} H ${x - w + 22} 535 V ${x} 360 L ${R + 78} 360\nM ${x} 360 H ${x - w} 180 V ${x + 6} 0 H ${R} 185 L ${R} 500`; }

  g['*'] = p.slab ? `M ${c} 545 L ${c} 155\nM ${c - 169} 448 L ${c + 169} 252\nM ${c + 169} 448 L ${c - 169} 252` : `M ${c} 710 L ${c} 410\nM ${c - 130} 635 L ${c + 130} 485\nM ${c + 130} 635 L ${c - 130} 485`;      // the Mono centres it, because code uses it as an operator

  // Signs with an open end
  { const a = p.ask; g['?'] = `${from(c, 700, c - a, 535)} H ${c + a} 530 C ${c + a} 440 ${n(c + a * .72)} 400 ${n(c + a * .47)} 360 C ${n(c + a * .32)} 336 ${c} 284 ${c} 190\nO ${c} 25 25`; }
  { const a = p.pound, x = c + 25; g['£'] = `${from(x, 700, x + a, 540)} H ${x - a} 540 L ${x - a} 0\nM ${x - a - 80} 0 L ${x + a + 12} 0\nM ${x - a - 80} 345 L ${x + a - 60} 345`; }
  // Two S curves, one the other turned over. Each ends exactly on the other's spine
  { const w = p.slab ? 152 : 164, A = [[c - w, 578], [c - w, 492], [c - 76, 464], [c, 432]], q = t => [0, 1].map(d => (1 - t) ** 3 * A[0][d] + 3 * (1 - t) ** 2 * t * A[1][d] + 3 * (1 - t) * t * t * A[2][d] + t ** 3 * A[3][d]);
    const e = q(.45), one = `${from(c, 700, c + w, 578, .62)} H ${c - w} 578 C ${c - w} 492 ${c - 76} 464 ${c} 432 C ${c + 76} 400 ${c + w} 366 ${c + w} 290 C ${c + w} 250 ${n(600 - e[0] + 20)} ${n(700 - e[1] + 16)} ${n(600 - e[0])} ${n(700 - e[1])}`;
    g['§'] = one + '\n' + turn(one); }

  // Beside a tall stem the caron becomes a tick, tucked in close
  { const t = p.tick, tick = (x, y) => `\nM ${x + 8} ${y} L ${x - 10} ${y - 125}`;
    g['ď'] = p.slab ? g.d.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${x - 30} ${y}`) + tick(c + p.b + 52, 750) : g.d + tick(c + p.b + t, 750); g['ľ'] = g.l + tick(c + t + 14, 750); g['ť'] = g.t + tick((p.slab ? 255 : 265) + t + 22, 765); g['Ľ'] = g.L + tick(c - p.E + t + 40, 710); }

  { const s = c + 60, L = s - 432, R = s + 335, turn = L + p.O, q = p.corner, foot = s - 440;      // half an O against an E, and half an A against the same E
    g['Œ'] = `M ${R} 700 L ${turn} 700 H ${L} ${700 - q} ${side(L, 700 - q, q)}V ${turn} 0 L ${R} 0\nM ${s} 680 L ${s} 20\nM ${s} 360 L ${R - 36} 360`;
    g['Æ'] = `M ${R} 700 L ${s - 10} 700 L ${foot} 0\nM ${s} 700 L ${s} 0 L ${R} 0\nM ${n(foot + 430 * 200 / 700)} 200 L ${s} 200\nM ${s} 360 L ${R - 36} 360`; }
  { const R = c + p.o - 6, L = c - p.o + 6, x = n(c + p.o * .38), y = 230 + 230 * Math.sqrt(2 / 3 * (R - x) / BEND / (R - c));      // leaves the bowl at the bowl's own bend
    g['ð'] = `M ${c - 105} 756 C ${x} 690 ${R} ${y} ${R} 230 V ${c} 0 H ${L} 230 V ${c} 460 H ${R} 230\nM ${c - 34} 598 L ${c + 168} 716`; }
  { const w = p.slab ? 210 : 256, u = n(w * .44); g['#'] = `M ${c - u + 34} 700 L ${c - u - 34} 0\nM ${c + u + 34} 700 L ${c + u - 34} 0\nM ${c - w + 12} 470 L ${c + w + 12} 470\nM ${c - w - 12} 230 L ${c + w - 12} 230`; }

  // One-stroke letters: no spur where a stem meets its curve, so the pen never lifts (m needs a second arch)
  { const L = c - p.b, R = c + p.b, l = c - p.n, r = c + p.n, x = p.slab ? 255 : 195, w = p.n - 10, y = p.slab ? 345 : 320;
    const over = `V ${c} 500 H ${L} 250 V ${c} 0 H ${R} 250`, under = `V ${c} 0 H ${L} 250 V ${c} 500 H ${R} 250`;
    g.one = {
      a: `M ${R} 0 L ${R} 250 ${over}`, q: `M ${R} -240 L ${R} 250 ${over}`, d: `M ${R} 756 L ${R} 250 ${under}`,
      p: `M ${L} -240 L ${L} 250 V ${c} 500 H ${R} 250 V ${c} 0 H ${L} 250`, b: `M ${L} 756 L ${L} 250 V ${c} 0 H ${R} 250 V ${c} 500 H ${L} 250`,
      g: `${from(c, -240, L, 0, .5)} H ${R} 0 L ${R} 250 ${over}`,
      n: `M ${l} 0 L ${l} 290 V ${c} 500 H ${r} 290 L ${r} 0`, u: `M ${l} 500 L ${l} 210 V ${c} 0 H ${r} 210 L ${r} 500`,
      r: `M ${x} 0 L ${x} 290 V ${x + 170} 500 ${to(x + 170, 500, x + 330, 330, .24)}`,
      m: `M ${c - p.m} 0 L ${c - p.m} ${y} V ${n(c - p.m / 2)} 500 H ${c} ${y} L ${c} 0\n${leave(c, n(c + p.m / 2) + 2, 500, y)} H ${c + p.m} ${y} L ${c + p.m} 0`,
    }; }
  // Hanging figures: 0 1 2 are as tall as a lowercase letter, 3 4 5 7 9 hang below the line, 6 and 8 stand up as they are
  { const move = (s, kx, ky, dy) => s.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${n(c + (x - c) * kx)} ${n(y * ky + dy)}`);
    g.hang = { 0: O(n(p.o * .94), 500, 250), 1: `M ${c - 110} 405 L ${c + 30} 500 L ${c + 30} 0`, 2: move(g[2], .9, 5 / 7, 0), ...Object.fromEntries([3, 4, 5, 7, 9].map(d => [d, move(g[d], 1, 1, -200)])) }; }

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
