import type { Landscape } from "../landscape";

export default {
  label: "Copper heath",
  group: "Mountains and moors",
  feel: "Wide and glowing",
  terrain: [
    { kind: "level", height: 0.05 },
    { kind: "ridge", x: 0, z: -0.5, angle: 8, height: 0.24, width: 0.32 },
    { kind: "ridge", x: 0, z: 0.34, angle: -10, height: 0.12, width: 0.28 },
  ],
  backdrop: { top: "#a77f8c", bottom: "#f3b07a" },
  sky: {
    moon: { x: -0.43, y: 0.6, size: 0.06, color: "#ffe0a8", halo: 0.3 },
    horizon: { shape: "hills", color: "#a5626a", height: 0.1, shows: 0.65, from: 0.42 },
  },
  light: { color: "#ffb26b", strength: 3.6, from: [-5.4, 2.1, 0.8] },
  fill: 0.5,
  tint: { sky: "#b592ad", ground: "#a5562c", strength: 0.6 },
  ground: {
    sound: "sand",
    color: "#5d4030",
    crumbs: "#8b6244",
    crumbsShow: 0.35,
    fine: 1.8,
    patches: [
      { color: "#8f6a4a", amount: 0.35, size: 0.5 },
      { color: "#8a5636", amount: 0.55, size: 0.32, fuzzy: true },
    ],
    layers: [
      { to: 0.18, color: "#c9ae84", wavy: 0.02 },
      { to: 0.3, color: "#1e1714", streaks: "#33261f", wavy: 0.03 },
    ],
  },
  first: ["heather", "dry-grass", "birch", "lavender", "moss", "wood-root"],
  sample: [
    ["birch", 0.46, -0.56, 1.05],
    ["birch", 0.68, -0.36, 0.8],
    ["wood-root", 0.2, 0.04, 1.15, 0.3],
    ["heather", -0.56, -0.44, 1.2],
    ["heather", -0.2, -0.56, 1.15],
    ["heather", -0.76, -0.08, 1],
    ["heather", 0.14, -0.4, 0.95],
    ["heather", -0.36, 0.28, 0.95],
    ["heather", 0.02, 0.46, 0.85],
    ["heather", 0.56, 0.36, 0.95],
    ["dry-grass", -0.38, -0.1, 0.85],
    ["dry-grass", 0.82, 0, 0.8],
    ["heather", 0.36, 0.6, 0.8],
    ["heather", -0.62, 0.42, 0.85],
    ["dry-grass", -0.14, 0.72, 0.6],
  ],
} satisfies Landscape;
