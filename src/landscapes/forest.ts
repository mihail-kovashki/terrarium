import type { Landscape } from "../landscape";

export default {
  label: "Mossy forest",
  feel: "Close, damp and lush",
  terrain: [
    { kind: "mound", x: -0.25, z: -0.42, height: 0.25, width: 0.46 },
    { kind: "mound", x: 0.45, z: 0.3, height: 0.07, width: 0.35 },
  ],
  backdrop: "#cfd3c4",
  light: { color: "#f3f0d2", strength: 2.1, from: [2.2, 6, 2.6] },
  fill: 0.6,
  ground: {
    color: "#43322a",
    crumbs: "#7c654b",
    crumbsShow: 0.34,
    stones: { dark: "#4f5049", light: "#a09c8f" },
  },
  first: ["moss", "fern", "vine", "rock-river", "wood-forest"],
} satisfies Landscape;
