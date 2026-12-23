import type { Landscape } from "../landscape";

export default {
  label: "Fern gully",
  group: "Woods",
  feel: "Narrow, green and wet",
  terrain: [
    { kind: "level", height: 0.3 },
    { kind: "ridge", x: 0.02, z: 0, angle: 82, height: -0.48, width: 0.36, winding: 0.08 },
    { kind: "rough", height: 0.025, size: 0.4 },
  ],
  backdrop: { top: "#a7b99c", bottom: "#4f6150" },
  light: { color: "#f4f7d8", strength: 3.1, from: [0.4, 7, 0.8] },
  fill: 0.42,
  tint: { sky: "#b4d1a4", ground: "#2f3b29", strength: 0.6 },
  mist: { color: "#cfdccb", amount: 0.25, from: 0.25, to: 0.62 },
  ground: {
    color: "#241e1a",
    crumbs: "#4a3e32",
    crumbsShow: 0.35,
    patches: [{ color: "#4a6a2f", amount: 0.72, size: 0.34, fuzzy: true, between: [0.34, 1] }],
    pebbles: { size: 0.06, amount: 0.12, dark: "#2b3032", light: "#6b7472" },
    layers: [
      { to: 0.16, color: "#15130f", stones: { size: 0.06, dark: "#343a3b", light: "#6f7877" } },
      { to: 0.36, color: "#1d1814", streaks: "#33291f", wavy: 0.03 },
    ],
  },
  water: { level: 0.27, shallow: "#4f5f4c", deep: "#1c2823", clear: 0.12 },
  first: ["fern", "moss", "vine", "tree-fern", "baby-tears", "rock-river", "wood-forest"],
  sample: [
    ["wood-forest", 0, -0.16, 1.7, 0.1],
    ["fern", -0.42, -0.5, 1.4],
    ["fern", 0.46, -0.5, 1.45],
    ["fern", -0.6, 0.06, 1.25],
    ["fern", 0.62, 0.08, 1.15],
    ["fern", -0.42, 0.46, 0.85],
    ["fern", 0.46, 0.52, 0.8],
    ["moss", -0.76, 0.4, 0.7],
    ["moss", 0.8, -0.24, 0.8],
    ["vine", -0.2, -0.14, 0.8],
    ["rock-river", 0.06, 0.34, 0.6],
    ["rock-river", -0.06, 0.6, 0.5],
  ],
} satisfies Landscape;
