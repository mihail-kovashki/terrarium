import type { Landscape } from "../landscape";

export default {
  label: "Salt mirror",
  group: "Far places",
  feel: "Nothing but sky",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "mound", x: -0.35, z: -0.35, height: 0.12, width: 0.26 },
  ],
  backdrop: { top: "#5d74c0", bottom: "#ffc3a0" },
  sky: {
    moon: { x: 0.42, y: 0.5, size: 0.055, color: "#fff0c9", halo: 0.3 },
    horizon: { shape: "hills", color: "#8a6f9f", height: 0.07, shows: 0.75, from: 0.44 },
  },
  light: { color: "#ffcfa8", strength: 2.8, from: [3.6, 2.4, -3.2] },
  fill: 0.95,
  tint: { sky: "#b3b9ea", ground: "#f2cfc9", strength: 0.6 },
  ground: {
    sound: "grit",
    color: "#e6e2e4",
    crumbs: "#ffffff",
    crumbsShow: 0.5,
    fine: 2.6,
    gloss: 0.5,
    cracks: { size: 0.28, width: 0.012, color: "#fbf9fa" },
    layers: [
      { to: 0.12, color: "#d3ccd2", streaks: "#f4f1f3" },
      { to: 0.3, color: "#f1edef", streaks: "#dcd3da" },
    ],
  },
  water: { level: 0.4, shallow: "#b9a9d0", deep: "#7a7fc0", clear: 0.12, mirror: 0.72 },
  first: ["saguaro", "cactus", "dry-grass", "rock-limestone", "rock-pebbles", "rock-craggy"],
  sample: [
    ["rock-limestone-tall", -0.28, -0.3, 1.65, 0.5],
    ["rock-limestone-round", 0.08, -0.18, 0.75],
    ["saguaro", -0.78, -0.3, 1.35],
    ["saguaro", 0.26, -0.68, 0.95],
    ["cactus", -0.36, 0, 0.62],
    ["dry-grass", -0.02, -0.02, 0.62],
    ["rock-pebbles", 0.55, 0.3, 0.8],
  ],
} satisfies Landscape;
