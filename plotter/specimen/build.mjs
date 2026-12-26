// Sets the type specimen and prints it: node plotter/specimen/build.mjs   (needs playwright)
import { createRequire } from 'module'; import { writeFileSync } from 'fs'; import { fileURLToPath } from 'url'; import { dirname, join } from 'path';
import { CHARSET, CIRCLED, BOXED, ALT, parts, compile } from '../font.js'; import { SANS } from '../rules.js'; import { MONO } from '../mono.js';
const here = dirname(fileURLToPath(import.meta.url)), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const W = [['Thin', 100, 22], ['Light', 300, 42], ['Regular', 400, 62], ['Medium', 500, 82], ['Bold', 700, 110]];
const face = ['Mono', 'Sans'].flatMap(c => W.map(([n, w]) => `@font-face{font-family:G${c};font-weight:${w};src:url(../fonts/Gridfluid${c}/Gridfluid${c}-${n}.ttf)}`)).join('');
const N = CHARSET.length + 1;

// Pen line of a letter as SVG, optionally with its points and handles
const line = (ch, sans) => compile(parts(ch, sans).code);
const path = st => `M${st.segs[0].p.slice(0, 2)}` + st.segs.map(g => 'C' + g.p.slice(2)).join('');
const pen = (ch, sans, w) => line(ch, sans).map(s => `<path d="${path(s)}" stroke-width="${w}"/>`).join('');
const points = (ch, sans) => line(ch, sans).flatMap(s => s.segs.map(g => { const p = g.p;
  return (g.kind === 'curve' ? `<path class="h" d="M${p[0]} ${p[1]}L${p[2]} ${p[3]}M${p[6]} ${p[7]}L${p[4]} ${p[5]}"/><circle class="hd" cx="${p[2]}" cy="${p[3]}" r="5"/><circle class="hd" cx="${p[4]}" cy="${p[5]}" r="5"/>` : '') + `<circle class="n" cx="${p[0]}" cy="${p[1]}" r="10"/><circle class="n" cx="${p[6]}" cy="${p[7]}" r="10"/>`; })).join('');
const knob = (t, r = 10, dark = '#161617', tick = '#ff4a12') => { const a = (-135 + 270 * t) * Math.PI / 180, q = v => [Math.sin(v), -Math.cos(v)], A = q(a), s = q(-135 * Math.PI / 180), R = r + 2.2;
  return `<svg class="knob" viewBox="${-R - 1} ${-R - 1} ${2 * R + 2} ${2 * R + 2}" style="width:${2 * R + 2}mm"><path d="M${s.map(v => v * R)}A${R} ${R} 0 ${t > 2 / 3 ? 1 : 0} 1 ${A.map(v => v * R)}" fill="none" stroke="${tick}" stroke-width=".9" stroke-linecap="round" ${t ? '' : 'opacity="0"'}/><circle r="${r}" fill="${dark}"/><path d="M${A.map(v => v * r * .5)}L${A.map(v => v * r * .86)}" stroke="#f7f7f4" stroke-width=".9" stroke-linecap="round"/></svg>`; };

const page = (cls, left, body) => ({ cls, left, body });
const P = [];

P.push(page('orange cover', 'Type specimen', `
  <h1>Gridfluid</h1>
  <div class="device">
    <div class="screen"><svg viewBox="-60 -160 1980 1130"><g transform="translate(0 700) scale(1 -1)" fill="none" stroke="#ff4a12" stroke-linecap="round" stroke-linejoin="round">${[...'Rag'].map((c, i) => `<g transform="translate(${i * 610})">${pen(c, true, 7)}<g class="pts">${points(c, true)}</g></g>`).join('')}</g></svg><p><span>Rag</span><span>pen up</span></p></div>
    <div class="knobs">${W.map(([n], i) => `<div>${knob(i / 4, 8.4)}<b>${n.toLowerCase()}</b></div>`).join('')}</div>
    <div class="keys">${[...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => `<i class="${i === 6 ? 'on' : i % 7 === 3 ? 'dk' : ''}">${c}</i>`).join('')}</div>
  </div>`));

P.push(page('grey', 'Ten styles', `<div class="styles">${W.map(([n, w]) => `<div style="font-weight:${w}"><span class="s">${n}</span><span class="m">${n}</span><em>${w}</em></div>`).join('')}</div>
  <div class="foot2"><p><b>Gridfluid Sans</b>Proportional. Wide round capitals, near-circular o, kerned.</p><p><b>Gridfluid Mono</b>Every character sits in the same 600-unit cell.</p></div>`));

P.push(page('black', 'Gridfluid Sans Bold', `<div class="giant">ag&amp;</div>`));

const stage = (ch, sans, x) => { const L = line(ch, sans).flatMap(s => s.segs.flatMap(g => [g.p[0], g.p[6]])), a = Math.min(...L), b = Math.max(...L);
  return `<g transform="translate(${x})"><g transform="scale(1 -1)" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#161617">${pen(ch, sans, 62)}</g><path d="M${a} 90V130M${b} 90V130M${a} 110H${b}" class="dim"/><text x="${(a + b) / 2}" y="178">${Math.round(b - a)}</text></g>`; };
const lineup = (sans, y) => { let x = 40; const gap = sans ? 150 : 236; return `<g transform="translate(0 ${y})">${[[700, '700'], [500, '500'], [360, '360'], [0, '0'], [-240, '−240']].map(([v, t]) => `<path class="g" d="M-60 ${-v}H4690"/><text class="lab" x="-90" y="${-v + 14}">${t}</text>`).join('')}` +
  [...'OHEAonp'].map(c => { const L = line(c, sans).flatMap(k => k.segs.flatMap(g => [g.p[0], g.p[6]])), a = Math.min(...L), b = Math.max(...L), o = stage(c, sans, x - a); x += b - a + gap; return o; }).join('') + '</g>'; };
P.push(page('white', 'Proportion', `<svg class="prop" viewBox="-190 -760 4890 2230">${lineup(true, 0)}${lineup(false, 1190)}</svg>
  <div class="cols"><p><b>One rule per class</b>No letter owns its width. O, G and Q share ${2 * SANS.O}. H, N and U share ${2 * SANS.H}. b, d, p and q share one bowl.</p>
  <p><b>Shared curves</b>C is O, opened and eased out. P and R have the same bowl. 9 is 6 turned over, a touch fuller. C, G, c and e all stop at the same share of their curve.</p>
  <p><b>Shared heights</b>Most crossbars meet at 360. Rounds and points pass the line by 10 units, so they look level with flat letters.</p></div>`));

P.push(page('grey', 'Construction', `<div class="con"><svg viewBox="-60 -790 720 1010"><path class="g" d="M-60 -700H660M-60 0H660M-60 -360H660"/><g transform="scale(1 -1)" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#ff4a12">${pen('S', true, 62)}</g><g class="pts big">${points('S', true)}</g></g></svg>
  <div><h2>Every letter is a route for a pen</h2><p>The font is written as moves. The pen is set down, travels along lines and curves, and lifts. A bolder weight is the same route with a wider pen, corrected for the eye.</p>
  <pre>${line('S', true)[0].tokens.join('\n')}</pre>
  <p>Where two curves meet they agree in position, direction and curvature. Where a straight becomes a curve, the bend builds up gradually from nothing.</p></div></div>`));

P.push(page('white', 'Weight', `<div class="dials">${W.map(([n, w, u], i) => `<div><span style="font-weight:${w}">a</span>${knob(i / 4, 13)}<b>${n}</b><em>${u} units</em></div>`).join('')}</div>`));

P.push(page('orange', 'Gridfluid Sans Medium', `<div class="shout">Lower the pen.<br>Travel.<br>Lift. Repeat</div>`));

const dots = (n, on) => `<div class="dots">${Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('')}</div>`;
P.push(page('white', 'In use', `<div class="ui">
  <div class="w a"><div class="row"><big>08:36</big><span>Saturday 26</span></div>${dots(34, 13)}<div class="row"><small>Sunrise 08:04</small><small>Sunset 15:55</small></div></div>
  <div class="w b"><svg viewBox="-50 -50 100 100">${Array.from({ length: 60 }, (_, i) => `<path transform="rotate(${i * 6})" d="M0 -46V${i % 5 ? -43.5 : -40}" stroke="${i % 5 ? '#666' : '#f7f7f4'}" stroke-width=".9" stroke-linecap="round"/>`).join('')}<path d="M0 0L-15 -21" stroke="#f7f7f4" stroke-width="3" stroke-linecap="round"/><path d="M0 0L-24.700000 24" stroke="#f7f7f4" stroke-width="3" stroke-linecap="round" transform="rotate(-8)"/><path d="M0 6L0 -36" transform="rotate(126)" stroke="#ff4a12" stroke-width="1"/><circle r="2.6" fill="#ff4a12"/></svg></div>
  <div class="w c orangeb"><small>Pen width</small><big>0.62</big><small>mm</small></div>
  <div class="w d"><small>Now plotting</small><h3>Sine &amp; Saw</h3><p>Side B, take 4</p>${dots(34, 21)}<div class="row"><small>2:41</small><small>4:23</small></div></div>
  <div class="w e"><div class="row k">${['Rate', 'Depth', 'Mix'].map((t, i) => `<div>${knob([.3, .72, .5][i], 8, '#3a3a3c')}<small>${t}</small></div>`).join('')}</div></div>
  <div class="w f light"><small>X</small><b>745</b><small>Y</small><b>−34</b><small>∠</small><b>50°</b><small>W</small><b>500</b><small>H</small><b>348</b></div>
  <div class="w g light"><b>[S]</b><b>→</b><b>{x: 90}</b></div></div>`.replace('<small>∠</small>', '<small>R</small>')));

const para = 'A plotter does not print. It draws. An arm carries a pen across the sheet, one line after another, and the paper keeps every decision it makes. There is no going back over a letter to thicken it, so the shape has to be right the first time. That limit is what gives single-line lettering its calm.';
P.push(page('grey', 'Text sizes', `<div class="water">${[[42], [21], [13], [9]].map(([s], i) => `<em>${s} pt</em><p style="font-size:${s}pt;${i > 1 ? 'columns:2;column-gap:8mm' : ''}">${i ? para + (i > 1 ? ' ' + 'Figures such as 14/09/2023, £1,299.00 and 100% keep the same even colour as the words around them.' : '') : 'A plotter does not print. It draws.'}</p>`).join('')}<em>12 pt</em><p class="mono" style="font-size:12pt">${para}</p></div>`));

P.push(page('black', 'Kerning', `<div class="kern"><div><small>Off</small><p style="font-kerning:none">AVATAR<br>To Type,<br>Water LTD.</p></div><div><small>On</small><p class="or">AVATAR<br>To Type,<br>Water LTD.</p></div></div>
  <p class="note">Spacing is measured, not guessed: the white between each pair is compared with the rhythm of nn and HH, then closed up where it falls behind. The Mono has no kerning, so its columns stay true.</p>`));

const rows = [['Osc 1', '440.00', '+3.5', '1,024'], ['Osc 2', '111.10', '−0.2', '256'], ['Filter', '8,200.00', '+12.0', '64'], ['Output', '71.17', '−6.0', '2,048']];
P.push(page('white', 'Figures', `<div class="fig"><div class="num">0123<br>4567<br>89</div><div><table><tr><th></th><th>Hz</th><th>dB</th><th>Size</th></tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>
  <p><b>Tabular figures</b>Turn on tnum and figures share one width, so columns line up. They are proportional by default in the Sans.</p><p class="sym">£ € $ ¥ ¢ % ° + − × ÷ = ≠ ≤ ≥ ± # @ &amp; § ¶</p></div></div>`));

const sign = (f, t) => `<p class="${f}">${t}</p>`;
P.push(page('orange', 'Alternates and signs', `<div class="alt"><div><small>Ampersand, as standard</small><span>R&amp;D</span></div><div><small>Alternate, ss01</small><span class="s1">R&amp;D</span></div></div>
  <div class="sig">${sign('s2', 'Circled')}${sign('mono s3', 'Boxed 25')}${sign('', '→ ← ↑ ↓ ↗ ↘ ↙ ↖ ↔ ↕')}${sign('', '↩ ↪ ↵ ↳ ↰ ↱ ⌫ ○ ◉ □')}</div>
  <div class="cols"><div>Turn on ss01 for the alternate ampersand.</div><div>ss02 puts letters and figures in a circle.</div><div>ss03 puts them in a box. ss04 gives I and l clearer shapes. zero adds a slash to 0.</div></div>`));

const framed = new Set([...Object.values(CIRCLED), ...Object.values(BOXED), ...Object.values(ALT)]);
P.push(page('grey', 'Character set', `<div class="set">${CHARSET.filter(c => !'\ue001\ue002\ue003'.includes(c) && !framed.has(c)).map(c => `<i>${esc(c)}</i>`).join('')}</div>`));

const L = [['Deutsch', 'Größere Übung führt zu schönen Bögen'], ['Français', 'Un trait léger, posé là où il faut'], ['Polski', 'Źródło światła i cień żółtej łódki'], ['Čeština', 'Příliš žluťoučký kůň úpěl'], ['Íslenska', 'Þú ert það sem þú teiknar'], ['Türkçe', 'Işığın çizgisi kağıtta kalır'], ['Română', 'Știința liniei și a hârtiei'], ['Magyar', 'Őrült tűző fény, hűvös árnyék'], ['Svenska', 'Ett streck åt gången, från början'], ['Español', '¿Cuántas líneas dibuja el señor?']];
const missing = [...new Set(L.flatMap(l => [...l.join('')]).filter(c => c !== ' ' && !CHARSET.includes(c)))];
if (missing.length) throw Error('Not in the font: ' + missing.join(' '));
P.push(page('white', 'Languages', `<div class="lang">${L.map(([a, b], i) => `<em>${a}</em><p class="${i % 3 === 2 ? 'mono' : ''}" style="font-weight:${[400, 700, 300, 500][i % 4]}">${b}</p>`).join('')}</div>`));

P.push(page('orange last', 'Label', `<dl><dt>ID</dt><dd class="x">GF-600-2</dd><dt>Family</dt><dd>2 Sans, Mono</dd><dt>Weights</dt><dd>5 Thin to Bold</dd><dt>Characters</dt><dd>${N}</dd><dt>Material</dt><dd>1 line, 1 pen</dd><dt>Features</dt><dd>kern, tnum, zero, case, ss01–04</dd><dt>Formats</dt><dd>TTF, WOFF2</dd><dt></dt><dd class="sm">Drawn in code</dd><dt></dt><dd class="sm">First production <span>26/12/26</span></dd></dl>`));

const css = `${face}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}html{-webkit-print-color-adjust:exact}
body{font:400 10.5pt/1.42 GSans;color:#161617}b{font-weight:500}em,i{font-style:normal}
section{position:relative;width:297mm;height:210mm;overflow:hidden;break-after:page;padding:22mm 12mm 12mm}section:last-child{break-after:auto}
header{position:absolute;top:9mm;left:12mm;right:12mm;display:grid;grid-template-columns:1fr 1fr 1fr;font-size:8.5pt}header :nth-child(2){text-align:center}header :last-child{text-align:right}
.orange{background:#ff4a12}.grey{background:#e2e2de}.white{background:#f7f7f4}.black{background:#101011;color:#f7f7f4}
.mono,pre{font-family:GMono}
.cover h1{font-weight:500;font-size:181pt;line-height:.86;letter-spacing:-.025em;margin-left:-3mm;padding-top:5mm}
.device{position:absolute;left:12mm;right:12mm;bottom:-7mm;height:103mm;background:#e2e2de;border-radius:9mm;padding:7mm;display:grid;grid-template-columns:96mm 1fr;grid-template-rows:49mm 1fr;gap:6mm}
.screen{background:#101011;border-radius:4mm;padding:3mm 5mm;color:#ff4a12;font:400 8pt GMono}.screen svg{width:100%;height:37mm}.screen p{display:flex;justify-content:space-between}
.pts .h{stroke:#8b8b88;stroke-width:3;fill:none}.pts .n{fill:#101011;stroke:#f7f7f4;stroke-width:5}.pts .hd{fill:#8b8b88;stroke:none}
.pts.big .h{stroke:#161617;stroke-width:1.8}.pts.big .n{fill:#e2e2de;stroke:#161617;stroke-width:4}.pts.big .hd{fill:#161617}
.knobs{display:flex;justify-content:space-between;align-items:center;text-align:center;font-size:9pt;padding:0 4mm}.knob{display:block;margin:0 auto 2mm}
.keys{grid-column:1/3;display:grid;grid-template-columns:repeat(13,1fr);gap:1.8mm}.keys i{height:17mm;border-radius:2.6mm;background:#f7f7f4;padding:1.4mm 2.4mm;font-size:17pt;line-height:1.1;box-shadow:0 .5mm 0 #bdbdb8}.keys .dk{background:#161617;color:#f7f7f4;box-shadow:0 .5mm 0 #000}.keys .on{background:#ff4a12}
.styles div{display:grid;grid-template-columns:142mm 1fr 14mm;align-items:baseline;font-size:62pt;line-height:1.1;border-top:.25mm solid #161617;height:28mm;padding-top:2mm}.styles .m{font-family:GMono;font-size:54pt}.styles em{font:400 9pt GSans;text-align:right}
.foot2{display:grid;grid-template-columns:142mm 1fr;border-top:.25mm solid;padding-top:3mm}.foot2 b,.cols b,.fig p b{display:block}
.giant{font-weight:700;font-size:560pt;line-height:.75;letter-spacing:-.035em;color:#ff4a12;margin:22mm 0 0 -6mm;white-space:nowrap}
.prop{width:100%;display:block;margin-top:4mm}.g{stroke:#ff4a12;stroke-width:4;fill:none}.prop text{font:400 44px GMono;text-anchor:middle;fill:#161617}.prop .lab{text-anchor:end;font-size:38px;fill:#ff4a12}.dim{stroke:#161617;stroke-width:4;fill:none}
.cols{position:absolute;bottom:12mm;left:12mm;right:12mm;display:grid;grid-template-columns:repeat(3,1fr);gap:10mm;font-size:11.5pt}
.con{display:grid;grid-template-columns:128mm 1fr;gap:16mm;height:100%}.con svg{height:176mm;width:128mm}.con .g{stroke-width:2;stroke-dasharray:6 8;stroke:#161617}
h2{font-weight:500;font-size:34pt;line-height:1.02;letter-spacing:-.01em;margin-bottom:7mm}.con p{font-size:11.5pt;max-width:110mm}.con pre{font-size:13pt;line-height:1.5;margin:7mm 0;border-left:1.2mm solid #ff4a12;padding-left:5mm}
.dials{display:grid;grid-template-columns:repeat(5,1fr);text-align:center;font-size:11.5pt;padding-top:2mm}.dials span{display:block;font-size:255pt;line-height:.98;height:104mm}.dials b,.dials em{display:block}.dials em{font-family:GMono;font-size:9pt}
.shout{font-weight:500;font-size:104pt;line-height:1.04;letter-spacing:-.025em;margin:22mm 0 0 -2mm;white-space:nowrap}
.ui{display:grid;grid-template-columns:repeat(12,1fr);grid-template-rows:62mm 62mm 30mm;gap:4mm;margin-top:2mm}.w{background:#101011;color:#f7f7f4;border-radius:7mm;padding:7mm;display:flex;flex-direction:column;justify-content:space-between}
.w big{font:300 50pt/1 GMono;letter-spacing:-.03em}.w small{font-size:10pt;color:#a3a39f}.row{display:flex;justify-content:space-between;align-items:baseline}.a{grid-column:span 6}.b{grid-column:span 3;border-radius:50%;padding:2mm;aspect-ratio:1;height:62mm;justify-self:center}.c{grid-column:span 3}.orangeb{background:#ff4a12;color:#101011}.orangeb small{color:#101011}.d{grid-column:span 7}.e{grid-column:span 5;justify-content:center}.k{text-align:center}.w h3{font-weight:500;font-size:32pt;line-height:1}.w p{color:#a3a39f}
.dots{display:flex;gap:.7mm}.dots i{flex:1;aspect-ratio:1;border-radius:50%;background:#3a3a3c}.dots .on{background:#f7f7f4}.light{background:#e2e2de;color:#161617;flex-direction:row;align-items:center;font:500 17pt GMono}.light small{color:#77776f}.f{grid-column:span 8}.g.w{grid-column:span 4}
.water{display:grid;grid-template-columns:22mm 1fr;gap:6mm 0}.water em{font-size:8.5pt;padding-top:1mm}.water p{line-height:1.38}.water p:first-of-type{line-height:1.05;font-weight:500}
.kern{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin-top:10mm}.kern p{font-weight:500;font-size:64pt;line-height:1.1;white-space:nowrap}.kern .or{color:#ff4a12}.kern small{font-size:10pt;display:block;border-top:.25mm solid;padding:2mm 0 8mm}.note{position:absolute;bottom:12mm;left:12mm;width:132mm;font-size:11.5pt}
.fig{display:grid;grid-template-columns:150mm 1fr;gap:10mm}.num{font-weight:300;font-size:192pt;line-height:.87;margin-left:-2mm;letter-spacing:-.02em}table{border-collapse:collapse;width:100%;font-feature-settings:"tnum";font-size:14pt;margin-top:4mm}td,th{border-top:.25mm solid;padding:2.4mm 0;text-align:right;font-weight:400}tr>:first-child{text-align:left}th{font-size:9pt;border:0}.fig p{margin-top:8mm;font-size:11.5pt}.fig .sym{font-size:23pt;line-height:1.35}
.alt{display:grid;grid-template-columns:1fr 1fr;gap:8mm;font-size:120pt;line-height:1;font-weight:500}.alt small{display:block;font-size:10pt;font-weight:400;border-top:.25mm solid;padding:2mm 0 4mm;line-height:1.2}
.s1{font-feature-settings:"ss01"}.s2{font-feature-settings:"ss02"}.s3{font-feature-settings:"ss03"}.sig{display:grid;grid-template-columns:1fr 1fr;gap:6mm 8mm;margin-top:14mm;font-size:46pt;line-height:1.15;white-space:nowrap}
.set{display:grid;grid-template-columns:repeat(26,1fr);border-top:.15mm solid #9a9a95;border-left:.15mm solid #9a9a95;font-size:16.5pt;line-height:1}.set i{height:11.6mm;display:grid;place-items:center;border-right:.15mm solid #9a9a95;border-bottom:.15mm solid #9a9a95}
.lang{display:grid;grid-template-columns:30mm 1fr}.lang>*{border-top:.25mm solid;height:17.4mm;padding-top:2.4mm}.lang em{font-size:9pt;padding-top:6.6mm}.lang p{font-size:30pt;line-height:1.1;white-space:nowrap}.lang .mono{font-size:26pt}
.last dl{display:grid;grid-template-columns:86mm 1fr;gap:1.5mm 8mm;align-items:baseline;font-size:25pt;line-height:1.2;margin-top:26mm}.last dt{text-align:right;font-size:12pt;font-weight:500}.last .x{font:400 58pt/1.1 GMono;letter-spacing:.06em}.last .sm{font-size:14pt}.last .sm span{font:400 38pt/1 GMono;letter-spacing:.06em;margin-left:4mm;vertical-align:-1.4mm}`;
const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Gridfluid type specimen</title><style>${css}</style>${P.map((p, i) => `<section class="${p.cls}"><header><span>Gridfluid</span><span>${p.left}</span><span>${i + 1}/${P.length}</span></header>${p.body}</section>`).join('')}</html>`;
writeFileSync(join(here, 'specimen.html'), html);
const { chromium } = createRequire(import.meta.url)('playwright'); const b = await chromium.launch(), pg = await b.newPage();
await pg.goto('file://' + join(here, 'specimen.html')); await pg.evaluate(() => document.fonts.ready);
const over = await pg.evaluate(() => [...document.querySelectorAll('section')].flatMap((s, i) => { const r = s.getBoundingClientRect(); return [...s.querySelectorAll('p,td,h1,h2,h3,b,small,big,.shout,.num,.styles span')].filter(e => { const q = document.createRange(); q.selectNodeContents(e); const z = q.getBoundingClientRect(); return z.right > r.right - 10 || z.bottom > r.bottom; }).map(e => `page ${i + 1}: ${e.textContent.slice(0, 40)}`); }));
if (over.length) console.log('Runs off the page:\n' + over.join('\n'));
await pg.pdf({ path: join(here, 'Gridfluid-Specimen.pdf'), preferCSSPageSize: true, printBackground: true }); await b.close(); console.log(P.length, 'pages');
