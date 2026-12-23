import type { Landscape } from "../landscape";

export default {
  label: "Star desert",
  group: "Night",
  feel: "Endless overhead",
  terrain: [
    { kind: "level", height: -0.08 },
    { kind: "dunes", towards: 25, height: 0.24, length: 1.3 },
  ],
  backdrop: { top: "#0a0f1f", bottom: "#2a2c44" },
  sky: { stars: 1, horizon: { shape: "dunes", color: "#0c1020", height: 0.12, shows: 0.95, from: 0.36 } },
  light: { color: "#8fa6d8", strength: 2.1, from: [-3.6, 5.4, -2] },
  fill: 0.22,
  tint: { sky: "#46588f", ground: "#5a3d2c", strength: 0.8 },
  specks: { color: "#ffc46b", count: 7, size: 0.1, from: 0.45, to: 0.8, glow: 1 },
  wind: { strength: 0.3 },
  ground: {
    sound: "sand",
    color: "#8c7a70",
    crumbs: "#c6b8ad",
    crumbsShow: 0.2,
    fine: 3,
    ripples: { size: 0.06, depth: 0.5, towards: 25 },
    layers: [
      { to: 0.09, color: "#4a3a3a" },
      { to: 0.15, color: "#7c6a62", wavy: 0.016 },
      { to: 0.2, color: "#574545", wavy: 0.016 },
    ],
  },
  sounds: ["crickets"],
  first: ["saguaro", "cactus", "living-stones", "dry-grass", "ornament-lantern", "rock-layered"],
  sample: [
    ["ornament-lantern", 0.02, 0.2, 1.35],
    ["rock-layered", -0.45, -0.38, 1.4, 0.4],
    ["rock-layered", 0.62, -0.42, 0.9],
    ["saguaro", 0.28, -0.6, 1.35],
    ["cactus", -0.35, 0.16, 0.8],
    ["cactus", 0.74, 0.1, 0.65],
    ["living-stones", -0.1, 0.62, 0.8],
    ["dry-grass", -0.76, 0.12, 0.75],
  ],
} satisfies Landscape;
