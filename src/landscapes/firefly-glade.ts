import type { Landscape } from "../landscape";

export default {
  label: "Firefly glade",
  group: "Night",
  feel: "A summer night you remember",
  vessel: "bottle",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "bowl", height: 0.24, width: 0.55 },
    { kind: "mound", x: -0.4, z: -0.45, height: 0.12, width: 0.4 },
  ],
  backdrop: { top: "#16213a", bottom: "#35506a" },
  sky: { stars: 0.3, horizon: { shape: "trees", color: "#101a26", height: 0.24, shows: 0.9, from: 0.4 } },
  light: { color: "#a9c3ef", strength: 1.9, from: [-3.4, 5, -1.4] },
  fill: 0.26,
  tint: { sky: "#6c88b8", ground: "#3f4a2c", strength: 0.75 },
  specks: { color: "#f6d860", count: 46, size: 0.16, from: 0.5, to: 1.5, glow: 1 },
  ground: {
    color: "#3b2e25",
    crumbs: "#6a5540",
    crumbsShow: 0.3,
    patches: [{ color: "#4f6a35", amount: 0.85, size: 0.42, fuzzy: true }],
    layers: [
      { to: 0.16, color: "#241c17", wavy: 0.03, stones: { size: 0.075, dark: "#454740", light: "#8f8c7e" } },
      { to: 0.3, color: "#33281f", streaks: "#4e3d2e" },
    ],
  },
  sounds: ["crickets"],
  first: ["fern", "grass", "glowcap", "moss", "poppy", "wood-forest", "rock-river"],
  sample: [
    ["wood-forest", 0.1, -0.12, 1.25, 0.4],
    ["wood-snag-windswept", -0.34, -0.28, 1.2, 0.3],
    ["fern", -0.74, 0.05, 1],
    ["fern", -0.62, -0.6, 1.1],
    ["fern", 0.7, -0.5, 1.1],
    ["fern", 0.8, 0.12, 0.8],
    ["grass", 0.3, -0.72, 1.1],
    ["grass", -0.44, 0.48, 0.8],
    ["glowcap", 0.36, 0.22, 1],
    ["glowcap", -0.18, 0.12, 0.8],
    ["moss", 0.1, 0.6, 0.8],
  ],
} satisfies Landscape;
