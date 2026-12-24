import type { Landscape } from "../landscape";

export default {
  label: "Paper boat",
  group: "Imagined",
  feel: "Childhood and rain",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.07 },
    { kind: "table", x: 0.06, z: 0.12, height: -0.12, width: 0.86 },
  ],
  backdrop: { top: "#5fa9e4", bottom: "#fdf0d6" },
  light: { color: "#fff3d6", strength: 3.6, from: [2.6, 5, 2.4] },
  fill: 0.7,
  tint: { sky: "#cfe2f2", ground: "#c9a57c", strength: 0.4 },
  wind: { strength: 0.35 },
  ground: {
    sound: "grit",
    color: "#a98d6d",
    crumbs: "#d8c19d",
    crumbsShow: 0.3,
    fine: 2,
    gloss: 0.6,
    patches: [{ color: "#5d8040", amount: 0.36, size: 0.22, fuzzy: true, between: [0.46, 0.7] }],
    layers: [
      { to: 0.3, color: "#a29a88", streaks: "#c6bfae", wavy: 0.02 },
      { to: 0.7, color: "#8a8478", stones: { size: 0.05, dark: "#6e6a62", light: "#b9b3a6" } },
    ],
  },
  water: { level: 0.43, shallow: "#8fcbf2", deep: "#2f86c4", clear: 0.09, mirror: 0.12, ripples: 0.4 },
  sounds: ["drips", "birds"],
  seasons: "meadow",
  first: ["ornament-paperboat", "clover", "moss", "grass", "meadow-daisy", "poppy"],
  sample: [
    ["ornament-paperboat-plain", 0.04, 0.12, 1.75, 0.45],
    ["clover", -0.84, -0.14, 0.7],
    ["clover", 0.2, -0.86, 0.75],
    ["meadow-daisy", 0.82, -0.4, 0.8],
    ["meadow-daisy", -0.6, -0.68, 0.75],
    ["poppy", -0.42, -0.8, 0.7],
    ["grass", -0.72, 0.56, 0.55],
    ["grass", 0.86, 0.3, 0.5],
  ],
} satisfies Landscape;
