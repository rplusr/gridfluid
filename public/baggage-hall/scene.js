// The baggage hall, in metres. x = right, y = up, -z = away from the photographer.
// Dimensions were solved from the reference photo: vanishing point, 0.6 m floor tiles, 24 mm lens.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ROOM = { left: -16.5, right: 17.5, far: 12.4, back: -9, ceiling: 4.3 };
const L = -2.8, R = 3.6, FAR = 10, NEAR = -1.5, INNER = 0.6; // front face of the main carousel
const PITCH = 10.7;                                          // spacing to the neighbouring carousels
export const GLOW_X = [-2.95, -.7, 1.56, 3.8]; // one light per quarter of the billboard
const LEDGE = 0.575, OUTER = 1.36;

export const VIEWS = [
  { id: 'photo', name: 'The photo', pos: [0, 1.7, 0], yaw: 0.54, pitch: -4.04, photo: true },
  { id: 'billboard', name: 'Billboard', pos: [0.4, 1.65, -6.2], at: [0.43, 2.0, -12.3], fov: 58 },
  { id: 'tree', name: 'By the tree', pos: [-1.5, 1.35, -7.3], at: [-4.6, 1.85, -11.3], fov: 58 },
  { id: 'belt', name: 'On the belt', pos: [4.35, 0.72, -3.2], at: [2.7, 1.15, -11.5], fov: 66 },
  { id: 'corner', name: 'Far corner', pos: [8.2, 3.7, -1.2], at: [-2.2, 0.7, -9.6], fov: 58 },
  { id: 'reverse', name: 'Looking back', pos: [-0.8, 2.1, -11.9], at: [0.6, 1.0, -2], fov: 68 },
  { id: 'cutaway', name: 'Cutaway', pos: [0.4, 11.5, 5.5], at: [0.4, 0, -6.6], fov: 50 },
];

/** Path along the front face, pushed outwards by d. */
function track(d, ox = 0) {
  const p = [], r = INNER + d, n = 14;
  p.push([L - d, NEAR]);
  for (let i = 0; i <= n; i++) { const a = Math.PI - i / n * Math.PI / 2; p.push([L + INNER + r * Math.cos(a), FAR - INNER + r * Math.sin(a)]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - i / n * Math.PI / 2; p.push([R - INNER + r * Math.cos(a), FAR - INNER + r * Math.sin(a)]); }
  p.push([R + d, NEAR]);
  return p.map(([x, z]) => new THREE.Vector3(x + ox, 0, -z));
}
function ribbon(d0, y0, d1, y1, ox) {
  const a = track(d0, ox), b = track(d1, ox), pos = [], uv = [], idx = [];
  let s = 0;
  a.forEach((p, i) => {
    if (i) s += p.distanceTo(a[i - 1]);
    pos.push(p.x, y0, p.z, b[i].x, y1, b[i].z); uv.push(s, 0, s, 1);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function canvas(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function rng(seed) { return () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1831565813 | 0) >>> 0) / 4294967296; }

export function buildHall({ billboard, screen, forExport = false }) {
  const root = new THREE.Group(), rand = rng(7);
  const W = ROOM.right - ROOM.left, CX = (ROOM.right + ROOM.left) / 2, D = ROOM.far - ROOM.back, CZ = -(ROOM.far + ROOM.back) / 2;
  const std = (name, o) => Object.assign(new THREE.MeshStandardMaterial(o), { name });
  const glow = (name, color, k = 1, map = null) => forExport
    ? std(name, { color: 0x000000, emissive: map ? 0xffffff : color, emissiveMap: map, emissiveIntensity: k })
    : Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), map, toneMapped: false }), { name });

  const brushed = canvas(512, 64, (c, w, h) => {
    for (let x = 0; x < w; x++) { const v = 172 + rand() * 40 + 18 * Math.sin(x * .05); c.fillStyle = `rgb(${v + 22},${v + 21},${v + 20})`; c.fillRect(x, 0, 1, h); }
  }, [0.5, 1]);
  const M = {
    steel: std('Steel', { map: brushed, metalness: 1, roughness: 0.3 }),
    rubber: std('Rubber', { color: 0x1b1a1e, roughness: 0.55 }),
    under: std('BeltBed', { color: 0x08080a, roughness: 0.9 }),
    black: std('Black', { color: 0x0b0b0d, roughness: 0.6 }),
    carpet: std('Ledge', { color: 0x1c191b, roughness: 1 }),
    gold: std('Gold', { color: 0xc99a3c, metalness: 1, roughness: 0.32 }),
    leaf: std('Needles', { color: 0x3c4b42, roughness: 0.8, side: THREE.DoubleSide }),
    pearl: std('Pearl', { color: 0xe9e4e2, roughness: 0.22 }),
    fairy: glow('FairyLights', 0xffdf9e, 2.2),
    lamp: glow('Downlight', 0xfff3df, 1.6),
    trim: std('LampTrim', { color: 0xc4c6c8, metalness: .8, roughness: .3 }),
    red: std('Red', { color: 0xc8102e, roughness: .5 }),
    amber: std('StopButton', { color: 0xd9861a, roughness: .4 }),
  };
  const add = (g, m, x = 0, y = 0, z = 0, parent = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);

  // ---- Shell. Every surface faces inwards only, so the cutaway view sees straight through it.
  const wallTex = canvas(8, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    [[0, '#fff3dc'], [.022, '#f7dfba'], [.06, '#cfc3b4'], [.15, '#a9a7a8'], [.34, '#93959b'], [.7, '#8d9098'], [1, '#6f7178']].forEach(s => g.addColorStop(...s));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const wall = forExport ? std('Wall', { color: 0xb9bbc0, roughness: .95 }) : Object.assign(new THREE.MeshBasicMaterial({ map: wallTex }), { name: 'Wall' });
  const H = ROOM.ceiling + (forExport ? .3 : 0);
  const face = (w, x, z, ry) => { const o = add(new THREE.PlaneGeometry(w, H), wall, x, H / 2, z); o.rotation.y = ry; };
  face(W, CX, -ROOM.far, 0); face(W, CX, -ROOM.back, Math.PI);
  face(D, ROOM.left, CZ, Math.PI / 2); face(D, ROOM.right, CZ, -Math.PI / 2);

  const perf = canvas(256, 256, (c, w) => {
    c.fillStyle = '#7d7b79'; c.fillRect(0, 0, w, w); c.fillStyle = '#4b4a49';
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.beginPath(); c.arc(i * 32 + 16, j * 32 + 16, 7.5, 0, 7); c.fill(); }
  }, [W / .3, (D - .22) / .3]);
  const ceil = add(new THREE.PlaneGeometry(W, D - .22), std('Ceiling', { map: perf, roughness: .95 }), CX, ROOM.ceiling, CZ + .11);
  ceil.rotation.x = Math.PI / 2;
  const cove = add(new THREE.PlaneGeometry(W, .2), glow('CoveLight', 0xffe2b4, 1.25), CX, ROOM.ceiling + .02, -ROOM.far + .1);
  cove.rotation.x = Math.PI / 2;
  const slot = glow('SlotDark', 0x070709, 1), disc = new THREE.CircleGeometry(.085, 28), ring = new THREE.RingGeometry(.085, .118, 28);
  for (let i = -2; i <= 2; i++) {
    const x = .73 + 5.5 * i;
    const s = add(new THREE.PlaneGeometry(.42, D - .22), slot, x, ROOM.ceiling - .004, CZ + .11); s.rotation.x = Math.PI / 2;
    for (let z = 1.2; z < ROOM.far; z += 1.9) { // air grilles inside each slot
      for (let k = -2; k <= 2; k++) { const g = add(new THREE.PlaneGeometry(.012, 1.35), M.trim, x + k * .035, ROOM.ceiling - .007, -z); g.rotation.x = Math.PI / 2; }
    }
    for (let z = 8.9; z > ROOM.back; z -= 3.6) for (const dx of [-.97, .97]) {
      add(disc, M.lamp, x + dx, ROOM.ceiling - .008, -z).rotation.x = Math.PI / 2;
      add(ring, M.trim, x + dx, ROOM.ceiling - .008, -z).rotation.x = Math.PI / 2;
    }
  }

  // ---- Floor. The viewer replaces this with its reflective shader.
  const tile = canvas(512, 512, (c, w) => {
    c.fillStyle = '#b9afa5'; c.fillRect(0, 0, w, w);
    for (let i = 0; i < 9000; i++) { const v = 150 + rand() * 70; c.fillStyle = `rgba(${v},${v - 6},${v - 12},.35)`; c.fillRect(rand() * w, rand() * w, 2, 2); }
    c.fillStyle = '#4a4541'; c.fillRect(0, 0, w, 4); c.fillRect(0, 0, 4, w);
  }, [W / .6, D / .6]);
  tile.offset.set(((ROOM.left - .364) / .6) % 1, 0);
  const floor = add(new THREE.PlaneGeometry(W, D), std('Floor', { map: tile, roughness: .16 }), CX, 0, CZ);
  floor.rotation.x = -Math.PI / 2; floor.name = 'Floor';

  // ---- Three carousels and the black ledge that ties them together.
  const slats = [], plate = new THREE.Shape();
  plate.moveTo(-.2, -.57); plate.quadraticCurveTo(-.06, 0, -.2, .57); plate.lineTo(.13, .57); plate.quadraticCurveTo(.27, 0, .13, -.57);
  const plateGeo = new THREE.ExtrudeGeometry(plate, { depth: .012, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2);
  const mid = track(.63), len = [0];
  mid.forEach((p, i) => { if (i) len.push(len[i - 1] + p.distanceTo(mid[i - 1])); });
  const total = len.at(-1), COUNT = Math.round(total / .25), dummy = new THREE.Object3D();
  const at = s => {
    let i = 1; while (i < len.length - 1 && len[i] < s) i++;
    const a = mid[i - 1], b = mid[i], t = (s - len[i - 1]) / (len[i] - len[i - 1]);
    const ang = q => { const u = mid[Math.max(0, q - 1)], v = mid[Math.min(mid.length - 1, q + 1)]; return Math.atan2(-(v.z - u.z), v.x - u.x); };
    const straight = len[i] - len[i - 1] > 1, a0 = straight ? Math.atan2(-(b.z - a.z), b.x - a.x) : ang(i - 1), a1 = straight ? a0 : ang(i);
    return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a0 + (a1 - a0) * t];
  };
  const setBelt = travel => {
    for (let i = 0; i < COUNT; i++) {
      const [x, z, a] = at(((i * total / COUNT + travel) % total + total) % total);
      dummy.position.set(x, .333, z); dummy.rotation.set(0, a, .035, 'YXZ'); dummy.updateMatrix();
      slats.forEach(m => m.setMatrixAt(i, dummy.matrix));
    }
    slats.forEach(m => { m.instanceMatrix.needsUpdate = true; });
  };
  const outline = new THREE.Shape([new THREE.Vector2(ROOM.left, NEAR)]);
  for (const ox of [-PITCH, 0, PITCH]) {
    add(ribbon(.05, 0, .05, .05, ox), M.black);
    add(ribbon(0, .045, 0, .365, ox), M.steel);
    add(ribbon(0, .365, .06, .365, ox), M.steel);
    add(ribbon(.06, .315, 1.2, .315, ox), M.under);
    add(ribbon(1.2, .315, 1.3, .57, ox), M.steel);
    add(ribbon(1.3, .57, OUTER, .582, ox), M.steel);
    const inst = new THREE.InstancedMesh(plateGeo, M.rubber, COUNT); inst.position.x = ox; inst.frustumCulled = false; root.add(inst); slats.push(inst);
    for (const x of [L - .68, R + .68]) { // hatch where the belt disappears
      box(1.5, .95, .7, M.black, x + ox, .475, -NEAR + .33);
      box(1.5, .03, .74, M.steel, x + ox, .965, -NEAR + .33);
    }
    track(OUTER - .01, ox).forEach(p => outline.lineTo(p.x, -p.z));
  }
  outline.lineTo(ROOM.right, NEAR); outline.lineTo(ROOM.right, ROOM.far); outline.lineTo(ROOM.left, ROOM.far);
  setBelt(0);
  add(new THREE.ExtrudeGeometry(outline, { depth: LEDGE, bevelEnabled: false }).rotateX(-Math.PI / 2), M.carpet);
  for (const x of [8.9, -7.2]) { // rubber-strip curtains in the wall
    box(1.5, .78, .12, M.black, x, LEDGE + .39, -ROOM.far + .06);
    for (let i = 0; i < 12; i++) box(.1, .66, .02, M.rubber, x - .65 + i * .118, LEDGE + .33, -ROOM.far + .14);
  }

  // ---- Safety signage.
  const label = (w, h, draw) => canvas(w, h, draw);
  const safe = std('SafetySign', { roughness: .6, map: label(2048, 96, (c, w, h) => {
    c.fillStyle = '#24272d'; c.fillRect(0, 0, w, h); c.fillStyle = '#f1f1ef'; c.font = '500 74px "Barlow","DIN Alternate",Arial,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Stay safe. Please stand clear of the carousel.', w / 2, h / 2 + 3, w * .82);
  }) });
  const stop = std('StopSign', { roughness: .5, map: label(256, 192, (c, w, h) => {
    c.fillStyle = '#c4162f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '600 42px "Barlow",Arial,sans-serif'; c.textAlign = 'center';
    c.fillText('EMERGENCY', w / 2, 84, w * .92); c.fillText('STOP', w / 2, 138);
  }) });
  const sign = (w, h, m, x, z, ry, y = .215) => { const o = add(new THREE.PlaneGeometry(w, h), m, x, y, z); o.rotation.y = ry; };
  const button = (x, z, axis) => {
    const g = add(new THREE.CylinderGeometry(.045, .045, .03, 24), M.amber, x, .19, z), r = add(new THREE.SphereGeometry(.03, 16, 12), M.red, x, .19, z);
    if (axis === 'z') { g.rotation.x = Math.PI / 2; r.position.z += .02; } else { g.rotation.z = Math.PI / 2; r.position.x += axis === 'l' ? .02 : -.02; }
  };
  sign(3.07, .145, safe, -.37, -FAR + .006, 0); sign(.24, .175, stop, 1.39, -FAR + .006, 0); button(1.61, -FAR + .012, 'z');
  sign(3.07, .145, safe, L + .006, -7.65, Math.PI / 2); sign(.28, .19, stop, L + .006, -5.46, Math.PI / 2); button(L + .012, -5.72, 'l');
  sign(3.07, .145, safe, R - .006, -7.55, -Math.PI / 2); sign(.28, .19, stop, R - .006, -5.32, -Math.PI / 2); button(R - .012, -5.06, 'r');

  // ---- Lit screens.
  box(9.12, 2.24, .12, M.black, .43, 2.085, -ROOM.far + .061);
  add(new THREE.PlaneGeometry(9.02, 2.14), glow('Billboard', 0xffffff, 1, billboard), .43, 2.085, -ROOM.far + .125);
  const tv = new THREE.Group(); tv.position.set(-6.13, 0, -9.63); tv.rotation.y = Math.PI / 2 - .12; root.add(tv);
  add(new THREE.BoxGeometry(2.3, 1.2, .1), M.black, 0, 1.27, -.056, tv);
  add(new THREE.PlaneGeometry(2.18, 1.09), glow('Screen', 0xffffff, 1, screen), 0, 1.27, 0, tv);
  add(new THREE.BoxGeometry(1.9, .7, .3), M.black, 0, .36 + LEDGE / 2, -.27, tv);

  // ---- Christmas tree.
  const tree = new THREE.Group(); tree.position.set(-4.68, LEDGE, -11.35); root.add(tree);
  add(new THREE.CylinderGeometry(.5, .5, .2, 48), M.gold, 0, .1, 0, tree);
  add(new THREE.ConeGeometry(.52, 2.3, 24), std('TreeCore', { color: 0x101a13, roughness: 1 }), 0, 1.38, 0, tree);
  const TH = 2.42, radius = t => .6 * (1 - t) ** .86 + .05;
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(.028, .09, 0, .2); leafShape.quadraticCurveTo(-.028, .09, 0, 0);
  const scatter = (n, geo, mat, fn) => {
    const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false;
    for (let i = 0; i < n; i++) { fn(i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (mat === M.leaf && !forExport) m.setColorAt(i, new THREE.Color().setHSL(.3 + rand() * .1, .1 + rand() * .15, .3 + rand() * .55)); }
    tree.add(m); return m;
  };
  const place = (push, bias = 1.5) => { const t = 1 - (1 - rand() ** bias) , a = rand() * 6.283, r = radius(t) * push; dummy.position.set(Math.cos(a) * r, .2 + t * TH, Math.sin(a) * r); return a; };
  scatter(4600, new THREE.ShapeGeometry(leafShape, 3), M.leaf, () => {
    const a = place(.62 + rand() * .36); dummy.rotation.set(rand() * 6, -a + (rand() - .5) * 1.3, -Math.PI / 2 - .55 + rand() * 1.5, 'YXZ'); dummy.scale.setScalar(.65 + rand() * .7);
  });
  dummy.rotation.set(0, 0, 0);
  const ball = new THREE.SphereGeometry(1, 14, 10);
  scatter(150, ball, M.pearl, () => { place(1); dummy.scale.setScalar(.022 + rand() * .024); });
  scatter(80, ball, M.gold, () => { place(1); dummy.scale.setScalar(.018 + rand() * .022); });
  scatter(420, new THREE.SphereGeometry(1, 6, 4), M.fairy, () => { place(1.03); dummy.scale.setScalar(.0075); });
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? .09 : .215, a = Math.PI / 2 + i * Math.PI / 5; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  add(new THREE.ExtrudeGeometry(star, { depth: .02, bevelSize: .015, bevelThickness: .035, bevelSegments: 1 }), M.gold, 0, 2.76, -.01, tree);

  // ---- Lights (Unreal builds its own rig, so these are for the viewer).
  const lights = { glows: [], spots: [] };
  if (!forExport) {
    lights.hemi = new THREE.HemisphereLight(0xeef1fa, 0xc3c4cc, 1.75); root.add(lights.hemi);
    for (const [x, z] of [[-3.83, 8.9], [.73, 8.4], [5.23, 8.9], [-3.83, 3], [5.23, 3]]) { const s = new THREE.SpotLight(0xfff4e6, 24, 9, .95, .9, 1.7); s.position.set(x, 4.25, -z); s.target.position.set(x, 0, -z); root.add(s, s.target); lights.spots.push(s); }
    for (const x of GLOW_X) { const g = new THREE.PointLight(0xffa040, 1, 6, 1.6); g.position.set(x, 2, -11.5); root.add(g); lights.glows.push(g); } // coloured by the artwork
    // The one light that casts shadows. Its position, strength and softness are set from the panel.
    const key = lights.key = new THREE.SpotLight(0xffffff, 1, 0, .8, .7, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1; key.shadow.camera.far = 30; key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.target.position.set(-.6, .6, -10); root.add(key, key.target);
    const open = /^(Wall|Ceiling|CoveLight|SlotDark|LampTrim|Downlight|Floor|FairyLights)$/;
    root.traverse(o => { if (o.isMesh && !open.test(o.material.name)) o.castShadow = o.receiveShadow = true; });
    // The floor and wall have their own shading, so shadows land on clear sheets just in front of them.
    const sheet = lights.sheet = new THREE.ShadowMaterial({ opacity: .4, depthWrite: false });
    const onFloor = add(new THREE.PlaneGeometry(W, D), sheet, CX, .003, CZ), onWall = add(new THREE.PlaneGeometry(W, ROOM.ceiling), sheet, CX, ROOM.ceiling / 2, -ROOM.far + .004);
    onFloor.rotation.x = -Math.PI / 2; onFloor.receiveShadow = onWall.receiveShadow = true;
    const warm = new THREE.PointLight(0xffd9a0, 5, 4, 1.6); warm.position.set(-4, 2.4, -10); root.add(warm);
  }
  return { root, floor, setBelt, total, lights };
}

/** One mesh per material with every transform baked in: clean, predictable assets for Unreal. */
export function flatten(root) {
  root.updateMatrixWorld(true);
  const bins = new Map(), m = new THREE.Matrix4(), out = new THREE.Group();
  const push = (mesh, matrix) => {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(matrix);
    const t = mesh.material.map; // bake texture tiling into the UVs so importers need no extensions
    if (t) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * t.repeat.x + t.offset.x, uv.getY(i) * t.repeat.y + t.offset.y); }
    if (!bins.has(mesh.material)) bins.set(mesh.material, []);
    bins.get(mesh.material).push(g);
  };
  root.traverse(o => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); push(o, m.clone().premultiply(o.matrixWorld)); }
    else push(o, o.matrixWorld);
  });
  for (const [mat, list] of bins) {
    if (mat.map) { mat.map.repeat.set(1, 1); mat.map.offset.set(0, 0); }
    const mesh = new THREE.Mesh(mergeGeometries(list), mat); mesh.name = 'SM_' + mat.name; out.add(mesh); }
  return out;
}
