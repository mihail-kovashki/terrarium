import type { Landscape } from "../landscape";

export default {
  label: "Lily pond",
  group: "Water",
  feel: "Drowsy and round",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.17 },
    { kind: "bowl", height: 0.3, width: 0.4 },
    { kind: "mound", x: -0.62, z: -0.5, height: 0.14, width: 0.4 },
  ],
  backdrop: { top: "#c3d8d8", bottom: "#e9ecd6" },
  sky: { horizon: { shape: "trees", color: "#9db49a", height: 0.14, shows: 0.55, from: 0.42 } },
  light: { color: "#fff3d2", strength: 2.6, from: [2.2, 6, 1.8] },
  fill: 0.7,
  tint: { sky: "#cfe3e6", ground: "#7f8d56", strength: 0.45 },
  ground: {
    color: "#4a3b2a",
    crumbs: "#7a6648",
    crumbsShow: 0.35,
    patches: [{ color: "#5d7437", amount: 0.98, size: 0.45, fuzzy: true, between: [0.425, 1] }],
    layers: [
      { to: 0.12, color: "#3a3024", stones: { size: 0.065, dark: "#5a5648", light: "#9c967f" } },
      { to: 0.2, color: "#54442f", streaks: "#786445" },
    ],
  },
  water: { level: 0.41, shallow: "#8aa07a", deep: "#2c4436", clear: 0.3 },
  sounds: ["birds"],
  first: ["water-lily", "lotus", "reed", "grass", "ornament-bridge", "rock-river"],
  sample: [
    ["water-lily", 0.1, 0.18, 1],
    ["water-lily", -0.3, 0.12, 1],
    ["ornament-bridge-planks", 0.34, -0.16, 1.9, -0.5],
    ["lotus", -0.12, -0.32, 1.1],
    ["reed", -0.62, -0.52, 1.35],
    ["reed", -0.34, -0.78, 1.15],
    ["reed", 0.72, -0.46, 1],
    ["water-lily", 0.42, 0.24, 0.8],
    ["rock-river", -0.76, 0.14, 0.7],
    ["grass", 0.3, 0.82, 0.65],
    ["moss", -0.5, 0.66, 0.65],
  ],
} satisfies Landscape;
