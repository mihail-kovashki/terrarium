import type { Landscape } from "../landscape";

export default {
  label: "Blossom hill",
  group: "Meadows and gardens",
  feel: "Tender and brief",
  retired: true,
  vessel: "bell",
  terrain: [
    { kind: "level", height: -0.08 },
    { kind: "mound", x: 0, z: -0.08, height: 0.42, width: 0.56 },
  ],
  backdrop: { top: "#c9d6e2", bottom: "#f3dcd8" },
  sky: { horizon: { shape: "hills", color: "#cdb3bd", height: 0.14, shows: 0.6, from: 0.4 } },
  light: { color: "#ffe9df", strength: 2.5, from: [-4, 4.6, 2.4] },
  fill: 0.72,
  tint: { sky: "#f2dfe8", ground: "#8f9c62", strength: 0.5 },
  specks: { color: "#f6cdd6", count: 16, size: 0.026, from: 0.45, to: 1.8, moves: -0.08, sways: 0.12 },
  ground: {
    color: "#4b3a2b",
    crumbs: "#77614a",
    crumbsShow: 0.4,
    patches: [
      { color: "#5f7539", amount: 1, size: 0.5, fuzzy: true },
      { color: "#7f8f4a", amount: 0.45, size: 0.3, fuzzy: true },
    ],
    litter: { colors: ["#f3c6cf", "#f9e0e2", "#e9a9b7"], amount: 0.17, size: 0.05, narrow: 0.7 },
    layers: [
      { to: 0.1, color: "#5b4632", stones: { size: 0.06, dark: "#6d675d", light: "#aaa292" } },
      { to: 0.3, color: "#51402f", streaks: "#6d563e", wavy: 0.03 },
    ],
  },
  sounds: ["birds"],
  seasons: "woodland",
  first: ["cherry", "clover", "grass", "meadow-daisy", "moss", "rock-river"],
  sample: [
    ["cherry", 0, -0.1, 1.65],
    ["rock-river", 0.52, 0.32, 0.7],
    ["rock-river", 0.68, 0.18, 0.6],
    ["grass", -0.6, 0.2, 0.7],
    ["grass", 0.3, 0.62, 0.62],
    ["clover", -0.32, 0.52, 0.85],
    ["meadow-daisy", 0.72, -0.36, 0.75],
    ["meadow-daisy", -0.74, -0.24, 0.7],
  ],
} satisfies Landscape;
