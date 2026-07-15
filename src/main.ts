import { ImageSphere } from "./image-sphere/engine";
import { projects } from "./data/projects";

const host = document.getElementById("sphere-host");
if (!host) throw new Error("#sphere-host not found");

const sphere = new ImageSphere(
  host,
  projects.map((p) => p.image),
);
sphere.start();
