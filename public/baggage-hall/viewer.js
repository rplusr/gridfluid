import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { buildHall, GLOW_X, ROOM, VIEWS } from './scene.js';
import { createStudio } from './studio.js';

const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
const LENS = 1387 / 2000; // focal length over image width, 24 mm equivalent

const floorShader = {
  name: 'PolishedTiles',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uRoom: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) }, uX: { value: GLOW_X } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vW;
    void main(){ vUv4 = textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uRoom, uGlow[4]; uniform float uX[4]; varying vec4 vUv4; varying vec3 vW;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float line(float v,float w){ float f=fwidth(v); float d=abs(fract(v-.5)-.5); return (1.-smoothstep(w,w+f*1.2,d))*min(1.,w*2.5/f+.12); }
    void main(){
      vec2 t=vec2((vW.x-.364)/.6,(-vW.z-3.26)/.6), id=floor(t);
      float dist=distance(cameraPosition,vW);
      vec3 base=vec3(.42,.39,.365)*(.95+.1*h(id));
      base*=1.+(h(floor(vW.xz*260.))-.5)*.2*smoothstep(5.,1.,dist);
      float g=max(line(t.x,.0045),line(t.y,.0045));
      g=max(g,1.-smoothstep(.013,.013+fwidth(t.x),abs(t.x)));
      g=max(g,.8*(1.-smoothstep(.010,.010+fwidth(t.y),abs(t.y))));
      vec3 V=normalize(cameraPosition-vW);
      float fres=.055+.6*pow(1.-V.y,3.2);
      vec2 uv=vUv4.xy/vUv4.w, wob=(vec2(h(id),h(id+7.))-.5)*.006;
      vec3 r=vec3(0.); float n=0.;
      float j=h(gl_FragCoord.xy)-.5;
      for(int i=-4;i<=4;i++) for(int k=-1;k<=1;k++){ float w=exp(-float(i*i)*.12-float(k*k)*.4);
        r+=min(texture2D(tDiffuse,uv+wob+vec2((float(k)+j)*.0035,(float(i)+j)*.0085)).rgb,vec3(1.5))*w; n+=w; }
      r/=n;
      float pool=.74+.3*exp(-pow((-vW.z-7.)/5.,2.));
      vec3 lit=pool*uRoom;
      for(int i=0;i<4;i++){ vec3 d=vec3(uX[i],2.,-12.2)-vW; float q=dot(d,d); lit+=uGlow[i]*max(0.,-d.z)*d.y*2.2/(q*q)*9.; } // light thrown by the artwork
      vec3 c=base*lit*(1.-.58*g)+r*fres*(1.-.6*g);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const load = src => new Promise((ok, no) => new THREE.TextureLoader().load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; ok(t); }, undefined, no));

async function main() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('stage'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const [billboard, screen] = await Promise.all([load('./tex/billboard.jpg'), load('./tex/screen.jpg'), document.fonts?.load('500 74px Barlow').catch(() => {})]);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x111114);
  const hall = buildHall({ billboard, screen }); scene.add(hall.root);

  // Steel, gold and baubles reflect the hall itself.
  const cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), probe = new THREE.CubeCamera(.1, 60, cube);
  probe.position.set(.4, 1.1, -6.5); scene.add(probe); const pmrem = new THREE.PMREMGenerator(renderer);
  let env = null;
  const reflect = () => { probe.update(renderer, scene); const next = pmrem.fromCubemap(cube.texture); scene.environment = next.texture; env?.dispose(); env = next; };
  reflect(); scene.environmentIntensity = 1.15;

  const mirror = new Reflector(hall.floor.geometry, { shader: floorShader, textureWidth: 1024, textureHeight: 1024, multisample: 0, clipBias: .001 });
  mirror.position.copy(hall.floor.position); mirror.rotation.copy(hall.floor.rotation);
  hall.root.remove(hall.floor); scene.add(mirror);

  const cam = new THREE.PerspectiveCamera(56.8, 4 / 3, .05, 80), probeCam = new THREE.PerspectiveCamera();
  const deg = THREE.MathUtils.degToRad;
  const poses = VIEWS.map(v => {
    const pos = new THREE.Vector3(...v.pos);
    if (v.photo) return { pos, yaw: deg(v.yaw), pitch: deg(v.pitch), v };
    const d = new THREE.Vector3(...v.at).sub(pos).normalize();
    return { pos, yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), v };
  });
  const TAN43 = .5 / LENS * .75; // half-height of the 4:3 photo frame
  // "Cover" framing: a wide window crops top and bottom, a tall one crops the sides, exactly like object-fit.
  const fovFor = (v, aspect) => {
    const t = v.photo ? TAN43 : Math.tan(deg(v.fov) / 2);
    if (v.photo) return THREE.MathUtils.radToDeg(2 * Math.atan(aspect > 4 / 3 ? t * (4 / 3) / aspect : t));
    return THREE.MathUtils.radToDeg(2 * Math.atan(aspect < 1.2 ? Math.min(t * 1.2 / aspect, .95) : t));
  };
  const S = { pos: poses[0].pos.clone(), yaw: 0, pitch: 0, fov: 57 };
  let current = 0, moved = false, tween = null, dirty = true, running = false, travel = 0;
  const apply = (c = cam, s = S) => { c.position.copy(s.pos); c.rotation.set(s.pitch, s.yaw, 0, 'YXZ'); c.fov = s.fov; c.updateProjectionMatrix(); };

  // Live thumbnails, shot from each camera.
  const TW = 320, THh = 200; probeCam.aspect = TW / THh; probeCam.near = .05; probeCam.far = 80;
  $('views').innerHTML = VIEWS.map((v, i) => `<button id="v-${v.id}" data-i="${i}" aria-pressed="false"><img alt="" width="320" height="200"><span>${v.name}</span></button>`).join('');
  const shoot = () => { renderer.setPixelRatio(1); renderer.setSize(TW, THh, false); poses.forEach((p, i) => {
    apply(probeCam, { ...p, fov: fovFor(p.v, TW / THh) }); renderer.render(scene, probeCam);
    $('views').children[i].firstChild.src = renderer.domElement.toDataURL('image/jpeg', .82);
  }); };

  function mark() {
    [...$('views').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === current && !moved)));
    $('compare').disabled = !(current === 0 && !moved);
    if ($('compare').disabled) setCompare(false);
    $('reset').hidden = !moved;
  }
  function go(i, instant) {
    current = i; moved = false; const p = poses[i], fov = fovFor(p.v, cam.aspect);
    let dy = (p.yaw - S.yaw) % (2 * Math.PI); if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI;
    const from = { pos: S.pos.clone(), yaw: S.yaw, pitch: S.pitch, fov: S.fov };
    tween = { from, to: { pos: p.pos, yaw: S.yaw + dy, pitch: p.pitch, fov }, t: instant || still.matches ? 1 : 0, dur: Math.min(2.2, 1.1 + from.pos.distanceTo(p.pos) * .08) };
    dirty = true; mark();
    const b = $('views').children[i], strip = $('views');
    strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: instant || still.matches ? 'auto' : 'smooth' });
  }
  const free = () => { tween = null; dirty = true; if (!moved) { moved = true; mark(); } };
  const clamp = THREE.MathUtils.clamp;
  function walk(f, s, u = 0) {
    const d = new THREE.Vector3(s, 0, -f).applyEuler(new THREE.Euler(S.pitch, S.yaw, 0, 'YXZ')); d.y += u; S.pos.add(d);
    S.pos.set(clamp(S.pos.x, ROOM.left + .4, ROOM.right - .4), clamp(S.pos.y, .3, 14), clamp(S.pos.z, -ROOM.far + .35, -ROOM.back + 3)); free();
  }

  // Drag to look, wheel or pinch to move, WASD/arrows to walk.
  const el = $('stage'), touch = new Map(); let pinch = 0;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
  el.addEventListener('pointermove', e => {
    const p = touch.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; touch.set(e.pointerId, [e.clientX, e.clientY]);
    if (touch.size === 1) { if (!dx && !dy) return; const k = deg(S.fov) / el.clientHeight; S.yaw += dx * k; S.pitch = clamp(S.pitch + dy * k, -1.5, 1.5); free(); }
    else { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) walk((d - pinch) * .015, 0); pinch = d; }
  });
  for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, e => { touch.delete(e.pointerId); pinch = 0; });
  el.addEventListener('wheel', e => { e.preventDefault(); walk(clamp(-e.deltaY * .004, -.5, .5), 0); }, { passive: false });
  const keys = new Set();
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input:not(#wipe),select')) return;
    const n = +e.key; if (n >= 1 && n <= VIEWS.length) return go(n - 1);
    const k = e.key.toLowerCase(); if (/^(w|a|s|d|q|e|arrow.*)$/.test(k)) { keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

  $('views').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { history.replaceState(null, '', '#' + VIEWS[b.dataset.i].id); go(+b.dataset.i); } });
  $('reset').addEventListener('click', () => go(current));
  function setCompare(on) { $('photo').hidden = $('wipe').hidden = !on; $('compare').setAttribute('aria-pressed', String(on)); if (on) wipe(); }
  const wipe = () => { const v = $('wipe').value; $('photo').style.setProperty('--x', v + '%'); };
  $('compare').addEventListener('click', () => setCompare($('photo').hidden)); $('wipe').addEventListener('input', wipe);
  $('run').addEventListener('click', () => { running = !running; $('run').setAttribute('aria-pressed', String(running)); $('run').textContent = running ? 'Stop belt' : 'Run belt'; });

  function size() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); cam.aspect = w / h;
    S.fov = fovFor(poses[current].v, cam.aspect); if (tween) tween.to.fov = S.fov; dirty = true;
  }
  addEventListener('resize', size);
  let later = 0;
  await createStudio({ hall, floor: mirror.material.uniforms, billboard, screen,
    changed: () => {
      renderer.shadowMap.needsUpdate = true; dirty = true; clearTimeout(later);
      if (document.body.classList.contains('ready')) later = setTimeout(() => { reflect(); shoot(); size(); }, 350); // steel reflections and thumbnails catch up
    } });
  reflect(); shoot(); size();
  const fromHash = () => Math.max(0, VIEWS.findIndex(v => '#' + v.id === location.hash));
  addEventListener('hashchange', () => go(fromHash())); go(fromHash(), true);

  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (keys.size) {
      const v = 2.6 * dt, on = (...k) => k.some(x => keys.has(x)) ? v : 0;
      walk(on('w', 'arrowup') - on('s', 'arrowdown'), on('d', 'arrowright') - on('a', 'arrowleft'), on('e') - on('q'));
    }
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.dur); const t = tween.t, k = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, { from: a, to: b } = tween;
      S.pos.lerpVectors(a.pos, b.pos, k); for (const q of ['yaw', 'pitch', 'fov']) S[q] = a[q] + (b[q] - a[q]) * k;
      if (t === 1) tween = null; dirty = true;
    }
    if (running) { travel += dt * .45; hall.setBelt(travel); dirty = true; }
    if (dirty) { dirty = false; apply(); renderer.render(scene, cam); }
  });
  document.body.classList.add('ready');
}
main().catch(e => { $('status').textContent = 'The 3D view could not start: ' + e.message + '. Try a browser with WebGL 2 turned on.'; });
