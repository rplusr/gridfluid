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
'?': `M 130 555 V 300 700 H 475 530 C 475 440 430 400 385 360 C 358 336 300 284 300 190
O 300 28 28`,
'&': `M 515 0 L 205 440 C 170 490 150 528 150 572 V 278 700 H 405 580 C 405 480 330 430 255 385 C 170 334 95 280 95 180 V 260 0 H 495 300`,
'@': `M 420 350 V 315 460 H 210 350 V 315 240 H 420 350
M 420 460 L 420 300 V 465 240 H 515 330 L 515 480 V 300 700 H 85 480 L 85 210 V 300 0 L 430 0`,
'#': `M 235 620 L 185 80
M 425 620 L 375 80
M 110 450 L 510 450
M 90 250 L 490 250`,
'%': `O 160 580 85
O 440 120 85
M 480 700 L 120 0`,
'£': `M 470 565 V 330 700 H 190 540 L 190 0
M 110 0 L 485 0
M 110 345 L 390 345`,
'+': `M 300 535 L 300 165
M 115 350 L 485 350`,
'-': `M 150 350 L 450 350`,
'–': `M 90 350 L 510 350`,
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
'—': `M 30 350 L 570 350`,
'‘': `M 340 540 L 270 720`,
'’': `M 340 720 L 270 540`,
'‚': `M 340 50 L 270 -110`,
'“': `M 250 540 L 180 720
M 420 540 L 350 720`,
'”': `M 250 720 L 180 540
M 420 720 L 350 540`,
'„': `M 250 50 L 180 -110
M 420 50 L 350 -110`,
'‹': `M 380 450 L 220 270 L 380 90`,
'›': `M 220 450 L 380 270 L 220 90`,
'«': `M 290 450 L 130 270 L 290 90
M 480 450 L 320 270 L 480 90`,
'»': `M 120 450 L 280 270 L 120 90
M 310 450 L 470 270 L 310 90`,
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
'§': `M 455 600 V 300 700 H 140 585 C 140 490 220 465 300 430 C 380 395 460 370 460 285 V 340 180
M 260 515 H 140 410 C 140 325 220 300 300 265 C 380 230 460 205 460 115 V 300 0 H 145 100`,
'¶': `M 480 -80 L 480 700 L 280 700 H 100 520 V 280 340 L 340 340
M 340 700 L 340 -80`,
'©': `M 300 610 H 50 350 V 300 90 H 550 350 V 300 610
M 400 415 V 305 490 H 200 350 V 305 210 H 400 285`,
'®': `M 300 610 H 50 350 V 300 90 H 550 350 V 300 610
M 220 210 L 220 490 L 310 490 H 385 415 V 310 340 L 220 340
M 310 340 L 390 210`,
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
'æ': `M 80 400 V 185 500 H 300 340 L 300 160 V 180 0 H 60 140 V 180 280 L 540 280 V 420 500 H 300 340
M 300 160 V 430 0 H 530 110`,
'Œ': `M 535 700 L 260 700 H 60 490 L 60 210 V 260 0 L 535 0
M 310 700 L 310 0
M 310 362 L 500 362`,
'œ': `M 300 330 V 175 500 H 60 250 V 175 0 H 300 170 L 300 330 V 425 500 H 540 270 L 300 270
M 300 170 V 430 0 H 530 110`,
'ð': `M 170 740 C 330 690 480 520 480 250 V 298 0 H 115 230 V 298 460 H 480 230
M 200 590 L 420 720`,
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
const RAISE = 190, BELOW = ['\u0326', '\u0327', '\u0328'];

const lift = (src, dy) => !dy ? src : src.split('\n').map(line => {
  let i = 0;
  return line.replace(/[A-Z]|-?\d+/g, t => {
    if (/[A-Z]/.test(t)) { i = 0; return t; }
    const y = i++ % 2 === 1; return y ? String(+t + dy) : t;
  });
}).join('\n');

/** The source code of a character, or null if the font lacks it. */
export function source(ch) {
  if (G[ch] !== undefined) return G[ch];
  const [base, ...marks] = ch.normalize('NFD');
  if (!marks.length || !G[base] || marks.some(m => !MARKS[m])) return null;
  const up = base === base.toUpperCase();
  return [G[base === 'i' ? 'ı' : base],
    ...marks.map(m => lift(MARKS[m], up && !BELOW.includes(m) ? RAISE : 0))].join('\n');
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

export const SHEET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?&@#%€£$+-=×/()[]→←↑↓↗°ßØÖÓÜÅéàçñ'];

/** Every character the font can draw. */
export const CHARSET = [...new Set([...Object.keys(G), ...Array.from({ length: 0x24f - 0xa0 }, (_, i) => String.fromCodePoint(0xa1 + i))])]
  .filter(c => [...c].length === 1 && source(c)).sort((a, b) => a.codePointAt() - b.codePointAt());

const SANS = letters(WIDER);   // the proportional cut

/** Code of a character split into its letter and its accents, which the font builder weights separately. */
export function parts(ch, sans = false) {
  const g = c => sans && SANS[c] || G[c];
  if (G[ch]) return { base: ch, code: g(ch), marks: '' };
  const all = source(ch), b = ch.normalize('NFD')[0], base = b === 'i' ? 'ı' : b;
  return { base, code: g(base), marks: all.slice(G[base].length + 1) };
}
