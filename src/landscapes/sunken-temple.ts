import type { Landscape } from "../landscape";

export default {
  label: "Sunken temple",
  group: "Water",
  feel: "Lost and blue",
  terrain: [
    { kind: "level", height: -0.04 },
    { kind: "slope", towards: 120, height: 0.34 },
    { kind: "rough", height: 0.025, size: 0.5 },
  ],
  backdrop: { top: "#3f8fb0", bottom: "#0c2f4a" },
  light: { color: "#d8f6ff", strength: 3.4, from: [-1.6, 7, 1] },
  fill: 0.42,
  tint: { sky: "#7fc4da", ground: "#1d4a66", strength: 0.7 },
  specks: { color: "#d9f4fb", count: 36, size: 0.014, from: 0.4, to: 1.7, moves: 0.05, sways: 0.04 },
  wind: { strength: 1.8, pace: 0.5 },
  ground: {
    sound: "sand",
    color: "#a9a994",
    crumbs: "#d8d6c0",
    crumbsShow: 0.25,
    fine: 2.6,
    ripples: { size: 0.07, depth: 0.35, towards: 60 },
    layers: [
      { to: 0.16, color: "#6f7468", stones: { size: 0.13, dark: "#6b7066", light: "#aaae9c" } },
      { to: 0.24, color: "#8f917f", streaks: "#b9b8a3" },
    ],
  },
  water: { level: 1.78, shallow: "#6fb6c8", deep: "#0f4a68", clear: 1.9, ripples: 0.6 },
  sounds: ["underwater"],
  first: ["kelp", "water-grass", "sea-fan", "anemone", "ornament-arch", "ornament-wall"],
  sample: [
    ["ornament-arch", -0.1, -0.24, 1.25, 0.2],
    ["ornament-wall", 0.62, -0.3, 1.05, 1.1],
    ["kelp", -0.7, -0.4, 1],
    ["kelp", 0.36, -0.76, 1],
    ["sea-fan", -0.62, 0.16, 1],
    ["water-grass", 0.76, 0.12, 0.9],
    ["anemone", 0.2, 0.3, 0.9],
    ["anemone", -0.24, 0.52, 0.7],
    ["rock-limestone-round", -0.46, 0.36, 0.65],
  ],
} satisfies Landscape;
