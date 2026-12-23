import type { Landscape } from "../landscape";

export default {
  label: "Salt mirror",
  group: "Far places",
  feel: "Nothing but sky",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "mound", x: -0.35, z: -0.35, height: 0.12, width: 0.26 },
  ],
  backdrop: { top: "#8fa6d6", bottom: "#f3cfc6" },
  sky: { horizon: { shape: "hills", color: "#a58fb5", height: 0.06, shows: 0.7, from: 0.45 } },
  light: { color: "#ffe0d2", strength: 2.2, from: [4.4, 3.4, -1.6] },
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
  water: { level: 0.375, shallow: "#d3cbe0", deep: "#8f97c2", clear: 0.5 },
  first: ["cactus", "saguaro", "dry-grass", "rock-craggy", "rock-layered"],
  sample: [
    ["rock-craggy", -0.4, -0.4, 1.25, 0.7],
    ["rock-craggy", -0.12, -0.26, 0.7],
    ["saguaro", -0.62, -0.3, 1.15],
    ["cactus", -0.32, -0.1, 0.62],
    ["dry-grass", -0.62, -0.5, 0.62],
    ["rock-craggy", 0.55, 0.2, 0.6],
  ],
} satisfies Landscape;
