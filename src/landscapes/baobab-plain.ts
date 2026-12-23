import type { Landscape } from "../landscape";

export default {
  label: "Baobab plain",
  group: "Dry places",
  feel: "Grand and slow",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "mound", x: 0.4, z: 0.3, height: -0.1, width: 0.32 },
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
  first: ["baobab", "acacia", "dry-grass", "feather-grass", "rock-layered", "wood-driftwood"],
  sample: [
    ["baobab", -0.2, -0.2, 1.9],
    ["acacia", 0.62, -0.5, 0.9],
    ["rock-layered", 0.4, 0.02, 0.65],
    ["rock-layered", -0.72, 0.3, 0.5],
    ["dry-grass", -0.74, -0.3, 0.95],
    ["dry-grass", 0.16, -0.76, 1],
    ["dry-grass", 0.8, 0.2, 0.75],
    ["dry-grass", -0.44, 0.4, 0.7],
    ["dry-grass", 0.1, 0.42, 0.65],
    ["dry-grass", 0.34, 0.66, 0.6],
    ["dry-grass", -0.3, -0.78, 0.95],
  ],
} satisfies Landscape;
