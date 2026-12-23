import type { Landscape } from "../landscape";

export default {
  label: "Tide pools",
  group: "Coasts",
  feel: "Curious and salty",
  terrain: [
    { kind: "level", height: 0.03 },
    { kind: "slope", towards: 120, height: 0.2 },
    { kind: "pits", height: -0.24, width: 0.3, apart: 0.74 },
    { kind: "rough", height: 0.03, size: 0.4 },
  ],
  backdrop: { top: "#b9d2dc", bottom: "#e8eeec" },
  sky: { horizon: { shape: "sea", color: "#7fa3b3", height: 0.02, shows: 0.75, from: 0.46 } },
  light: { color: "#fdf8ea", strength: 2.8, from: [-3, 5.4, 2.6] },
  fill: 0.72,
  ground: {
    sound: "grit",
    color: "#6d6a63",
    crumbs: "#a9a598",
    crumbsShow: 0.55,
    patches: [
      { color: "#c3b797", amount: 0.5, size: 0.3, between: [0, 0.36] },
      { color: "#4e5c3a", amount: 0.36, size: 0.22, fuzzy: true, between: [0.3, 0.46] },
    ],
    pebbles: { size: 0.05, amount: 0.25, dark: "#4b4a48", light: "#c9c4b6" },
    layers: [{ to: 0.18, color: "#8c8673", streaks: "#b3aa91" }, { to: 0.3, color: "#5d5b56" }],
  },
  water: { level: 0.355, shallow: "#7fb5ae", deep: "#1f5560", clear: 0.22, ripples: 0.35 },
  first: ["anemone", "brain-coral", "thrift", "coral", "rock-river", "wood-driftwood"],
  sample: [
    ["anemone", -0.3, 0.2, 0.85],
    ["anemone", 0.42, 0.3, 0.75],
    ["anemone", 0.05, -0.38, 0.7],
    ["brain-coral", 0.12, 0.16, 0.6],
    ["rock-craggy", -0.55, -0.55, 1.35],
    ["rock-river", 0.72, -0.2, 0.75],
    ["rock-river", -0.72, 0.02, 0.6],
    ["thrift", -0.18, -0.72, 1],
    ["thrift", 0.52, -0.62, 0.95],
    ["thrift", 0.78, 0.06, 0.65],
    ["wood-driftwood", 0.1, 0.66, 0.8, 0.2],
  ],
} satisfies Landscape;
