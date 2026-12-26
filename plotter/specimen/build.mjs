// Sets the type specimen and prints it: node plotter/specimen/build.mjs   (needs playwright)
// Every page hangs on one grid: 8 columns with 5 mm gutters, and a 5 mm baseline. T() puts the first baseline of any
// text, at any size, exactly on a grid row, so type of different sizes always lines up across the page.
import { createRequire } from 'module'; import { writeFileSync, readFileSync } from 'fs'; import { fileURLToPath } from 'url'; import { dirname, join } from 'path';
import { CHARSET, DRAWING, CIRCLED, BOXED, ALT, parts, compile } from '../font.js'; import { SANS } from '../rules.js'; import { MARKS, mark } from './marks.mjs'; import { COUNCILS } from './councils.mjs';
const here = dirname(fileURLToPath(import.meta.url)), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const W = [['Ultralight', 100, 10], ['Thin', 200, 22], ['Light', 300, 42], ['Regular', 400, 62], ['Medium', 500, 82], ['Bold', 700, 110]];
const face = ['Mono', 'Sans'].flatMap(c => W.map(([n, w]) => `@font-face{font-family:G${c};font-weight:${w};src:url(../fonts/Gridfluid${c}/Gridfluid${c}-${n}.ttf)}`)).join('');
const LIME = '#f7f7f4', INK = '#101011', SHOAL = '#e2e2de', RED = '#ff4a12', SEA = INK, OCHRE = RED, GOLD = RED;      // four colours: white, black, warm grey, orange

// ---------- the grid ----------
const U = 5, M = 12.5, COL = 29.625, X = c => M + c * (COL + U), wide = n => n * (COL + U) - U, Y = r => r * U, r2 = v => +v.toFixed(3);
/** Text with its first baseline on `row`. s: points, lh: rows per line, n: columns wide, fit: set the line to exactly that many columns. */
const T = (col, row, text, { s = 8.5, w = s < 9.5 ? 500 : 400, lh = 1, n = 2, m, c, al, ls, fea, fit, pre } = {}) => {
  const fs = s * .352778; return `<div class="t"${fit ? ` data-fit="${wide(n)}" data-row="${row}"` : ''} style="left:${r2(X(col))}mm;top:${r2(row * U - lh * U / 2 - .38 * fs)}mm;width:${r2(wide(n))}mm;font:${w} ${s}pt/${lh * U}mm ${m ? 'GMono' : 'GSans'}${c ? `;color:${c}` : ''}${al ? `;text-align:${al}` : ''}${ls ? `;letter-spacing:${ls}em` : ''}${`;font-feature-settings:'liga','calt'${fea ? ',' + fea.replace(/"/g, "'") : ''}`}${pre || fit ? ';white-space:pre' : ''}">${text}</div>`; };
const art = body => `<svg class="art" viewBox="0 0 297 210">${body}</svg>`;
const L = (x1, y1, x2, y2, c, w = .2, dash) => `<path d="M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const rule = (row, c, a = 0, b = 8, w = .2) => L(X(a), Y(row), X(b) - U, Y(row), c, w);
const C = (x, y, r, a = '') => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" ${a}/>`;
const st = (x, y, s, text, c, a = '') => `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(s * .352778)}" fill="${c}" ${a}>${text}</text>`;
const mono = 'font-family="GMono"', mid = 'text-anchor="middle"', end = 'text-anchor="end"';
const P = []; const page = (name, bg, ink, body, { bare } = {}) => P.push({ name, bg, ink, body, bare });

// ---------- letters as pen lines ----------
const line = (ch, sans = true) => compile(parts(ch, sans).code);
const path = s => `M${s.segs[0].p.slice(0, 2)}` + s.segs.map(g => 'C' + g.p.slice(2)).join('');
const span = ch => { const a = line(ch).flatMap(s => s.segs.flatMap(g => [g.p[0], g.p[6]])); return [Math.min(...a), Math.max(...a)]; };
const pen = (ch, x, y, k, w, c) => `<g transform="translate(${r2(x)} ${r2(y)}) scale(${k} ${-k})" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${line(ch).map(s => `<path d="${path(s)}"/>`).join('')}</g>`;
const points = (ch, x, y, k, c, bg) => line(ch).flatMap(s => s.segs.map(g => { const q = i => [x + g.p[i] * k, y - g.p[i + 1] * k], [a, b, d, e] = [q(0), q(2), q(4), q(6)];
  return (g.kind === 'curve' ? L(...a, ...b, c, .15) + L(...e, ...d, c, .15) + C(...b, .55, `fill="${c}"`) + C(...d, .55, `fill="${c}"`) : '') + [a, e].map(p => C(...p, .95, `fill="${bg}" stroke="${c}" stroke-width=".25"`)).join(''); })).join('');

// ---------- 1 cover: the instrument, with the coast on its screen ----------
{ const top = Y(18), sx = X(0) + 7, sy = top + 7, sw = X(4) - U - sx, sh = 54, hz = sy + 36, cx = sx + sw * .64, R = 26, lines = []; const px = sx + sw + 8, pw = X(8) - U - 7 - px;
  for (let i = 0; i < 17; i++) { const y = hz - 1.5 - i * 1.5, d = R * R - (y - hz + 3) ** 2; if (d > 9 && y > sy + 4) lines.push(L(cx - Math.sqrt(d), y, cx + Math.sqrt(d), y, RED, .16 + i * .062)); }
  for (let i = 0; i < 8; i++) { const y = hz + 1.7 + i * 1.6 + i * i * .07, g = 15 - i * 1.5, w = .16 + i * .09; lines.push(L(sx + 5, y, cx - g, y, LIME, w), L(cx - g + 3, y, cx + g - 3, y, RED, w), L(cx + g, y, sx + sw - 5, y, LIME, w)); }
  const knobs = W.map(([n], i) => { const x = px + pw * (i + .5) / W.length, y = sy + 19, r = 6.5, a = v => (v * Math.PI) / 180, t = -135 + 270 * i / (W.length - 1), p = (v, q) => [x + q * Math.sin(a(v)), y - q * Math.cos(a(v))]; const A = p(-135, r + 2.2), B = p(t, r + 2.2);
    return C(x, y, r, `fill="${INK}"`) + (i ? `<path d="M${A}A${r + 2.2} ${r + 2.2} 0 ${t > 45 ? 1 : 0} 1 ${B}" fill="none" stroke="${RED}" stroke-width=".9" stroke-linecap="round"/>` : '') + L(...p(t, r * .5), ...p(t, r * .84), LIME, .9) + st(x, y + 17, 9, n.toLowerCase(), INK, `${mid} font-weight="500"`); }).join('');
  const keys = [...'Gridfluatosen&R?84@gyk→%'], kw = (wide(8) - 14 - 11 * 2) / 12, ky = sy + sh + 6;
  const pads = keys.map((n, i) => { const x = sx + (i % 12) * (kw + 2), y = ky + (i / 12 | 0) * 21, on = i === 2, dk = i % 7 === 4; return `<rect x="${r2(x)}" y="${y + .5}" width="${r2(kw)}" height="19" rx="2.6" fill="${on ? '#c93508' : dk ? '#000' : '#bdbdb8'}"/><rect x="${r2(x)}" y="${y}" width="${r2(kw)}" height="19" rx="2.6" fill="${on ? RED : dk ? '#1d1d1f' : LIME}"/>` + st(x + kw / 2, y + 12.6, 27, n === '&' ? '&amp;' : n, dk ? LIME : INK, `${mid} font-weight="400"`); }).join('');
  const scale = [...Array(41)].map((_, i) => L(px + 3 + i * (pw - 6) / 40, sy + 44 - (i % 10 ? 0 : 2), px + 3 + i * (pw - 6) / 40, sy + 48, INK, i % 10 ? .18 : .35)).join('') + C(px + 3 + (pw - 6) * .62, sy + 52, 1.1, `fill="${RED}"`);
  page('Cover', RED, INK, art(`<rect x="${X(0)}" y="${top}" width="${wide(8)}" height="140" rx="9" fill="${SHOAL}"/><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="4" fill="${INK}"/>` + lines.join('') + L(sx + 5, hz, sx + sw - 5, hz, LIME, .2) + st(sx + 5, sy + 8, 8, '31.95° S', RED, mono) + st(sx + 5, sy + 12, 8, '115.86° E', RED, mono) + st(sx + sw - 5, sy + 8, 8, 'pen down', RED, `${mono} ${end}`) + knobs + scale + pads) +
    T(0, 12, 'Gridfluid', { w: 500, s: 160, n: 6, fit: 1, ls: -.025 }) + T(6, 4, 'A single-line typeface<br>in two cuts and six weights', {}) + T(6, 7, 'Drawn on the edge<br>of the Indian Ocean', {}) + T(6, 11, 'Specimen 3<br>Summer 2026–27', {}), { bare: 1 }); }

// ---------- 3 weights as soundings ----------
page('Twelve styles', SHOAL, INK, art(W.map((w, i) => rule(8 + i * 5, INK)).join('') + rule(38, INK) + W.map(([, , p], i) => C(X(7) + 6, Y(8 + i * 5) + 15, p / 26, `fill="${INK}"`)).join('')) +
  W.map(([n, w], i) => T(0, 11.8 + i * 5 - .4, ['Exmouth', 'Cottesloe', 'Leighton', 'Rottnest', 'Fremantle', 'Kwinana'][i], { s: 54, w, lh: 4, n: 4, pre: 1 }) + T(4, 11.4 + i * 5, ['Exmouth', 'Cottesloe', 'Leighton', 'Rottnest', 'Fremantle', 'Kwinana'][i], { s: 40, w, lh: 4, n: 3, m: 1, pre: 1 }) + T(7, 9.5 + i * 5 - .5, `${n}`, { n: 1 }) + T(7, 9 + i * 5, String(w), { n: 1, al: 'right' })).join('') +
  T(0, 6, 'Gridfluid Sans', { w: 500 }) + T(4, 6, 'Gridfluid Mono', { w: 500 }) + T(7, 6, 'Pen', { n: 1, w: 500 }) );

// ---------- 4 one word ----------
page('One word', INK, GOLD, art(mark('Black swan', X(6), Y(6), wide(2), GOLD, .5) + rule(34, GOLD)) +
  T(0, 32, 'Swan', { w: 700, s: 300, n: 8, fit: 1, ls: -.03 }) + T(0, 36, 'Named for its black swans, 1697.', { n: 2 }) + T(2, 36, 'A brewery followed the river in 1857.', { n: 2 }) + T(4, 36, 'One line makes the bird. Four letters make the word.', { n: 2 }));

// ---------- 5 proportion ----------
{ const k = .052, base = Y(24), items = [...'OHEAonp'], gap = 9; const w = items.map(c => { const [a, b] = span(c); return (b - a) * k; }), g = (wide(8) - 27 - w.reduce((a, b) => a + b) - 5) / 6; let x = X(0) + 2.5, s = '';
  for (const [h, n] of [[700, 'Capitals'], [500, 'Lowercase'], [360, 'Crossbar'], [0, 'Baseline'], [-240, 'Tails']]) s += L(X(0), base - h * k, X(8) - U, base - h * k, RED, .2) + st(X(8) - U, base - h * k - 1.2, 6.5, `${n} ${h}`, RED, `${mono} ${end}`);
  items.forEach((c, i) => { const [a, b] = span(c); s += pen(c, x - a * k, base, k, 62, INK) + L(x, Y(29), x + w[i], Y(29), INK, .25) + L(x, Y(29) - 1.2, x, Y(29) + 1.2, INK, .25) + L(x + w[i], Y(29) - 1.2, x + w[i], Y(29) + 1.2, INK, .25) + st(x + w[i] / 2, Y(30), 7.5, Math.round(b - a), INK, `${mono} ${mid}`); x += w[i] + g; });
  page('Proportion', LIME, INK, art(s) + T(0, 6, 'Widths follow<br>rules, not letters', { s: 22, w: 500, lh: 2, n: 4 }) +
    T(0, 35, 'One rule per class', { w: 500 }) + T(0, 36, 'O, G and Q share one width. H, N and U share another. b, d, p and q share a bowl.', {}) + T(3, 35, 'Shared curves', { w: 500 }) + T(3, 36, 'C is O with a gate in it. n and u turn on O’s own curve. 9 is 6 turned over.', {}) + T(6, 35, 'Shared heights', { w: 500 }) + T(6, 36, 'Rounds pass the line by 10 units, so they look level with flat letters.', {})); }

// ---------- 6 construction, as a chart ----------
{ const k = .175, x = X(4) - 8, y = Y(26); let s = '';
  for (let i = 0; i <= 8; i++) s += L(X(i) - U / 2, 0, X(i) - U / 2, 210, '#2b2b2e', .12); for (let r = 4; r < 42; r += 4) s += L(0, Y(r), 297, Y(r), '#2b2b2e', .12);
  for (const h of [500, 0, -240]) s += L(X(3) + 10, y - h * k, X(8) - U, y - h * k, SHOAL, .2, '1 1.6') + st(X(8) - U, y - h * k - 1.4, 7, h, SHOAL, `${mono} ${end}`);
  s += pen('g', x, y, k, 62, SHOAL + '') .replace('fill="none"', 'fill="none" opacity=".32"') + pen('g', x, y, k, 3, LIME) + points('g', x, y, k, GOLD, SEA) + mark('Channel mark', X(7) + COL - 13, Y(36), 13, LIME) ;
  const code = parts('g', true).code.split('\n');
  page('Construction', SEA, LIME, art(s) + T(0, 6, 'Charted before<br>it is drawn', { s: 22, w: 500, lh: 2, n: 3 }) + T(0, 12, 'Each letter starts as a course for the pen. M lifts and moves. L runs straight. H and V swing through a quarter turn. One line of code is one stroke.', { s: 10, n: 3, lh: 1 }) +
    T(0, 20, 'g', { m: 1, c: GOLD }) + T(0, 21, code.map(l => l.replace(/ (?=[MLHVCO] )/g, '\n  ')).join('\n'), { m: 1, n: 3, pre: 1, c: GOLD }) +
    T(0, 39, `${line('g').length} strokes, ${line('g').reduce((n, q) => n + q.segs.length, 0)} segments`, { m: 1, n: 3 })); }

// ---------- 7 six nibs ----------
page('Six nibs', OCHRE, INK, art(W.map(([n, , p], i) => { const k = .056, x = X(0) + i * wide(8) / W.length + 4, cx = x + 6.4; const ring = [...Array(W.length)].map((_, j) => C(cx, Y(36) - 2, 2 + j * 1.8, `fill="none" stroke="${INK}" stroke-width="${j === i ? .5 : .15}"`)).join(''); return pen('R', x - span('R')[0] * k, Y(22), k, p, INK) + ring + C(cx, Y(36) - 2, p * k / 2 * 1.0, `fill="${INK}"`); }).join('') + rule(25, INK)) +
  T(0, 6, 'The path never changes. Only the pen does.', { s: 22, w: 500, lh: 2, n: 8 }) + W.map(([n, w, p], i) => `<div style="position:absolute;left:${r2(i * wide(8) / W.length)}mm">${T(0, 27, n, { n: 1, w: 500 }) + T(0, 28, `${p} units`, { m: 1, n: 1 })}</div>`).join(''));

// ---------- 8 the race ----------
{ const R = [['14 Sep', 'Liberty', 70], ['15 Sep', 'Liberty', 93], ['18 Sep', 'Australia II', 194], ['20 Sep', 'Liberty', 43], ['21 Sep', 'Australia II', 107], ['22 Sep', 'Australia II', 205], ['26 Sep', 'Australia II', 41]], t = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  const x0 = X(6) - U / 2, k = .28; let s = R.map(([, n, v], i) => { const y = Y(24 + i * 2) - 1.3, d = n === 'Liberty' ? -1 : 1; return L(x0, y, x0 + d * v * k, y, d > 0 ? GOLD : LIME, 2.4 * (i === 6 ? 1 : .55)); }).join('') + L(x0, Y(22) - 2, x0, Y(37), LIME, .2) + rule(21, LIME) + R.map((_, i) => rule(24 + i * 2 + .7, LIME, 0, 4, .08)).join('');
  const A = [X(6) + 8, Y(17)], B = [X(6) + 8, Y(5)], G = [X(7) + 14, Y(11)]; s += L(...A, ...B, LIME, .25, '.1 1.4') + L(...B, ...G, LIME, .25, '.1 1.4') + L(...G, ...A, LIME, .25, '.1 1.4') + [A, B, G].map(p => C(...p, 1.6, `fill="${RED}"`)).join('') + mark('Winged keel', X(4) + 6, Y(11) + 2, 24, GOLD, .4) + L(A[0] - 8, A[1], A[0] + 8, A[1], LIME, .3);
  page('Figures', INK, LIME, art(s) + T(0, 16, '0:41', { s: 178, w: 300, n: 4, fit: 1, c: GOLD }) + T(0, 19, 'Forty-one seconds on 26 September 1983. After 132 years, the America’s Cup left New York for Perth.', { s: 10, n: 4 }) +
    T(0, 22.5 - .5, 'Race', { n: 1 }) + T(1, 22, 'Winner', { n: 1 }) + T(3, 22, 'Margin', { n: 1, al: 'right' }) + R.map(([d, n, v], i) => { const c = n === 'Liberty' ? LIME : GOLD, w = i === 6 ? 700 : 400; return T(0, 24 + i * 2, d, { s: 13, n: 1, c, w, fea: '"tnum"' }) + T(1, 24 + i * 2, n, { s: 13, n: 2, c, w }) + T(3, 24 + i * 2, t(v), { s: 13, n: 1, al: 'right', c, w, fea: '"tnum"' }); }).join('') +
    T(4, 39, 'Liberty', { n: 2, al: 'right' }) + T(6, 39, 'Australia II', { c: GOLD, n: 2 }) + T(0, 39, 'Set with tabular figures, so minutes and seconds keep their columns.', { n: 4 })); }

// ---------- 9 the island ----------
{ const g = JSON.parse(readFileSync(join(here, 'rottnest.json'))), k = 21, ox = 150, oy = Y(23), q = ([x, y]) => `${r2(ox + x * k)} ${r2(oy + y * k)}`, d = rs => rs.map(r => 'M' + r.map(q).join('L') + 'Z').join(''), at = n => { const [x, y] = g.places[n]; return [ox + x * k, oy + y * k]; };
  let s = g.rings.slice().reverse().map((r, i) => `<path d="${d(r)}" fill="none" stroke="${SHOAL}" stroke-width="${.1 + i * .035}"/>`).join('') + `<path d="${d(g.land)}" fill="${LIME}" stroke="${LIME}" stroke-width=".3" stroke-linejoin="round"/>` + `<path d="${d(g.lakes)}" fill="${SHOAL}" stroke="${SEA}" stroke-width=".2"/>`;
  const lab = [['Thomson Bay', 6, 3, 'start'], ['The Basin', -3, -9, 'end'], ['Bathurst Lighthouse', 6, -8, 'start'], ['Geordie Bay', 0, -17, 'middle'], ['Parakeet Bay', -9, -8, 'end'], ['Stark Bay', -6, -12, 'end'], ['Cape Vlamingh', -1, 13, 'start'], ['Strickland Bay', -4, 12, 'middle'], ['Salmon Bay', -4, 20, 'middle'], ['Parker Point', 7, 9, 'start']];
  for (const [n, dx, dy, a] of lab) { const [x, y] = at(n); s += L(x, y, x + dx, y + dy, LIME, .18) + C(x, y, .8, `fill="${RED}"`) + st(x + dx + (a === 'start' ? 1.2 : a === 'end' ? -1.2 : 0), y + dy + (a === 'middle' ? (dy < 0 ? -1 : 3) : 1), 7.5, n, LIME, `text-anchor="${a}" stroke="${SEA}" stroke-width="1.3" stroke-linejoin="round" paint-order="stroke"`); }
  { const [x, y] = at('Wadjemup Lighthouse'); s += [2.6, 5, 7.4].map(r => C(x, y, r, `fill="none" stroke="${RED}" stroke-width=".2"`)).join('') + C(x, y, .8, `fill="${RED}"`) + st(x - 9, y + 1, 7.5, 'Wadjemup', INK, end) + st(x - 9, y + 4, 7.5, 'Lighthouse', INK, end); }
  s += L(X(0), Y(39) - 1.2, X(0) + 2 * k, Y(39) - 1.2, LIME, .5) + [0, 1, 2].map(i => L(X(0) + i * k, Y(39) - 2.4, X(0) + i * k, Y(39), LIME, .3)).join('') + mark('South-wester', X(7) + COL - 18, Y(34), 18, LIME);
  page('The island', SEA, LIME, art(s) + T(0, 6, 'Wadjemup<br>Rottnest Island', { s: 22, w: 500, lh: 2, n: 4 }) + T(4, 5, '11 km long, 4.5 km wide,<br>63 beaches, no private cars', { n: 2 }) + T(6, 5, 'Noongar people know it as Wadjemup. From 1838 it was also a prison for Aboriginal men and boys.', { n: 2 }) + T(0, 38, '2 km', { m: 1 }) + T(2, 39, g.credit.replace(', ODbL', ''), { n: 4, s: 6.5 })); }

// ---------- 10 marks ----------
page('Micrographics', LIME, INK, art(Object.keys(MARKS).map((n, i) => mark(n, X(i % 8), Y(6 + (i / 8 | 0) * 7), 17.5, [INK, INK, INK, RED, SEA][(i * 7 + (i / 8 | 0)) % 5], .38)).join('') + [0, 1, 2, 3, 4].map(r => rule(5 + r * 7, INK, 0, 8, .12)).join('')) + Object.keys(MARKS).map((n, i) => T(i % 8, 11 + (i / 8 | 0) * 7 - .5 + .5, n, { n: 1, s: 7.5 })).join(''));

// ---------- 11 text ----------
{ const a = 'By noon the land has done its work. The plain behind Perth heats up, the air above it lifts, and something has to come in from the sea to fill the gap. It arrives from the south-west, flattens the grass at Cottesloe, and turns every boat on the river to face it.', b = ' People here call it the Fremantle Doctor. It can blow at 15 to 25 knots on a January afternoon, and it can take several degrees off the city in an hour. Washing dries. Hats go. The heat, which had seemed permanent, turns out to have been waiting for permission to leave.';
  let s = ''; for (let i = 0; i < 24; i++) { const x = X(0) + 3 + i * (wide(8) - 6) / 23, h = i, am = h < 11, v = am ? 9 - Math.abs(h - 6) * .8 : Math.max(5, 21 - Math.abs(h - 15.5) * 2.2), dir = am ? 90 : 235 - Math.max(0, h - 16) * 7, t = (dir + 180) * Math.PI / 180, l = v * .42, dx = Math.sin(t) * l, dy = -Math.cos(t) * l, y = Y(36), c = am ? OCHRE : SEA;
    s += L(x - dx / 1.6, y - dy / 1.6, x + dx / 1.6, y + dy / 1.6, c, .4) + C(x + dx / 1.6, y + dy / 1.6, .85, `fill="${c}"`) + (h % 3 ? '' : st(x, Y(39), 7.5, String(h).padStart(2, '0'), INK, `${mono} ${mid}`)); }
  page('Text sizes', LIME, INK, art(s + rule(33, INK) + mark('Windsock', X(7) + COL - 17, Y(4), 17, SEA)) + T(0, 7, 'The Doctor is in', { s: 40, w: 500, lh: 3, n: 6, ls: -.01 }) +
    T(0, 12, '15 pt', { n: 1 }) + T(1, 12, a, { s: 15, lh: 1.5, n: 6 }) + T(0, 23, '10 pt', { n: 1 }) + T(1, 23, a + b, { s: 10, n: 3 }) + T(4, 23, '7.5 pt', { n: 1 }) + T(5, 23, a + b, { s: 7.5, lh: .75, n: 2 }) + T(7, 23, 'Below, an idealised January day. Land breeze first, then the sea.', { n: 1, s: 7.5 }) ); }

// ---------- 12 kerning ----------
page('Kerning', INK, LIME, art(rule(7, LIME) + rule(23, LIME) + mark('Aviators', X(7) + 6, Y(3) + 1, 22, LIME)) + ['none', 'normal'].map((k, i) => T(0, 9 + i * 16, i ? 'On' : 'Off', { n: 1 }) + `<div class="k${i}">${T(1, 16 + i * 16, 'WATTLE', { c: i ? RED : LIME, s: 124, w: 500, lh: 8, n: 7, pre: 1 }) + T(1, 21 + i * 16, 'Avocado, 7 a.m. To Yallingup.', { s: 30, lh: 3, n: 7, pre: 1 })}</div>`).join(''));

// ---------- ligatures ----------
{ const hot = (a, t, b) => `${a}<span style="color:${RED}">${t}</span>${b}`;
  page('Ligatures', LIME, INK, art([7, 18, 29].map(r => rule(r, INK)).join('') + rule(40 - .5, INK)) + T(0, 5, 'Two letters, one crossbar', { s: 22, w: 500, lh: 2, n: 6 }) +
    [['tt', hot('Co', 'tt', 'esloe'), 'Rottnest, jetty,<br>bottle, wattle'], ['ff', hot('O', 'ff', 'shore'), 'Staff, ferry off,<br>cuff, buffet'], ['ft', hot('Dri', 'ft', 'wood'), 'After, left,<br>swift, afternoon']].map(([k, big, more], i) => T(0, 9 + i * 11, k, { n: 1 }) + T(1, 15.6 + i * 11, big, { s: 88, w: 500, lh: 8, n: 5, pre: 1 }) + T(6, 9 + i * 11, more, { s: 13, lh: 1.5, n: 2 })).join('')); }

// ---------- 13 in use ----------
{ const cx = X(3) + wide(2) / 2, cy = Y(12) + 2, R = wide(2) / 2; let s = `<rect x="${X(0)}" y="${Y(4)}" width="${wide(3)}" height="${Y(35)}" rx="3" fill="${INK}"/>`;
  for (let i = 0; i < 16; i++) s += `<path d="M${X(0)} ${Y(19) + i * 2.6}${[...Array(6)].map((_, j) => `q${wide(3) / 24} ${(j % 2 ? 1 : -1) * (1 + i * .16)} ${wide(3) / 12} 0t${wide(3) / 12} 0`).join('')}" fill="none" stroke="${i % 5 === 3 ? LIME : GOLD}" stroke-width="${.2 + i * .07}"/>`;
  s += C(cx, cy, R, `fill="${GOLD}"`) + C(cx, cy, R - 3, `fill="none" stroke="${INK}" stroke-width=".25"`) + mark('Crown seal', cx - 9, cy - 21, 18, INK, .4) + st(cx, cy + 6, 25, 'Last ferry', INK, `${mid} font-weight="700"`) + st(cx, cy + 13, 8.5, 'Quokka Arms, Thomson Bay', INK, mid);
  s += `<rect x="${X(5)}" y="${Y(4)}" width="${wide(3)}" height="${Y(16)}" rx="3" fill="${LIME}"/>` + L(X(7) - 2.5, Y(4) + 3, X(7) - 2.5, Y(20) - 3, INK, .3, '.1 1.6') + mark('Ferry', X(5) + 5, Y(5) + 1, 17, SEA, .4) + [...Array(26)].map((_, i) => L(X(7) + 5, Y(6) + i * 2.3, X(7) + 5 + 17, Y(6) + i * 2.3, INK, [.3, .9, .3, .5, 1.2, .4][i % 6])).join('');
  s += `<rect x="${X(3)}" y="${Y(21)}" width="${wide(3)}" height="${Y(18)}" rx="3" fill="${SEA}"/>` + ['Bicycle', 'Mask', 'Cottage'].map((n, i) => mark(n, X(3) + 6, Y(23) + i * 25 + 1.5, 16, LIME, .5)).join('') + [1, 2].map(i => L(X(3) + 6, Y(22.5) + i * 25, X(6) - U - 6, Y(22.5) + i * 25, LIME, .15)).join('');
  const tx = X(6), tw = wide(2), ty = Y(33); s += `<rect x="${tx}" y="${Y(21)}" width="${tw}" height="${Y(18)}" rx="3" fill="${LIME}"/>` + [...Array(33)].map((_, i) => { const h = 7 + 7 * Math.sin(i / 32 * Math.PI * 2 - .6), x = tx + 5 + i * (tw - 10) / 32; return L(x, ty + 20, x, ty + 20 - h, i === 11 ? RED : INK, i === 11 ? .9 : .3); }).join('');
  s += mark('South-wester', X(2) + 6, Y(34), 18, GOLD, .4);
  page('In use', SHOAL, INK, art(s) + `<div style="position:absolute;left:5mm">` + T(0, 8, 'The<br>Doctor', { s: 44, w: 700, lh: 3, n: 3, c: GOLD, ls: -.02 }) + T(0, 15, 'Summer lager<br>Served cold at 3 pm', { n: 2, c: GOLD }) + T(0, 36, '375 mL', { m: 1, c: GOLD, n: 1 }) + T(0, 37, 'South-westerly, 15 to 25 knots', { c: GOLD, n: 3 }) + '</div>' +
    `<div style="position:absolute;left:5mm">` + T(5, 11, 'Fremantle', { s: 21, w: 500, n: 2, lh: 2 }) + T(5, 13, 'to Rottnest', { s: 21, w: 500, n: 2, lh: 2 }) + T(5, 16, '09:30', { s: 13, m: 1, n: 1 }) + T(6, 16, 'Deck B', { s: 13, m: 1, n: 1 }) + T(5, 18, 'Same day return<br>', { n: 2 }) + '</div>' +
    [['Hire bikes', '→'], ['The Basin', '↗'], ['Settlement', '↑']].map(([a, b], i) => T(3, 26 + i * 5, `<span style="padding-left:29mm">${a}</span>`, { s: 23, w: 500, lh: 2, n: 3, c: LIME, pre: 1 }) + T(5, 26 + i * 5, `<span style="padding-right:6mm">${b}</span>`, { s: 23, w: 500, lh: 2, n: 1, al: 'right', c: LIME })).join('') +
    `<div style="position:absolute;left:5mm">` + T(6, 26, '0.62 m', { s: 26, w: 300, m: 1, lh: 2, n: 2 }) + T(6, 28, 'Rising, high at 14:10', { n: 2 }) + '</div>'); }

// ---------- street signs ----------
{ const S = [['Wanneroo', 'Rd', 0, 'Kangaroo paw'], ['Swan', 'St', 0, 'Swan ring'], ['Joondalup', 'Dr', 0, 'Grass tree'], ['Vincent', 'St', RED, 'Diamond', 'arrow'], ['Bayswater', 'Rd', SEA, 'Paperbark'], ['Stirling', 'Rd', SEA, 'River S'], ['Perth', 'St', 0, 'Two swans', 'arch', '1–100'], ['Bassendean', 'Rd', 0, 'River tree'], ['Mundaring', 'Rd', 0, 'Weir'], ['Cambridge', 'St', 0, 'Swan diamond', 'flick', '7 up'], ['South Perth', 'St', 0, 'River bend', '', '24 up'], ['Melville', 'Rd', 0, '', '', '1 on'], ['Kalamunda', 'Rd', 0, 'Gumnuts'], ['Cottesloe', 'Rd', SEA, 'Pine shield'], ['Subiaco', 'Rd', GOLD], ['Vic Park', 'Dr', 0, 'Broken ring', '', '24 up'], ['Canning', 'St', 0, 'Square C'], ['Peppermint', 'Gr', 0, 'Leaf crest', 'flick'], ['Claremont', 'Ave', GOLD], ['Belmont', 'Ave', 0, 'Runner'], ['Gosnells', 'St', SEA], ['Mosman Park', 'Dr', SEA, 'Wave shield'], ['Nedlands', 'St', GOLD, 'Rose'], ['Armadale', 'Rd', 0, 'Three hills'], ['Fremantle', 'Rd', 0, 'Ship’s wheel'], ['East Freo', 'St', 0], ['Serpentine', 'Rd', 0, 'Jarrah'], ['Cockburn', 'Rd', 0, 'Sun and sound'], ['Kwinana', 'Rd', 0, 'Crescent'], ['Rockingham', 'Rd', GOLD, 'Arms']];
  const LONG = { 'Vic Park': 'Victoria Park', Peppermint: 'Peppermint Grove', Serpentine: 'Serpentine Jarrahdale', 'East Freo': 'East Fremantle' };
  let s = ''; const w = wide(2), h = 12.5;
  S.forEach(([n, t, fill, , form, no], i) => { const em = (LONG[n] ?? n) in COUNCILS, k = i + 2, x = X(k % 4 * 2), y = Y(4 + (k >> 2) * 4.5), ink = [RED, SEA].includes(fill) ? LIME : INK, mx = x + w / 2, e = x + w;
    const d = { arrow: `M${x} ${y}H${e - 5}L${e} ${y + h / 2}L${e - 5} ${y + h}H${x}Z`, arch: `M${x} ${y}H${mx - 13}C${mx - 7} ${y - 5.6} ${mx + 7} ${y - 5.6} ${mx + 13} ${y}H${e}V${y + h}H${x}Z`, flick: `M${x} ${y}H${e}C${e} ${y + 5} ${e - 3} ${y + 5.6} ${e - 5} ${y + 6.4}C${e - 7.6} ${y + 7.4} ${e - 8} ${y + 9} ${e - 8} ${y + h}H${x}Z` }[form] || `M${x} ${y}H${e}V${y + h}H${x}Z`;
    if (form !== 'arch') s += `<path d="M${x - .9} ${y - 3}V${y - .9}H${x + 8}M${x - .9} ${y + h + 3}V${y + h + .9}H${x + 8}" fill="none" stroke="${INK}" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<path d="${d}" fill="${fill || LIME}" stroke="${INK}" stroke-width=".3" stroke-linejoin="round"/>` + (em ? mark(LONG[n] ?? n, x + 2, y + 2, 8.5, ink, .36, COUNCILS) : '');
    const tx = x + (em ? 12.6 : 3), up = n.toUpperCase(), side = form === 'flick' ? 10 : form === 'arrow' ? 5 : 2.6, room = e - side - tx - (no && form !== 'arch' ? 8.2 : t.length > 2 ? 7 : 5.4);
    s += `<text class="sg" data-room="${r2(room)}" data-gap="1.3" x="${r2(tx)}" y="${r2(y + 9.1)}" font-size="7.6" font-weight="500" fill="${ink}">${up}</text><text x="${r2(tx)}" y="${r2(y + 5.9)}" font-size="3.1" font-weight="500" fill="${ink}">${t.toUpperCase()}</text>` + (no ? form === 'arch' ? st(mx, y + .8, 8, no, ink, `${mid} font-weight="500"`) : `<text data-under="1" x="${r2(tx)}" y="${r2(y + 9.1)}" font-size="2.3" font-weight="500" fill="${ink}">${no.toUpperCase()}</text>` : ''); });
  page('Street signs', SHOAL, INK, art(s) + T(0, 6, 'Thirty councils, one line', { s: 22, w: 500, lh: 2, n: 4 })); }
{ const K = Object.keys(COUNCILS), row = i => 7 + (i / 8 | 0) * 8.5;
  page('Council marks', LIME, INK, art(K.map((n, i) => mark(n, X(i % 8), Y(row(i)), 19, INK, .5, COUNCILS)).join('')) + T(0, 5, 'A picture of each place', { s: 22, w: 500, lh: 2, n: 6 }) + K.map((n, i) => T(i % 8, row(i) + 5.5, n, { n: 1, s: 7.5 })).join('')); }

// ---------- 14 the list ----------
{ const bag = [['Hat', 1], ['Zinc', 1], ['Mask and snorkel', 2], ['Towels', 2], ['Bike lock', 1], ['Water, litres', 4], ['Peaches', 6], ['Paperback', 1], ['Cold box', 1], ['Shirt for later', 1]], on = new Set([0, 1, 3, 5]), side = ['[→] 19 km from Fremantle', '[↔] 11 km end to end', '[↕] 4.5 km at the widest', '', '[●] Packed', '[ ] Still on the bench'];
  page('A list', LIME, INK, art(mark('Cold box', X(7) + COL - 17, Y(4), 17, INK)) + T(0, 7, `DAY BAG\n\n${bag.map(([n, q], i) => `   [${on.has(i) ? '●' : ' '}] ${n.padEnd(20)}${String(q).padStart(2)}`).join('\n')}\n\n   [+] ADD SOMETHING YOU WILL NOT USE`, { m: 1, w: 300, s: 20, lh: 2, n: 8, pre: 1 }) + T(5, 11, side.join('\n'), { m: 1, w: 300, s: 12, lh: 2, n: 3, pre: 1 })); }

// ---------- 15 line drawing ----------
{ const sheet = [], put = (x, y, s) => { while (sheet.length <= y) sheet.push([]); [...s].forEach((c, i) => { while (sheet[y].length < x + i) sheet[y].push(' '); sheet[y][x + i] = c; }); };
  const box = (x, y, t, w, r) => { const a = (w - 2 - t.length) >> 1, [p, q, u, v] = r ? '╭╮╰╯' : '┌┐└┘'; put(x, y, p + '─'.repeat(w - 2) + q); put(x, y + 1, '│' + ' '.repeat(a) + t + ' '.repeat(w - 2 - a - t.length) + '│'); put(x, y + 2, u + '─'.repeat(w - 2) + v); }, over = (x, y, n) => put(x, y, '├' + '─'.repeat(n) + '┤'), down = (x, y) => { put(x, y, '┬'); put(x, y + 1, '│'); put(x, y + 2, '┴'); };
  box(0, 0, 'PERTH │ BARRACK STREET', 28, 1); box(32, 0, 'FREMANTLE │ B SHED', 24); over(27, 1, 4); box(32, 4, 'INDIAN OCEAN │ 19 KM', 26); down(44, 2); box(20, 8, 'THOMSON BAY │ JETTY', 25); down(38, 6); box(49, 8, 'SETTLEMENT │ BAKERY', 25); over(44, 9, 4); box(49, 12, 'THE BASIN │ SWIM', 22); down(60, 10); box(16, 12, 'WADJEMUP │ LIGHTHOUSE', 29); over(44, 13, 4); box(0, 16, 'CAPE VLAMINGH │ WEST END', 30, 1); down(22, 14);
  const text = sheet.map(r => esc(r.join(''))).join('\n').replace('THE BASIN │ SWIM', '<b>$&</b>');
  page('Line drawing', SHOAL, INK, art(mark('Swell', X(7) + COL - 17, Y(4) - 2, 17, INK)) + T(0, 6, 'A map you can type', { s: 22, w: 500, lh: 2, n: 5 }) + `<pre class="map">${text}</pre>` + T(0, 37, 'Boxes and connectors are characters in the Mono, so a diagram is only text.', {}) + T(2, 37, 'Set lines at 1.28 times the type size and every join closes.', {}) + T(4, 37, Object.keys(DRAWING).join(' '), { m: 1, s: 11, n: 4 })); }

// ---------- 16 signs and alternates ----------
{ const cell = (c, r, t, o) => T(c, r, t, o); const alt = [['&amp;', '"ss01"', 'Ampersand, ss01'], ['Il', '"ss04"', 'Clear I and l, ss04'], ['0', '"zero"', 'Slashed zero, zero'], ['an', '"ss05"', 'One stroke, ss05'], ['1974', '"onum"', 'Hanging figures, onum']];
  page('Signs and alternates', GOLD, INK, art(rule(4, INK) + rule(16, INK) + rule(27, INK)) + T(0, 6, 'Circled, ss02', { n: 2 }) + T(0, 13, 'WESTERN', { s: 58, lh: 5, n: 5, fea: '"ss02"', pre: 1 }) + T(5, 6, 'Boxed, ss03') + T(5, 13, 'BAY 25', { s: 52, m: 1, lh: 5, n: 3, fea: '"ss03"', pre: 1 }) + T(0, 18, 'Arrows and keys') + T(0, 24, '→ ← ↑ ↓ ↗ ↘ ↙ ↖ ↔ ↕ ↩ ↪ ↵ ↳ ↰ ↱ ⌫ ○ ◉ ● □', { s: 33, lh: 3, n: 8, pre: 1 }) +
    T(0, 29, 'Alternates. Off until you ask.', { w: 500, n: 2 }) + alt.map(([t, f, n], i) => T(2 + (i > 3 ? 4.4 : i * 1.1), 33.0, t, { s: 26, lh: 3, n: 1, pre: 1 }) + T(2 + (i > 3 ? 4.4 : i * 1.1), 36, t, { s: 26, lh: 3, n: 2, pre: 1, fea: f }) + T(2 + (i > 3 ? 4.4 : i * 1.1), 39, n.split(', ')[0] + '<br>', { s: 7, n: 1 })).join('') + T(0, 33, 'Standard', { n: 1 }) + T(0, 36, 'Alternate', { n: 1 })); }

// ---------- 17 characters ----------
{ const framed = new Set([...Object.values(CIRCLED), ...Object.values(BOXED), ...Object.values(ALT)]), set = CHARSET.filter(c => !'\ue001\ue002\ue003'.includes(c) && !framed.has(c)), n = 32, h = 2.5;
  page('Character set', SHOAL, INK, art([...Array(Math.ceil(set.length / n) + 1)].map((_, r) => rule(5 + r * h, INK, 0, 8, .1)).join('')) + set.map((c, i) => `<i class="ch${DRAWING[c] ? ' m' : ''}" style="left:${r2(M + (i % n) * wide(8) / n)}mm;top:${r2(Y(5 + (i / n | 0) * h))}mm;width:${r2(wide(8) / n)}mm">${esc(c)}</i>`).join('')); }

// ---------- 18 languages ----------
{ const LG = [['Deutsch', 'Größere Übung führt zu schönen Bögen'], ['Français', 'Un trait léger, posé là où il faut'], ['Polski', 'Źródło światła i cień żółtej łódki'], ['Čeština', 'Příliš žluťoučký kůň úpěl'], ['Íslenska', 'Þú ert það sem þú teiknar'], ['Türkçe', 'Işığın çizgisi kağıtta kalır'], ['Română', 'Știința liniei și a hârtiei'], ['Magyar', 'Őrült tűző fény, hűvös árnyék'], ['Svenska', 'Ett streck åt gången, från början'], ['Español', '¿Cuántas líneas dibuja el señor?']];
  const miss = [...new Set(LG.flatMap(l => [...l.join('')]).filter(c => c !== ' ' && !CHARSET.includes(c)))]; if (miss.length) throw Error('Not in the font: ' + miss.join(' '));
  page('Languages', INK, LIME, art(LG.map((_, i) => rule(5 + i * 3.5, LIME, 0, 8, .15)).join('')) + LG.map(([a, b], i) => T(0, 7.5 + i * 3.5, a, { n: 1, c: GOLD }) + T(1, 7.5 + i * 3.5, b, { s: i % 3 === 2 ? 23 : 28, m: i % 3 === 2, w: [400, 700, 300, 500][i % 4], lh: 3, n: 7, pre: 1 })).join('')); }

// ---------- 19 colophon ----------
{ const rows = [['Family', 'Sans and Mono'], ['Weights', 'Ultralight, Thin, Light, Regular, Medium, Bold'], ['Characters', String(CHARSET.length + 1)], ['Features', 'kern, liga, calt, tnum, onum, zero, case, cpsp, ss01 to ss05'], ['Formats', 'TTF, WOFF2'], ['Version', '1.8.1, December 2026']];
  const hz = Y(20); let s = [...Array(18)].map((_, i) => L(0, hz + i * i * .33 + i * 1.6, 297, hz + i * i * .33 + i * 1.6, INK, .15 + i * .11)).join('') ; const R = 24; for (let i = 1; i < 11; i++) { const y = hz - i * 2.2, d = R * R - (i * 2.2) ** 2; if (d > 0) s += L(X(6) - Math.sqrt(d), y, X(6) + Math.sqrt(d), y, LIME, .3 + i * .15); }
  page('Colophon', RED, INK, `<div style="position:absolute;inset:0;overflow:hidden">${art(s + mark('Black swan', X(2), hz - 13.4, 16, INK, .4))}</div><div style="position:absolute;left:0;right:0;top:${Y(22)}mm;bottom:0;background:${LIME}"></div>` + T(0, 7, 'Knock off', { s: 40, w: 700, lh: 3, n: 4, ls: -.02 }) +
    rows.map(([a, b], i) => T(0, 25 + i * 2, a, { n: 1 }) + T(1, 25 + i * 2, b, { n: 3, w: 500 })).join('') + T(4, 25, 'Set on 8 columns with 5 mm gutters and a 5 mm baseline. Drawn in code, one stroke at a time.', {}) + T(4, 30, 'The Doctor, the Quokka Arms, the ticket and the tide are invented. Street signs follow a chart by u/Xephren; the marks on them are new drawings, not council logos.', {}) + T(6, 25, 'Race results: America’s Cup, 1983. Island map: © OpenStreetMap contributors, ODbL.', {}) + T(6, 30, 'Inspired by the light, the breweries and the big 1980s of Perth. Not connected with any company named or remembered here.', {})); }

// ---------- 2 contents, now that the pages are known ----------
{ const list = P.slice(1), half = Math.ceil(list.length / 2);
  P.splice(1, 0, { name: 'Contents', bg: LIME, ink: INK, body: art(list.map((p, i) => L(X(i < half ? 2 : 5), Y(5 + i % half * 3), X(i < half ? 2 : 5) + wide(3), Y(5 + i % half * 3), INK, .15)).join('')) + T(0, 7, 'Contents', { s: 22, w: 500, lh: 2, n: 2 }) + list.map((p, i) => { const c = i < half ? 2 : 5, r = 7 + i % half * 3; return T(c, r, String(i + 3), { s: 20, w: 400, lh: 2, n: 1, pre: 1 }) + T(c, r, `<span style="padding-left:15mm">${p.name}</span>`, { s: 20, w: 400, lh: 2, n: 3, pre: 1 }); }).join('') + T(0, 34, 'Perth is one of the most isolated cities on earth. It has a lot of sky, a long flat horizon, and light that hides nothing.', { n: 2 }) }); }

const grid = process.argv.includes('--grid') ? art([...Array(8)].map((_, i) => `<rect x="${X(i)}" y="0" width="${COL}" height="210" fill="#00a0ff" opacity=".1"/>`).join('') + [...Array(41)].map((_, i) => L(0, Y(i + 1), 297, Y(i + 1), '#ff00aa', .06)).join('')) : '';
const css = `${face}@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}html{-webkit-print-color-adjust:exact}i{font-style:normal}
section{position:relative;width:297mm;height:210mm;overflow:hidden;break-after:page;font-family:GSans}section:last-child{break-after:auto}
.t{position:absolute}.art{position:absolute;inset:0;width:297mm;height:210mm;font-family:GSans}.ch{position:absolute;height:12.5mm;display:grid;place-items:center;font:400 15pt/1 GSans}.m{font-family:GMono}
.k0 *{font-kerning:none!important}.map{position:absolute;left:12.5mm;top:44mm;font:400 15.4pt/1.28 GMono}.map b{font-weight:700}`;
const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Gridfluid type specimen</title><style>${css}</style>${P.map((p, i) => `<section style="background:${p.bg};color:${p.ink}">${p.body}${p.bare ? '' : T(0, 2, 'Gridfluid', { s: 7.5 }) + T(2, 2, p.name, { s: 7.5, n: 3 }) + T(7, 2, `${i + 1}/${P.length}`, { s: 7.5, n: 1, al: 'right' })}${grid}</section>`).join('')}</html>`;
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), pg = await b.newPage(), file = join(here, 'specimen.html');
writeFileSync(file, html); await pg.goto('file://' + file); await pg.evaluate(() => document.fonts.ready);
// Lines that must fill a measure are sized here, then put back on their row
await pg.evaluate(() => { const mm = 96 / 25.4; for (const e of document.querySelectorAll('[data-fit]')) { const r = document.createRange(); r.selectNodeContents(e); const s = parseFloat(e.style.fontSize), k = e.dataset.fit * mm / r.getBoundingClientRect().width, n = s * k; e.style.fontSize = n + 'pt'; e.style.top = e.dataset.row * 5 - parseFloat(e.style.lineHeight) / 2 - .38 * n * .352778 + 'mm'; e.removeAttribute('data-fit'); } });
// Street names shrink only if they must, and the street type follows the name
await pg.evaluate(() => { for (const e of document.querySelectorAll('.sg')) { let w = e.getComputedTextLength(); const room = +e.dataset.room; if (w > room) { e.setAttribute('font-size', 7.6 * room / w); w = e.getComputedTextLength(); } let q = e.nextElementSibling; q.setAttribute('x', +e.getAttribute('x') + w + 1.3); q = q.nextElementSibling; if (q?.dataset.under) q.setAttribute('x', +e.getAttribute('x') + w + 1.3); } });
const over = await pg.evaluate(() => [...document.querySelectorAll('section')].flatMap((s, i) => { const R = s.getBoundingClientRect(), mm = 96 / 25.4; return [...s.querySelectorAll('.t,.map')].filter(e => { const q = document.createRange(); q.selectNodeContents(e); const z = q.getBoundingClientRect(); return z.right > R.right - 11.5 * mm; }).map(e => `page ${i + 1}: ${e.textContent.slice(0, 40)}`); }));
if (over.length) console.log('Past the right margin:\n' + over.join('\n'));
if (!grid) writeFileSync(file, (await pg.content()).replace(/^<!DOCTYPE html>/i, '<!DOCTYPE html>'));
await pg.pdf({ path: join(here, grid ? 'grid.pdf' : 'Gridfluid-Specimen.pdf'), preferCSSPageSize: true, printBackground: true }); await b.close(); console.log(P.length, 'pages');
