import type { Landscape } from "../landscape";

export default {
  label: "Orchid branch",
  group: "Woods",
  feel: "Suspended and precious",
  terrain: [
    { kind: "level", height: -0.08 },
    { kind: "mound", x: -0.2, z: -0.2, height: 0.12, width: 0.5 },
  ],
  backdrop: { top: "#e7d3cf", bottom: "#c9b7a2" },
  light: { color: "#ffe9cf", strength: 2.7, from: [1, 7, 1.6] },
  fill: 0.62,
  tint: { sky: "#ecd8d6", ground: "#7c5a3e", strength: 0.4 },
  mist: { color: "#f3e3da", amount: 0.12, from: 0.4, to: 1.4 },
  ground: {
    sound: "leaves",
    color: "#54392a",
    crumbs: "#80593e",
    crumbsShow: 0.5,
    fine: 0.8,
    litter: { colors: ["#6b4630", "#8d6243", "#4b3223"], amount: 0.85, size: 0.09, narrow: 0.7 },
    layers: [
      { to: 0.14, color: "#201d1c", stones: { size: 0.06, dark: "#1c1a1a", light: "#454242" } },
      { to: 0.26, color: "#6a4a35", streaks: "#8a6448", wavy: 0.03 },
    ],
  },
  first: ["orchid", "bromeliad", "vine", "baby-tears", "fern", "wood-root", "wood-driftwood"],
  sample: [
    ["wood-root-long", -0.02, -0.18, 1.8, 0.5],
    ["wood-driftwood-long", 0.1, -0.2, 1.4, 1.6],
    ["orchid", -0.16, -0.2, 1.35],
    ["orchid", 0.32, -0.12, 1.15],
    ["orchid", -0.5, 0.12, 0.95],
    ["bromeliad", 0.56, 0.2, 0.85],
    ["vine", 0.04, -0.06, 0.7],
    ["baby-tears", -0.12, 0.42, 0.6],
    ["fern", -0.62, -0.46, 0.9],
  ],
} satisfies Landscape;
