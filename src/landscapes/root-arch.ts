import type { Landscape } from "../landscape";

export default {
  label: "Root arch",
  group: "Woods",
  feel: "Old and protective",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.06 },
    { kind: "ridge", x: 0, z: 0, angle: 82, height: -0.18, width: 0.26, winding: 0.08 },
    { kind: "rough", height: 0.025, size: 0.45 },
  ],
  backdrop: { top: "#5f7253", bottom: "#d8c98c" },
  sky: { horizon: { shape: "trees", color: "#5f7350", height: 0.28, shows: 0.55, from: 0.4 } },
  light: { color: "#ffe2a0", strength: 3.6, from: [-4.4, 3, -1.4] },
  fill: 0.44,
  tint: { sky: "#b8cf98", ground: "#5e4429", strength: 0.5 },
  mist: { color: "#f3e6b8", amount: 0.12, from: 0.36, to: 0.9 },
  specks: { color: "#fff0bf", count: 20, size: 0.011, from: 0.5, to: 1.7 },
  ground: {
    color: "#3a2a1f",
    crumbs: "#7c5f44",
    crumbsShow: 0.35,
    patches: [{ color: "#557a2f", amount: 0.72, size: 0.4, fuzzy: true, between: [0.4, 1] }],
    litter: { colors: ["#8a6238", "#a98547", "#64442a"], amount: 0.2, size: 0.06, narrow: 0.6 },
    layers: [
      { to: 0.15, color: "#2a1f18", stones: { size: 0.07, dark: "#4d493f", light: "#928a78" } },
      { to: 0.4, color: "#3c2c21", streaks: "#7a5c3e", wavy: 0.035 },
    ],
  },
  first: ["fern", "moss", "birch", "baby-tears", "brown-mushroom", "wood-rootarch", "rock-river"],
  sample: [
    ["wood-rootarch-arch", 0, -0.22, 1.7, 0.1],
    ["birch", -0.52, -0.62, 1.4],
    ["fern", -0.72, -0.1, 1.15],
    ["fern", 0.74, -0.3, 1.2],
    ["fern", 0.3, -0.76, 1.1],
    ["moss", -0.42, 0.22, 0.85],
    ["moss", 0.46, 0.2, 0.9],
    ["brown-mushroom", 0.0, 0.06, 0.8],
    ["baby-tears", 0.5, 0.56, 0.8],
    ["rock-river", -0.4, 0.58, 0.7],
  ],
} satisfies Landscape;
