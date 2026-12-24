import type { Landscape } from "../landscape";

export default {
  label: "Forgotten greenhouse",
  group: "Meadows and gardens",
  feel: "Warm and reclaimed",
  retired: true,
  vessel: "bell",
  terrain: [
    { kind: "level", height: 0 },
    { kind: "rough", height: 0.03, size: 0.5 },
  ],
  backdrop: { top: "#b7c5b4", bottom: "#eeeeda" },
  sky: { horizon: { shape: "trees", color: "#a4b59a", height: 0.2, shows: 0.4, from: 0.4 } },
  light: { color: "#fffbe8", strength: 3, from: [2.2, 6, 3] },
  fill: 0.62,
  tint: { sky: "#d6e6d2", ground: "#8a7a54", strength: 0.5 },
  mist: { color: "#f4f6e6", amount: 0.16, from: 0.4, to: 1.3 },
  ground: {
    color: "#463426",
    crumbs: "#93684c",
    crumbsShow: 0.4,
    patches: [
      { color: "#a86a4c", amount: 0.45, size: 0.34, level: true },
      { color: "#638036", amount: 0.55, size: 0.36, fuzzy: true },
    ],
    pebbles: { size: 0.05, amount: 0.18, dark: "#8e4f36", light: "#c98a66" },
    layers: [
      { to: 0.17, color: "#7d4a35", stones: { size: 0.08, dark: "#7a4431", light: "#b87a5a" } },
      { to: 0.34, color: "#3c2c20", streaks: "#5a4331", wavy: 0.025 },
    ],
  },
  indoors: "room",
  first: ["monstera", "vine", "fern", "rose", "calathea", "ornament-greenhouse", "ornament-pot"],
  sample: [
    ["ornament-greenhouse-gable", -0.06, -0.14, 1.7, 0.12],
    ["ornament-greenhouse-side", 0.68, 0.14, 0.75, -0.9],
    ["monstera", 0.06, -0.56, 1.7],
    ["vine", -0.46, -0.24, 1.2],
    ["rose", 0.42, -0.3, 1.2],
    ["fern", -0.76, -0.02, 1.05],
    ["calathea", -0.4, 0.3, 0.9],
    ["ornament-pot-tipped", 0.24, 0.5, 0.9, 0.7],
    ["ornament-pot-up", 0.02, 0.28, 0.7],
    ["clover", -0.14, 0.66, 0.7],
  ],
} satisfies Landscape;
