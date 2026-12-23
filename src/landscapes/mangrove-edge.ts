import type { Landscape } from "../landscape";

export default {
  label: "Mangrove edge",
  group: "Coasts",
  feel: "Tangled and brackish",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.12 },
    { kind: "mound", x: -0.35, z: -0.4, height: 0.12, width: 0.5 },
    { kind: "mound", x: 0.8, z: 0.2, height: 0.14, width: 0.3 },
    { kind: "rough", height: 0.03, size: 0.5 },
  ],
  backdrop: { top: "#b8c7a6", bottom: "#eadfb4" },
  sky: { horizon: { shape: "trees", color: "#8fa07c", height: 0.13, shows: 0.55, from: 0.43 } },
  light: { color: "#ffe9b4", strength: 2.9, from: [4, 3.2, 1.2] },
  fill: 0.6,
  tint: { sky: "#cfdcb8", ground: "#8c7f52", strength: 0.5 },
  ground: {
    color: "#5a4f3f",
    crumbs: "#887a62",
    crumbsShow: 0.3,
    fine: 1.6,
    gloss: 0.35,
    layers: [{ to: 0.14, color: "#6d614e", stones: { size: 0.04, dark: "#8f8571", light: "#d9d0ba" } }, { to: 0.24, color: "#4b4234", streaks: "#756750" }],
  },
  water: { level: 0.385, shallow: "#8f9a72", deep: "#39492f", clear: 0.2 },
  sounds: ["drips"],
  first: ["mangrove", "reed", "kelp", "grass", "wood-root", "rock-river"],
  sample: [
    ["mangrove", -0.32, -0.32, 1.5],
    ["mangrove", 0.5, -0.42, 1.15],
    ["mangrove", 0.18, 0.36, 0.85],
    ["reed", -0.82, 0.05, 0.9],
    ["reed", 0.82, 0.1, 0.8],
    ["wood-root", -0.35, 0.5, 0.75, 0.6],
    ["grass", 0.72, 0.42, 0.62],
  ],
} satisfies Landscape;
