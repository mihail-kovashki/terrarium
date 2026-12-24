import type { Landscape } from "../landscape";

export default {
  label: "Orchid branch",
  group: "Woods",
  feel: "Suspended and precious",
  retired: true,
  vessel: "bell",
  terrain: [
    { kind: "level", height: -0.08 },
    { kind: "mound", x: -0.2, z: -0.2, height: 0.12, width: 0.5 },
  ],
  backdrop: { top: "#8d7f86", bottom: "#d3b9a4" },
  light: { color: "#ffe9cf", strength: 2.7, from: [1, 7, 1.6] },
  fill: 0.5,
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
  seasons: "tropics",
  first: ["orchid", "bromeliad", "vine", "baby-tears", "fern", "wood-root", "wood-driftwood"],
  sample: [
    ["wood-root-long", -0.02, -0.2, 1.7, 0.5],
    ["wood-driftwood-long", 0.1, -0.22, 1.7, 1.6],
    ["orchid", -0.14, -0.22, 1.7],
    ["orchid", 0.36, -0.16, 1.7],
    ["orchid", -0.5, 0.08, 1.5],
    ["orchid", 0.12, 0.2, 1.35],
    ["bromeliad", 0.62, 0.22, 1.1],
    ["baby-tears", -0.16, 0.5, 0.8],
    ["fern", -0.6, -0.5, 1.3],
    ["calathea", 0.78, -0.3, 0.9],
  ],
} satisfies Landscape;
