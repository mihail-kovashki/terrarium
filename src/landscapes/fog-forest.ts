import type { Landscape } from "../landscape";

export default {
  label: "Fog forest",
  group: "Woods",
  feel: "Near and far at once",
  terrain: [
    { kind: "furrows", towards: 80, height: 0.12, apart: 0.78 },
    { kind: "slope", towards: 90, height: 0.18 },
  ],
  backdrop: { top: "#d6dad8", bottom: "#e9ebe8" },
  sky: { horizon: { shape: "trees", color: "#a3adaa", height: 0.3, shows: 0.65, from: 0.4 } },
  light: { color: "#f7f8f4", strength: 1.3, from: [-1, 6, 1.4] },
  fill: 1.05,
  mist: { color: "#eceeec", amount: 0.95, from: 0.36, to: 1.5 },
  ground: {
    sound: "leaves",
    color: "#3a3028",
    crumbs: "#66543f",
    crumbsShow: 0.35,
    patches: [{ color: "#4f6238", amount: 0.66, size: 0.38, fuzzy: true }],
    litter: { colors: ["#6d5234", "#86683f", "#4a3827"], amount: 0.5, size: 0.07, narrow: 0.12 },
    layers: [{ to: 0.16, color: "#2a231d", stones: { size: 0.075, dark: "#4a4c48", light: "#8f918a" } }, { to: 0.3, color: "#332a22", streaks: "#4d3f31" }],
  },
  sounds: ["birds"],
  first: ["pine", "fern", "moss", "birch", "wood-forest", "rock-river"],
  sample: [
    ["pine", -0.45, -0.5, 1.6],
    ["pine", 0.2, -0.68, 1.65],
    ["pine", 0.68, -0.34, 1.4],
    ["pine", -0.78, -0.08, 1.2],
    ["pine", 0.05, -0.12, 1.1],
    ["wood-forest", 0.25, 0.3, 1.1, 0.4],
    ["fern", -0.38, 0.26, 0.9],
    ["fern", 0.76, 0.2, 0.75],
    ["moss", -0.1, 0.6, 0.75],
    ["rock-river", -0.6, 0.48, 0.65],
  ],
} satisfies Landscape;
