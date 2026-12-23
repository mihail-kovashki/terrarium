import type { Landscape } from "../landscape";

export default {
  label: "First snow",
  group: "Winter",
  feel: "The hour when everything changes",
  vessel: "bell",
  terrain: [
    { kind: "slope", towards: 80, height: 0.3 },
    { kind: "mound", x: 0.35, z: -0.25, height: 0.12, width: 0.42 },
    { kind: "rough", height: 0.03, size: 0.6 },
  ],
  backdrop: { top: "#b9bfc6", bottom: "#ddd6cc" },
  sky: { horizon: { shape: "trees", color: "#949aa0", height: 0.17, shows: 0.55, from: 0.41 } },
  light: { color: "#fff0de", strength: 1.6, from: [3, 5.2, 2] },
  fill: 0.92,
  dusting: { color: "#f2f5f8", amount: 0.24 },
  specks: { color: "#ffffff", count: 130, size: 0.02, from: 0.5, to: 2.2, moves: -0.13, sways: 0.05 },
  ground: {
    sound: "leaves",
    color: "#3f3027",
    crumbs: "#6b5442",
    crumbsShow: 0.3,
    litter: { colors: ["#8a4a2b", "#ad8347", "#64352a"], amount: 0.7, size: 0.085, narrow: 0.6 },
    patches: [{ color: "#e6ecf2", amount: 0.52, size: 0.4, level: true }],
    layers: [{ to: 0.16, color: "#2b211b", stones: { size: 0.08, dark: "#55524d", light: "#a09b90" } }, { to: 0.28, color: "#3a2c23", streaks: "#5c4634" }],
  },
  first: ["maple", "birch", "brown-mushroom", "fern", "rock-river", "wood-forest"],
  sample: [
    ["maple", 0.32, -0.3, 1.5],
    ["maple", -0.45, -0.58, 1],
    ["rock-river", -0.42, 0, 1.2],
    ["wood-forest", 0.25, 0.32, 1.15, 0.2],
    ["brown-mushroom", -0.12, 0.42, 0.9],
    ["fern", -0.76, -0.2, 0.9],
    ["fern", 0.8, -0.1, 0.75],
    ["rock-river", 0.72, 0.4, 0.62],
  ],
} satisfies Landscape;
