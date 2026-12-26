// Curve maths shared by the plotter and the font builder.
//
// A join between two curves is exact when three things agree: the point, the direction
// and the curvature (how tightly the line bends). smooth() enforces all three. Where a
// straight runs into a curve, curvature is eased up from zero instead of jumping.

export const CIRCLE = 4 / 3 * Math.tan(Math.PI / 8);   // best cubic quarter circle: 0.5523
const EASE = 0.42;                                     // how far an ease reaches back into the straight

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const pts = p => [[p[0], p[1]], [p[2], p[3]], [p[4], p[5]], [p[6], p[7]]];

export const split = (p, t) => {
  const m = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [a, b, c, d] = pts(p);
  const ab = m(a, b), bc = m(b, c), cd = m(c, d), x = m(ab, bc), y = m(bc, cd), z = m(x, y);
  return [[...a, ...ab, ...x, ...z], [...z, ...y, ...cd, ...d]];
};
export const reverse = p => [p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]];
export const isLine = p => { const [a, b, c, d] = pts(p), u = unit(sub(d, a)); return Math.abs(cross(u, sub(b, a))) < 1e-6 && Math.abs(cross(u, sub(c, a))) < 1e-6; };

/** Point, unit direction and signed curvature at t. */
export function frame(p, t) {
  const [a, b, c, d] = pts(p), u = 1 - t;
  const v = i => 3 * (u * u * (b[i] - a[i]) + 2 * u * t * (c[i] - b[i]) + t * t * (d[i] - c[i]));
  const w = i => 6 * (u * (c[i] - 2 * b[i] + a[i]) + t * (d[i] - 2 * c[i] + b[i]));
  const q = i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i];
  let V = [v(0), v(1)]; const l = len(V);
  if (l < 1e-9) V = sub(d, a);
  return { at: [q(0), q(1)], dir: unit(V), k: l < 1e-9 ? 0 : cross([v(0), v(1)], [w(0), w(1)]) / l ** 3 };
}

/**
 * The cubic with given ends, directions and curvatures. k0 or k1 may be null (leave that
 * end's handle alone). Returns null when no well-behaved curve exists.
 */
export function hermite(P, Q, T, U, k0, k1, a, b) {
  const D = sub(Q, P), TU = cross(T, U), TD = cross(T, D), DU = cross(D, U);
  if (Math.abs(TU) < 1e-4) return null;
  const sgn = Math.sign(TU), a0 = a, b0 = b;
  // curvature at P: 2/3 · (TD − b·TU) / a²      at Q: 2/3 · (DU − a·TU) / b²
  if (k0 !== null && Math.abs(k0) < 1e-7) b = TD / TU;
  if (k1 !== null && Math.abs(k1) < 1e-7) a = DU / TU;
  const flat0 = k0 !== null && Math.abs(k0) < 1e-7, flat1 = k1 !== null && Math.abs(k1) < 1e-7;
  if (flat0 && !flat1 && k1 !== null) a = (DU - 1.5 * k1 * b * b) / TU;
  else if (flat1 && !flat0 && k0 !== null) b = (TD - 1.5 * k0 * a * a) / TU;
  else if (!flat0 && !flat1) for (let i = 0; i < 40; i++) {       // Newton's method
    const f = k0 === null ? a - a0 : TD - b * TU - 1.5 * k0 * a * a, g = k1 === null ? b - b0 : DU - a * TU - 1.5 * k1 * b * b;
    const fa = k0 === null ? 1 : -3 * k0 * a, fb = k0 === null ? 0 : -TU, ga = k1 === null ? 0 : -TU, gb = k1 === null ? 1 : -3 * k1 * b;
    const det = fa * gb - fb * ga; if (Math.abs(det) < 1e-12) return null;
    const da = (f * gb - fb * g) / det, db = (fa * g - f * ga) / det; a -= da; b -= db;
    if (Math.abs(da) + Math.abs(db) < 1e-10) break;
  }
  if (!(a > 0 && b > 0) || a > a0 * 2.4 || b > b0 * 2.4 || a < a0 * 0.4 || b < b0 * 0.4) return null;
  return [...P, ...mad(P, T, a), ...mad(Q, U, -b), ...Q];
}

// Lead a straight into the first half of a curve, so curvature climbs steadily from zero.
function ease(half, back) {
  const P = half.slice(0, 2), T = frame(half, 0).dir, m = frame(half, 1), r = sub(m.at, P);
  const s = dot(r, T), u = Math.abs(cross(T, r)), ts = dot(m.dir, T), tu = Math.abs(cross(T, m.dir));
  const h2 = u / tu, p = s - h2 * ts, h1 = p - 1.5 * Math.abs(m.k) * h2 * h2 / tu, S = mad(P, T, -back);
  return h1 + back > 0 ? [...S, ...mad(S, T, h1 + back), ...mad(S, T, p + back), ...m.at] : null;
}

/** Pull round extremes and pointed corners slightly past the line they sit on. */
export function overshoot(segs, over) {
  const n = segs.length, s = segs.map(g => ({ ...g, p: [...g.p] })), closed = near(s[0].p.slice(0, 2), s[n - 1].p.slice(6));
  for (let i = closed ? 0 : 1; i < n; i++) {
    const A = s[(i + n - 1) % n], B = s[i], y = B.p[1]; if (![0, 500, 700, 740, -200, -240].includes(y)) continue;
    const ya = A.p[1], yb = B.p[7], side = Math.sign(y - ya); if (!side || side !== Math.sign(y - yb)) continue;
    if (A.kind !== B.kind) continue;
    if (A.kind === 'line') { if (A.p[0] === A.p[6] || B.p[0] === B.p[6]) continue; A.p[5] = A.p[7] = B.p[1] = B.p[3] = y + side * over; continue; }
    for (const j of [1, 3, 5, 7]) { A.p[j] += side * over * (A.p[j] - ya) / (y - ya); B.p[j] += side * over * (B.p[j] - yb) / (y - yb); }
  }
  return s;
}
const near = (a, b) => len(sub(a, b)) < 1e-6;

/** Make every smooth join exact in direction and curvature. */
export function smooth(segs, reach = EASE) {
  // extremes always get their own point
  let s = segs.flatMap(g => {
    if (g.kind === 'line') return [g];
    const cut = [0, 1].flatMap(i => { const p = g.p, a = p[i], b = p[i + 2], c = p[i + 4], d = p[i + 6], A = d - 3 * c + 3 * b - a, B = 2 * (c - 2 * b + a), C = b - a;
      if (Math.abs(A) < 1e-9) return Math.abs(B) < 1e-9 ? [] : [-C / B]; const q = B * B - 4 * A * C; return q < 0 ? [] : [(-B + Math.sqrt(q)) / 2 / A, (-B - Math.sqrt(q)) / 2 / A]; })
      .filter(t => t > 0.02 && t < 0.98).sort();
    if (!cut.length) return [g]; const [a, b] = split(g.p, cut[0]); return [{ ...g, p: a }, { ...g, p: b }];
  });
  const n = s.length, closed = near(s[0].p.slice(0, 2), s[n - 1].p.slice(6)) && n > 1;
  const ends = s.map(g => { const a = frame(g.p, 0), b = frame(g.p, 1); return { T: a.dir, U: b.dir, k0: null, k1: null, line0: 0, line1: 0 }; });
  for (let i = closed ? 0 : 1; i < n; i++) {
    const h = (i + n - 1) % n, A = s[h], B = s[i], a = ends[h], b = ends[i];
    if (dot(a.U, b.T) < 0.995) continue;                         // a deliberate corner
    const dir = A.kind === 'line' ? a.U : B.kind === 'line' ? b.T : unit(mad(a.U, b.T, 1)); a.U = b.T = dir;
    if (A.kind === 'line' && B.kind !== 'line') b.line0 = len(sub(A.p.slice(6), A.p.slice(0, 2)));
    if (B.kind === 'line' && A.kind !== 'line') a.line1 = len(sub(B.p.slice(6), B.p.slice(0, 2)));
    if (A.kind !== 'line' && B.kind !== 'line') { const x = frame(A.p, 1).k, y = frame(B.p, 0).k; a.k1 = b.k0 = x * y > 0 ? Math.sign(x) * Math.sqrt(x * y) : 0; }
  }
  const trim = s.map(() => [0, 0]);
  const out = s.map((g, i) => {
    if (g.kind === 'line') return [g];
    const e = ends[i], P = g.p.slice(0, 2), Q = g.p.slice(6), a = len(sub(g.p.slice(2, 4), P)), b = len(sub(Q, g.p.slice(4, 6)));
    const p = hermite(P, Q, e.T, e.U, e.k0, e.k1, a, b) || [...P, ...mad(P, e.T, a), ...mad(Q, e.U, -b), ...Q];
    if (g.free && (e.line0 || e.line1)) {             // a free curve straightens out by itself
      const z = hermite(P, Q, e.T, e.U, e.line0 ? 0 : e.k0, e.line1 ? 0 : e.k1, a, b); if (z) return [{ ...g, p: z }];
    }
    if (!e.line0 && !e.line1) return [{ ...g, p }];
    let [x, y] = split(p, 0.5); const D = sub(Q, P);
    if (e.line0) { const d = Math.min(reach * Math.abs(dot(D, e.T)), e.line0 * 0.45), z = ease(x, d); if (z) { x = z; trim[(i + n - 1) % n][1] = d; } }
    if (e.line1) { const d = Math.min(reach * Math.abs(dot(D, e.U)), e.line1 * 0.45), z = ease(reverse(y), d); if (z) { y = reverse(z); trim[(i + 1) % n][0] = d; } }
    return [{ ...g, p: x }, { ...g, p: y }];
  });
  return out.flatMap((gs, i) => {
    if (s[i].kind !== 'line') return gs;
    const p = s[i].p, u = ends[i].T, a = mad(p.slice(0, 2), u, trim[i][0]), b = mad(p.slice(6), u, -trim[i][1]);
    return [{ ...s[i], p: [...a, ...a, ...b, ...b] }];
  });
}

/* ---------- Turning a pen line into an outline ---------- */

/** The curve running d to the left of p, as cubics within `tol` of the true parallel curve. */
export function parallel(p, d, tol = 0.1, depth = 0) {
  const nor = f => [f.at[0] - f.dir[1] * d, f.at[1] + f.dir[0] * d], A = frame(p, 0), B = frame(p, 1), P = nor(A), Q = nor(B);
  if (isLine(p)) return [[...P, ...P, ...Q, ...Q]];
  const k = f => f.k / (1 - d * f.k), s = f => Math.max(0.05, Math.abs(1 - d * f.k));
  const a = len(sub(p.slice(2, 4), p.slice(0, 2))) * s(A), b = len(sub(p.slice(6), p.slice(4, 6))) * s(B);
  const q = hermite(P, Q, A.dir, B.dir, k(A), k(B), a, b);
  let err = 0;
  if (q) for (let i = 1; i < 12; i++) {
    const c = frame(q, i / 12); let lo = 0, hi = 1;              // foot of the perpendicular on p
    for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2, f = frame(p, m); dot(sub(c.at, f.at), f.dir) > 0 ? lo = m : hi = m; }
    err = Math.max(err, Math.abs(Math.abs(cross(frame(p, lo).dir, sub(c.at, frame(p, lo).at))) - Math.abs(d)));
  }
  if (q && err < tol) return [q];
  if (depth > 3) return [q || [...P, ...mad(P, A.dir, a), ...mad(Q, B.dir, -b), ...Q]];
  return split(p, 0.5).flatMap(h => parallel(h, d, tol, depth + 1));
}

// Circular arc around c from angle a to b, with a point at every extreme.
function arc(c, r, a, b) {
  const q = Math.PI / 2, dir = Math.sign(b - a), stops = [a];
  for (let i = dir > 0 ? Math.floor(a / q + 1e-6) + 1 : Math.ceil(a / q - 1e-6) - 1; dir * (b - i * q) > 1e-6; i += dir) stops.push(i * q);
  stops.push(b);
  return stops.slice(1).map((z, i) => {
    const y = stops[i], h = 4 / 3 * Math.tan((z - y) / 4) * r, at = t => [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)], A = at(y), B = at(z);
    return [...A, A[0] - h * Math.sin(y), A[1] + h * Math.cos(y), B[0] + h * Math.sin(z), B[1] - h * Math.cos(z), ...B];
  });
}

/** Outline of a stroke drawn with a round pen: a list of closed contours, each a list of cubics. */
export function outline(curves, w) {
  const r = w / 2, n = curves.length, closed = near(curves[0].slice(0, 2), curves[n - 1].slice(6)) && n > 1;
  const seg = (a, b) => [...a, ...a, ...b, ...b];
  const side = list => {
    const out = [];
    list.forEach((p, i) => {
      const edge = parallel(p, -r), prev = i ? list[i - 1] : closed && list[list.length - 1];      // right-hand edge
      if (prev) {
        const U = frame(prev, 1).dir, T = frame(p, 0).dir, turn = Math.atan2(cross(U, T), dot(U, T)), c = p.slice(0, 2);
        const from = [c[0] + U[1] * r, c[1] - U[0] * r], to = edge[0].slice(0, 2);
        if (turn > 1e-4 || turn < -3.1) { const a = Math.atan2(-U[0], U[1]); out.push(...arc(c, r, a, a + Math.abs(turn))); }      // a line doubling back is rounded too
        else if (turn < -1e-4) out.push(seg(from, c), seg(c, to));
      }
      out.push(...edge);
    });
    return out;
  };
  const cap = p => { const f = frame(p, 1), a = Math.atan2(-f.dir[0], f.dir[1]); return arc(f.at, r, a, a + Math.PI); };
  const back = [...curves].reverse().map(reverse);
  return closed ? [side(curves), side(back)] : [[...side(curves), ...cap(curves[n - 1]), ...side(back), ...cap(back[n - 1])]];
}
