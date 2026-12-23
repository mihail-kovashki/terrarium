import type { Landscape } from "../landscape";

export default {
  label: "After the monsoon",
  group: "Woods",
  feel: "Washed and steaming",
  terrain: [
    { kind: "level", height: -0.08 },
    { kind: "peak", x: -0.42, z: -0.42, height: 0.6, width: 0.6 },
    { kind: "peak", x: 0.42, z: -0.3, height: 0.42, width: 0.48 },
    { kind: "mound", x: 0.05, z: 0.55, height: 0.1, width: 0.4 },
  ],
  backdrop: { top: "#a9cbbf", bottom: "#f3ecc6" },
  sky: { horizon: { shape: "peaks", color: "#7fa58f", height: 0.28, shows: 0.55, from: 0.38 } },
  light: { color: "#fff1c4", strength: 3.2, from: [3.4, 4.8, 2] },
  fill: 0.7,
  tint: { sky: "#c6e6d3", ground: "#94713f", strength: 0.5 },
  mist: { color: "#f7f8ea", amount: 0.5, from: 0.3, to: 1 },
  ground: {
    color: "#7f4630",
    crumbs: "#a96a4a",
    crumbsShow: 0.35,
    gloss: 0.3,
    patches: [{ color: "#54782f", amount: 0.85, size: 0.4, fuzzy: true }],
    layers: [
      { to: 0.16, color: "#5a2f22", stones: { size: 0.07, dark: "#6b4a3a", light: "#b18f78" } },
      { to: 0.5, color: "#87492f", streaks: "#b4714c", wavy: 0.03 },
    ],
  },
  water: { level: 0.31, shallow: "#a7a270", deep: "#5d5f38", clear: 0.18 },
  sounds: ["drips", "birds"],
  first: ["bamboo", "monstera", "calathea", "vine", "moss", "tree-fern", "rock-river"],
  sample: [
    ["bamboo", -0.16, -0.6, 1.5],
    ["bamboo", 0.72, -0.42, 1.15],
    ["tree-fern", -0.62, -0.14, 1.25],
    ["monstera", 0.28, 0.02, 1.05],
    ["monstera", -0.72, 0.32, 0.8],
    ["calathea", 0.62, 0.26, 0.85],
    ["vine", -0.3, -0.18, 1],
    ["moss", 0.02, 0.52, 0.8],
    ["rock-river", -0.28, 0.42, 0.75],
  ],
} satisfies Landscape;
