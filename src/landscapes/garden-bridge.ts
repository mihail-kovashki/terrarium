import type { Landscape } from "../landscape";

export default {
  label: "Little bridge",
  group: "Meadows and gardens",
  feel: "Composed and playful",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.1 },
    { kind: "ridge", x: 0, z: 0.1, angle: 70, height: -0.26, width: 0.26, winding: 0.1 },
    { kind: "mound", x: -0.6, z: -0.4, height: 0.12, width: 0.35 },
  ],
  backdrop: { top: "#bcd0d3", bottom: "#eee7d2" },
  sky: { horizon: { shape: "hills", color: "#a9b9ac", height: 0.13, shows: 0.55, from: 0.42 } },
  light: { color: "#fff5de", strength: 2.7, from: [2.4, 6, 2.6] },
  fill: 0.7,
  ground: {
    color: "#43352a",
    crumbs: "#6b5846",
    crumbsShow: 0.3,
    patches: [
      { color: "#8397a3", amount: 1, size: 0.5, between: [0, 0.39] },
      { color: "#64823a", amount: 0.95, size: 0.4, fuzzy: true, between: [0.42, 1] },
    ],
    pebbles: { size: 0.05, amount: 0.15, dark: "#5f7079", light: "#c3ced2" },
    layers: [
      { to: 0.15, color: "#7d8a90", stones: { size: 0.05, dark: "#6c7a81", light: "#b9c4c8" } },
      { to: 0.34, color: "#3a2d23", streaks: "#51402f", wavy: 0.02 },
    ],
  },
  water: { level: 0.36, shallow: "#9cc3c4", deep: "#4f8790", clear: 0.35 },
  first: ["maple", "moss", "box-ball", "bamboo", "rock-river", "ornament-bridge", "ornament-lantern"],
  sample: [
    ["ornament-bridge-stone", 0.02, 0.04, 1.6, 0.3],
    ["maple", -0.56, -0.4, 1.5],
    ["ornament-lantern-tall", 0.56, -0.36, 1.05, 0.4],
    ["bamboo", 0.3, -0.76, 1.3],
    ["rock-river", 0.36, 0.46, 0.8],
    ["rock-river", -0.36, 0.52, 0.65],
    ["moss", 0.72, 0.1, 0.9],
    ["moss", -0.68, 0.16, 0.95],
    ["box-ball", 0.76, -0.12, 0.7],
    ["fern", -0.16, -0.72, 0.9],
  ],
} satisfies Landscape;
