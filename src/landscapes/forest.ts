import type { Landscape } from "../landscape";

export default {
  label: "Mossy forest",
  group: "Woods",
  feel: "Close, damp and lush",
  retired: true,
  terrain: [
    { kind: "mound", x: -0.25, z: -0.42, height: 0.25, width: 0.46 },
    { kind: "mound", x: 0.45, z: 0.3, height: 0.07, width: 0.35 },
  ],
  backdrop: "#cfd3c4",
  sky: { horizon: { shape: "trees", color: "#aab59c", height: 0.15, shows: 0.42, from: 0.42 } },
  light: { color: "#f3f0d2", strength: 2.1, from: [2.2, 6, 2.6] },
  fill: 0.6,
  ground: {
    color: "#43322a",
    crumbs: "#7c654b",
    crumbsShow: 0.34,
    layers: [{ to: 0.21, color: "#2b1f19", wavy: 0.03, stones: { size: 0.075, dark: "#4f5049", light: "#a09c8f" } }],
  },
  sounds: ["birds"],
  seasons: "woodland",
  first: ["moss", "fern", "vine", "rock-river", "wood-forest"],
  sample: [
    ["rock-river", -0.4, -0.35, 1.5, 0.4],
    ["rock-river", 0.62, -0.42, 0.9],
    ["wood-forest", 0.2, 0.02, 1.25, 0.35],
    ["fern", -0.74, 0, 1.15],
    ["fern", 0.2, -0.64, 1.35],
    ["fern", 0.8, 0.12, 0.75],
    ["moss", -0.42, 0.3, 1.15],
    ["moss", 0.42, 0.44, 1.1],
    ["moss", -0.2, -0.45, 1.1],
    ["moss", -0.08, 0.74, 0.85],
    ["vine", 0.1, 0.05, 1],
  ],
} satisfies Landscape;
