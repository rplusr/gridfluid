// Measures every smooth join in the pen lines: node plotter/audit.mjs
import { charset, EASE, parts, compile } from './font.js';
import { frame } from './curves.js';
let joins = 0, corners = 0, kink = 0, jump = 0, gap = 0; const bad = [];
for (const sans of [false, true]) for (const c of charset(sans)) for (const over of [0, 10]) for (const st of compile(parts(c, sans).code, { over, ease: sans ? EASE.sans : EASE.mono })) {
  const s = st.segs, n = s.length, closed = n > 1 && Math.hypot(s[0].p[0] - s[n - 1].p[6], s[0].p[1] - s[n - 1].p[7]) < 1e-6;
  for (const g of s) if (g.kind === 'curve') {                     // a bend much tighter than both its ends is a spike
    const k = Array.from({ length: 21 }, (_, i) => Math.abs(frame(g.p, i / 20).k)), end = Math.max(k[0], k[20], 0.0025), top = Math.max(...k);
    if (top / end > 1.6) bad.push(`${c}${sans ? ' sans' : ''} spike x${(top / end).toFixed(1)} near ${g.p.slice(0, 2).map(Math.round)}`);
  }
  for (let i = closed ? 0 : 1; i < n; i++) {
    const a = frame(s[(i + n - 1) % n].p, 1), b = frame(s[i].p, 0), turn = Math.abs(Math.atan2(a.dir[0] * b.dir[1] - a.dir[1] * b.dir[0], a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1])) * 180 / Math.PI;
    gap = Math.max(gap, Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]));
    if (turn > 5) { corners++; continue; }
    joins++; const d = Math.abs(a.k - b.k) * 100;                // relative to a 100-unit radius
    kink = Math.max(kink, turn); jump = Math.max(jump, d); if (d > 0.01 || turn > 0.001) bad.push(`${c}${sans ? ' sans' : ''} at ${b.at.map(Math.round)}: ${d.toFixed(3)} (${(a.k*1e3).toFixed(2)} ${(b.k*1e3).toFixed(2)})`);
  }
}
console.log(`${joins} smooth joins, ${corners} deliberate corners`);
console.log(`largest gap ${gap.toExponential(1)} units, largest kink ${kink.toExponential(1)} degrees, largest curvature jump ${jump.toFixed(4)}`);
if (bad.length) { console.log(`${bad.length} joins out of tolerance:\n` + [...new Set(bad)].join('\n')); process.exit(1); }
