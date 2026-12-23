import type { Landscape } from "../landscape";

export default {
  label: "Highlands",
  group: "Mountains and moors",
  feel: "Wide and airy",
  terrain: [
    { kind: "level", height: 0.07 },
    { kind: "slope", towards: 115, height: 0.42 },
    { kind: "mound", x: -0.4, z: -0.5, height: 0.14, width: 0.4 },
    { kind: "rough", height: 0.035, size: 0.5 },
  ],
  backdrop: { top: "#c3d0d9", bottom: "#dde2e2" },
  light: { color: "#eef3fa", strength: 2.3, from: [-3.6, 5, 2.6] },
  fill: 0.72,
  tint: { sky: "#b9cfe6", ground: "#6b6a52", strength: 0.5 },
  ground: {
    sound: "grit",
    color: "#3a322c",
    crumbs: "#5f584e",
    crumbsShow: 0.4,
    patches: [{ color: "#59653a", amount: 0.6, size: 0.42, fuzzy: true }],
    pebbles: { size: 0.075, amount: 0.22, dark: "#4c5359", light: "#8d979d" },
    layers: [
      { to: 0.16, color: "#262b2f", wavy: 0.02, stones: { size: 0.06, dark: "#3d464c", light: "#8a969e" } },
      { to: 0.26, color: "#2b231e", streaks: "#4a3b2d", wavy: 0.03 },
    ],
  },
  first: ["grass", "moss", "rock-craggy", "wood-root", "fern"],
  sample: [
    ["rock-craggy", -0.36, -0.5, 1.7, 0.6],
    ["rock-craggy", 0.2, -0.66, 1.3],
    ["rock-craggy", 0.45, 0, 0.7],
    ["rock-craggy", -0.72, 0.28, 0.65],
    ["wood-root", 0.3, 0.42, 0.85, 0.5],
    ["grass", -0.05, 0.42, 0.65],
    ["grass", -0.5, 0.6, 0.6],
    ["grass", 0.78, 0.2, 0.7],
    ["grass", -0.28, 0.02, 0.65],
    ["moss", 0.62, 0.55, 0.6],
  ],
} satisfies Landscape;
