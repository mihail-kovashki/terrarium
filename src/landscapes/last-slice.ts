import type { Landscape } from "../landscape";

export default {
  label: "Tea under the cherry",
  group: "Storybook",
  feel: "It was the third slice of cake",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "mound", x: -0.4, z: -0.42, height: 0.2, width: 0.7 },
    { kind: "rough", height: 0.014, size: 0.5 },
  ],
  backdrop: { top: "#a9cfe0", bottom: "#f8dcd8" },
  sky: { horizon: { shape: "hills", color: "#c4b8cc", height: 0.1, shows: 0.45, from: 0.38 } },
  light: { color: "#ffe6cc", strength: 3.3, from: [-3.6, 3, 2.2] },
  fill: 0.56,
  tint: { sky: "#dce8f4", ground: "#e8b8b4", strength: 0.45 },
  wind: { strength: 0.4 },
  seasons: "meadow",
  specks: { color: "#ffd0dc", count: 26, size: 0.024, from: 0.4, to: 1.5, moves: -0.06, sways: 0.07 },
  ground: {
    color: "#7a5f48",
    crumbs: "#a98f70",
    crumbsShow: 0.3,
    patches: [
      { color: "#86a154", amount: 1, size: 0.5, fuzzy: true },
      { color: "#f0c3cd", amount: 0.31, size: 0.024, thins: true },
    ],
    layers: [
      { to: 0.18, color: "#6b5a48", stones: { size: 0.07, dark: "#6f675b", light: "#b8ae9a" } },
      { to: 0.62, color: "#6e523a", streaks: "#93745a", wavy: 0.03 },
    ],
  },
  sounds: ["birds"],
  first: ["ornament-tea", "ornament-hedgehog", "cherry", "tulip", "meadow-daisy", "grass", "ornament-basket"],
  sample: [
    ["cherry", -0.42, -0.42, 1.7],
    ["ornament-tea-table", 0.22, 0.1, 1.8, 0.1],
    ["ornament-hedgehog-asleep", -0.34, 0.34, 1.7, 0.6],
    ["ornament-basket-empty", 0.3, 0.74, 1.1, 0.5],
    ["tulip", 0.6, -0.5, 1],
    ["meadow-daisy", -0.86, 0.06, 0.8],
    ["grass", 0.84, -0.12, 0.6],
  ],
} satisfies Landscape;
