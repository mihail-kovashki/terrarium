import type { Landscape } from "../landscape";

export default {
  label: "Moonlit dunes",
  group: "Night",
  feel: "At night the sea comes back",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "dunes", towards: 48, height: 0.5, length: 1.2 },
  ],
  backdrop: { top: "#0a1128", bottom: "#2a3c6c" },
  sky: {
    stars: 1,
    horizon: { shape: "dunes", color: "#1a2440", height: 0.1, from: 0.4 },
  },
  mist: { color: "#4f74cc", amount: 2.6, from: 0.3, to: 0.52 },
  light: { color: "#dce6ff", strength: 3.4, from: [3.4, 2, -2.6] },
  fill: 0.16,
  tint: { sky: "#5e78b5", ground: "#2b3350", strength: 0.75 },
  seasons: "desert",
  // At night the sea comes back, and leaves something behind.
  comes: { shell: 4, bloom: 2, shoot: 2 },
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
    ["ornament-boat-wreck", 0, -0.04, 2.1, 0.5],
    ["ornament-lantern-tall", -0.5, 0.3, 1.1, 0.3],
    ["dry-grass", -0.62, -0.46, 1],
    ["dry-grass", 0.66, -0.36, 0.9],
    ["cactus", 0.78, 0.2, 0.7],
    ["dry-grass", 0.5, 0.5, 0.6],
  ],
} satisfies Landscape;
