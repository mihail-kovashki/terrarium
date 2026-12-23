import type { Landscape } from "../landscape";

export default {
  label: "Snowy pines",
  group: "Winter",
  feel: "Hushed and bright",
  vessel: "bell",
  terrain: [
    { kind: "mound", x: -0.45, z: -0.38, height: 0.26, width: 0.5 },
    { kind: "mound", x: 0.58, z: 0.1, height: 0.17, width: 0.42 },
    { kind: "rough", height: 0.02, size: 0.7 },
  ],
  backdrop: { top: "#b9c9dc", bottom: "#e9ecf0" },
  sky: { horizon: { shape: "trees", color: "#8da2bd", height: 0.13, shows: 0.7, from: 0.42 } },
  light: { color: "#fff1dc", strength: 2.5, from: [-4.6, 3.4, -2] },
  fill: 0.82,
  tint: { sky: "#a9c4ea", ground: "#d6e2f2", strength: 0.9 },
  dusting: { color: "#eef3fa", amount: 0.62 },
  specks: { color: "#ffffff", count: 40, size: 0.016, from: 0.5, to: 2.1, moves: -0.09, sways: 0.04 },
  wind: { strength: 0.3 },
  ground: {
    sound: "snow",
    color: "#d3dce9",
    crumbs: "#ffffff",
    crumbsShow: 0.5,
    fine: 2.6,
    layers: [
      { to: 0.16, color: "#2c2a2b", stones: { size: 0.07, dark: "#4a4d52", light: "#8c9299" } },
      { to: 0.3, color: "#4a3d36", streaks: "#8d97a5", wavy: 0.03 },
    ],
  },
  first: ["pine", "birch", "heather", "rock-craggy", "wood-root", "ornament-gate"],
  sample: [
    ["pine", -0.42, -0.34, 1.5],
    ["pine", 0.2, -0.7, 1.15],
    ["pine", 0.78, -0.3, 0.85],
    ["ornament-gate-red", 0.14, 0.02, 1.35, 0.15],
    ["rock-craggy", -0.72, 0.22, 0.65],
    ["rock-craggy", 0.62, 0.36, 0.8],
    ["heather", -0.22, 0.45, 0.8],
  ],
} satisfies Landscape;
