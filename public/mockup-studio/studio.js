import * as MB from './mediabunny.js';   // MPL-2.0, https://mediabunny.dev
// Relights a Blender render in the browser. Every light was path-traced as its own layer, so the
// final picture is just: sum of (layer x that light's current colour and brightness).
// The billboard is 8 x 2 separate lights, each taking the average colour of the artwork above it.
const $ = id => document.getElementById(id);
const DIR = './scene/', COLS = 8, ROWS = 2, TW = 320, TH = 240;
const ART = { board: [2048, 486], small: [1024, 512] }, ART_MAX = { board: [6144, 1458], small: [2048, 1024] };
const SIZES = { hd: [1920, 1440, 'HD'], uhd: [3840, 2880, '4K'], six: [6144, 4608, '6K'] }, MAX_SECONDS = 60;
const SLIDERS = ['glow', 'room', 'cove', 'day', 'warmth', 'shade', 'angle'];
const MOODS = { day: { glow: 100, room: 85, cove: 100, day: 100, warmth: 0, shade: 40, angle: -70 }, evening: { glow: 100, room: 38, cove: 130, day: 25, warmth: 40, shade: 65, angle: 80 }, night: { glow: 115, room: 5, cove: 35, day: 0, warmth: -15, shade: 25, angle: -90 } };

const VS = `#version 300 es
in vec2 p; out vec2 at; void main(){ at=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`;
const BAKE = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 at; out vec4 o; uniform sampler2DArray M,L; uniform vec3 gM[6]; uniform vec4 part; uniform bool fine;
vec3 dec(vec3 c){ return pow(c,vec3(2.2)); }
void main(){ // alpha = fine surface detail that the smaller artwork layers lack
  vec3 c=vec3(0.),l=c; for(int i=0;i<6;i++){ c+=dec(texture(M,vec3(at,i)).rgb)*gM[i]; if(fine) l+=dec(texture(L,vec3(part.xy+at*part.zw,i)).rgb)*gM[i]; }
  const vec3 y=vec3(.21,.72,.07); o=vec4(c,fine?clamp((dot(c,y)+.002)/(dot(l,y)+.002),.5,2.):1.);
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 at; out vec4 o;
uniform sampler2D B,tB,tS; uniform sampler2DArray A; uniform vec3 gA[17]; uniform vec4 part; uniform bool graded; uniform mat3 hB,hS; uniform float glow; uniform vec2 res; uniform bool hasS;
vec2 uv;
vec3 dec(vec3 c){ return pow(c,vec3(2.2)); }
vec2 warp(mat3 h){ vec3 q=h*vec3(uv,1.); return q.z>0.?q.xy/q.z:vec2(-9.); }
float inside(vec2 a){ vec2 f=max(fwidth(a),1e-5), e=smoothstep(-f*.5,f*.5,a)*smoothstep(-f*.5,f*.5,1.-a); return e.x*e.y; }
vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)),k=x<.08?x-6.25*x*x:.04; c-=k; float p=max(c.r,max(c.g,c.b)); if(p<.76)return c; float d=.24,n=1.-d*d/(p+d-.76); c*=n/p; float g=1.-1./(.15*(p-n)+1.); return mix(c,vec3(n),g); }
// The Paste grade: bright clean daylight, no grain, glow or haze. blender/grade.py is the same maths for stills: change both together.
const float EXPOSURE=1.42; // half a stop, before the highlight roll-off
vec3 grade(vec3 c){
  const vec3 Y=vec3(.2126,.7152,.0722);
  c=clamp(c,0.,1.); vec3 t=pow(c,vec3(.84)); c=mix(t,t*t*(3.-2.*t),.24);                           // brighter midtones, lifted shadows, black and white stay put
  float l=dot(c,Y), hi=max(c.r,max(c.g,c.b)), sat=hi>0.?(hi-min(c.r,min(c.g,c.b)))/hi:0.;
  c=mix(vec3(l),c,1.05+.24*(1.-sat)*smoothstep(.04,.2,sat));                                      // small saturation lift, more for muted colours, none for greys
  float r=max(0.,c.r-max(c.g,c.b)); r*=1.-.85*clamp((c.g-c.b)/max(c.r-c.b,1e-4),0.,1.);              // full on reds and pinks, little on wood and brass
  float b=max(0.,c.b-max(c.r,c.g));
  c+=r*vec3(.03,.10,-.07)+b*vec3(-.06,.20,.02);                                                    // reds to vermilion, skin to peach-gold, blues to cyan
  l=dot(c,Y); c*=mix(vec3(1.),vec3(1.004,.996,.968),smoothstep(.55,.95,l));                         // ivory whites
  return clamp(c,0.,1.);
}
void main(){
  uv=part.xy+at*part.zw; vec4 b=texture(B,vec2(at.x,1.-at.y)); vec3 c=vec3(0.);
  for(int i=0;i<17;i++) c+=dec(texture(A,vec3(uv,i)).rgb)*gA[i];
  c=c*b.a+b.rgb;
  vec2 a=warp(hB), s=warp(hS); float ma=inside(a), ms=hasS?inside(s):0.;
  vec3 ab=dec(textureGrad(tB,a,dFdx(a),dFdy(a)).rgb), as=dec(textureGrad(tS,s,dFdx(s),dFdy(s)).rgb);
  c=mix(c,ab*1.08*glow+c*.25,ma); c=mix(c,as*.95*glow+c*.25,ms);
  if(graded) c*=mix(EXPOSURE,1.,max(ma,ms));
  vec2 v=uv-.5; c*=1.-dot(v,v)*.16;                                                               // very slight edge falloff
  c=pow(neutral(c),vec3(1./2.2));
  if(graded) c=mix(grade(c),c,max(ma,ms));                                                        // artwork keeps its own colours
  float n=fract(sin(dot(floor(uv*res),vec2(12.9898,78.233)))*43758.5453)-.5; c+=n/255.;             // under one 8-bit step: stops banding, not visible as grain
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
  const stage = $('stage'), gl = stage.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) throw new Error('this browser has WebGL 2 turned off');
  await document.fonts?.load('800 40px Inter').catch(() => {});
  const meta = await (await fetch(DIR + 'scene.json')).json(), [W, H] = meta.size, [AW, AH] = meta.artSize;
  const make = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('this graphics card is too old for it');
  function program(fs, units) {
    const g = gl.createProgram(), loc = {}; gl.attachShader(g, make(gl.VERTEX_SHADER, VS)); gl.attachShader(g, make(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(g, 0, 'p'); gl.linkProgram(g); gl.useProgram(g);
    const u = n => loc[n] ??= gl.getUniformLocation(g, n); units.forEach((n, i) => gl.uniform1i(u(n), i)); return { g, u };
  }
  const baker = program(BAKE, ['M', 'L']), final = program(FS, ['B', 'A', 'tB', 'tS']), fbo = gl.createFramebuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  let lost = false; stage.addEventListener('webglcontextlost', () => { lost = true; fail(new Error('the graphics card ran out of memory. Reload the page and choose a smaller size')); });

  // Slice an atlas into the layers of an array texture.
  function layers(img, cols, sw, sh, n, w, h, mip) {
    const t = gl.createTexture(), c = canvas(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mip ? 4 : 1, gl.RGBA8, w, h, n);
    for (let i = 0; i < n; i++) { g.drawImage(img, i % cols * sw, Math.floor(i / cols) * sh, sw, sh, 0, 0, w, h); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); }
    if (mip) gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    for (const [k, v] of [['MIN_FILTER', mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + k], v);
    return t;
  }
  const bind = (unit, type, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type, t); };
  const views = meta.views.map(v => {
    const s = v.small, area = s.reduce((n, p, i) => { const q = s[(i + 1) % 4]; return n + p[0] * q[1] - q[0] * p[1]; }, 0);
    return { ...v, hB: homography(v.board), hS: homography(s), hasS: s.every(p => p[2] > 0) && area > 0 && s.some(p => p[0] > 0 && p[0] < 1) };
  });
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const art = {}; for (const k in ART) art[k] = { c: canvas(...ART[k]), few: canvas(160, 40), t: gl.createTexture(), src: null, pick: '', fit: 'cover', clip: null };
  let tiles = [], sideMean = [0, 0, 0], target = 'board', current = 0, live = null, queued = 0, size = 'uhd', busy = false, graded = true;
  const wide = x => x.videoWidth || x.width, high = x => x.videoHeight || x.height;

  // Put a picture or video frame on a screen, and measure the light it gives off.
  function paint(k, src = art[k].src, sharp = false) {
    const A = art[k], { c, few } = A, sw = wide(src), sh = high(src); if (!sw) return;
    const W1 = sharp ? Math.min(ART_MAX[k][0], gl.getParameter(gl.MAX_TEXTURE_SIZE), Math.max(ART[k][0], sw)) : ART[k][0], H1 = Math.round(W1 * ART[k][1] / ART[k][0]);
    if (c.width !== W1) { c.width = W1; c.height = H1; }
    const g = c.getContext('2d'), w = c.width, h = c.height;
    if (A.clip) g.fillStyle = '#000'; else { const q = few.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, 1, 1); g.fillStyle = `rgb(${[...q.getImageData(0, 0, 1, 1).data].slice(0, 3)})`; }
    g.fillRect(0, 0, w, h);
    const s = Math[A.fit === 'cover' ? 'max' : 'min'](w / sw, h / sh); g.imageSmoothingQuality = 'high'; g.drawImage(src, (w - sw * s) / 2, (h - sh * s) / 2, sw * s, sh * s);
    bind(6, gl.TEXTURE_2D, A.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const f = few.getContext('2d', { willReadFrequently: true }), fw = few.width, fh = few.height; f.imageSmoothingQuality = 'high'; f.drawImage(c, 0, 0, fw, fh);
    const average = (x, y, ww, hh) => { const d = f.getImageData(x, y, ww, hh).data, t = [0, 0, 0]; for (let p = 0; p < d.length; p += 4) for (let j = 0; j < 3; j++) t[j] += (d[p + j] / 255) ** 2.2; return t.map(v => v / (ww * hh)); };
    if (k === 'small') sideMean = average(0, 0, fw, fh);
    else { tiles = []; for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) tiles.push(average(i * fw / COLS, r * fh / ROWS, fw / COLS, fh / ROWS)); }
  }

  const val = id => +$(id).value;
  const PASS = [0, 0, 1, 1];
  function gains(v) {
    const warm = val('warmth') / 100, shade = val('shade') / 100, dir = val('angle') / 100;
    const tint = warm < 0 ? [1 + .28 * warm, 1 + .08 * warm, 1 - .1 * warm] : [1 + .1 * warm, 1 - .06 * warm, 1 - .42 * warm];
    const fill = 1 - .5 * shade, key = 2.1 * shade;
    return [val('room') / 100 * 1.15 * fill, val('cove') / 100, val('day') / 100 * 1.3 * fill, key * Math.max(0, -dir), key * (1 - Math.abs(dir)) * .8, key * Math.max(0, dir)].flatMap((x, i) => tint.map(t => x * t * v.mainScale[i]));
  }
  // Add the room lights together into one floating-point picture (or one part of it).
  function bake(v, M, low, part, w, h, into) {
    const t = into?.w === w && into.h === h ? into : { t: gl.createTexture(), w, h };
    if (t !== into) { if (into) gl.deleteTexture(into.t); bind(7, gl.TEXTURE_2D, t.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.LINEAR); for (const k of ['WRAP_S', 'WRAP_T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.CLAMP_TO_EDGE); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0);
    bind(0, gl.TEXTURE_2D, null); gl.useProgram(baker.g); bind(0, gl.TEXTURE_2D_ARRAY, M); bind(1, gl.TEXTURE_2D_ARRAY, low);
    gl.uniform3fv(baker.u('gM'), gains(v)); gl.uniform4fv(baker.u('part'), part); gl.uniform1i(baker.u('fine'), +(M !== low)); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return t;
  }
  function resize(w, h) { if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; } if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) throw new Error('size'); }
  function compose(v, A, base, part, w, h) {
    const { u } = final, glow = val('glow') / 100; gl.useProgram(final.g);
    gl.uniform3fv(u('gA'), [...tiles, sideMean].flatMap((c, i) => c.map(x => x * glow * v.artScale[i]))); gl.uniform4fv(u('part'), part); gl.uniform1i(u('graded'), +graded);
    gl.uniformMatrix3fv(u('hB'), false, v.hB); gl.uniformMatrix3fv(u('hS'), false, v.hS); gl.uniform1i(u('hasS'), +v.hasS);
    gl.uniform1f(u('glow'), glow); gl.uniform2f(u('res'), w, h);
    bind(0, gl.TEXTURE_2D, base.t); bind(1, gl.TEXTURE_2D_ARRAY, A); bind(2, gl.TEXTURE_2D, art.board.t); bind(3, gl.TEXTURE_2D, art.small.t);
    gl.viewport(Math.round(part[0] * w), Math.round((1 - part[1] - part[3]) * h), Math.round(part[2] * w), Math.round(part[3] * h)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function draw(v, set, w, h, keep) { resize(w, h); if (!keep || !set.base) set.base = bake(v, set.M, set.M, PASS, w, h, set.base); compose(v, set.A, set.base, PASS, w, h); }
  let relit = true, turn = 0;
  function render() {
    queued = 0; if (!live || busy || lost) return;
    // While a video plays, refresh one small view per frame to keep it smooth.
    const moving = Object.values(art).some(a => a.clip && !a.clip.paused);
    views.forEach((v, i) => { if (v.thumb && (!moving || relit || i === turn % 4)) { draw(v, v.thumb, TW, TH, !relit); $('views').children[i].firstChild.getContext('2d').drawImage(stage, 0, 0); } });
    turn++; draw(views[current], live, W, H, !relit); relit = false;
  }
  const update = (light = true) => { relit ||= light; queued ||= requestAnimationFrame(render); };
  const full = v => ({ M: layers(v.light, 3, W, H, 6, W, H), A: layers(v.artwork, 5, AW, AH, 17, AW, AH) });
  const drop = s => { gl.deleteTexture(s.M); gl.deleteTexture(s.A); if (s.base) gl.deleteTexture(s.base.t); };
  const fetchView = v => v.ready ??= Promise.all([image(DIR + v.id + '-light.webp'), image(DIR + v.id + '-art.webp')]).then(([l, a]) => { v.light = l; v.artwork = a; v.thumb = { M: layers(l, 3, W, H, 6, TW, TH), A: layers(a, 5, AW, AH, 17, TW, TH) }; update(); });
  async function show(i) {
    current = i; [...$('views').children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    await fetchView(views[i]); if (current !== i) return;
    const old = live; live = full(views[i]); if (old) drop(old); $('busy').hidden = true; update();
  }

  // ---- controls
  let store = null, blocked = false; const canFilm = 'VideoEncoder' in window && 'VideoDecoder' in window;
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
    $('fit').hidden = A.pick !== 'own'; $('play').hidden = !A.clip; $('play').textContent = A.clip?.paused ? 'Play video' : 'Pause video';
    for (const b of $('grade').children) b.setAttribute('aria-pressed', String((b.dataset.v === 'on') === graded));
    for (const b of $('size').children) b.setAttribute('aria-pressed', String(b.dataset.v === size));
    const film = Object.values(art).some(a => a.clip); $('film').hidden = !film || !canFilm || blocked; $('one').className = $('film').hidden ? 'go' : 'quiet';
    $('note').textContent = target === 'board' ? 'Image or video. Best at 4.2:1, such as 6144 × 1458 for 6K. Files stay in your browser.' : 'Image or video. Best at 2:1, such as 2048 × 1024. Files stay in your browser.';
  }
  function stop(k) { const c = art[k].clip; if (!c) return; c.pause(); URL.revokeObjectURL(c.src); c.removeAttribute('src'); c.load(); Object.assign(art[k], { clip: null, file: null }); }
  const use = (src, pick, k = target) => { stop(k); Object.assign(art[k], { src, pick }); paint(k); mark(); update(); };
  async function openVideo(f, k = target) {
    const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto', src: URL.createObjectURL(f) });
    try { await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 20000); }); if (!v.videoWidth) throw 0; }
    catch { URL.revokeObjectURL(v.src); $('note').textContent = 'This browser cannot play that video. Try an MP4 (H.264) or WebM.'; return; }
    stop(k); Object.assign(art[k], { src: v, clip: v, file: f, pick: 'own' }); paint(k); mark(); update();
    const next = () => { if (art[k].clip !== v) return; if (!busy) { paint(k); update(false); } v.requestVideoFrameCallback ? v.requestVideoFrameCallback(next) : requestAnimationFrame(next); };
    next(); v.onplay = v.onpause = mark; v.play().catch(() => {});
  }
  async function open(f) {
    if (!f || busy) return; if (f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name)) return openVideo(f); const url = URL.createObjectURL(f);
    try { const i = await image(url), s = Math.min(1, 8192 / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(Math.max(1, i.naturalWidth * s | 0), Math.max(1, i.naturalHeight * s | 0)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); use(c, 'own'); }
    catch { $('note').textContent = 'That file could not be opened as an image. Try a JPG, PNG, MP4 or WebM.'; } finally { URL.revokeObjectURL(url); }
  }
  const set = o => { SLIDERS.forEach(id => { if (o[id] != null) $(id).value = o[id]; }); readout(); };
  $('views').innerHTML = views.map((v, i) => `<button id="v-${v.id}" data-i="${i}"><canvas width="${TW}" height="${TH}"></canvas>${v.name}</button>`).join('');
  $('samples').innerHTML = [['lime', 'Lime sample'], ['sun', 'Orange sample'], ['sea', 'Blue sample']].map(([v, n]) => `<button data-v="${v}" aria-label="${n}" title="${n}"></button>`).join('');
  for (const b of $('samples').children) b.style.backgroundImage = `url(${sample(b.dataset.v, 300, 130).toDataURL()})`;
  $('views').onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i).catch(fail); };
  $('target').onclick = e => { if (e.target.dataset.v) { target = e.target.dataset.v; mark(); } };
  $('fit').onclick = e => { if (e.target.dataset.v) { art[target].fit = e.target.dataset.v; paint(target); mark(); update(); } };
  $('size').onclick = e => { if (e.target.dataset.v) { size = e.target.dataset.v; mark(); } };
  $('grade').onclick = e => { if (e.target.dataset.v) { graded = e.target.dataset.v === 'on'; relit = true; mark(); update(); } };
  $('play').onclick = () => { const c = art[target].clip; if (c) c.paused ? c.play().catch(() => {}) : c.pause(); };
  $('samples').onclick = e => { if (e.target.dataset.v) use(sample(e.target.dataset.v, ...ART[target]), e.target.dataset.v); };
  $('moods').onclick = e => { if (e.target.dataset.v) set(MOODS[e.target.dataset.v]); };
  $('file').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
  SLIDERS.forEach(id => $(id).addEventListener('input', readout)); $('reset').onclick = () => set(MOODS.day);
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); open(e.dataTransfer.files[0]); });

  // ---- saving: through Claude when viewed there, as a normal download anywhere else
  if (window.claude?.use) { blocked = true; $('one').hidden = $('all').hidden = true; window.claude.use('downloads').then(d => { store = d; blocked = !d; $('one').hidden = $('all').hidden = !d; mark(); }).catch(() => {}); }
  function deliver(filename, data) {
    if (store) return store.save({ filename, data });
    const l = document.createElement('a'); l.href = URL.createObjectURL(data); l.download = filename; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 60000);
  }
  const say = t => { $('saved').textContent = t; }, breathe = () => new Promise(r => setTimeout(r)), check = () => { if (cancelled) throw new Error('cancelled'); };
  let cancelled = false;

  // The large picture is stored in parts, so a graphics card only ever holds one part's lights at a time.
  const [NX, NY] = meta.hi?.tiles || [1, 1];
  async function parts(v, w, h, each) {
    const low = v === views[current] ? live : full(v);
    try {
      if (!meta.hi) { const b = bake(v, low.M, low.M, PASS, w, h); await each(b, PASS, low.A); return; }
      const [HW, HH] = meta.hi.size, tw = HW / NX, th = HH / NY;
      for (let n = 0; n < NX * NY; n++) {
        check(); const img = await image(`${DIR}6k/${v.id}-${n}.webp`), M = layers(img, 3, tw, th, 6, tw, th, w < HW), part = [n % NX / NX, Math.floor(n / NX) / NY, 1 / NX, 1 / NY];
        const b = bake(v, M, low.M, part, Math.round(w / NX), Math.round(h / NY)); gl.deleteTexture(M); await each(b, part, low.A, n); await breathe();
      }
    } finally { if (low !== live) drop(low); }
  }
  async function still(i, step = '') {
    const v = views[i], [w, h, label] = SIZES[size]; await fetchView(v); resize(w, h); for (const k in art) paint(k, art[k].src, true);
    await parts(v, w, h, async (b, part, A, n = 0) => { say(`Rendering ${v.name.toLowerCase()} at ${label}${step}: part ${n + 1} of ${NX * NY}`); compose(v, A, b, part, w, h); gl.deleteTexture(b.t); });
    if (lost) throw new Error('size');
    const data = await new Promise(r => stage.toBlob(r, 'image/png')); if (!data) throw new Error('size');
    await deliver(`baggage-hall-${v.id}-${label.toLowerCase()}.png`, data);
  }

  // Read each clip frame by frame, relight the hall for every frame, and encode the result.
  async function film() {
    const v = views[current], [w, h, label] = SIZES[size], open = [], base = []; let out;
    try {
      say('Reading your video'); let fps = 0, length = 0;
      for (const k in art) if (art[k].clip) {
        const input = new MB.Input({ source: new MB.BlobSource(art[k].file), formats: MB.ALL_FORMATS }), track = await input.getPrimaryVideoTrack(); if (!track || !await track.canDecode()) throw new Error('decode');
        const start = await track.getFirstTimestamp(), d = await track.computeDuration() - start, rate = (await track.computePacketStats(120)).averagePacketRate;
        open.push({ k, input, start, d, sink: new MB.CanvasSink(track, { poolSize: 2 }) }); fps = Math.max(fps, rate); length = Math.max(length, d);
      }
      fps = Math.min(60, Math.max(1, [24, 25, 30, 50, 60].find(x => Math.abs(x - fps) < .4) ? Math.round(fps) === 24 && fps < 23.99 ? 24000 / 1001 : Math.round(fps) === 30 && fps < 29.98 ? 30000 / 1001 : Math.round(fps) : fps));
      length = Math.min(length, MAX_SECONDS); const frames = Math.max(1, Math.round(length * fps)), bitrate = Math.min(120e6, Math.max(8e6, w * h * fps * .08)) | 0;
      const codecs = []; for (const c of ['avc', 'hevc', 'av1', 'vp9']) if (await MB.canEncodeVideo(c, { width: w, height: h, bitrate })) codecs.push(c);
      if (!codecs.length) throw new Error('encode');
      resize(w, h); await parts(v, w, h, async (b, part, A, n = 0) => { say(`Preparing ${label}: part ${n + 1} of ${NX * NY}`); base.push([b, part]); });
      const A = live.A, frame = async (n, seq) => { for (const [i, o] of open.entries()) { const f = seq ? (await seq[i].next()).value : null; if (f) paint(o.k, f.canvas, true); } for (const [b, part] of base) compose(v, A, b, part, w, h); if (lost) throw new Error('size'); };
      for (const k in art) if (!art[k].clip) paint(k, art[k].src, true);
      const reader = o => (async function* () { // loop the shorter clip until the longer one ends
        for (let n = 0; n < frames;) { const run = Math.min(frames - n, Math.max(1, Math.round(o.d * fps))); yield* o.sink.canvasesAtTimestamps(Array.from({ length: run }, (_, i) => o.start + Math.min(i / fps, o.d - 1e-3) + 1e-4)); n += run; }
      })();
      let used = null, error = null;
      for (const codec of codecs) {
        const seq = open.map(reader);
        try {
          out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
          const pic = new MB.CanvasSource(stage, { codec, bitrate, keyFrameInterval: 2 }); out.addVideoTrack(pic, { frameRate: fps });
          await out.start();
          const began = performance.now();
          for (let n = 0; n < frames; n++) {
            check(); await frame(n, seq); await pic.add(n / fps, 1 / fps);
            const left = Math.round((performance.now() - began) / (n + 1) * (frames - n - 1) / 1000); say(`Rendering ${label} video: ${Math.round((n + 1) / frames * 100)}%` + (n > 4 && left > 2 ? `, about ${left < 90 ? left + ' seconds' : Math.round(left / 60) + ' minutes'} left` : '')); await breathe();
          }
          await out.finalize(); used = codec; break;
        } catch (e) { await out?.cancel?.().catch(() => {}); if (cancelled || lost) throw e; error = e; } finally { for (const q of seq) q.return?.(); }
      }
      if (!used) throw error || new Error('encode');
      await deliver(`baggage-hall-${v.id}-${label.toLowerCase()}.mp4`, new Blob([out.target.buffer], { type: 'video/mp4' }));
      return `Saved ${label} video.` + ({ av1: ' It uses AV1, which some older players cannot open.', vp9: ' It uses VP9: open it in Chrome or VLC, because QuickTime cannot.' }[used] || '');
    } finally { for (const [b] of base) gl.deleteTexture(b.t); for (const o of open) o.input.dispose?.(); }
  }
  const PROBLEMS = { cancelled: 'Cancelled. Nothing was saved.', size: 'This device cannot draw a picture that large. Choose a smaller size.', decode: 'This browser can play that video but not read its frames. Try an MP4 (H.264) or WebM.', encode: 'This browser cannot make a video that large. Choose a smaller size, or use Chrome on a computer.' };
  async function run(job) {
    if (busy || lost) return; busy = true; cancelled = false; const playing = Object.values(art).filter(a => a.clip && !a.clip.paused).map(a => a.clip); playing.forEach(c => c.pause());
    document.body.classList.add('busy'); $('cancel').hidden = false; $('left').inert = true; document.querySelectorAll('aside section:not(#save)').forEach(e => { e.inert = true; }); for (const id of ['film', 'one', 'all', 'reset', 'size']) $(id).inert = true;
    try { say(await job()); } catch (e) { console.warn(e); say(PROBLEMS[e.message] || (e.code === 'declined' ? 'Not saved.' : 'That did not work. Try again, or choose a smaller size.')); }
    busy = false; document.body.classList.remove('busy'); $('cancel').hidden = true; document.querySelectorAll('[inert]').forEach(e => { e.inert = false; });
    if (!lost) { for (const k in art) paint(k); playing.forEach(c => c.play().catch(() => {})); update(); }
  }
  $('cancel').onclick = () => { cancelled = true; say('Stopping'); };
  $('one').onclick = () => run(async () => { await still(current); return `Saved at ${SIZES[size][0]} × ${SIZES[size][1]}.`; });
  $('all').onclick = () => run(async () => { for (let i = 0; i < views.length; i++) await still(i, `, picture ${i + 1} of ${views.length}`); return `Saved all four at ${SIZES[size][0]} × ${SIZES[size][1]}.`; });
  $('film').onclick = () => run(film);

  use(sample('lime', ...ART.board), 'lime', 'board'); use(sample('sea', ...ART.small), 'sea', 'small');
  const hot = window.claude?.hot, back = d => { if (d?.s) set(d.s); for (const k in art) if (['lime', 'sun', 'sea'].includes(d?.p?.[k])) use(sample(d.p[k], ...ART[k]), d.p[k], k); };
  hot?.snapshot?.(() => ({ s: Object.fromEntries(SLIDERS.map(id => [id, $(id).value])), p: { board: art.board.pick, small: art.small.pick } }));
  if (hot?.ready) hot.ready(back); else if (hot?.data) back(hot.data);
  readout(); await show(0); for (const v of views) await fetchView(v);
}
const fail = e => { $('busy').hidden = false; $('busy').textContent = 'The mockup could not start: ' + e.message + '.'; };
main().catch(fail);
