import type { Landscape } from "../landscape";

export default {
  label: "Pitcher bog",
  group: "Water",
  feel: "Quietly hungry",
  vessel: "bell",
  terrain: [
    { kind: "level", height: -0.08 },
    { kind: "mound", x: -0.35, z: -0.3, height: 0.16, width: 0.42 },
    { kind: "mound", x: 0.55, z: 0.1, height: 0.12, width: 0.28 },
    { kind: "rough", height: 0.035, size: 0.4 },
  ],
  backdrop: { top: "#c4cdb4", bottom: "#e6e0ae" },
  sky: { horizon: { shape: "trees", color: "#a5ad84", height: 0.1, shows: 0.5, from: 0.42 } },
  light: { color: "#fbf6cd", strength: 2.2, from: [2.4, 5.4, 2.4] },
  fill: 0.72,
  tint: { sky: "#d3dcb8", ground: "#6d5a34", strength: 0.4 },
  ground: {
    color: "#3b2a1f",
    crumbs: "#5e4632",
    gloss: 0.35,
    crumbsShow: 0.3,
    patches: [
      { color: "#93a83c", amount: 0.8, size: 0.32, fuzzy: true, between: [0.36, 1] },
      { color: "#a34e3a", amount: 0.32, size: 0.2, fuzzy: true, between: [0.4, 1] },
    ],
    layers: [
      { to: 0.12, color: "#1b130e" },
      { to: 0.3, color: "#33221a", streaks: "#4d3627", wavy: 0.03 },
    ],
  },
  water: { level: 0.36, shallow: "#6a5434", deep: "#20170f", clear: 0.1 },
  sounds: ["drips"],
  first: ["pitcher", "sundew", "flytrap", "moss", "reed", "wood-root"],
  sample: [
    ["wood-root", 0.36, -0.42, 1.2, 0.6],
    ["pitcher", -0.42, -0.36, 1.5],
    ["pitcher", -0.08, -0.5, 1.25],
    ["pitcher", 0.56, 0.06, 1.05],
    ["pitcher", -0.66, -0.02, 1],
    ["sundew", -0.24, 0, 0.95],
    ["sundew", 0.46, 0.34, 0.8],
    ["flytrap", -0.42, 0.24, 0.9],
    ["flytrap", 0.76, 0.26, 0.7],
    ["moss", -0.12, -0.24, 0.6],
    ["reed", 0.7, -0.36, 0.9],
  ],
} satisfies Landscape;
