import type { Landscape } from "../landscape";

export default {
  label: "Star desert",
  group: "Night",
  feel: "Endless overhead",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.08 },
    { kind: "dunes", towards: 25, height: 0.24, length: 1.3 },
  ],
  backdrop: { top: "#0a0f1f", bottom: "#2a2c44" },
  sky: { stars: 1, horizon: { shape: "dunes", color: "#0c1020", height: 0.12, shows: 0.95, from: 0.36 } },
  light: { color: "#7f95cc", strength: 0.9, from: [-3.6, 5.4, -2] },
  fill: 0.12,
  tint: { sky: "#3d4d82", ground: "#6a4128", strength: 0.6 },
  specks: { color: "#ffc46b", count: 7, size: 0.1, from: 0.45, to: 0.8, glow: 1 },
  wind: { strength: 0.3 },
  ground: {
    sound: "sand",
    color: "#b08a68",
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
  first: ["living-stones", "succulent", "cactus", "dry-grass", "ornament-lantern", "rock-layered"],
  sample: [
    ["ornament-lantern", 0.04, 0.02, 1.7, 0.3],
    ["rock-layered", -0.5, -0.32, 1.35, 0.4],
    ["rock-layered", 0.5, -0.34, 1.05],
    ["living-stones", -0.26, 0.34, 0.95],
    ["succulent", 0.32, 0.36, 0.95],
    ["dry-grass", 0.62, 0.14, 0.75],
    ["dry-grass", -0.62, 0.22, 0.7],
    ["cactus", 0.02, -0.5, 0.9],
  ],
} satisfies Landscape;
