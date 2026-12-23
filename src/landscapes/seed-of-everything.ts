import type { Landscape } from "../landscape";

export default {
  label: "The empty jar",
  group: "Imagined",
  feel: "Anything could happen",
  vessel: "bell",
  terrain: [
    { kind: "level", height: 0.06 },
    { kind: "rough", height: 0.008, size: 0.5 },
  ],
  backdrop: { top: "#e9ebe8", bottom: "#f4efe6" },
  light: { color: "#fff6e6", strength: 3.2, from: [-3, 5.5, 2.6] },
  fill: 0.68,
  wind: { strength: 0.3 },
  ground: {
    color: "#c9b79b",
    crumbs: "#e2d5bd",
    crumbsShow: 0.25,
    fine: 1.8,
    layers: [],
  },
  first: ["fern", "cactus", "poppy", "pine", "coral", "rock-river", "wood-forest"],
  sample: [
    ["fern", -0.75, 0.1, 0.5],
    ["cactus", -0.45, 0.1, 0.5],
    ["poppy", -0.15, 0.1, 0.55],
    ["pine", 0.15, 0.1, 0.5],
    ["toadstool", 0.45, 0.1, 0.5],
    ["tulip", 0.75, 0.1, 0.5],
  ],
} satisfies Landscape;
