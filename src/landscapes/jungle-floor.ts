import type { Landscape } from "../landscape";

export default {
  label: "Jungle floor",
  group: "Woods",
  feel: "Hot, crowded and alive",
  terrain: [
    { kind: "ridge", x: -0.1, z: -0.3, angle: 24, height: 0.16, width: 0.2, winding: 0.12 },
    { kind: "ridge", x: 0.2, z: 0.3, angle: -30, height: 0.09, width: 0.13, winding: 0.12 },
    { kind: "rough", height: 0.03, size: 0.45 },
  ],
  backdrop: { top: "#a9bd8c", bottom: "#6f8560" },
  light: { color: "#f6f7c4", strength: 3, from: [1.4, 7, 1.8] },
  fill: 0.46,
  tint: { sky: "#b5d690", ground: "#5c3a22", strength: 0.6 },
  mist: { color: "#d3e2b8", amount: 0.16, from: 0.35, to: 1.1 },
  ground: {
    sound: "leaves",
    color: "#4a2d20",
    crumbs: "#7a4c30",
    crumbsShow: 0.35,
    patches: [{ color: "#48602b", amount: 0.4, size: 0.3, fuzzy: true }],
    litter: { colors: ["#5b3a20", "#7c5b2a", "#3c2718"], amount: 0.55, size: 0.1, narrow: 0.5 },
    layers: [
      { to: 0.14, color: "#33201a", stones: { size: 0.07, dark: "#4b4038", light: "#8b7a68" } },
      { to: 0.26, color: "#7a3d27", streaks: "#94533a", wavy: 0.04 },
    ],
  },
  first: ["monstera", "calathea", "bromeliad", "palm", "vine", "fern", "wood-forest"],
  sample: [
    ["wood-forest", 0.18, 0, 1.3, 0.4],
    ["rock-river", 0.64, 0.3, 0.7],
    ["palm", -0.24, -0.56, 1.55],
    ["monstera", -0.55, -0.12, 1.7],
    ["monstera", 0.46, -0.44, 1.8],
    ["calathea", -0.24, 0.4, 1.1],
    ["calathea", 0.82, 0, 0.95],
    ["bromeliad", 0.3, 0.52, 0.95],
    ["fern", 0.04, -0.42, 1.2],
    ["fern", -0.72, 0.42, 0.85],
    ["vine", 0.1, 0.06, 1],
    ["baby-tears", 0.02, 0.76, 0.7],
  ],
} satisfies Landscape;
