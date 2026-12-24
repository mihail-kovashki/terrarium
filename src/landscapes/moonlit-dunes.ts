import type { Landscape } from "../landscape";

export default {
  label: "Moonlit dunes",
  group: "Night",
  feel: "A ship, a long way from the sea",
  retired: true,
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "dunes", towards: 48, height: 0.44, length: 1.05 },
  ],
  backdrop: { top: "#141d33", bottom: "#3d4f73" },
  sky: {
    moon: { x: 0.3, y: 0.8, size: 0.075, color: "#f3f0df", halo: 0.2 },
    stars: 0.55,
    horizon: { shape: "dunes", color: "#1a2440", height: 0.1, from: 0.4 },
  },
  light: { color: "#dce6ff", strength: 4.2, from: [3.4, 2.3, -3.4] },
  fill: 0.2,
  tint: { sky: "#5e78b5", ground: "#2b3350", strength: 0.75 },
  seasons: "desert",
  ground: {
    sound: "sand",
    color: "#c9c6c4",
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
  first: ["ornament-boat", "agave", "cactus", "dry-grass", "rock-layered", "wood-driftwood"],
  sample: [
    ["ornament-boat-wreck", -0.04, -0.06, 2.1, 0.5],
    ["dry-grass", -0.62, -0.46, 1],
    ["dry-grass", 0.66, -0.36, 0.9],
    ["dry-grass", 0.5, 0.46, 0.75],
    ["agave", -0.7, 0.22, 0.8],
    ["cactus", 0.78, 0.14, 0.7],
    ["wood-driftwood-short", -0.22, 0.62, 0.8, 0.8],
  ],
} satisfies Landscape;
