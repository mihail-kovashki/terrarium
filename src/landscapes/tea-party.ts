import type { Landscape } from "../landscape";

export default {
  label: "Tea under the cherry",
  group: "Storybook",
  feel: "Two sugars and no hurry",
  vessel: "bell",
  terrain: [
    { kind: "level", height: 0.04 },
    { kind: "mound", x: -0.2, z: -0.3, height: 0.14, width: 0.7 },
  ],
  backdrop: { top: "#bfe0ea", bottom: "#ffe9e4" },
  light: { color: "#fff2d6", strength: 3.4, from: [3, 5, 2.4] },
  fill: 0.72,
  tint: { sky: "#e6f1f5", ground: "#d9b48f", strength: 0.4 },
  wind: { strength: 0.4 },
  specks: { color: "#ffc9d8", count: 18, size: 0.022, from: 0.45, to: 1.6, moves: -0.06, sways: 0.07 },
  ground: {
    color: "#7b5d42",
    crumbs: "#a5835f",
    crumbsShow: 0.35,
    patches: [{ color: "#7fa650", amount: 0.95, size: 0.45, fuzzy: true }],
    litter: { colors: ["#f7bccb", "#ffd9e2", "#f3a3b8"], amount: 0.2, size: 0.04, narrow: 0.75 },
    layers: [
      { to: 0.18, color: "#6d5a48", stones: { size: 0.07, dark: "#7a7165", light: "#c2b8a4" } },
      { to: 0.6, color: "#6c5038", streaks: "#957352", wavy: 0.03 },
    ],
  },
  sounds: ["birds"],
  seasons: "woodland",
  first: ["ornament-tea", "cherry", "meadow-daisy", "clover", "ornament-pot", "toadstool"],
  sample: [
    ["cherry", -0.42, -0.4, 1.6],
    ["ornament-tea-table", 0.16, 0.14, 1.95, 0.1],
    ["ornament-tea-cup", -0.56, 0.36, 0.95, 0.6],
    ["meadow-daisy", 0.72, -0.28, 1],
    ["meadow-daisy", -0.84, -0.02, 0.8],
    ["tulip", 0.2, -0.6, 0.85],
    ["tulip", 0.52, -0.52, 0.8],
    ["clover", -0.14, 0.76, 0.5],
    ["grass", 0.72, 0.46, 0.5],
    ["ornament-pot-up", 0.86, 0.1, 0.4],
  ],
} satisfies Landscape;
