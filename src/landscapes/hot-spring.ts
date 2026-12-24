import type { Landscape } from "../landscape";

export default {
  label: "Hot spring",
  group: "Water",
  feel: "Soft, warm and drifting",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.13 },
    { kind: "mound", x: 0.05, z: 0.06, height: -0.36, width: 0.62 },
    { kind: "mound", x: -0.7, z: -0.66, height: 0.18, width: 0.36 },
    { kind: "rough", height: 0.01, size: 0.5 },
  ],
  backdrop: { top: "#7f9dad", bottom: "#dcd6cc" },
  sky: { horizon: { shape: "peaks", color: "#8b9ba6", height: 0.18, shows: 0.55, from: 0.4 } },
  light: { color: "#fff0da", strength: 2.4, from: [3.4, 4.6, 1.6] },
  fill: 0.75,
  mist: { color: "#ffffff", amount: 0.8, from: 0.42, to: 1.5 },
  ground: {
    sound: "grit",
    color: "#cfc3ab",
    crumbs: "#efe6d2",
    crumbsShow: 0.45,
    patches: [
      { color: "#e9c63f", amount: 1.2, size: 0.4, between: [0.33, 0.43] },
      { color: "#d97b26", amount: 1.2, size: 0.4, between: [0.425, 0.472] },
      { color: "#8f3f22", amount: 1.15, size: 0.4, between: [0.468, 0.5] },
    ],
    layers: [
      { to: 0.12, color: "#e9e2d2", streaks: "#cbb994" },
      { to: 0.2, color: "#c9a06a", wavy: 0.012 },
      { to: 0.28, color: "#f0eadc", streaks: "#d8c9ab" },
    ],
  },
  water: { warm: true, level: 0.42, shallow: "#6fd0b4", deep: "#0f7fb0", clear: 0.13 },
  sounds: ["stream"],
  seasons: "heights",
  first: ["pine", "dry-grass", "lichen", "moss", "rock-layered", "rock-pebbles"],
  sample: [
    ["pine", -0.7, -0.6, 1.35],
    ["pine", -0.36, -0.88, 0.85],
    ["rock-layered", 0.74, -0.52, 1.1],
    ["dry-grass", 0.9, 0, 0.75],
    ["dry-grass", -0.92, 0.12, 0.75],
    ["rock-pebbles", 0.56, 0.78, 0.7],
    ["lichen", -0.6, 0.72, 0.62],
  ],
} satisfies Landscape;
