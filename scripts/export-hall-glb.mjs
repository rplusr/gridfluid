// Exports the hall to unreal/BaggageHall/SourceArt. Needs `npm run dev` running and Playwright available.
// usage: node scripts/export-hall-glb.mjs [dev server origin]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = process.argv[2] ?? 'http://localhost:5173', out = new URL('../unreal/BaggageHall/SourceArt/', import.meta.url);
const browser = await chromium.launch(), page = await browser.newPage();
const three = new URL('../node_modules/three/', import.meta.url).pathname;
await page.route('https://cdn.jsdelivr.net/npm/three@0.169.0/**', r => r.fulfill({ path: three + r.request().url().split('three@0.169.0/')[1], contentType: 'text/javascript' }));
await page.goto(origin + '/baggage-hall/index.html', { waitUntil: 'domcontentloaded' });
const { glb, views, names } = await page.evaluate(async () => {
  const THREE = await import('three'), { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const { buildHall, flatten, VIEWS } = await import(new URL('./scene.js', location.href).href);
  const load = async u => { const t = await new THREE.TextureLoader().loadAsync(u); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const hall = flatten(buildHall({ billboard: await load('./tex/billboard.jpg'), screen: await load('./tex/screen.jpg'), forExport: true }).root);
  const buf = new Uint8Array(await new GLTFExporter().parseAsync(hall, { binary: true }));
  let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
  return { glb: btoa(s), views: VIEWS, names: hall.children.map(m => m.name) };
});
writeFileSync(new URL('baggage-hall.glb', out), Buffer.from(glb, 'base64'));
writeFileSync(new URL('views.json', out), JSON.stringify(views, null, 2) + '\n');
console.log(names.length, 'meshes:', names.join(' '));
await browser.close();
