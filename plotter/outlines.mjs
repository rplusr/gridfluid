// Pen lines to weighted outlines, with optical corrections. Prints JSON for build_fonts.py.
import { charset, like, STROKE, HANG, JOIN, DRAWING, CIRCLED, BOXED, ALT, ZERO, CLEAR, EASE, parts, compile } from './font.js';
import { outline } from './curves.js';

const BASE = 62;
const set = (chars, v) => Object.fromEntries([...chars].map(c => [c, v]));
// Crowded letters take on less of the extra weight, so they don't turn into dark spots.
const CROWD = { ...set('aegs', .95), ...set('M8Bß®©¥£¢*ẞ', .88), ...set('mwW@%#&$€æœÆŒ¶', .76), '§': .55 };
Object.assign(CROWD, { '@': .5, '\ue000': .8, '⌫': .25, W: .62, M: .76, B: .82, m: .74, æ: .64, œ: .66 });
const ROOMY = { ...CROWD, ...set('mwWMBæœÆŒ', .94), '@': .66, '%': .7, a: .84 };   // the proportional cut gives them space instead
const CAPS = new Set('\ue001\ue003ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ØÆŒÐĐÞŁẞß&@%€£$¥§¶#');
// Proportional cut: the few symbols the rules don't draw, widened to match.
const WIDE = { '%': 1.38, '&': 1.2, Æ: 1.4, ẞ: 1.12, '—': 1.4 };

// Round letters stay round as they get bolder: they keep their outside width, and the rest give their counters a little room
const ROUND = new Set('OQCGobcdepqgØøœæÐ0689\ue001');

const FRAMED = new Set([...Object.values(CIRCLED), ...Object.values(BOXED), '©', '®']);

const warp = nodes => y => {
  if (y <= nodes[0][0]) return y + nodes[0][1] - nodes[0][0];
  for (let i = 1; i < nodes.length; i++) if (y <= nodes[i][0]) { const [a, b] = nodes[i - 1], [c, d] = nodes[i]; return b + (y - a) * (d - b) / (c - a); }
  const l = nodes.at(-1); return y + l[1] - l[0];
};

function glyph(ch, w, sans) {
  const { base: drawn, code, marks } = parts(ch, sans), base = like(drawn), hang = drawn !== base && /\d/.test(base), box = DRAWING[drawn];
  const own = w > BASE ? BASE + (w - BASE) * ((sans ? ROOMY : CROWD)[base] ?? 1) : w, half = (own - BASE) / 2, grow = Math.max(half, 0);
  // Heights stay put as the pen widens: the line moves in by half the added weight.
  let fy = warp(hang ? [['012'.includes(base) ? 0 : -200, ('012'.includes(base) ? 0 : -200) + half], [500, 500 - half]] : '.,:;…‚„'.includes(base) ? [[sans ? 25 : 28, (sans ? 25 : 28) + half]] : '!?'.includes(base) ? [[sans ? 25 : 28, (sans ? 25 : 28) + half], [190, 190 + 2.2 * grow], [700, 700 - half]]
    : '¡¿'.includes(base) ? [[-190, -190 + half], [320, 320 - 2.2 * grow], [490, 490 - half]]
    : '○◉□⌫'.includes(base) ? [[0, 0]] : base === '\ue000' ? [[0, half], [700, 700 - half]] : base === '@' ? [[-42, -42 + half], [700, 700 - half]] : CAPS.has(base) ? [[0, half], [700, 700 - half]] : /\p{L}/u.test(base) ? [[0, half], [500, 500 - half]] : [[0, 0]]);
  const wide = sans ? (WIDE[base] ?? 1) * (1 + (ROUND.has(base) ? -half / 700 : half / 1100)) : 'mwMWæœÆŒ'.includes(base) ? 1 - Math.max(0, half - 3) / 240 : 1 - half / 300;      // wide letters use the whole cell
  const fx = box ? x => x : base.length === 2 ? x => x + Math.sign(x - 300) * (w - BASE) / 2 : x => 300 + (x - 300) * wide;      // a joined pair opens by whatever its stems gain
  // Horizontals look heavier than verticals, so the pen is a touch flatter than it is wide.
  const flat = 1 - 0.06 * Math.min(1, w / 62) - 0.03 * Math.max(0, (w - 62) / 48);
  const out = [];
  const run = (strokes, pen, fx, fy) => { for (const st of strokes) {
    let X = fx, Y = fy;
    if (st.ring) {                                    // dots and rings move, but never stretch
      const xs = st.segs.map(g => g.p[0]), ys = st.segs.map(g => g.p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const dx = fx(cx) - cx, dy = cy === 680 ? 0 : fy(cy) - cy; X = x => x + dx; Y = y => y + dy;
    }
    const f = st.ring ? 1 : flat;
    let curves = st.segs.map(g => g.p.map((v, i) => i % 2 ? Y(v) / f : X(v)));
    if (st.ring && w < 22) {                          // under a hairline pen a full dot shouts, so it shrinks with the pen. One on the baseline stays on it
      const ends = curves.map(c => c.slice(0, 2)), xs = ends.map(e => e[0]), ys = ends.map(e => e[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, R = (Math.max(...xs) - Math.min(...xs)) / 2, k = (w + 2) / 24;
      if (R < 40) curves = curves.map(c => c.map((v, i) => i % 2 ? cy + (v - cy) * k - (cy < 60 && cy > -60 ? R * (1 - k) : 0) : cx + (v - cx) * k));
    }
    let shape = outline(curves, pen);
    if (st.ring) {                                    // a dot whose hole would close is simply solid
      const xs = st.segs.map(g => g.p[0]), hole = (Math.max(...xs) - Math.min(...xs)) / 2 - pen / 2;
      if (hole < 15 || hole + pen / 2 <= 40 || '•●'.includes(base)) shape = [shape.sort((a, b) => Math.max(...b.map(q => q[0])) - Math.max(...a.map(q => q[0])))[0]];
    }
    out.push(...shape.map(c => c.map(q => q.map((v, i) => i % 2 ? v * f : v))));
  } };
  const body = compile(code, { over: 10, ease: sans ? EASE.sans : EASE.mono });
  if (FRAMED.has(base)) {                              // the frame grows inwards, the letter keeps its size and takes a lighter pen
    const p = body[0].segs.map(g => g.p[0]), R = (Math.max(...p) - Math.min(...p)) / 2, pen = Math.min(w, BASE + (w - BASE) * (sans ? .5 : .35)), h = body[0].ring ? 1 : 1 - (pen - BASE) / 2 / R;
    run(body.slice(0, 1), pen, x => 300 + (x - 300) * h, y => 350 + (y - 350) * h); run(body.slice(1), Math.min(w * .9, BASE * .9 + Math.max(0, w - BASE) * (sans ? .45 : .2)), x => x, y => y);
  } else if ('ďľťĽ'.includes(base)) {                  // the tick stays slim and steps clear of a heavier stem
    run(body.slice(0, -1), own, fx, fy); run(body.slice(-1), Math.min(w, 58), x => fx(x) + grow * .75, y => y);
  } else if (base === '\ue001' || base === '0' && !hang && body.length > 1) { run(body.slice(0, 1), own, fx, fy); run(body.slice(1), Math.min(own, 64), x => 300 + (x - 300) * (1 - grow / 55), y => 350 + (y - 350) * (1 - grow / 120)); }
  else run(body, own, fx, fy);
  if (marks) {
    const pen = Math.min(w, 84), all = compile(marks), top = s => Math.max(...s.segs.map(g => g.p[7])) > 300;
    run(all.filter(top), pen, x => x, y => y + grow); run(all.filter(s => !top(s)), pen, x => x, y => y > -20 ? y + half : y);
  }
  return out;
}

const weights = JSON.parse(process.argv[2]);
console.log(JSON.stringify({ circled: CIRCLED, boxed: BOXED, alt: ALT, zero: ZERO, clear: CLEAR, stroke: STROKE, hang: HANG, join: JOIN,
  fonts: ['mono', 'sans'].flatMap(cut => { const sans = cut === 'sans', chars = charset(sans), bases = chars.map(c => parts(c, sans).base), alike = chars.map((c, i) => like(bases[i]));
    return Object.entries(weights).map(([style, w]) => ({ cut, style, w, chars, bases, alike, glyphs: chars.map(c => glyph(c, w, sans)) })); }) }));
