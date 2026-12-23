import type { Landscape } from "../landscape";

export default {
  label: "Tree fern valley",
  group: "Woods",
  feel: "Before flowers existed",
  terrain: [
    { kind: "level", height: 0.16 },
    { kind: "ridge", x: 0.05, z: 0.1, angle: 62, height: -0.28, width: 0.42, winding: 0.06 },
    { kind: "rough", height: 0.02, size: 0.5 },
  ],
  backdrop: { top: "#8ea789", bottom: "#c9d3b4" },
  sky: { horizon: { shape: "hills", color: "#7f9a78", height: 0.24, shows: 0.5, from: 0.42 } },
  light: { color: "#f1f4cd", strength: 2.6, from: [-2.4, 6, 1.6] },
  fill: 0.56,
  tint: { sky: "#b2cda5", ground: "#5b3527", strength: 0.6 },
  mist: { color: "#dde6cf", amount: 0.3, from: 0.3, to: 1 },
  ground: {
    sound: "leaves",
    color: "#4b2a20",
    crumbs: "#74452f",
    crumbsShow: 0.35,
    patches: [{ color: "#567034", amount: 0.7, size: 0.36, fuzzy: true }],
    litter: { colors: ["#7a4a2a", "#5a3522", "#93683a"], amount: 0.35, size: 0.12, narrow: 0.25 },
    layers: [
      { to: 0.16, color: "#2e1915", wavy: 0.03 },
      { to: 0.34, color: "#6e3325", streaks: "#86493a", wavy: 0.03 },
    ],
  },
  sounds: ["drips"],
  first: ["tree-fern", "fern", "moss", "baby-tears", "vine", "rock-river", "wood-forest"],
  sample: [
    ["tree-fern", -0.4, -0.3, 1.7],
    ["tree-fern", 0.5, -0.36, 1.4],
    ["tree-fern", 0.04, -0.68, 1.2],
    ["rock-river-round", 0.24, 0.1, 1.05],
    ["wood-forest", -0.24, 0.36, 1, 2.7],
    ["fern", -0.72, 0.16, 0.8],
    ["fern", 0.72, 0.16, 0.8],
    ["fern", 0.14, -0.3, 0.75],
    ["moss", 0.44, 0.5, 0.65],
    ["moss", -0.16, -0.06, 0.7],
  ],
} satisfies Landscape;
