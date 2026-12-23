import type { Landscape } from "../landscape";

export default {
  label: "Wildflower meadow",
  group: "Meadows and gardens",
  feel: "Open, breezy and cheerful",
  vessel: "bowl",
  terrain: [
    { kind: "mound", x: -0.5, z: -0.4, height: 0.16, width: 0.5 },
    { kind: "mound", x: 0.5, z: -0.2, height: 0.12, width: 0.42 },
    { kind: "mound", x: 0, z: 0.55, height: 0.1, width: 0.4 },
  ],
  backdrop: { top: "#b4d3e6", bottom: "#e6efe6" },
  sky: { horizon: { shape: "hills", color: "#a9c3a0", height: 0.13, shows: 0.75, from: 0.4 } },
  light: { color: "#fff8e4", strength: 2.8, from: [2.4, 6.5, 2.2] },
  fill: 0.7,
  tint: { sky: "#bcdcf5", ground: "#93a660", strength: 0.55 },
  wind: { strength: 0.9 },
  ground: {
    color: "#4c3a28",
    crumbs: "#7b6244",
    crumbsShow: 0.4,
    patches: [
      { color: "#556c34", amount: 0.97, size: 0.5, fuzzy: true },
      { color: "#7c8c46", amount: 0.5, size: 0.28, fuzzy: true },
    ],
    layers: [
      { to: 0.12, color: "#6b5639", stones: { size: 0.06, dark: "#6d665a", light: "#a89f8d" } },
      { to: 0.28, color: "#5a432d", streaks: "#8a6f4c", wavy: 0.02 },
    ],
  },
  sounds: ["birds"],
  first: ["meadow-daisy", "cornflower", "poppy", "clover", "grass", "lavender", "rock-river"],
  sample: [
    ["rock-river", 0.52, 0.12, 0.95],
    ["grass", -0.62, -0.45, 1.25],
    ["grass", 0.2, -0.6, 1.3],
    ["grass", 0.75, -0.28, 1.05],
    ["poppy", -0.18, -0.32, 1.25],
    ["poppy", 0.4, -0.35, 1.05],
    ["cornflower", -0.48, -0.08, 1.2],
    ["cornflower", 0.72, 0.4, 0.95],
    ["meadow-daisy", 0.05, 0.05, 1.15],
    ["meadow-daisy", -0.7, 0.24, 1],
    ["meadow-daisy", 0.3, 0.62, 0.95],
    ["clover", -0.28, 0.48, 1.1],
    ["clover", 0.12, 0.38, 0.9],
  ],
} satisfies Landscape;
