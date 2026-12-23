import type { Landscape } from "../landscape";

export default {
  label: "Old stump",
  group: "Woods",
  feel: "Gentle, and about time passing",
  vessel: "bell",
  terrain: [
    { kind: "mound", x: 0, z: -0.1, height: 0.12, width: 0.6 },
    { kind: "rough", height: 0.025, size: 0.5 },
  ],
  backdrop: { top: "#8f9a76", bottom: "#d9c794" },
  sky: { horizon: { shape: "trees", color: "#7f8a63", height: 0.24, shows: 0.55, from: 0.4 } },
  light: { color: "#ffe6ae", strength: 3.4, from: [1.6, 6.4, 1.4] },
  fill: 0.44,
  tint: { sky: "#c2cfa0", ground: "#6b4a2c", strength: 0.5 },
  specks: { color: "#fff0bf", count: 24, size: 0.011, from: 0.6, to: 1.8 },
  ground: {
    sound: "leaves",
    color: "#3f2e22",
    crumbs: "#8a6644",
    crumbsShow: 0.4,
    patches: [{ color: "#5a7632", amount: 0.55, size: 0.36, fuzzy: true }],
    litter: { colors: ["#8a6238", "#b08a50", "#6a4628"], amount: 0.4, size: 0.07, narrow: 0.6 },
    layers: [
      { to: 0.15, color: "#2c2019", stones: { size: 0.07, dark: "#4e4b43", light: "#989180" } },
      { to: 0.32, color: "#443124", streaks: "#5e4632", wavy: 0.03 },
    ],
  },
  first: ["birch", "moss", "toadstool", "brown-mushroom", "fern", "vine", "wood-stump"],
  sample: [
    ["wood-stump-wide", 0, -0.12, 1.7, 0.4],
    ["birch", 0.02, -0.12, 0.95],
    ["toadstool", -0.52, 0.24, 1.15],
    ["brown-mushroom", 0.46, 0.34, 1],
    ["brown-mushroom", -0.16, 0.5, 0.8],
    ["moss", 0.32, 0.12, 0.7],
    ["moss", 0.06, 0.66, 0.8],
    ["fern", -0.6, -0.4, 1.3],
    ["fern", 0.56, -0.5, 1.4],
    ["fern", 0.82, 0, 0.8],
    ["wood-stump-broken", -0.78, 0.0, 0.7],
  ],
} satisfies Landscape;
