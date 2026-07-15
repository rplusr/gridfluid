import { writeFileSync, mkdirSync } from "node:fs";

// Mirrors src/data/projects.ts (kept in sync manually; this script only
// needs id/title/year/medium to render placeholder art).
const projects = [
  { id: "1", title: "Void I", year: "2024", medium: "Digital" },
  { id: "2", title: "Abyss II", year: "2024", medium: "Generative" },
  { id: "3", title: "Singularity", year: "2023", medium: "Photography" },
  { id: "4", title: "Event Horizon", year: "2024", medium: "Digital" },
  { id: "5", title: "Dark Matter", year: "2023", medium: "Mixed Media" },
  { id: "6", title: "Nebula VI", year: "2024", medium: "Photography" },
  { id: "7", title: "Gravitational Collapse", year: "2022", medium: "Digital" },
  { id: "8", title: "Lensing", year: "2024", medium: "Generative" },
  { id: "9", title: "Photon Ring", year: "2023", medium: "Digital" },
  { id: "10", title: "Accretion", year: "2022", medium: "Mixed Media" },
];

mkdirSync(new URL("../public/images/", import.meta.url), { recursive: true });

const palettes = [
  ["#1b1035", "#4a1a5c"],
  ["#0d1b2a", "#1b4965"],
  ["#2b0a0a", "#5c1a1a"],
  ["#101820", "#3a3a3a"],
  ["#1a0a2e", "#3a0ca3"],
  ["#0b132b", "#1c2541"],
  ["#2d0000", "#7a0000"],
  ["#04151f", "#0c2d48"],
  ["#1c1c1c", "#4b0082"],
  ["#0a0a0a", "#242424"],
];

projects.forEach((p, i) => {
  const [c1, c2] = palettes[i % palettes.length];
  const w = 800;
  const h = 600;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="g" cx="50%" cy="45%" r="75%">
      <stop offset="0%" stop-color="${c2}"/>
      <stop offset="100%" stop-color="${c1}"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <circle cx="${w * 0.5}" cy="${h * 0.42}" r="70" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="2"/>
  <text x="50%" y="55%" text-anchor="middle" font-family="Georgia, serif" font-size="42" fill="rgba(255,255,255,0.92)">${p.title}</text>
  <text x="50%" y="63%" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="18" letter-spacing="2" fill="rgba(255,255,255,0.55)">${p.year} · ${p.medium.toUpperCase()}</text>
</svg>`;
  writeFileSync(new URL(`../public/images/${p.id}.svg`, import.meta.url), svg, "utf8");
});

console.log(`Generated ${projects.length} placeholder images.`);
