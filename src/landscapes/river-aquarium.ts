import type { Landscape } from "../landscape";

export default {
  label: "Planted river",
  group: "Water",
  feel: "Combed and flowing",
  terrain: [
    { kind: "slope", towards: 110, height: 0.42 },
    { kind: "ridge", x: 0.2, z: 0.2, angle: 68, height: -0.12, width: 0.24, winding: 0.1 },
  ],
  backdrop: { top: "#eef4f3", bottom: "#b9d3d3" },
  light: { color: "#ffffff", strength: 3.1, from: [0.3, 7, 0.6] },
  fill: 0.8,
  specks: { color: "#ffffff", count: 30, size: 0.012, from: 0.5, to: 1.7, moves: 0.1, sways: 0.02 },
  ground: {
    sound: "sand",
    color: "#46382c",
    crumbs: "#76604a",
    crumbsShow: 0.4,
    fine: 1.6,
    patches: [{ color: "#d8c9a4", amount: 1.1, size: 0.4, between: [0, 0.38] }],
    layers: [
      { to: 0.1, color: "#d2c29b" },
      { to: 0.3, color: "#3b2e25", stones: { size: 0.03, dark: "#33281f", light: "#5e4a39" } },
    ],
  },
  water: { level: 1.78, shallow: "#cfe9e4", deep: "#5fa39f", clear: 4, ripples: 0.45 },
  sounds: ["underwater"],
  first: ["water-grass", "moss", "baby-tears", "fern", "wood-root", "rock-river", "rock-craggy"],
  sample: [
    ["wood-root", -0.18, -0.1, 1.6, 0.4],
    ["rock-craggy", -0.52, -0.32, 1.15],
    ["rock-craggy", 0.32, -0.32, 0.85],
    ["water-grass", -0.3, -0.72, 1.5],
    ["water-grass", 0.18, -0.74, 1.4],
    ["water-grass", 0.62, -0.5, 1.2],
    ["water-grass", -0.74, -0.4, 1.2],
    ["fern", -0.74, 0.05, 0.75],
    ["moss", -0.42, 0.24, 0.8],
    ["baby-tears", 0.7, 0.06, 0.8],
    ["baby-tears", -0.52, 0.58, 0.7],
    ["rock-river", 0.42, 0.3, 0.6],
  ],
} satisfies Landscape;
