import type { Landscape } from "../landscape";

export default {
  label: "Baobab plain",
  group: "Dry places",
  feel: "Grand and slow",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0 },
    { kind: "mound", x: -0.1, z: -0.15, height: 0.13, width: 0.5 },
    { kind: "rough", height: 0.015, size: 0.7 },
  ],
  backdrop: { top: "#d98a55", bottom: "#f6c98a" },
  sky: {
    moon: { x: 0.44, y: 0.58, size: 0.075, color: "#ffe6ae", halo: 0.3 },
    horizon: { shape: "hills", color: "#b8643c", height: 0.05, shows: 0.65, from: 0.42 },
  },
  light: { color: "#ffbe78", strength: 3.5, from: [4.8, 2.8, 0.6] },
  fill: 0.5,
  tint: { sky: "#c9a89c", ground: "#a34f28", strength: 0.5 },
  ground: {
    sound: "grit",
    color: "#a3502f",
    crumbs: "#cc7a4c",
    crumbsShow: 0.3,
    fine: 2,
    patches: [{ color: "#b4653a", amount: 0.4, size: 0.5 }],
    layers: [
      { to: 0.18, color: "#dcc3a0", wavy: 0.03 },
      { to: 0.3, color: "#8c3e24", streaks: "#a9573a", wavy: 0.03 },
    ],
  },
  sounds: ["crickets"],
  seasons: "desert",
  first: ["baobab", "acacia", "dry-grass", "feather-grass", "rock-red", "wood-driftwood"],
  sample: [
    ["baobab", -0.08, -0.14, 1.7],
    ["acacia", 0.7, -0.42, 0.75],
    ["acacia", -0.74, -0.36, 0.7],
    ["rock-red", 0.5, 0.22, 0.8],
    ["dry-grass", -0.6, 0.02, 1],
    ["dry-grass", 0.24, -0.72, 1],
    ["dry-grass", 0.84, 0.04, 0.8],
    ["dry-grass", -0.42, 0.42, 0.85],
    ["dry-grass", 0.1, 0.5, 0.8],
    ["feather-grass", -0.3, -0.72, 1],
    ["dry-grass", -0.08, 0.76, 0.7],
  ],
} satisfies Landscape;
