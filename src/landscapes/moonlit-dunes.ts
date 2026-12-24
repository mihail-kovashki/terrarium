import type { Landscape } from "../landscape";

export default {
  label: "Moonlit dunes",
  group: "Night",
  feel: "Cool, wide and awake",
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
  seasons: "desert",
  first: ["saguaro", "agave", "cactus", "dry-grass", "rock-layered", "wood-driftwood"],
  sample: [
    ["saguaro", -0.38, -0.3, 1.7],
    ["agave", 0.3, 0.12, 1],
    ["agave", 0.62, -0.32, 0.75],
    ["cactus", -0.66, 0.32, 0.75],
    ["wood-driftwood", -0.08, 0.5, 0.8, 0.5],
    ["dry-grass", 0.74, 0.3, 0.7],
  ],
} satisfies Landscape;
