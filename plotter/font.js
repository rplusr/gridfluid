// A single-line typeface, written as pen instructions.
//
// Units: every letter sits in a cell 600 wide. y points up, the baseline is 0,
// lowercase is 500 high, capitals are 700, tails reach -240.
//
//   M x y      lift the pen and move to x y
//   L x y      draw a straight line
//   V x y      draw a quarter curve that sets off vertically, arrives horizontally
//   H x y      draw a quarter curve that sets off horizontally, arrives vertically
//   C a b c d x y   draw a free curve, steered by a b and c d
//   O x y r    draw a circle
//   Z          return to the start of the stroke
//
// One line of code is one stroke: the pen goes down, draws, and lifts.

import { ROUND, SANS as WIDER, letters } from './rules.js';
import { MONO, mono } from './mono.js';
import { smooth, overshoot, CIRCLE } from './curves.js';

export const METRICS = { width: 600, cap: 700, x: 500, asc: 740, desc: -240 };

// Letters and figures come from the proportion rules. Punctuation and symbols are drawn here.
const shared = letters(MONO);                       // ß § æ œ and the clearer I and l are drawn one way for both cuts
const G = { ...mono(), ...Object.fromEntries([...'ß§æœ\ue002\ue003'].map(c => [c, shared[c]])),
'.': `O 300 33 33`,
',': `M 325 50 L 243 -128`,
':': `O 300 455 33
O 300 33 33`,
';': `O 300 455 33
M 325 50 L 243 -128`,
'!': `M 300 700 L 300 190
O 300 33 33`,
'&': `M 532 0 L 197 440 C 159 490 138 528 138 572 V 276 700 H 413 580 C 413 480 332 430 251 385 C 159 334 78 280 78 180 V 256 0 H 510 300`,
'%': `O 158 578 98
O 442 122 98
M 480 700 L 120 0`,
'+': `M 300 550 L 300 150
M 100 350 L 500 350`,
'-': `M 150 265 L 450 265`,
'–': `M 90 265 L 510 265`,
'=': `M 125 450 L 475 450
M 125 250 L 475 250`,
'±': `M 300 600 L 300 260
M 130 430 L 470 430
M 130 110 L 470 110`,
'×': `M 160 490 L 440 210
M 440 490 L 160 210`,
'/': `M 455 780 L 145 -80`,
'\\': `M 145 780 L 455 -80`,
'(': `M 425 818 C 148 592 148 108 425 -118`,
')': `M 175 818 C 452 592 452 108 175 -118`,
'[': `M 410 780 L 230 780 L 230 -80 L 410 -80`,
']': `M 190 780 L 370 780 L 370 -80 L 190 -80`,
"'": `M 300 720 L 300 530`,
'"': `M 225 720 L 225 530
M 375 720 L 375 530`,
'_': `M 80 -80 L 520 -80`,
'°': `O 300 610 90`,
'→': `M 90 350 L 510 350
M 350 510 L 510 350 L 350 190`,
'←': `M 510 350 L 90 350
M 250 510 L 90 350 L 250 190`,
'↑': `M 300 120 L 300 580
M 140 420 L 300 580 L 460 420`,
'↓': `M 300 580 L 300 120
M 140 280 L 300 120 L 460 280`,
'↗': `M 110 160 L 490 540
M 190 540 L 490 540 L 490 240`,
'↘': `M 110 540 L 490 160
M 190 160 L 490 160 L 490 460`,
'{': `M 410 780 L 375 780 H 290 695 L 290 440 V 190 350 H 290 260 L 290 5 V 375 -80 L 410 -80`,
'}': `M 190 780 L 225 780 H 310 695 L 310 440 V 410 350 H 310 260 L 310 5 V 225 -80 L 190 -80`,
'<': `M 480 560 L 120 350 L 480 140`,
'>': `M 120 560 L 480 350 L 120 140`,
'|': `M 300 780 L 300 -80`,
'^': `M 140 470 L 300 700 L 460 470`,
'~': `M 110 310 C 160 440 240 400 300 350 C 360 300 440 260 490 390`,
'`': `M 375 600 L 245 710`,
'—': `M 30 265 L 570 265`,
'‘': `M 340 540 L 270 720`,
'’': `M 340 720 L 270 540`,
'‚': `M 340 50 L 270 -110`,
'“': `M 238 540 L 168 720
M 432 540 L 362 720`,
'”': `M 238 720 L 168 540
M 432 720 L 362 540`,
'„': `M 250 50 L 180 -110
M 420 50 L 350 -110`,
'‹': `M 380 365 L 220 185 L 380 5`,
'›': `M 220 365 L 380 185 L 220 5`,
'«': `M 290 365 L 130 185 L 290 5
M 480 365 L 320 185 L 480 5`,
'»': `M 120 365 L 280 185 L 120 5
M 310 365 L 470 185 L 310 5`,
'·': `O 300 350 33`,
'•': `O 300 350 85`,
'…': `O 100 33 33
O 300 33 33
O 500 33 33`,
'¡': `M 300 -190 L 300 320
O 300 482 33`,
'¿': `M 470 -45 V 300 -190 H 125 -20 C 125 70 170 110 215 150 C 242 174 300 226 300 320
O 300 482 33`,
'÷': `M 115 350 L 485 350
O 300 560 33
O 300 140 33`,
'¶': `M 480 -80 L 480 700 L 280 700 H 100 520 V 280 340 L 340 340
M 340 700 L 340 -80`,
'¬': `M 115 400 L 485 400 L 485 220`,
'≠': `M 125 450 L 475 450
M 125 250 L 475 250
M 410 560 L 190 140`,
'≤': `M 470 620 L 130 430 L 470 240
M 130 110 L 470 110`,
'≥': `M 130 620 L 470 430 L 130 240
M 130 110 L 470 110`,
'↖': `M 490 160 L 110 540
M 410 540 L 110 540 L 110 240`,
'↙': `M 490 540 L 110 160
M 410 160 L 110 160 L 110 460`,
'Æ': `M 530 700 L 300 700 L 60 0
M 310 700 L 310 0 L 535 0
M 135 220 L 310 220
M 310 362 L 500 362`,
'ẞ': `M 110 0 L 110 510 V 290 700 L 470 700 L 300 425
M 300 425 H 490 215 V 300 0 L 286 0`,
};
G['−'] = `M 115 350 L 485 350`;

// Marks are drawn once, for lowercase, and raised over capitals.
const MARKS = {
'\u0301': `M 245 600 L 375 700`,
'\u0300': `M 355 600 L 225 700`,
'\u0302': `M 195 600 L 300 700 L 405 600`,
'\u030c': `M 195 700 L 300 600 L 405 700`,
'\u0308': `O 205 670 33
O 395 670 33`,
'\u030a': `O 300 665 60`,
'\u0303': `M 180 620 C 220 720 270 690 300 660 C 330 630 380 600 420 700`,
'\u0327': `M 300 0 L 300 -70 H 385 -132 V 300 -195 L 225 -195`,
'\u0304': `M 190 650 L 410 650`,
'\u0306': `M 190 710 V 300 605 H 410 710`,
'\u0307': `O 300 670 33`,
'\u030b': `M 180 600 L 270 710
M 350 600 L 440 710`,
'\u0326': `M 325 -90 L 275 -205`,
'\u0328': `M 400 0 H 330 -110 V 420 -195 L 450 -195`,
};
// Arrows that turn, and a few signs that go with them
Object.assign(G, {
'↔': `M 80 350 L 520 350\nM 215 485 L 80 350 L 215 215\nM 385 485 L 520 350 L 385 215`,
'↕': `M 300 80 L 300 620\nM 150 470 L 300 620 L 450 470\nM 150 230 L 300 80 L 450 230`,
'↩': `M 80 260 L 395 260 H 520 385 V 395 510 L 330 510\nM 240 420 L 80 260 L 240 100`,
'↪': `M 520 260 L 205 260 H 80 385 V 205 510 L 270 510\nM 360 420 L 520 260 L 360 100`,
'↵': `M 520 570 L 520 260 L 80 260\nM 240 420 L 80 260 L 240 100`,
'↳': `M 80 570 L 80 260 L 520 260\nM 360 420 L 520 260 L 360 100`,
'↰': `M 480 90 L 480 440 L 100 440\nM 260 600 L 100 440 L 260 280`,
'↱': `M 120 90 L 120 440 L 500 440\nM 340 600 L 500 440 L 340 280`,
'⌫': `M 230 560 L 525 560 L 525 140 L 230 140 L 75 350 Z\nM 305 430 L 445 270\nM 445 430 L 305 270`,
'○': `O 300 350 210`, '◉': `O 300 350 210\nO 300 350 25`, '□': `M 95 145 L 95 555 L 505 555 L 505 145 Z`,
});

// Line drawing, for boxes and diagrams typed in the Mono. Strokes run to the edges of the cell and the line, so
// neighbours join: 0 to 600 across, ROOF to BED down (one line at the font's own line height).
const [ROOF, BED] = [991, -289], ARM = { l: 'L 0 350', r: 'L 600 350', u: `L 300 ${ROOF}`, d: `L 300 ${BED}` };
const arms = s => s.split(' ').map(a => a.length === 2 ? `M ${ARM[a[0]].slice(2)} L 300 350 ${ARM[a[1]]}` : a).join('\n');
export const DRAWING = {
  '─': `M 0 350 L 600 350`, '│': `M 300 ${ROOF} L 300 ${BED}`,
  '┌': arms('rd'), '┐': arms('ld'), '└': arms('ru'), '┘': arms('lu'),
  '├': `M 300 ${ROOF} L 300 ${BED}\nM 300 350 L 600 350`, '┤': `M 300 ${ROOF} L 300 ${BED}\nM 0 350 L 300 350`,
  '┬': `M 0 350 L 600 350\nM 300 350 L 300 ${BED}`, '┴': `M 0 350 L 600 350\nM 300 350 L 300 ${ROOF}`, '┼': `M 0 350 L 600 350\nM 300 ${ROOF} L 300 ${BED}`,
  '╭': `M 600 350 L 540 350 H 300 110 L 300 ${BED}`, '╮': `M 0 350 L 60 350 H 300 110 L 300 ${BED}`,
  '╰': `M 600 350 L 540 350 H 300 590 L 300 ${ROOF}`, '╯': `M 0 350 L 60 350 H 300 590 L 300 ${ROOF}`,
};
Object.assign(G, DRAWING, { '●': `O 300 350 190` });
const RAISE = 206, BELOW = ['\u0326', '\u0327', '\u0328'];

const lift = (src, dy) => !dy ? src : src.split('\n').map(line => {
  let i = 0;
  return line.replace(/[A-Z]|-?\d+/g, t => {
    if (/[A-Z]/.test(t)) { i = 0; return t; }
    const y = i++ % 2 === 1; return y ? String(+t + dy) : t;
  });
}).join('\n');

/** The source code of a character, or null if the font lacks it. */
// Where the ogonek grows from: the last stem, when the letter has one
const FOOT = p => ({ i: 300, a: 300 + p.a, A: 300 + p.A - 6, u: 300 + p.n, E: 300 + p.E - 25 });
const LATVIAN = 'gGkKlLnNrR';                        // these take a comma, and g wears it on top
const REACH = { '\u0308': [650, 690], '\u0307': [650, 690], '\u0304': [650, 650], '\u030a': [605, 725], '\u0303': [620, 710], '\u0306': [605, 710] };      // lowest and highest pen line; the rest run 600 to 700
const DOTLESS = { i: 'ı', j: 'ȷ' }, bare = (b, marks) => DOTLESS[b] && marks.some(m => !BELOW.includes(m)) ? DOTLESS[b] : b;
function accents(base, marks, p, foot = FOOT(p)) {
  const up = base === base.toUpperCase() && base !== base.toLowerCase(); let floor = 0;
  return marks.map(m => {
    if (m === '\u0327' && LATVIAN.includes(base)) return base === 'g' ? `M 325 725 L 280 605` : MARKS['\u0326'];
    let dy = 0;
    if (!BELOW.includes(m)) {                         // a second accent stands clear of the first; l's stands clear of its stem
      const [lo, hi] = REACH[m] || [600, 700], dot = p === MONO && lo === 650 && hi === 690 ? 13 : 0; dy = up ? RAISE : 'lhk'.includes(base) ? 240 : 0;
      if (floor) dy = Math.max(dy, floor - lo + dot); floor = hi + dot + dy + 116;
    }
    const s = lift(p === MONO ? MARKS[m] : MARKS[m].replace(/670 33/g, `670 ${DOT.mark}`), dy), to = m === '\u0328' && foot[base];
    if (p !== MONO && DOTLESS[base] && !BELOW.includes(m) && !'\u0301\u0300\u0307'.includes(m)) return s.split('\n').map(l => { let i = 0; return l.replace(/[A-Z]|-?\d+/g, t => { if (/[A-Z]/.test(t)) { i = 0; return t; } const x = i++ % 2 === 0 && !(l[0] === 'O' && i > 1); return x ? String(Math.round(300 + (t - 300) * (l[0] === 'O' ? .8 : .68))) : t; }); }).join('\n');      // a slim letter wears a slim mark
    if (!to) return s;
    let i = 0; return s.replace(/[A-Z]|-?\d+/g, t => { if (/[A-Z]/.test(t)) { i = 0; return t; } return i++ % 2 ? t : String(+t + to - 400); });
  }).join('\n');
}
export function source(ch) {
  if (G[ch] !== undefined) return G[ch];
  const [base, ...marks] = ch.normalize('NFD');
  if (!marks.length || !G[base] || marks.some(m => !MARKS[m])) return null;
  return G[bare(base, marks)] + '\n' + accents(base, marks, MONO);
}

/**
 * Turn code into strokes: [{ line, tokens, start, segs: [{ kind, token, p: [x0,y0,ax,ay,bx,by,x,y] }] }]
 * Curves are then made exact by smooth(). `over` adds optical overshoot, used by the font builder.
 */
export function compile(src, { over = 0, ease } = {}) {
  return src.split('\n').filter(l => l.trim()).map(line => {
    const tokens = line.trim().match(/[A-Z][^A-Z]*/g).map(s => s.trim());
    let segs = [], x = 0, y = 0, sx = 0, sy = 0; const ring = line.trim()[0] === 'O';
    const seg = (kind, ax, ay, bx, by, nx, ny, token) => {
      segs.push({ kind, token, p: [x, y, ax, ay, bx, by, nx, ny] }); x = nx; y = ny;
    };
    tokens.forEach((t, i) => {
      const op = t[0], n = t.slice(1).trim().split(/\s+/).map(Number), [a, b] = n;
      if (op === 'M') { x = sx = a; y = sy = b; }
      if (op === 'L') seg('line', x, y, a, b, a, b, i);
      if (op === 'V') seg('curve', x, y + ROUND * (b - y), a - ROUND * (a - x), b, a, b, i);
      if (op === 'H') seg('curve', x + ROUND * (a - x), y, a, b - ROUND * (b - y), a, b, i);
      if (op === 'C') { seg('curve', ...n, i); segs.at(-1).free = true; }
      if (op === 'Z' && (x !== sx || y !== sy)) seg('line', x, y, sx, sy, sx, sy, i);
      if (op === 'O') {
        const r = n[2], k = r * CIRCLE; x = sx = a; y = sy = b + r;
        seg('curve', a - k, b + r, a - r, b + k, a - r, b, i);
        seg('curve', a - r, b - k, a - k, b - r, a, b - r, i);
        seg('curve', a + k, b - r, a + r, b - k, a + r, b, i);
        seg('curve', a + r, b + k, a + k, b + r, a, b + r, i);
      }
    });
    if (!ring) segs = smooth(over ? overshoot(segs, over) : segs, ease);
    return { line, tokens, segs, ring, start: [sx, sy] };
  });
}

G['ȷ'] = G.j.split('\n')[0]; G['\ue001'] = G[0];
const DOT = { sans: 25, mark: 20 };                 // the Sans takes lighter dots than the Mono, which needs them at code sizes
const SANS = { ...Object.fromEntries([...'.:;!…¡¿÷·'].map(c => [c, G[c].replace(/^O (\d+) (\d+) 33$/gm, (_, x, y) => `O ${x} ${y === '33' ? DOT.sans : y} ${DOT.sans}`)])), ...letters(WIDER) };   // the proportional cut

// Outlined letters: a ring or a box, with the letter redrawn small inside it at the full pen.
// Unicode has places for the circled set and for boxed capitals. The rest use private codes.
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', FIG = '0123456789', code = (s, at) => [...s].map((c, i) => [c, String.fromCodePoint(at + i)]);
export const CIRCLED = Object.fromEntries([...code(AZ, 0x24b6), ...code(AZ.toLowerCase(), 0x24d0), ['0', '⓪'], ...code(FIG.slice(1), 0x2460)]);
export const BOXED = Object.fromEntries([...code(AZ, 0x1f130), ...code(AZ.toLowerCase(), 0xe100), ...code(FIG, 0xe130)]);
// Sans only: one-stroke letters, with every accented form, and hanging figures. ALTERNATE says which letter each one stands in for
export const ALT = { '&': '\ue000' }, ZERO = { 0: '\ue001' }, CLEAR = { l: '\ue002', I: '\ue003' };
const FRAMES = {
  mono: { ring: 250, k: .4, w: 235, h: 335, r: 120, kb: .52 },
  sans: { ring: 350, k: .46, w: 320, h: 350, r: 140, kb: .5 },
};
function enclose(src, box, f) {
  const pts = compile(src).flatMap(s => s.segs.flatMap(g => Array.from({ length: 9 }, (_, i) => { const t = i / 8, u = 1 - t; return [0, 1].map(d => u ** 3 * g.p[d] + 3 * u * u * t * g.p[2 + d] + 3 * u * t * t * g.p[4 + d] + t ** 3 * g.p[6 + d]); })));
  const mid = d => (Math.min(...pts.map(p => p[d])) + Math.max(...pts.map(p => p[d]))) / 2, cx = mid(0), cy = mid(1);
  // the ink has to keep clear of the frame, so only the widest letters shrink further
  const need = box ? Math.max(...pts.map(p => Math.max(Math.abs(p[0] - cx) / (f.w * .53), Math.abs(p[1] - cy) / (f.h * .58)))) : Math.max(...pts.map(p => Math.hypot(p[0] - cx, p[1] - cy))) / (f.ring * .62);
  const k = Math.min(box ? f.kb : f.k, 1 / need), X = x => Math.round(300 + (x - cx) * k), Y = y => Math.round(350 + (y - cy) * k);
  const inner = src.split('\n').map(line => { let i = 0; const dot = line[0] === 'O'; return line.replace(/[A-Z]|-?\d+/g, t => { if (/[A-Z]/.test(t)) { i = 0; return t; } const j = i++; return dot && j === 2 ? 22 : j % 2 ? Y(+t) : X(+t); }); }).join('\n');
  const L = 300 - (box ? f.w : f.ring), R = 600 - L, T = 350 + (box ? f.h : f.ring), B = 700 - T, q = f.r;
  return (box ? `M 300 ${T} L ${L + q} ${T} H ${L} ${T - q} L ${L} ${B + q} V ${L + q} ${B} L ${R - q} ${B} H ${R} ${B + q} L ${R} ${T - q} V ${R - q} ${T} Z` : `O 300 350 ${f.ring}`) + '\n' + inner;
}
for (const [set, f] of [[G, FRAMES.mono], [SANS, FRAMES.sans]]) {
  for (const [c, e] of Object.entries(CIRCLED)) set[e] = enclose(set[c], false, f);
  for (const [c, e] of Object.entries(BOXED)) set[e] = enclose(set[c], true, f);
  set['©'] = set[CIRCLED.C]; set['®'] = set[CIRCLED.R];
}

export const SHEET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?&@#%€£$+-=×/()[]→←↑↓↗°ßØÖÓÜÅéàçñ↩↪Ⓐⓑ', ALT['&']];

/** Every character the font can draw. */
export const CHARSET = [...new Set([...Object.keys(G), ...Array.from({ length: 0x24f - 0xa0 }, (_, i) => String.fromCodePoint(0xa1 + i))])]
  .filter(c => [...c].length === 1 && source(c)).sort((a, b) => a.codePointAt() - b.codePointAt());

const ALTERNATE = {}, step = at => (ch, i) => { const e = String.fromCodePoint(at + i); ALTERNATE[e] = ch; return [ch, e]; };
export const STROKE = Object.fromEntries(CHARSET.filter(c => SANS.one[bare(c.normalize('NFD')[0], [])] && !G[c] || SANS.one[c]).map(step(0xe200)));
export const HANG = Object.fromEntries(Object.keys(SANS.hang).map(step(0xe300)));
export const JOIN = Object.fromEntries(Object.keys(SANS.join).map(step(0xe400)));      // tt, ff, ft
export const like = c => ALTERNATE[c] ?? c;
/** What each cut can draw: the alternates belong to the Sans, line drawing to the Mono. */
export const charset = sans => sans ? [...CHARSET.filter(c => !DRAWING[c]), ...Object.keys(ALTERNATE)] : CHARSET;

/** Code of a character split into its letter and its accents, which the font builder weights separately. */
export const EASE = { sans: .34, mono: .42 };          // how far a curve's ease reaches back into the straight before it
export function parts(ch, sans = false) {
  const g = c => sans && SANS[c] || G[c], was = ALTERNATE[ch];
  if (was && SANS.hang[was]) return { base: ch, code: SANS.hang[was], marks: '' };
  if (was && SANS.join[was]) return { base: ch, code: SANS.join[was], marks: '' };
  if (was) { const [b, ...m] = was.normalize('NFD'); return { base: STROKE[b], code: SANS.one[b], marks: accents(b, m, WIDER, { a: 300 + WIDER.b, u: 300 + WIDER.n }) }; }
  if (G[ch]) return { base: ch, code: g(ch), marks: '' };
  const [b, ...m] = ch.normalize('NFD'), base = bare(b, m);
  return { base, code: g(base), marks: accents(b, m, sans ? WIDER : MONO) };
}
