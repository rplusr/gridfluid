// Artwork, light and shadow controls. Images are read locally and never leave the browser.
import * as THREE from 'three';

const $ = id => document.getElementById(id);
const SIZE = { billboard: [2048, 486], screen: [1024, 512] };
const SLIDERS = ['glow', 'room', 'warmth', 'shade', 'angle', 'height', 'soft'];

function sample(kind, w, h) { // placeholder artwork for trying out colours
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const [bg, a, b, ink] = { ocean: ['#0b3fb5', '#19c2e6', '#07246e', '#fff'], blossom: ['#e8186f', '#ff8fb8', '#8f0a48', '#fff'], paper: ['#f6f6f4', '#e2e4e6', '#fdd835', '#16161a'] }[kind];
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  [[.1, .75, .62, a], [.23, .12, .3, b], [.84, .3, .7, b], [.95, .95, .5, a]].forEach(([x, y, r, f]) => { g.fillStyle = f; g.beginPath(); g.arc(x * w, y * h, r * h, 0, 7); g.fill(); });
  g.fillStyle = ink; g.font = `500 ${h * .27}px Jost,Futura,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Your ad here', w / 2, h / 2, w * .5);
  return c;
}

export async function createStudio({ hall, floor, billboard, screen, changed }) {
  await document.fonts?.load('500 40px Jost').catch(() => {});
  const { lights } = hall, mats = {};
  hall.root.traverse(o => { if (o.material?.name === 'Billboard') mats.billboard = o.material; if (o.material?.name === 'Screen') mats.screen = o.material; if (o.material?.name === 'Wall') mats.wall = o.material; });
  hall.root.traverse(o => { if (o.material?.name === 'Ceiling') o.material.color.setScalar(1.7); });
  const original = { billboard: billboard.image, screen: screen.image };
  const art = {}, base = { hemi: lights.hemi.intensity, spot: lights.spots[0].intensity };
  let target = 'billboard', quarters = [];
  for (const k of Object.keys(SIZE)) {
    const c = document.createElement('canvas'); [c.width, c.height] = SIZE[k];
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; mats[k].map = t;
    art[k] = { c, t, src: original[k], fit: 'cover', pick: 'original' };
  }

  function paint(k) {
    const { c, t, src, fit } = art[k], g = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height;
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
    const tiny = document.createElement('canvas'); tiny.width = tiny.height = 1; const q = tiny.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, 1, 1);
    g.fillStyle = `rgb(${[...q.getImageData(0, 0, 1, 1).data].slice(0, 3)})`; g.fillRect(0, 0, w, h); // margins take the artwork's own colour
    g.imageSmoothingQuality = 'high';
    if (src === original[k]) g.drawImage(src, 0, 0, w, h);
    else { const s = Math[fit === 'cover' ? 'max' : 'min'](w / sw, h / sh); g.drawImage(src, (w - sw * s) / 2, (h - sh * s) / 2, sw * s, sh * s); }
    t.needsUpdate = true;
    if (k === 'billboard') quarters = [0, 1, 2, 3].map(i => { // average light leaving each quarter, in linear light
      const d = g.getImageData(i * w / 4, 0, w / 4, h).data, sum = [0, 0, 0]; let n = 0;
      for (let p = 0; p < d.length; p += 4 * 97) { for (let j = 0; j < 3; j++) sum[j] += (d[p + j] / 255) ** 2.2; n++; }
      return new THREE.Color(...sum.map(v => v / n));
    });
  }

  const val = id => +$(id).value;
  function relight() {
    const glow = val('glow') / 100, room = val('room') / 100, w = val('warmth') / 100;
    const tint = w < 0 ? new THREE.Color(1 + .24 * w, 1 + .07 * w, 1 - .1 * w) : new THREE.Color(1 + .1 * w, 1 - .05 * w, 1 - .34 * w);
    mats.billboard.color.setScalar(glow); mats.screen.color.setScalar(glow);
    lights.glows.forEach((l, i) => { l.color.copy(quarters[i]); l.intensity = 2.6 * glow; });
    floor.uGlow.value.forEach((c, i) => c.copy(quarters[i]).multiplyScalar(.12 * glow));
    lights.hemi.color.set(0xeef1fa).multiply(tint); lights.hemi.groundColor.set(0xc3c4cc).multiply(tint); lights.hemi.intensity = base.hemi * room;
    lights.spots.forEach(s => { s.intensity = base.spot * room; });
    floor.uRoom.value.copy(tint).multiplyScalar(room); mats.wall.color.copy(tint).multiplyScalar(room);
    const s = val('shade') / 100, a = THREE.MathUtils.degToRad(val('angle')), e = THREE.MathUtils.degToRad(val('height'));
    lights.key.position.set(-.6 + 12 * Math.sin(a) * Math.cos(e), .6 + 12 * Math.sin(e), -10 + 12 * Math.cos(a) * Math.cos(e));
    lights.key.color.copy(tint); lights.key.intensity = 2.2 * s * room; lights.sheet.opacity = .75 * s; lights.key.shadow.radius = .5 + val('soft') / 100 * 7;
    const text = { glow: v => v + '%', room: v => v + '%', warmth: v => v ? (v < 0 ? 'Cooler ' : 'Warmer ') + Math.abs(v) : 'Neutral', shade: v => v + '%', angle: v => v ? (v < 0 ? 'Left ' : 'Right ') + Math.abs(v) + '°' : 'Front', height: v => v + '°', soft: v => v + '%' };
    SLIDERS.forEach(id => { $(id).parentElement.querySelector('output').textContent = text[id](val(id)); });
    changed();
  }

  const note = t => { $('note').textContent = t; };
  function mark() {
    for (const b of $('target').children) b.setAttribute('aria-pressed', String(b.dataset.v === target));
    for (const b of $('fit').children) b.setAttribute('aria-pressed', String(b.dataset.v === art[target].fit));
    for (const b of $('swatches').children) b.style.outline = b.dataset.v === art[target].pick ? '3px solid #fff' : '';
    $('fit').hidden = art[target].pick !== 'own';
  }
  const hint = () => note(target === 'billboard' ? 'Best at about 4.2:1, such as 4096 × 972.' : 'Best at 2:1, such as 2048 × 1024.');
  const use = (src, pick, k = target) => { Object.assign(art[k], { src, pick }); paint(k); relight(); mark(); };
  async function open(file) {
    if (!file) return;
    const url = URL.createObjectURL(file), img = new Image(); img.src = url;
    try {
      await img.decode();
      const s = Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); // keep phones within memory
      c.width = Math.max(1, img.naturalWidth * s); c.height = Math.max(1, img.naturalHeight * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      use(c, 'own'); hint();
    } catch { note('That file could not be opened as an image. Try a JPG or PNG.'); } finally { URL.revokeObjectURL(url); }
  }

  function swatches() {
    $('swatches').innerHTML = [['original', 'Original'], ['ocean', 'Blue sample'], ['blossom', 'Pink sample'], ['paper', 'White sample']].map(([v, n]) => `<button data-v="${v}" aria-label="${n}" title="${n}"></button>`).join('');
    for (const b of $('swatches').children) {
      const c = document.createElement('canvas'); c.width = 200; c.height = 100; const src = b.dataset.v === 'original' ? original[target] : sample(b.dataset.v, 200, 100);
      const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height, k = Math.max(200 / sw, 100 / sh); c.getContext('2d').drawImage(src, (200 - sw * k) / 2, (100 - sh * k) / 2, sw * k, sh * k);
      b.style.backgroundImage = `url(${c.toDataURL('image/jpeg', .8)})`;
    }
  }
  const choose = (v, k = target) => use(v === 'original' ? original[k] : sample(v, ...SIZE[k]), v, k);
  $('edit').addEventListener('click', () => { const show = $('studio').hidden; $('studio').hidden = !show; $('edit').setAttribute('aria-expanded', String(show)); $('edit').setAttribute('aria-pressed', String(show)); });
  $('target').addEventListener('click', e => { if (e.target.dataset.v) { target = e.target.dataset.v; swatches(); mark(); hint(); } });
  $('fit').addEventListener('click', e => { if (e.target.dataset.v) { art[target].fit = e.target.dataset.v; paint(target); relight(); mark(); } });
  $('swatches').addEventListener('click', e => { if (e.target.dataset.v) choose(e.target.dataset.v); });
  $('file').addEventListener('change', e => { open(e.target.files[0]); e.target.value = ''; });
  SLIDERS.forEach(id => $(id).addEventListener('input', relight));
  $('restore').addEventListener('click', () => { SLIDERS.forEach(id => { $(id).value = $(id).defaultValue; }); for (const k in art) { art[k].fit = 'cover'; choose('original', k); } });
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); target = 'billboard'; swatches(); mark(); open(e.dataTransfer.files[0]); });

  // Settings survive a page update; a chosen image has to be picked again.
  const hot = window.claude?.hot;
  const restore = d => { SLIDERS.forEach(id => { if (d?.v?.[id] != null) $(id).value = d.v[id]; }); for (const k in art) if (['ocean', 'blossom', 'paper'].includes(d?.p?.[k])) choose(d.p[k], k); relight(); mark(); };
  for (const k in art) paint(k);
  swatches(); mark(); hint(); relight();
  hot?.snapshot?.(() => ({ v: Object.fromEntries(SLIDERS.map(id => [id, $(id).value])), p: Object.fromEntries(Object.keys(art).map(k => [k, art[k].pick])) }));
  if (hot?.ready) hot.ready(restore); else if (hot?.data) restore(hot.data);
}
