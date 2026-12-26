// A single-line typeface, written as pen instructions.
//
// Units: every letter sits in a cell 600 wide. y points up, the baseline is 0,
// lowercase is 500 high, capitals are 700, tails reach -195.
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

import { ROUND, MONO, SANS as WIDER, letters } from './rules.js';
import { smooth, overshoot, CIRCLE } from './curves.js';

export const METRICS = { width: 600, cap: 700, x: 500, asc: 740, desc: -195 };

// Letters and figures come from the proportion rules. Punctuation and symbols are drawn here.
const G = { ...letters(MONO),
'.': `O 300 28 28`,
',': `M 325 50 L 250 -110`,
':': `O 300 400 28
O 300 28 28`,
';': `O 300 400 28
M 325 50 L 250 -110`,
'!': `M 300 700 L 300 190
O 300 28 28`,
'&': `M 515 0 L 205 440 C 170 490 150 528 150 572 V 278 700 H 405 580 C 405 480 330 430 255 385 C 170 334 95 280 95 180 V 260 0 H 495 300`,
'%': `O 160 580 85
O 440 120 85
M 480 700 L 120 0`,
'+': `M 300 535 L 300 165
M 115 350 L 485 350`,
'-': `M 150 265 L 450 265`,
'–': `M 90 265 L 510 265`,
'=': `M 130 435 L 470 435
M 130 265 L 470 265`,
'±': `M 300 600 L 300 260
M 130 430 L 470 430
M 130 110 L 470 110`,
'×': `M 160 490 L 440 210
M 440 490 L 160 210`,
'/': `M 455 780 L 145 -80`,
'\\': `M 145 780 L 455 -80`,
'(': `M 400 780 C 185 570 185 130 400 -80`,
')': `M 200 780 C 415 570 415 130 200 -80`,
'[': `M 410 780 L 230 780 L 230 -80 L 410 -80`,
']': `M 190 780 L 370 780 L 370 -80 L 190 -80`,
"'": `M 300 720 L 300 530`,
'"': `M 225 720 L 225 530
M 375 720 L 375 530`,
'*': `M 300 700 L 300 400
M 170 625 L 430 475
M 430 625 L 170 475`,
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
'↗': `M 140 190 L 460 510
M 210 510 L 460 510 L 460 260`,
'↘': `M 140 510 L 460 190
M 210 190 L 460 190 L 460 440`,
'ß': `M 120 0 L 120 560 V 285 740 H 445 580 V 300 410 H 490 205 V 300 0 L 225 0`,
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
'“': `M 250 540 L 180 720
M 420 540 L 350 720`,
'”': `M 250 720 L 180 540
M 420 720 L 350 540`,
'„': `M 250 50 L 180 -110
M 420 50 L 350 -110`,
'‹': `M 380 365 L 220 185 L 380 5`,
'›': `M 220 365 L 380 185 L 220 5`,
'«': `M 290 365 L 130 185 L 290 5
M 480 365 L 320 185 L 480 5`,
'»': `M 120 365 L 280 185 L 120 5
M 310 365 L 470 185 L 310 5`,
'·': `O 300 350 28`,
'•': `O 300 350 85`,
'…': `O 100 28 28
O 300 28 28
O 500 28 28`,
'¡': `M 300 -190 L 300 320
O 300 482 28`,
'¿': `M 470 -45 V 300 -190 H 125 -20 C 125 70 170 110 215 150 C 242 174 300 226 300 320
O 300 482 28`,
'÷': `M 115 350 L 485 350
O 300 560 28
O 300 140 28`,
'¶': `M 480 -80 L 480 700 L 280 700 H 100 520 V 280 340 L 340 340
M 340 700 L 340 -80`,
'¬': `M 115 400 L 485 400 L 485 220`,
'≠': `M 130 435 L 470 435
M 130 265 L 470 265
M 410 560 L 190 140`,
'≤': `M 470 620 L 130 430 L 470 240
M 130 110 L 470 110`,
'≥': `M 130 620 L 470 430 L 130 240
M 130 110 L 470 110`,
'↖': `M 460 190 L 140 510
M 390 510 L 140 510 L 140 260`,
'↙': `M 460 510 L 140 190
M 390 190 L 140 190 L 140 440`,
'Æ': `M 530 700 L 300 700 L 60 0
M 310 700 L 310 0 L 535 0
M 135 220 L 310 220
M 310 362 L 500 362`,
'ẞ': `M 110 0 L 110 510 V 290 700 L 470 700 L 300 425 H 490 215 V 300 0 L 215 0`,
};
G['−'] = `M 115 350 L 485 350`;

// Marks are drawn once, for lowercase, and raised over capitals.
const MARKS = {
'\u0301': `M 245 600 L 375 700`,
'\u0300': `M 355 600 L 225 700`,
'\u0302': `M 195 600 L 300 700 L 405 600`,
'\u030c': `M 195 700 L 300 600 L 405 700`,
'\u0308': `O 205 670 28
O 395 670 28`,
'\u030a': `O 300 665 60`,
'\u0303': `M 180 620 C 220 720 270 690 300 660 C 330 630 380 600 420 700`,
'\u0327': `M 300 0 L 300 -70 H 385 -132 V 300 -195 L 225 -195`,
'\u0304': `M 190 650 L 410 650`,
'\u0306': `M 190 710 V 300 605 H 410 710`,
'\u0307': `O 300 670 28`,
'\u030b': `M 180 600 L 270 710
M 350 600 L 440 710`,
'\u0326': `M 325 -90 L 275 -205`,
'\u0328': `M 400 0 H 330 -110 V 420 -195 L 450 -195`,
};
// Arrows that turn, and a few signs that go with them
Object.assign(G, {
'↔': `M 80 350 L 520 350\nM 215 485 L 80 350 L 215 215\nM 385 485 L 520 350 L 385 215`,
'↕': `M 300 120 L 300 580\nM 165 445 L 300 580 L 435 445\nM 165 255 L 300 120 L 435 255`,
'↩': `M 80 260 L 395 260 H 520 385 V 395 510 L 330 510\nM 240 420 L 80 260 L 240 100`,
'↪': `M 520 260 L 205 260 H 80 385 V 205 510 L 270 510\nM 360 420 L 520 260 L 360 100`,
'↵': `M 520 570 L 520 260 L 80 260\nM 240 420 L 80 260 L 240 100`,
'↳': `M 80 570 L 80 260 L 520 260\nM 360 420 L 520 260 L 360 100`,
'↰': `M 480 90 L 480 440 L 100 440\nM 260 600 L 100 440 L 260 280`,
'↱': `M 120 90 L 120 440 L 500 440\nM 340 600 L 500 440 L 340 280`,
'⌫': `M 230 560 L 525 560 L 525 140 L 230 140 L 75 350 Z\nM 305 430 L 445 270\nM 445 430 L 305 270`,
'○': `O 300 350 210`, '◉': `O 300 350 210\nO 300 350 25`, '□': `M 95 145 L 95 555 L 505 555 L 505 145 Z`,
});
const RAISE = 190, BELOW = ['\u0326', '\u0327', '\u0328'];

const lift = (src, dy) => !dy ? src : src.split('\n').map(line => {
  let i = 0;
  return line.replace(/[A-Z]|-?\d+/g, t => {
    if (/[A-Z]/.test(t)) { i = 0; return t; }
    const y = i++ % 2 === 1; return y ? String(+t + dy) : t;
  });
}).join('\n');

/** The source code of a character, or null if the font lacks it. */
// Where the ogonek grows from: the last stem, when the letter has one
const FOOT = p => ({ a: 300 + p.a, A: 300 + p.A - 6, u: 300 + p.n, E: 300 + p.E - 25 });
const LATVIAN = 'gGkKlLnNrR';                        // these take a comma, and g wears it on top
function accents(base, marks, p) {
  const up = base === base.toUpperCase();
  return marks.map(m => {
    if (m === '\u0327' && LATVIAN.includes(base)) return base === 'g' ? `M 325 725 L 280 605` : MARKS['\u0326'];
    const s = lift(MARKS[m], up && !BELOW.includes(m) ? RAISE : 0), to = m === '\u0328' && FOOT(p)[base]; if (!to) return s;
    let i = 0; return s.replace(/[A-Z]|-?\d+/g, t => { if (/[A-Z]/.test(t)) { i = 0; return t; } return i++ % 2 ? t : String(+t + to - 400); });
  }).join('\n');
}
export function source(ch) {
  if (G[ch] !== undefined) return G[ch];
  const [base, ...marks] = ch.normalize('NFD');
  if (!marks.length || !G[base] || marks.some(m => !MARKS[m])) return null;
  return G[base === 'i' ? 'ı' : base] + '\n' + accents(base, marks, MONO);
}

/**
 * Turn code into strokes: [{ line, tokens, start, segs: [{ kind, token, p: [x0,y0,ax,ay,bx,by,x,y] }] }]
 * Curves are then made exact by smooth(). `over` adds optical overshoot, used by the font builder.
 */
export function compile(src, { over = 0 } = {}) {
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
    if (!ring) segs = smooth(over ? overshoot(segs, over) : segs);
    return { line, tokens, segs, ring, start: [sx, sy] };
  });
}

const SANS = letters(WIDER);   // the proportional cut

// Outlined letters: a ring or a box, with the letter redrawn small inside it at the full pen.
// Unicode has places for the circled set and for boxed capitals. The rest use private codes.
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', FIG = '0123456789', code = (s, at) => [...s].map((c, i) => [c, String.fromCodePoint(at + i)]);
export const CIRCLED = Object.fromEntries([...code(AZ, 0x24b6), ...code(AZ.toLowerCase(), 0x24d0), ['0', '⓪'], ...code(FIG.slice(1), 0x2460)]);
export const BOXED = Object.fromEntries([...code(AZ, 0x1f130), ...code(AZ.toLowerCase(), 0xe100), ...code(FIG, 0xe130)]);
export const ALT = { '&': '\ue000' };
const FRAMES = {
  mono: { ring: 250, k: .47, w: 235, h: 335, r: 120, kb: .62 },
  sans: { ring: 350, k: .55, w: 320, h: 350, r: 140, kb: .62 },
};
function enclose(src, box, f) {
  const pts = compile(src).flatMap(s => s.segs.flatMap(g => Array.from({ length: 9 }, (_, i) => { const t = i / 8, u = 1 - t; return [0, 1].map(d => u ** 3 * g.p[d] + 3 * u * u * t * g.p[2 + d] + 3 * u * t * t * g.p[4 + d] + t ** 3 * g.p[6 + d]); })));
  const mid = d => (Math.min(...pts.map(p => p[d])) + Math.max(...pts.map(p => p[d]))) / 2, cx = mid(0), cy = mid(1);
  // the ink has to keep clear of the frame, so only the widest letters shrink further
  const need = box ? Math.max(...pts.map(p => Math.max(Math.abs(p[0] - cx) / (f.w - 88), Math.abs(p[1] - cy) / (f.h - 88)))) : Math.max(...pts.map(p => Math.hypot(p[0] - cx, p[1] - cy))) / (f.ring - 82);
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

/** Code of a character split into its letter and its accents, which the font builder weights separately. */
export function parts(ch, sans = false) {
  const g = c => sans && SANS[c] || G[c];
  if (G[ch]) return { base: ch, code: g(ch), marks: '' };
  const [b, ...m] = ch.normalize('NFD'), base = b === 'i' ? 'ı' : b;
  return { base, code: g(base), marks: accents(b, m, sans ? WIDER : MONO) };
}
