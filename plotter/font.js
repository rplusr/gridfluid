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

export const METRICS = { width: 600, cap: 700, x: 500, asc: 740, desc: -195 };
const ROUND = 0.57; // curve tension: 0.552 is a true ellipse, higher is squarer

const G = {
A: `M 90 0 L 300 700 L 510 0
M 156 220 L 444 220`,
B: `M 110 370 L 310 370 H 495 185 V 310 0 L 110 0 L 110 700 L 305 700 H 470 535 V 305 370`,
C: `M 495 510 V 300 700 H 105 490 L 105 210 V 300 0 H 495 190`,
D: `M 110 0 L 110 700 L 285 700 H 490 480 L 490 220 V 285 0 Z`,
E: `M 480 700 L 120 700 L 120 0 L 480 0
M 120 362 L 430 362`,
F: `M 480 700 L 120 700 L 120 0
M 120 345 L 430 345`,
G: `M 490 525 V 300 700 H 105 490 L 105 210 V 300 0 H 495 200 L 495 325 L 320 325`,
H: `M 110 700 L 110 0
M 490 700 L 490 0
M 110 360 L 490 360`,
I: `M 150 700 L 450 700
M 300 700 L 300 0
M 150 0 L 450 0`,
J: `M 240 700 L 440 700 L 440 190 V 270 0 H 100 165`,
K: `M 115 700 L 115 0
M 485 700 L 115 270
M 235 409 L 495 0`,
L: `M 130 700 L 130 0 L 490 0`,
M: `M 95 0 L 95 700 L 300 290 L 505 700 L 505 0`,
N: `M 110 0 L 110 700 L 490 0 L 490 700`,
O: `M 300 700 H 100 490 L 100 210 V 300 0 H 500 210 L 500 490 V 300 700`,
P: `M 110 0 L 110 700 L 305 700 H 490 510 V 305 320 L 110 320`,
Q: `M 300 700 H 100 490 L 100 210 V 300 0 H 500 210 L 500 490 V 300 700
M 330 190 L 510 -70`,
R: `M 110 0 L 110 700 L 305 700 H 485 515 V 305 330 L 110 330
M 305 330 L 500 0`,
S: `M 480 545 V 300 700 H 115 530 C 115 420 210 390 300 362 C 400 331 490 300 490 180 V 300 0 H 105 160`,
T: `M 90 700 L 510 700
M 300 700 L 300 0`,
U: `M 105 700 L 105 200 V 300 0 H 495 200 L 495 700`,
V: `M 90 700 L 300 0 L 510 700`,
W: `M 75 700 L 180 0 L 300 480 L 420 0 L 525 700`,
X: `M 100 700 L 500 0
M 500 700 L 100 0`,
Y: `M 90 700 L 300 330 L 510 700
M 300 330 L 300 0`,
Z: `M 110 700 L 485 700 L 105 0 L 495 0`,

a: `M 140 395 V 295 500 H 465 340 L 465 0
M 465 290 L 268 290 H 115 145 V 262 0 H 465 165`,
b: `M 120 740 L 120 0
M 120 250 V 302 500 H 485 250 V 302 0 H 120 250`,
c: `M 472 380 V 302 500 H 115 250 V 302 0 H 472 120`,
d: `M 480 740 L 480 0
M 480 250 V 298 500 H 115 250 V 298 0 H 480 250`,
e: `M 115 265 L 485 265 V 300 500 H 115 250 V 302 0 H 465 112`,
f: `M 500 740 L 395 740 H 260 605 L 260 0
M 110 500 L 470 500`,
g: `M 480 250 V 298 500 H 115 250 V 298 0 H 480 250
M 480 500 L 480 -30 V 305 -195 H 140 -90`,
h: `M 120 740 L 120 0
M 120 310 V 310 500 H 480 320 L 480 0`,
i: `M 160 500 L 310 500 L 310 0
M 130 0 L 490 0
O 310 680 28`,
j: `M 190 500 L 380 500 L 380 -60 V 245 -195 L 150 -195
O 380 680 28`,
k: `M 125 740 L 125 0
M 450 500 L 125 195
M 245 308 L 480 0`,
l: `M 150 740 L 310 740 L 310 0
M 130 0 L 490 0`,
m: `M 85 500 L 85 0
M 85 350 V 195 500 H 300 370 L 300 0
M 300 350 V 412 500 H 515 370 L 515 0`,
n: `M 120 500 L 120 0
M 120 310 V 310 500 H 480 320 L 480 0`,
o: `M 300 500 H 112 250 V 300 0 H 488 250 V 300 500`,
p: `M 120 500 L 120 -195
M 120 250 V 302 500 H 485 250 V 302 0 H 120 250`,
q: `M 480 500 L 480 -195
M 480 250 V 298 500 H 115 250 V 298 0 H 480 250`,
r: `M 150 500 L 150 0
M 150 290 V 360 500 L 475 500`,
s: `M 458 392 V 300 500 H 130 378 C 130 292 215 275 300 255 C 385 235 475 215 475 130 V 300 0 H 120 118`,
t: `M 250 680 L 250 130 V 380 0 L 485 0
M 100 500 L 475 500`,
u: `M 120 500 L 120 180 V 290 0 H 480 190
M 480 500 L 480 0`,
v: `M 110 500 L 300 0 L 490 500`,
w: `M 80 500 L 185 0 L 300 340 L 415 0 L 520 500`,
x: `M 120 500 L 480 0
M 480 500 L 120 0`,
y: `M 110 500 L 305 0
M 490 500 L 233 -195`,
z: `M 125 500 L 470 500 L 120 0 L 485 0`,
'ı': `M 160 500 L 310 500 L 310 0
M 130 0 L 490 0`,

0: `M 300 700 H 115 490 L 115 210 V 300 0 H 485 210 L 485 490 V 300 700
M 222 245 L 378 455`,
1: `M 145 565 L 310 700 L 310 0
M 140 0 L 480 0`,
2: `M 120 535 V 300 700 H 475 525 C 475 420 396 344 330 265 L 110 0 L 490 0`,
3: `M 120 580 V 295 700 H 465 535 V 290 370 L 220 370
M 290 370 H 490 185 V 295 0 H 105 135`,
4: `M 385 0 L 385 700 L 90 180 L 510 180`,
5: `M 460 700 L 150 700 L 130 385 C 175 425 230 445 295 445 H 490 223 V 290 0 H 105 125`,
6: `M 395 700 C 280 560 110 400 110 215 V 300 0 H 490 215 V 300 430 H 110 215`,
7: `M 105 700 L 490 700 L 215 0`,
8: `M 300 380 H 130 540 V 300 700 H 470 540 V 300 380 H 105 190 V 300 0 H 495 190 V 300 380`,
9: `M 205 0 C 320 140 490 300 490 485 V 300 700 H 110 485 V 300 270 H 490 485`,

'.': `O 300 28 28`,
',': `M 325 50 L 250 -110`,
':': `O 300 400 28
O 300 28 28`,
';': `O 300 400 28
M 325 50 L 250 -110`,
'!': `M 300 700 L 300 190
O 300 28 28`,
'?': `M 130 555 V 300 700 H 475 530 C 475 380 300 370 300 190
O 300 28 28`,
'&': `M 495 0 L 175 480 C 145 525 135 550 135 580 V 278 700 H 420 580 C 420 440 105 390 105 180 V 275 0 H 480 290`,
'@': `M 420 350 V 315 460 H 210 350 V 315 240 H 420 350
M 420 460 L 420 300 V 465 240 H 515 330 L 515 480 V 300 700 H 85 480 L 85 210 V 300 0 L 430 0`,
'#': `M 235 620 L 185 80
M 425 620 L 375 80
M 110 450 L 510 450
M 90 250 L 490 250`,
'%': `O 160 580 85
O 440 120 85
M 480 700 L 120 0`,
'€': `M 495 560 V 335 700 H 165 490 L 165 210 V 335 0 H 495 140
M 80 420 L 400 420
M 80 280 L 370 280`,
'£': `M 470 565 V 330 700 H 190 540 L 190 0
M 110 0 L 485 0
M 110 345 L 390 345`,
'$': `M 480 545 V 300 700 H 115 530 C 115 420 210 390 300 362 C 400 331 490 300 490 180 V 300 0 H 105 160
M 300 790 L 300 -90`,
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
'Ø': `M 300 700 H 100 490 L 100 210 V 300 0 H 500 210 L 500 490 V 300 700
M 85 -60 L 515 760`,
'ø': `M 300 500 H 112 250 V 300 0 H 488 250 V 300 500
M 100 -45 L 500 545`,
};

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
};
const RAISE = 190;

const lift = (src, dy) => !dy ? src : src.split('\n').map(line => {
  let i = 0;
  return line.replace(/[A-Z]|-?\d+/g, t => {
    if (/[A-Z]/.test(t)) { i = 0; return t; }
    const y = i++ % 2 === 1; return y ? String(+t + dy) : t;
  });
}).join('\n');

/** The source code of a character, or null if the font lacks it. */
export function source(ch) {
  if (G[ch] !== undefined && ch !== 'ı') return G[ch];
  const alias = { '’': "'", '‘': "'", '“': '"', '”': '"', '—': '–', '−': '-' }[ch];
  if (alias) return G[alias];
  const [base, ...marks] = ch.normalize('NFD');
  if (!marks.length || !G[base] || marks.some(m => !MARKS[m])) return null;
  const up = base === base.toUpperCase();
  return [G[base === 'i' ? 'ı' : base],
    ...marks.map(m => lift(MARKS[m], up && m !== '\u0327' ? RAISE : 0))].join('\n');
}

/** Turn code into strokes: [{ line, start, segs:[{ kind, p:[x0,y0,ax,ay,bx,by,x,y], token }], tokens }] */
export function compile(src) {
  return src.split('\n').filter(l => l.trim()).map(line => {
    const tokens = line.trim().match(/[A-Z][^A-Z]*/g).map(s => s.trim());
    const segs = []; let x = 0, y = 0, sx = 0, sy = 0;
    const seg = (kind, ax, ay, bx, by, nx, ny, token) => {
      segs.push({ kind, token, p: [x, y, ax, ay, bx, by, nx, ny] }); x = nx; y = ny;
    };
    tokens.forEach((t, i) => {
      const op = t[0], n = t.slice(1).trim().split(/\s+/).map(Number), [a, b] = n;
      if (op === 'M') { x = sx = a; y = sy = b; }
      if (op === 'L') seg('line', x, y, a, b, a, b, i);
      if (op === 'V') seg('curve', x, y + ROUND * (b - y), a - ROUND * (a - x), b, a, b, i);
      if (op === 'H') seg('curve', x + ROUND * (a - x), y, a, b - ROUND * (b - y), a, b, i);
      if (op === 'C') seg('curve', ...n, i);
      if (op === 'Z' && (x !== sx || y !== sy)) seg('line', x, y, sx, sy, sx, sy, i);
      if (op === 'O') {
        const r = n[2], k = r * 0.5523; x = sx = a; y = sy = b + r;
        seg('curve', a - k, b + r, a - r, b + k, a - r, b, i);
        seg('curve', a - r, b - k, a - k, b - r, a, b - r, i);
        seg('curve', a + k, b - r, a + r, b - k, a + r, b, i);
        seg('curve', a + r, b + k, a + k, b + r, a, b + r, i);
      }
    });
    return { line, tokens, segs, start: [sx, sy] };
  });
}

export const SHEET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?&@#%€£$+-=×/()[]→←↑↓↗°ßØÖÓÜÅéàçñ'];
