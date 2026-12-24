import type { Landscape } from "../landscape";

export default {
  label: "Red canyon",
  group: "Dry places",
  feel: "It took the river six million years",
  terrain: [
    { kind: "level", height: 0.42 },
    { kind: "slope", towards: 80, height: 0.08 },
    { kind: "ridge", x: 0.02, z: 0, angle: 80, height: -0.36, width: 0.27, winding: 0.16 },
    { kind: "ridge", x: 0.02, z: 0, angle: 80, height: -0.28, width: 0.18, winding: 0.16 },
  ],
  backdrop: { top: "#4f9fd0", bottom: "#f8dcb4" },
  sky: { horizon: { shape: "hills", color: "#d08a68", height: 0.13, shows: 0.6, from: 0.42 } },
  light: { color: "#ffe2b4", strength: 4, from: [3.6, 4.6, 2.4] },
  fill: 0.5,
  tint: { sky: "#b8dcf4", ground: "#d8805a", strength: 0.5 },
  ground: {
    sound: "grit",
    color: "#a4543c",
    crumbs: "#d08a62",
    crumbsShow: 0.35,
    fine: 1.8,
    patches: [{ color: "#6f8a44", amount: 0.8, size: 0.2, fuzzy: true, between: [0.34, 0.45] }],
    pebbles: { size: 0.06, amount: 0.1, dark: "#7d3a28", light: "#bd7350" },
    layers: [
      { to: 0.12, color: "#6b3040", wavy: 0.01 },
      { to: 0.24, color: "#a2492f", streaks: "#bb6440", wavy: 0.014 },
      { to: 0.32, color: "#e6bf92", wavy: 0.012 },
      { to: 0.46, color: "#8c3a2a", streaks: "#a95a3c", wavy: 0.014 },
      { to: 0.56, color: "#d4895a", wavy: 0.012 },
    ],
  },
  // Only its colour. It runs, so there is no still water that would have to mirror everything.
  water: { warm: true, level: 0, shallow: "#5ff0d8", deep: "#00a5a8", clear: 0.1 },
  brook: { path: [[0.02, -1.25], [0.06, -0.9], [0.1, -0.5], [0.02, 0], [-0.04, 0.5], [-0.02, 0.9], [0, 1.25]], width: 0.12 },
  sounds: ["stream"],
  art: {
    rise: 0.12,
    layers: [["terracotta-sand", 1.2], ["ochre-sand", 0.7], ["rose-sand", 0.5], ["terracotta-sand", 1], ["white-sand", 0.35], ["ochre-sand", 0.8], ["terracotta-sand", 0.9]],
  },
  seasons: "desert",
  first: ["saguaro", "cactus", "dry-grass", "agave", "rock-red", "rock-sandstone"],
  sample: [
    ["rock-sandstone-arch", 0.04, -0.12, 1.7, 0.05],
    ["rock-red-peak", 0.7, -0.5, 1, 0.4],
    ["saguaro", -0.74, -0.2, 1.3],
    ["cactus", 0.74, 0.2, 0.9],
    ["agave", -0.62, 0.36, 0.8],
    ["dry-grass", 0.5, 0.56, 0.6],
  ],
} satisfies Landscape;
