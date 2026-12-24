import type { Landscape } from "../landscape";

export default {
  label: "White atoll",
  group: "Coasts",
  feel: "Nobody has found you yet",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.24 },
    { kind: "bowl", height: 0.36, width: 0.36 },
    { kind: "mound", x: -0.42, z: -0.2, height: 0.4, width: 0.86 },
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
  first: ["palm", "ornament-tent", "ornament-campfire", "ornament-shell", "coral", "wood-driftwood"],
  sample: [
    ["palm", -0.6, -0.48, 1.7],
    ["palm", -0.16, -0.76, 1.45],
    ["ornament-tent-leaf", -0.44, -0.26, 1.15, 0.4],
    ["ornament-campfire-burning", -0.5, 0.2, 0.8],
    ["ornament-boat-beached", 0.12, -0.08, 1.15, -0.5],
    ["ornament-shell-b", -0.4, 0.78, 1, 0.3],
    ["coral", 0.5, 0.2, 0.6],
    ["grass", -0.84, -0.12, 0.55],
  ],
} satisfies Landscape;
