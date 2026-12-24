import type { Landscape } from "../landscape";

export default {
  label: "Birch light",
  group: "Woods",
  feel: "Slim, clear and upright",
  terrain: [
    { kind: "slope", towards: 110, height: 0.2 },
    { kind: "rough", height: 0.025, size: 0.7 },
  ],
  backdrop: { top: "#d3dfe2", bottom: "#eff0dd" },
  sky: { horizon: { shape: "trees", color: "#b9c6b0", height: 0.15, shows: 0.5, from: 0.42 } },
  light: { color: "#fff6d4", strength: 2.9, from: [2.6, 4.6, -3] },
  fill: 0.78,
  tint: { sky: "#cfe0ec", ground: "#b7a968", strength: 0.4 },
  ground: {
    sound: "leaves",
    color: "#6d5a40",
    crumbs: "#93805c",
    crumbsShow: 0.3,
    patches: [{ color: "#8b9450", amount: 0.8, size: 0.5, fuzzy: true }],
    litter: { colors: ["#d9b33e", "#e6cb6a", "#b98a2e"], amount: 0.2, size: 0.055, narrow: 0.75 },
    layers: [
      { to: 0.15, color: "#5a4a36", stones: { size: 0.06, dark: "#7b7365", light: "#b9b09d" } },
      { to: 0.3, color: "#7f6a49", streaks: "#a08a60", wavy: 0.03 },
    ],
  },
  sounds: ["birds"],
  seasons: "woodland",
  first: ["birch", "grass", "moss", "brown-mushroom", "clover", "rock-river"],
  sample: [
    ["birch", -0.38, -0.4, 1.5],
    ["birch", -0.02, -0.62, 1.3],
    ["birch", -0.62, -0.02, 1.15],
    ["birch", 0.42, -0.36, 1.4],
    ["birch", 0.74, 0, 1],
    ["rock-river", 0.18, 0.1, 0.85],
    ["grass", -0.2, 0, 0.75],
    ["grass", 0.56, 0.36, 0.7],
    ["clover", -0.3, 0.52, 0.8],
    ["moss", 0.3, 0.4, 0.55],
    ["brown-mushroom", 0.02, 0.44, 0.75],
  ],
} satisfies Landscape;
