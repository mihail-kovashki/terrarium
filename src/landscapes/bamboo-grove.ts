import type { Landscape } from "../landscape";

export default {
  label: "Bamboo grove",
  group: "Woods",
  feel: "Vertical and cool",
  terrain: [
    { kind: "slope", towards: 60, height: 0.12 },
    { kind: "rough", height: 0.02, size: 0.6 },
  ],
  backdrop: { top: "#c3d3a8", bottom: "#93ac7f" },
  sky: { horizon: { shape: "trees", color: "#86a071", height: 0.24, shows: 0.45, from: 0.42 } },
  light: { color: "#f3f8c9", strength: 2.8, from: [2.8, 6, -1.8] },
  fill: 0.6,
  tint: { sky: "#c1dda0", ground: "#8a7b46", strength: 0.6 },
  wind: { strength: 0.8 },
  ground: {
    sound: "leaves",
    color: "#7d6640",
    crumbs: "#a48c5c",
    crumbsShow: 0.3,
    patches: [{ color: "#6d8539", amount: 0.35, size: 0.4, fuzzy: true }],
    litter: { colors: ["#d3c48c", "#b9a565", "#e2d8ab"], amount: 0.5, size: 0.1, narrow: 0.22 },
    layers: [
      { to: 0.16, color: "#96783f", wavy: 0.02 },
      { to: 0.3, color: "#a98a4e", streaks: "#8b6e3a", wavy: 0.03 },
    ],
  },
  sounds: ["leaves"],
  first: ["bamboo", "moss", "fern", "baby-tears", "rock-river", "ornament-lantern"],
  sample: [
    ["rock-river-round", 0.34, 0.12, 1.35, 0.6],
    ["bamboo", -0.55, -0.42, 1.7],
    ["bamboo", -0.2, -0.62, 1.75],
    ["bamboo", 0.2, -0.56, 1.7],
    ["bamboo", 0.56, -0.44, 1.6],
    ["bamboo", -0.64, 0, 1.5],
    ["bamboo", -0.24, -0.18, 1.6],
    ["bamboo", 0.8, -0.04, 1.2],
    ["moss", 0.06, 0.32, 0.8],
    ["moss", 0.52, 0.46, 0.65],
    ["moss", -0.36, 0.46, 0.55],
  ],
} satisfies Landscape;
