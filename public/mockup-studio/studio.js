// Relights a Blender render in the browser. Every light was path-traced as its own layer, so the
// final picture is just: sum of (layer x that light's current colour and brightness).
// The billboard is 8 x 2 separate lights, each taking the average colour of the artwork above it.
const $ = id => document.getElementById(id);
const DIR = './scene/', COLS = 8, ROWS = 2, TW = 320, TH = 240;
const ART = { board: [2048, 486], small: [1024, 512] };
const SLIDERS = ['glow', 'room', 'cove', 'day', 'warmth', 'shade', 'angle'];
const MOODS = { day: { glow: 100, room: 85, cove: 100, day: 100, warmth: 0, shade: 40, angle: -70 }, evening: { glow: 100, room: 38, cove: 130, day: 25, warmth: 40, shade: 65, angle: 80 }, night: { glow: 115, room: 5, cove: 35, day: 0, warmth: -15, shade: 25, angle: -90 } };

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 uv; out vec4 o;
uniform sampler2DArray M,A; uniform sampler2D tB,tS; uniform vec3 gM[6],gA[17]; uniform mat3 hB,hS; uniform float glow,seed; uniform vec3 mean; uniform vec2 res; uniform bool hasS;
vec3 dec(vec3 c){ return pow(c,vec3(2.2)); }
vec2 warp(mat3 h){ vec3 q=h*vec3(uv,1.); return q.z>0.?q.xy/q.z:vec2(-9.); }
float inside(vec2 a){ vec2 f=max(fwidth(a),1e-5), e=smoothstep(-f*.5,f*.5,a)*smoothstep(-f*.5,f*.5,1.-a); return e.x*e.y; }
vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)),k=x<.08?x-6.25*x*x:.04; c-=k; float p=max(c.r,max(c.g,c.b)); if(p<.76)return c; float d=.24,n=1.-d*d/(p+d-.76); c*=n/p; float g=1.-1./(.15*(p-n)+1.); return mix(c,vec3(n),g); }
void main(){
  vec3 c=vec3(0.);
  for(int i=0;i<6;i++) c+=dec(texture(M,vec3(uv,i)).rgb)*gM[i];
  for(int i=0;i<17;i++) c+=dec(texture(A,vec3(uv,i)).rgb)*gA[i];
  vec2 a=warp(hB), s=warp(hS); float ma=inside(a), ms=hasS?inside(s):0.;
  vec3 ab=dec(textureGrad(tB,a,dFdx(a),dFdy(a)).rgb), as=dec(textureGrad(tS,s,dFdx(s),dFdy(s)).rgb);
  c=mix(c,ab*1.08*glow+c*.25,ma); c=mix(c,as*.95*glow+c*.25,ms);
  vec2 q=max(abs(a-.5)-.5,0.)*vec2(4.2,1.); c+=mean*glow*.045*exp(-length(q)*3.2)*(1.-ma);       // lens glow around the screen
  vec2 v=uv-.5; c*=1.-dot(v,v)*.34;                                                               // lens falloff
  c=pow(neutral(c),vec3(1./2.2));
  float n=fract(sin(dot(floor(uv*res),vec2(12.9898,78.233))+seed)*43758.5453)-.5; c+=n*.018*(1.-c.g*.6); // sensor grain
  o=vec4(c,1.);
}`;

// Projective map taking picture coordinates to artwork coordinates, from the four projected corners.
function homography(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, k = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / k, h = (dx1 * dy3 - dx3 * dy1) / k, [a, b, c, d, e, f] = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0];
  const m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  const cx = (x0 + x1 + x2 + x3) / 4, cy = (y0 + y1 + y2 + y3) / 4, s = Math.sign(m[6] * cx + m[7] * cy + m[8]) || 1;
  return new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]].map(v => v * s));
}
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('could not load ' + src)); i.src = src; });
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function sample(kind, w, h) {
  const c = canvas(w, h), g = c.getContext('2d'), U = h / 100, X = w / U;
  g.scale(U, U); g.textBaseline = 'alphabetic';
  const fit = (t, x, y, max, size, weight = 800) => { g.font = `${weight} ${size}px Inter,Helvetica,Arial,sans-serif`; const k = Math.min(1, max / g.measureText(t).width); g.font = `${weight} ${size * k}px Inter,Helvetica,Arial,sans-serif`; g.fillText(t, x, y); };
  if (kind === 'lime') { g.fillStyle = '#d4ff4f'; g.fillRect(0, 0, X, 100); g.fillStyle = '#141414'; g.textAlign = 'center'; fit('Your work, up here', X / 2, 66, X * .88, 50); }
  if (kind === 'sun') { g.fillStyle = '#ff5a1f'; g.fillRect(0, 0, X, 100); g.fillStyle = '#ffc53d'; g.beginPath(); g.arc(X * .76, 108, 78, 0, 7); g.fill(); g.fillStyle = '#ff8f6b'; g.beginPath(); g.arc(X * .76, 108, 48, 0, 7); g.fill(); g.fillStyle = '#fff4e2'; g.textAlign = 'left'; fit('Land somewhere', X * .05, 48, X * .5, 34); fit('warmer', X * .05, 82, X * .5, 34); }
  if (kind === 'sea') { const t = g.createLinearGradient(0, 0, X, 0); t.addColorStop(0, '#0a1f8f'); t.addColorStop(.55, '#1667ff'); t.addColorStop(1, '#19d3e6'); g.fillStyle = t; g.fillRect(0, 0, X, 100); g.strokeStyle = '#ffffff'; g.lineWidth = 1.4; for (let i = 0; i < 9; i++) { g.globalAlpha = .85 - i * .085; g.beginPath(); for (let x = 0; x <= X; x += 2) g.lineTo(x, 22 + i * 9 + Math.sin(x * .028 + i * .55) * (9 - i * .4)); g.stroke(); } g.globalAlpha = 1; }
  return c;
}

async function main() {
  const stage = $('stage'), gl = stage.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('this browser has WebGL 2 turned off');
  await document.fonts?.load('800 40px Inter').catch(() => {});
  const meta = await (await fetch(DIR + 'scene.json')).json(), [W, H] = meta.size, [AW, AH] = meta.artSize;
  const make = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const loc = {}, u = n => loc[n] ??= gl.getUniformLocation(prog, n);
  ['M', 'A', 'tB', 'tS'].forEach((n, i) => gl.uniform1i(u(n), i));

  // Slice an atlas into the layers of an array texture.
  function layers(img, cols, sw, sh, n, w, h) {
    const t = gl.createTexture(), c = canvas(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, n);
    for (let i = 0; i < n; i++) { g.drawImage(img, i % cols * sw, Math.floor(i / cols) * sh, sw, sh, 0, 0, w, h); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); }
    for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + k], v);
    return t;
  }
  const bind = (unit, type, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type, t); };
  const views = meta.views.map(v => {
    const s = v.small, area = s.reduce((n, p, i) => { const q = s[(i + 1) % 4]; return n + p[0] * q[1] - q[0] * p[1]; }, 0);
    return { ...v, hB: homography(v.board), hS: homography(s), hasS: s.every(p => p[2] > 0) && area > 0 && s.some(p => p[0] > 0 && p[0] < 1) };
  });
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const art = {}; for (const k in ART) art[k] = { c: canvas(...ART[k]), t: gl.createTexture(), src: null, pick: '', fit: 'cover' };
  let tiles = [], sideMean = [0, 0, 0], mean = [0, 0, 0], target = 'board', current = 0, live = null, queued = 0;

  function paint(k) {
    const A = art[k], { c, src } = A, g = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height, one = canvas(1, 1), q = one.getContext('2d');
    q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, 1, 1); g.fillStyle = `rgb(${[...q.getImageData(0, 0, 1, 1).data].slice(0, 3)})`; g.fillRect(0, 0, w, h);
    const s = Math[A.fit === 'cover' ? 'max' : 'min'](w / src.width, h / src.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, (w - src.width * s) / 2, (h - src.height * s) / 2, src.width * s, src.height * s);
    bind(6, gl.TEXTURE_2D, A.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const average = (x, y, ww, hh) => { const d = g.getImageData(x, y, ww, hh).data, t = [0, 0, 0]; let n = 0; for (let p = 0; p < d.length; p += 4 * 31, n++) for (let j = 0; j < 3; j++) t[j] += (d[p + j] / 255) ** 2.2; return t.map(v => v / n); };
    if (k === 'small') sideMean = average(0, 0, w, h);
    else { tiles = []; for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) tiles.push(average(i * w / COLS, r * h / ROWS, w / COLS, h / ROWS)); mean = [0, 1, 2].map(j => tiles.reduce((s, t) => s + t[j], 0) / tiles.length); }
  }

  const val = id => +$(id).value;
  function draw(v, set, w, h) {
    const glow = val('glow') / 100, warm = val('warmth') / 100, shade = val('shade') / 100, dir = val('angle') / 100;
    const tint = warm < 0 ? [1 + .28 * warm, 1 + .08 * warm, 1 - .1 * warm] : [1 + .1 * warm, 1 - .06 * warm, 1 - .42 * warm];
    const fill = 1 - .5 * shade, key = 2.1 * shade;
    const gain = [val('room') / 100 * 1.15 * fill, val('cove') / 100, val('day') / 100 * 1.3 * fill, key * Math.max(0, -dir), key * (1 - Math.abs(dir)) * .8, key * Math.max(0, dir)];
    gl.uniform3fv(u('gM'), gain.flatMap((x, i) => tint.map(t => x * t * v.mainScale[i])));
    gl.uniform3fv(u('gA'), [...tiles, sideMean].flatMap((c, i) => c.map(x => x * glow * v.artScale[i])));
    gl.uniformMatrix3fv(u('hB'), false, v.hB); gl.uniformMatrix3fv(u('hS'), false, v.hS); gl.uniform1i(u('hasS'), +v.hasS);
    gl.uniform1f(u('glow'), glow); gl.uniform1f(u('seed'), 1.7); gl.uniform3fv(u('mean'), mean); gl.uniform2f(u('res'), w, h);
    bind(0, gl.TEXTURE_2D_ARRAY, set.M); bind(1, gl.TEXTURE_2D_ARRAY, set.A); bind(2, gl.TEXTURE_2D, art.board.t); bind(3, gl.TEXTURE_2D, art.small.t);
    if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
    gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function render() {
    queued = 0; if (!live) return;
    views.forEach((v, i) => { if (v.thumb) { draw(v, v.thumb, TW, TH); $('views').children[i].firstChild.getContext('2d').drawImage(stage, 0, 0); } });
    draw(views[current], live, W, H);
  }
  const update = () => { queued ||= requestAnimationFrame(render); };
  const full = v => ({ M: layers(v.light, 3, W, H, 6, W, H), A: layers(v.artwork, 5, AW, AH, 17, AW, AH) });
  const drop = s => { gl.deleteTexture(s.M); gl.deleteTexture(s.A); };
  const fetchView = v => v.ready ??= Promise.all([image(DIR + v.id + '-light.webp'), image(DIR + v.id + '-art.webp')]).then(([l, a]) => { v.light = l; v.artwork = a; v.thumb = { M: layers(l, 3, W, H, 6, TW, TH), A: layers(a, 5, AW, AH, 17, TW, TH) }; update(); });
  async function show(i) {
    current = i; [...$('views').children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    await fetchView(views[i]); if (current !== i) return;
    const old = live; live = full(views[i]); if (old) drop(old); $('busy').hidden = true; update();
  }

  // ---- controls
  const words = { glow: v => v + '%', room: v => v + '%', cove: v => v + '%', day: v => v + '%', shade: v => v + '%', warmth: v => v ? (v < 0 ? 'Cooler ' : 'Warmer ') + Math.abs(v) : 'Neutral', angle: v => v < -15 ? 'Left' : v > 15 ? 'Right' : 'Front' };
  function readout() {
    SLIDERS.forEach(id => { $(id).parentElement.querySelector('output').textContent = words[id](val(id)); });
    for (const b of $('moods').children) b.setAttribute('aria-pressed', String(SLIDERS.every(id => MOODS[b.dataset.v][id] === val(id))));
    update();
  }
  function mark() {
    const A = art[target];
    for (const b of $('target').children) b.setAttribute('aria-pressed', String(b.dataset.v === target));
    for (const b of $('fit').children) b.setAttribute('aria-pressed', String(b.dataset.v === A.fit));
    for (const b of $('samples').children) b.setAttribute('aria-pressed', String(b.dataset.v === A.pick));
    $('fit').hidden = A.pick !== 'own';
    $('note').textContent = target === 'board' ? 'Best at 4.2:1, such as 4096 × 972. Images stay in your browser.' : 'Best at 2:1, such as 2048 × 1024. Images stay in your browser.';
  }
  const use = (src, pick, k = target) => { Object.assign(art[k], { src, pick }); paint(k); mark(); update(); };
  async function open(f) {
    if (!f) return; const url = URL.createObjectURL(f);
    try { const i = await image(url), s = Math.min(1, 4096 / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(Math.max(1, i.naturalWidth * s | 0), Math.max(1, i.naturalHeight * s | 0)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); use(c, 'own'); }
    catch { $('note').textContent = 'That file could not be opened as an image. Try a JPG or PNG.'; } finally { URL.revokeObjectURL(url); }
  }
  const set = o => { SLIDERS.forEach(id => { if (o[id] != null) $(id).value = o[id]; }); readout(); };
  $('views').innerHTML = views.map((v, i) => `<button id="v-${v.id}" data-i="${i}"><canvas width="${TW}" height="${TH}"></canvas>${v.name}</button>`).join('');
  $('samples').innerHTML = [['lime', 'Lime sample'], ['sun', 'Orange sample'], ['sea', 'Blue sample']].map(([v, n]) => `<button data-v="${v}" aria-label="${n}" title="${n}"></button>`).join('');
  for (const b of $('samples').children) b.style.backgroundImage = `url(${sample(b.dataset.v, 300, 130).toDataURL()})`;
  $('views').onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i).catch(fail); };
  $('target').onclick = e => { if (e.target.dataset.v) { target = e.target.dataset.v; mark(); } };
  $('fit').onclick = e => { if (e.target.dataset.v) { art[target].fit = e.target.dataset.v; paint(target); mark(); update(); } };
  $('samples').onclick = e => { if (e.target.dataset.v) use(sample(e.target.dataset.v, ...ART[target]), e.target.dataset.v); };
  $('moods').onclick = e => { if (e.target.dataset.v) set(MOODS[e.target.dataset.v]); };
  $('file').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
  SLIDERS.forEach(id => $(id).addEventListener('input', readout)); $('reset').onclick = () => set(MOODS.day);
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); open(e.dataTransfer.files[0]); });

  // ---- saving: through Claude when viewed there, as a normal download anywhere else
  let store = null; if (window.claude?.use) { $('one').hidden = $('all').hidden = true; window.claude.use('downloads').then(d => { store = d; $('one').hidden = $('all').hidden = !d; }).catch(() => {}); }
  async function save(i) {
    const v = views[i]; await fetchView(v); const s = i === current ? live : full(v); draw(v, s, W, H);
    const data = await new Promise(r => stage.toBlob(r, 'image/png')); if (s !== live) drop(s); update();
    const filename = `baggage-hall-${v.id}.png`;
    if (store) return store.save({ filename, data });
    const l = document.createElement('a'); l.href = URL.createObjectURL(data); l.download = filename; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000);
  }
  const run = async list => { try { for (const i of list) await save(i); $('saved').textContent = list.length > 1 ? 'Saved all four angles.' : 'Saved.'; } catch { $('saved').textContent = 'Not saved. Try again when you are ready.'; } };
  $('one').onclick = () => run([current]); $('all').onclick = () => run(views.map((_, i) => i));

  use(sample('lime', ...ART.board), 'lime', 'board'); use(sample('sea', ...ART.small), 'sea', 'small');
  const hot = window.claude?.hot, back = d => { if (d?.s) set(d.s); for (const k in art) if (['lime', 'sun', 'sea'].includes(d?.p?.[k])) use(sample(d.p[k], ...ART[k]), d.p[k], k); };
  hot?.snapshot?.(() => ({ s: Object.fromEntries(SLIDERS.map(id => [id, $(id).value])), p: { board: art.board.pick, small: art.small.pick } }));
  if (hot?.ready) hot.ready(back); else if (hot?.data) back(hot.data);
  readout(); await show(0); for (const v of views) await fetchView(v);
}
const fail = e => { $('busy').hidden = false; $('busy').textContent = 'The mockup could not start: ' + e.message + '.'; };
main().catch(fail);
