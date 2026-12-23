import type { Landscape } from "../landscape";

export default {
  label: "Hot spring",
  group: "Water",
  feel: "Soft, warm and drifting",
  terrain: [
    { kind: "level", height: 0.12 },
    { kind: "table", x: 0.06, z: 0.02, height: -0.07, width: 0.86 },
    { kind: "table", x: 0.06, z: 0.02, height: -0.26, width: 0.62 },
    { kind: "mound", x: -0.72, z: -0.62, height: 0.16, width: 0.36 },
    { kind: "rough", height: 0.012, size: 0.5 },
  ],
  backdrop: { top: "#a9bcc6", bottom: "#e6ddd0" },
  sky: { horizon: { shape: "peaks", color: "#8b9ba6", height: 0.18, shows: 0.55, from: 0.4 } },
  light: { color: "#fff0da", strength: 2.4, from: [3.4, 4.6, 1.6] },
  fill: 0.75,
  mist: { color: "#f6f7f5", amount: 0.55, from: 0.46, to: 1.4 },
  ground: {
    sound: "grit",
    color: "#cfc3ab",
    crumbs: "#efe6d2",
    crumbsShow: 0.45,
    patches: [
      { color: "#7f8150", amount: 0.6, size: 0.3, fuzzy: true, between: [0.545, 1] },
      { color: "#b9742f", amount: 1, size: 0.3, between: [0.3, 0.46] },
      { color: "#d9a53f", amount: 1.1, size: 0.3, between: [0.445, 0.485] },
    ],
    layers: [
      { to: 0.12, color: "#e9e2d2", streaks: "#cbb994" },
      { to: 0.2, color: "#c9a06a", wavy: 0.012 },
      { to: 0.28, color: "#f0eadc", streaks: "#d8c9ab" },
    ],
  },
  water: { level: 0.45, shallow: "#a9e0dc", deep: "#2f97ad", clear: 0.2 },
  sounds: ["stream"],
  first: ["grass", "moss", "lichen", "dry-grass", "rock-layered", "rock-river"],
  sample: [
    ["rock-layered", -0.78, -0.42, 0.9],
    ["rock-layered", 0.72, -0.5, 1.05],
    ["rock-river", 0.82, 0.22, 0.65],
    ["dry-grass", -0.88, 0, 0.75],
    ["dry-grass", 0.3, 0.86, 0.65],
    ["grass", -0.5, 0.76, 0.65],
    ["lichen", 0.62, 0.66, 0.62],
    ["moss", -0.76, 0.42, 0.62],
  ],
} satisfies Landscape;
