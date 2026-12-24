import type { Landscape } from "../landscape";

export default {
  label: "Cenote",
  group: "Water",
  feel: "A window down",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.34 },
    { kind: "table", x: 0.05, z: 0.1, height: -0.52, width: 0.6 },
  ],
  backdrop: { top: "#5b8b6a", bottom: "#c9dcae" },
  sky: { horizon: { shape: "trees", color: "#5f8c62", height: 0.26, shows: 0.5, from: 0.4 } },
  light: { color: "#fffbe0", strength: 3.5, from: [0.8, 7, 1.2] },
  fill: 0.5,
  tint: { sky: "#bfe0c0", ground: "#5a7a50", strength: 0.4 },
  ground: {
    color: "#cfc6ae",
    crumbs: "#efe9d8",
    crumbsShow: 0.35,
    patches: [{ color: "#5f8434", amount: 0.96, size: 0.4, fuzzy: true, between: [0.66, 1] }],
    layers: [
      { to: 0.6, color: "#ddd5bf", streaks: "#bfb59b", wavy: 0.02 },
      { to: 0.66, color: "#5a4632", wavy: 0.03 },
    ],
  },
  water: { level: 0.46, shallow: "#4fd0cf", deep: "#07536f", clear: 0.3, ripples: 0.6 },
  indoors: "cave",
  first: ["vine", "fern", "palm", "monstera", "bromeliad", "rock-limestone", "wood-root"],
  sample: [
    ["rock-limestone-arch", -0.42, -0.56, 1.35, 0.3],
    ["rock-limestone-round", 0.62, -0.4, 0.9],
    ["palm", 0.26, -0.8, 1.6],
    ["monstera", -0.8, -0.1, 1.1],
    ["fern", 0.76, 0.02, 1],
    ["fern", -0.12, -0.72, 1],
    ["vine", -0.46, -0.3, 1.1],
    ["vine", 0.6, 0.3, 1],
    ["bromeliad", -0.66, 0.42, 0.8],
  ],
} satisfies Landscape;
