import type { Landscape } from "../landscape";

export default {
  label: "Autumn wood",
  group: "Woods",
  feel: "Crisp, golden and a little nostalgic",
  terrain: [
    { kind: "slope", towards: 100, height: 0.34 },
    { kind: "mound", x: -0.3, z: -0.2, height: 0.12, width: 0.4 },
    { kind: "rough", height: 0.03, size: 0.6 },
  ],
  backdrop: { top: "#d9cdb6", bottom: "#e9d3a9" },
  sky: { horizon: { shape: "trees", color: "#c2a47c", height: 0.15, shows: 0.6, from: 0.42 } },
  light: { color: "#ffcf8f", strength: 2.9, from: [-5, 3.6, 2.2] },
  fill: 0.52,
  tint: { sky: "#d8d2c8", ground: "#a8642f", strength: 0.4 },
  ground: {
    sound: "leaves",
    color: "#3f2e22",
    crumbs: "#6b5038",
    crumbsShow: 0.3,
    litter: { colors: ["#8f4a2a", "#b98a48", "#6b3324"], amount: 0.7, size: 0.082, narrow: 0.62 },
    layers: [
      { to: 0.14, color: "#2a1f18", wavy: 0.03, stones: { size: 0.085, dark: "#55514a", light: "#a39c8c" } },
      { to: 0.24, color: "#33251c", wavy: 0.02 },
      { to: 0.265, color: "#8a4a22", streaks: "#c0823a", wavy: 0.02 },
    ],
  },
  sounds: ["leaves"],
  first: ["maple", "toadstool", "brown-mushroom", "fern", "moss", "rock-river", "wood-forest"],
  sample: [
    ["maple", -0.22, -0.28, 1.35],
    ["rock-river", 0.5, -0.42, 1.2],
    ["rock-river", -0.72, 0.18, 0.75],
    ["wood-forest", 0.42, 0.22, 1.1, 0.5],
    ["fern", 0.78, -0.2, 0.9],
    ["fern", -0.72, -0.42, 0.9],
    ["toadstool", 0.02, 0.36, 1.1],
    ["brown-mushroom", 0.7, 0.42, 0.9],
    ["moss", -0.35, 0.5, 0.7],
  ],
} satisfies Landscape;
