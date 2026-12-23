import type { Landscape } from "../landscape";

export default {
  label: "Moonlit dunes",
  group: "Night",
  feel: "Cool, wide and awake",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "dunes", towards: 60, height: 0.34, length: 0.86 },
  ],
  backdrop: { top: "#141d33", bottom: "#3d4f73" },
  sky: {
    moon: { x: 0.62, y: 0.8, size: 0.05, color: "#f3f0df", halo: 0.13 },
    stars: 0.55,
    horizon: { shape: "dunes", color: "#1a2440", height: 0.1, from: 0.4 },
  },
  light: { color: "#b9cdfa", strength: 2.6, from: [4.6, 2.9, -2.6] },
  fill: 0.24,
  tint: { sky: "#5e78b5", ground: "#2b3350", strength: 0.75 },
  ground: {
    sound: "sand",
    color: "#a7a5a6",
    crumbs: "#e4e6ee",
    crumbsShow: 0.2,
    fine: 3,
    ripples: { size: 0.062, depth: 0.55, towards: 60 },
    layers: [
      { to: 0.09, color: "#3d4258", wavy: 0.012 },
      { to: 0.15, color: "#7f8396", wavy: 0.016 },
      { to: 0.19, color: "#4b4d63", wavy: 0.016 },
      { to: 0.25, color: "#a3a5b3", wavy: 0.02 },
    ],
  },
  sounds: ["crickets"],
  first: ["saguaro", "cactus", "dry-grass", "agave", "rock-layered", "wood-driftwood"],
  sample: [
    ["saguaro", -0.42, -0.36, 1.5],
    ["saguaro", 0.5, -0.5, 1],
    ["rock-layered", 0.42, 0.08, 1.1],
    ["wood-driftwood", -0.2, 0.42, 0.9, 0.5],
    ["dry-grass", -0.74, 0.1, 0.9],
    ["dry-grass", 0.74, 0.3, 0.75],
    ["cactus", 0.1, 0.68, 0.7],
  ],
} satisfies Landscape;
