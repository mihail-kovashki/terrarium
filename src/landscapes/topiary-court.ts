import type { Landscape } from "../landscape";

export default {
  label: "Topiary court",
  group: "Meadows and gardens",
  feel: "Formal, with a sense of humour",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "table", x: 0, z: 0, height: 0.09, width: 0.5 },
  ],
  backdrop: { top: "#bdd3e2", bottom: "#f0ecdd" },
  sky: { horizon: { shape: "trees", color: "#a7b8a0", height: 0.12, shows: 0.45, from: 0.43 } },
  light: { color: "#fff8e6", strength: 3, from: [3.2, 5.6, 2.6] },
  fill: 0.7,
  ground: {
    sound: "pebbles",
    color: "#d6c9ab",
    crumbs: "#f3ead3",
    crumbsShow: 0.4,
    fine: 2.2,
    patches: [{ color: "#6f8a3e", amount: 1, size: 0.5, fuzzy: true, between: [0.475, 1] }],
    layers: [
      { to: 0.12, color: "#6d5a45" },
      { to: 0.18, color: "#b8a888" },
      { to: 0.24, color: "#7c6750" },
      { to: 0.3, color: "#cdbf9f" },
    ],
  },
  first: ["box-ball", "cypress", "rose", "lavender", "tulip", "rock-river"],
  sample: [
    ["cypress", 0, -0.72, 1.2],
    ["cypress", -0.66, -0.44, 1],
    ["cypress", 0.66, -0.44, 1],
    ["box-ball", 0, 0, 1.6],
    ["box-ball", -0.74, 0.12, 0.85],
    ["box-ball", 0.74, 0.12, 0.85],
    ["box-ball", -0.44, 0.62, 0.75],
    ["box-ball", 0.44, 0.62, 0.75],
    ["rose", -0.3, -0.3, 0.7],
    ["rose", 0.3, -0.3, 0.7],
    ["lavender", -0.3, 0.22, 0.6],
    ["lavender", 0.3, 0.22, 0.6],
  ],
} satisfies Landscape;
