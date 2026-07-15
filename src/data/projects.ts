export interface Project {
  id: string;
  title: string;
  year: string;
  medium: string;
  description: string;
  image: string;
}

/**
 * Placeholder content, structurally mirrored from rplusr/reconcileone's
 * cms/images.json (title/year/medium). Swap `image` for real assets and
 * `description` for real copy when available.
 */
export const projects: Project[] = [
  { id: "1", title: "Void I", year: "2024", medium: "Digital", description: "A digital study in negative space, 2024.", image: "/images/1.svg" },
  { id: "2", title: "Abyss II", year: "2024", medium: "Generative", description: "A generative piece exploring recursive depth, 2024.", image: "/images/2.svg" },
  { id: "3", title: "Singularity", year: "2023", medium: "Photography", description: "A photographic study of collapse and light, 2023.", image: "/images/3.svg" },
  { id: "4", title: "Event Horizon", year: "2024", medium: "Digital", description: "A digital composition on thresholds and edges, 2024.", image: "/images/4.svg" },
  { id: "5", title: "Dark Matter", year: "2023", medium: "Mixed Media", description: "A mixed-media piece on unseen structure, 2023.", image: "/images/5.svg" },
  { id: "6", title: "Nebula VI", year: "2024", medium: "Photography", description: "A photographic study of drifting form, 2024.", image: "/images/6.svg" },
  { id: "7", title: "Gravitational Collapse", year: "2022", medium: "Digital", description: "A digital work on density and inevitability, 2022.", image: "/images/7.svg" },
  { id: "8", title: "Lensing", year: "2024", medium: "Generative", description: "A generative piece bending light through geometry, 2024.", image: "/images/8.svg" },
  { id: "9", title: "Photon Ring", year: "2023", medium: "Digital", description: "A digital study circling a fixed point, 2023.", image: "/images/9.svg" },
  { id: "10", title: "Accretion", year: "2022", medium: "Mixed Media", description: "A mixed-media piece on gradual accumulation, 2022.", image: "/images/10.svg" },
];
