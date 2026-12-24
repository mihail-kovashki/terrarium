import type { Landscape } from "../landscape";

export default {
  label: "Blossom hill",
  group: "Meadows and gardens",
  feel: "One week in the year, and it is this one",
  vessel: "bell",
  terrain: [
    { kind: "level", height: -0.1 },
    { kind: "mound", x: -0.06, z: -0.16, height: 0.46, width: 0.66 },
    { kind: "rough", height: 0.02, size: 0.4 },
  ],
  backdrop: { top: "#8d9fd6", bottom: "#ffd9cf" },
  sky: {
    horizon: { shape: "hills", color: "#b79cc4", height: 0.16, shows: 0.6, from: 0.38 },
    moon: { x: 0.045, y: 0.61, size: 0.16, color: "#fdeee2", halo: 0.3 },
  },
  light: { color: "#ffe0cd", strength: 3.4, from: [-4, 4.4, 1.6] },
  fill: 0.62,
  tint: { sky: "#e6d6f2", ground: "#e6a9b4", strength: 0.5 },
  specks: { color: "#f9cfda", count: 34, size: 0.026, from: 0.45, to: 1.7, moves: -0.08, sways: 0.14 },
  ground: {
    color: "#4b3a2b",
    crumbs: "#77614a",
    crumbsShow: 0.4,
    patches: [{ color: "#6a7f42", amount: 1, size: 0.5, fuzzy: true }],
    litter: { colors: ["#f6c9d4", "#fde6ea", "#eeabbb"], amount: 0.55, size: 0.036, narrow: 0.7 },
    layers: [
      { to: 0.1, color: "#5b4632", stones: { size: 0.06, dark: "#6d675d", light: "#aaa292" } },
      { to: 0.3, color: "#51402f", streaks: "#6d563e", wavy: 0.03 },
    ],
  },
  sounds: ["birds"],
  seasons: "woodland",
  first: ["cherry", "clover", "grass", "meadow-daisy", "moss", "rock-river"],
  sample: [
    ["cherry", -0.16, -0.2, 1.7],
    ["cherry", 0.28, -0.3, 1.6],
    ["cherry", -0.5, -0.36, 1.5],
    ["ornament-bench-plank", 0.3, 0.5, 1.2, 0.35],
    ["grass", -0.62, 0.24, 0.55],
    ["grass", 0.66, 0.4, 0.45],
  ],
} satisfies Landscape;
