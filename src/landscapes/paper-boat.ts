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
  backdrop: { top: "#a9c4dc", bottom: "#eef3f4" },
  light: { color: "#fffaf0", strength: 3.2, from: [2.6, 5, 2.4] },
  fill: 0.7,
  tint: { sky: "#cfe2f2", ground: "#8f9a94", strength: 0.4 },
  wind: { strength: 0.35 },
  ground: {
    sound: "grit",
    color: "#7f8583",
    crumbs: "#b3b8b4",
    crumbsShow: 0.3,
    fine: 2,
    gloss: 0.6,
    patches: [{ color: "#5d8040", amount: 0.36, size: 0.22, fuzzy: true, between: [0.46, 0.7] }],
    layers: [
      { to: 0.3, color: "#a29a88", streaks: "#c6bfae", wavy: 0.02 },
      { to: 0.7, color: "#8a8478", stones: { size: 0.05, dark: "#6e6a62", light: "#b9b3a6" } },
    ],
  },
  water: { level: 0.42, shallow: "#a9c6d4", deep: "#5f8398", clear: 0.4, mirror: 0.45 },
  sounds: ["drips", "birds"],
  first: ["ornament-paperboat", "clover", "moss", "grass", "meadow-daisy", "rock-slate"],
  sample: [
    ["ornament-paperboat-written", 0.04, 0.12, 1.5, 0.45],
    ["rock-slate-wide", -0.5, -0.62, 1],
    ["rock-slate-wide", 0.46, -0.72, 0.9, 1.2],
    ["clover", -0.84, -0.12, 0.7],
    ["clover", 0.14, -0.84, 0.75],
    ["meadow-daisy", 0.84, -0.34, 0.75],
    ["grass", -0.7, 0.58, 0.55],
    ["moss", 0.84, 0.34, 0.5],
  ],
} satisfies Landscape;
