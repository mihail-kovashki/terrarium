import type { Landscape } from "../landscape";

export default {
  label: "White atoll",
  group: "Coasts",
  feel: "Bright and carefree",
  terrain: [
    { kind: "level", height: -0.2 },
    { kind: "bowl", height: 0.34, width: 0.5 },
    { kind: "mound", x: -0.5, z: -0.42, height: 0.2, width: 0.42 },
    { kind: "mound", x: 0.5, z: 0.75, height: -0.26, width: 0.34 },
  ],
  backdrop: { top: "#8fcbe4", bottom: "#e3f3ee" },
  sky: { horizon: { shape: "sea", color: "#4fa6bd", height: 0.02, shows: 0.8, from: 0.46 } },
  light: { color: "#fffaf0", strength: 3, from: [1.8, 6.5, 1.8] },
  fill: 0.8,
  tint: { sky: "#b8e2f2", ground: "#ece2c6", strength: 0.5 },
  ground: {
    sound: "sand",
    color: "#e3dac2",
    crumbs: "#ffffff",
    crumbsShow: 0.2,
    fine: 3,
    ripples: { size: 0.05, depth: 0.3, towards: 40 },
    layers: [
      { to: 0.1, color: "#cfc6ac", stones: { size: 0.05, dark: "#c9b9a4", light: "#f7f1e4" } },
      { to: 0.2, color: "#f0e9d6", streaks: "#e0cdb6" },
    ],
  },
  water: { level: 0.4, shallow: "#8fe0d6", deep: "#1f8fa8", clear: 0.45, ripples: 0.5 },
  sounds: ["waves"],
  first: ["palm", "coral", "grass", "sea-fan", "wood-driftwood", "rock-river"],
  sample: [
    ["palm", -0.52, -0.42, 1.55],
    ["palm", -0.2, -0.72, 1.15],
    ["palm", 0.72, -0.38, 0.95],
    ["grass", -0.72, -0.12, 0.65],
    ["grass", 0.42, -0.72, 0.62],
    ["wood-driftwood", -0.6, 0.42, 0.75, 1.1],
    ["coral", 0.12, 0.05, 0.62],
    ["brain-coral", -0.16, 0.22, 0.6],
  ],
} satisfies Landscape;
