import type { Landscape } from "../landscape";

export default {
  label: "Tea garden path",
  group: "Meadows and gardens",
  feel: "Humble and expectant",
  vessel: "bowl",
  terrain: [
    { kind: "slope", towards: 95, height: 0.26 },
    { kind: "ridge", x: 0.02, z: 0, angle: 78, height: -0.09, width: 0.17, winding: 0.16 },
    { kind: "mound", x: -0.55, z: -0.3, height: 0.12, width: 0.34 },
  ],
  backdrop: { top: "#6d776c", bottom: "#b7a987" },
  sky: { horizon: { shape: "trees", color: "#7a7c65", height: 0.16, shows: 0.5, from: 0.42 } },
  light: { color: "#ffd9a0", strength: 2.6, from: [-4, 3.4, 1.6] },
  fill: 0.46,
  tint: { sky: "#9fb3a3", ground: "#5c5033", strength: 0.5 },
  ground: {
    color: "#3a2f26",
    crumbs: "#5f5140",
    crumbsShow: 0.35,
    patches: [{ color: "#55712f", amount: 0.8, size: 0.32, fuzzy: true }],
    layers: [
      { to: 0.12, color: "#6e6a60", stones: { size: 0.04, dark: "#5b5850", light: "#a19c8e" } },
      { to: 0.3, color: "#2c231c", streaks: "#40342a", wavy: 0.03 },
    ],
  },
  sounds: ["stream"],
  first: ["moss", "maple", "fern", "bamboo", "rock-river", "ornament-lantern"],
  sample: [
    ["ornament-lantern-tall", 0.3, -0.42, 1.25, 0.4],
    ["rock-river-flat", 0.02, 0.76, 0.62],
    ["rock-river-flat", 0.2, 0.48, 0.58, 1.2],
    ["rock-river-flat", 0.06, 0.2, 0.55, 2.2],
    ["rock-river-flat", -0.12, -0.04, 0.5, 0.6],
    ["rock-river-flat", -0.02, -0.3, 0.48, 1.8],
    ["maple", -0.56, -0.34, 1.4],
    ["fern", 0.68, -0.26, 0.95],
    ["fern", -0.7, 0.2, 0.7],
    ["moss", 0.58, 0.16, 0.8],
    ["moss", -0.42, 0.46, 0.75],
    ["bamboo", 0.02, -0.82, 1],
  ],
} satisfies Landscape;
