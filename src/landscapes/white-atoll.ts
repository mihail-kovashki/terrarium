import type { Landscape } from "../landscape";

export default {
  label: "White atoll",
  group: "Coasts",
  feel: "Bright and carefree",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.24 },
    { kind: "bowl", height: 0.36, width: 0.36 },
    { kind: "mound", x: -0.5, z: -0.42, height: 0.32, width: 0.46 },
    { kind: "mound", x: 0.5, z: 0.8, height: -0.3, width: 0.36 },
  ],
  backdrop: { top: "#4fa8dc", bottom: "#d3f0ee" },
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
  water: { level: 0.42, shallow: "#4fd8cf", deep: "#0c84b6", clear: 0.42, ripples: 0.6 },
  sounds: ["waves"],
  first: ["palm", "coral", "grass", "sea-fan", "wood-driftwood", "rock-pebbles"],
  sample: [
    ["palm", -0.5, -0.4, 1.7],
    ["palm", -0.22, -0.66, 1.45],
    ["palm", -0.78, -0.14, 1.1],
    ["grass", -0.4, -0.12, 0.62],
    ["wood-driftwood", -0.66, 0.4, 0.8, 1.1],
    ["coral", 0.24, 0, 0.75],
    ["coral", 0.42, -0.34, 0.65],
    ["brain-coral", -0.02, 0.28, 0.65],
  ],
} satisfies Landscape;
