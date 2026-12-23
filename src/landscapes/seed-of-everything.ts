import type { Landscape } from "../landscape";

export default {
  label: "The empty jar",
  group: "Imagined",
  feel: "Whatever you make of it",
  terrain: [{ kind: "level", height: -0.04 }],
  backdrop: { top: "#e9e7e1", bottom: "#f2f0ea" },
  light: { color: "#fffdf8", strength: 2.4, from: [2.6, 6, 3] },
  fill: 0.8,
  ground: {
    color: "#6b5a4a",
    crumbs: "#94806a",
    crumbsShow: 0.4,
    layers: [{ to: 0.14, color: "#5a4c40", stones: { size: 0.06, dark: "#827b70", light: "#c4bdaf" } }],
  },
  first: ["moss", "fern", "succulent", "grass", "rock-river", "wood-driftwood"],
  sample: [
    ["fern", 0, -0.02, 0.62],
    ["rock-river", 0.32, 0.16, 0.6],
    ["moss", -0.3, 0.2, 0.6],
    ["grass", -0.12, -0.36, 0.6],
    ["rock-river", 0.42, 0.02, 0.6],
    ["grass", 0.3, -0.28, 0.6],
  ],
} satisfies Landscape;
