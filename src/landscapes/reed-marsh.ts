import type { Landscape } from "../landscape";

export default {
  label: "Reed marsh",
  group: "Water",
  feel: "Flat, whispering and pale",
  terrain: [
    { kind: "level", height: -0.1 },
    { kind: "mound", x: -0.5, z: -0.35, height: 0.15, width: 0.34 },
    { kind: "mound", x: 0.52, z: -0.3, height: 0.13, width: 0.26 },
    { kind: "mound", x: 0.2, z: 0.6, height: 0.11, width: 0.24 },
    { kind: "rough", height: 0.02, size: 0.4 },
  ],
  backdrop: { top: "#d8dccb", bottom: "#efe6c6" },
  light: { color: "#ffeec0", strength: 2.2, from: [-4.6, 2.8, -1.4] },
  fill: 0.78,
  tint: { sky: "#dfe2cf", ground: "#8d8159", strength: 0.4 },
  mist: { color: "#f3ecd2", amount: 0.2, from: 0.36, to: 0.7 },
  ground: {
    color: "#3a342c",
    crumbs: "#5b5344",
    crumbsShow: 0.3,
    patches: [{ color: "#6a7038", amount: 0.8, size: 0.3, fuzzy: true, between: [0.375, 1] }],
    layers: [
      { to: 0.17, color: "#191613" },
      { to: 0.25, color: "#6d6a62", streaks: "#8a877c", wavy: 0.02 },
    ],
  },
  water: { level: 0.36, shallow: "#7c8468", deep: "#2f3a33", clear: 0.14 },
  first: ["reed", "grass", "moss", "water-lily", "sundew", "wood-root"],
  sample: [
    ["wood-root", 0.18, 0.16, 1.05, 0.5],
    ["reed", -0.62, -0.42, 1.35],
    ["reed", -0.3, -0.56, 1.25],
    ["reed", 0.56, -0.4, 1.2],
    ["reed", -0.76, -0.08, 1.05],
    ["reed", 0.8, -0.06, 0.85],
    ["grass", -0.42, -0.2, 0.85],
    ["grass", 0.24, 0.64, 0.7],
    ["moss", 0.48, -0.14, 0.6],
    ["water-lily", -0.3, 0.42, 0.8],
  ],
} satisfies Landscape;
