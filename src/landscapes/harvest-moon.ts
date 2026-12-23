import type { Landscape } from "../landscape";

export default {
  label: "Harvest moon",
  group: "Night",
  feel: "Full and round",
  vessel: "bowl",
  terrain: [
    { kind: "furrows", towards: 8, height: 0.075, apart: 0.24 },
    { kind: "slope", towards: 90, height: 0.14 },
  ],
  backdrop: { top: "#33304a", bottom: "#b4694a" },
  sky: {
    stars: 0.18,
    moon: { x: 0.3, y: 0.66, size: 0.13, color: "#f8b765", halo: 0.22 },
    horizon: { shape: "hills", color: "#2d2434", height: 0.12, shows: 0.9, from: 0.38 },
  },
  light: { color: "#ffb46b", strength: 2.7, from: [1.8, 3, -4.4] },
  fill: 0.42,
  tint: { sky: "#8a7fb0", ground: "#a4652f", strength: 0.9 },
  ground: {
    color: "#4f3a29",
    crumbs: "#8a6a44",
    crumbsShow: 0.4,
    litter: { colors: ["#c79a4e", "#dab86a", "#9a733a"], amount: 0.7, size: 0.07, narrow: 0.12 },
    layers: [{ to: 0.14, color: "#3a2b20", stones: { size: 0.06, dark: "#5b4f43", light: "#94836e" } }, { to: 0.32, color: "#523c2a", streaks: "#6e533a" }],
  },
  sounds: ["crickets"],
  first: ["wheat", "pumpkin", "dry-grass", "poppy", "apple", "ornament-cottage"],
  sample: [
    ["apple", -0.52, -0.46, 1.4],
    ["ornament-cottage-thatched", 0.08, -0.5, 1.35, 0.1],
    ["wheat", 0.5, -0.5, 1.15],
    ["wheat", 0.72, -0.24, 1.05],
    ["wheat", 0.82, 0.02, 0.9],
    ["pumpkin", -0.05, 0.3, 1.15],
    ["pumpkin", 0.6, 0.3, 0.85],
    ["pumpkin", -0.62, 0.28, 0.8],
  ],
} satisfies Landscape;
