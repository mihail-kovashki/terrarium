import type { Landscape } from "../landscape";

export default {
  label: "Mushroom hollow",
  group: "Woods",
  feel: "Secret and dim",
  terrain: [
    { kind: "level", height: -0.14 },
    { kind: "bowl", height: 0.5, width: 0.75 },
    { kind: "rough", height: 0.02, size: 0.5 },
  ],
  backdrop: { top: "#39423a", bottom: "#565c4c" },
  light: { color: "#f3ecc2", strength: 3.2, from: [0.6, 7, 0.4] },
  fill: 0.32,
  tint: { sky: "#93a88c", ground: "#4a3d2b", strength: 0.5 },
  mist: { color: "#d8dcc0", amount: 0.28, from: 0.3, to: 0.8 },
  specks: { color: "#f5eec4", count: 26, size: 0.011, from: 0.4, to: 1.7 },
  ground: {
    sound: "leaves",
    color: "#2a211b",
    crumbs: "#5b4632",
    crumbsShow: 0.4,
    patches: [{ color: "#4c6431", amount: 0.55, size: 0.36, fuzzy: true }],
    litter: { colors: ["#5a3c24", "#7a5630", "#3f2a1c"], amount: 0.42, size: 0.085, narrow: 0.6 },
    layers: [
      { to: 0.12, color: "#1d1713", stones: { size: 0.075, dark: "#3f403a", light: "#7e7b6d" } },
      { to: 0.5, color: "#241b15", streaks: "#4d4033", wavy: 0.03 },
    ],
  },
  first: ["toadstool", "brown-mushroom", "glowcap", "moss", "fern", "wood-forest", "rock-river"],
  sample: [
    ["wood-forest", 0.1, -0.32, 1.35, 0.2],
    ["rock-river", -0.5, -0.42, 0.95],
    ["toadstool", 0, 0.14, 1.5],
    ["toadstool", 0.42, 0.24, 0.95],
    ["toadstool", -0.4, 0.2, 1.05],
    ["brown-mushroom", 0.22, -0.12, 1],
    ["brown-mushroom", -0.2, 0.48, 0.9],
    ["moss", -0.62, 0, 0.9],
    ["moss", 0.6, -0.08, 0.85],
    ["fern", -0.76, -0.4, 1.05],
    ["fern", 0.76, -0.42, 1.1],
  ],
} satisfies Landscape;
