import type { Landscape } from "../landscape";
import forest from "./forest";

export default {
  label: "Forest pool",
  group: "Water",
  feel: "A held breath",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.07 },
    { kind: "mound", x: 0.14, z: 0.42, height: -0.4, width: 0.66 },
    { kind: "mound", x: -0.5, z: -0.62, height: 0.24, width: 0.42 },
  ],
  backdrop: { top: "#c3cbbb", bottom: "#aab5a2" },
  light: { color: "#eaf0d0", strength: 1.9, from: [-2.4, 5.4, 1.2] },
  fill: 0.55,
  ground: {
    ...forest.ground,
    patches: [
      { color: "#2f2722", amount: 0.7, size: 0.3, between: [0.3, 0.45] },
      { color: "#5d7440", amount: 0.62, size: 0.34, between: [0.47, 0.95], fuzzy: true },
    ],
    pebbles: { size: 0.06, amount: 0.3, dark: "#4f5049", light: "#a09c8f" },
    litter: { colors: ["#7a5a38", "#8c7443", "#5c4630"], amount: 0.08, size: 0.05, narrow: 0.45 },
  },
  water: { level: 0.4, shallow: "#3f4537", deep: "#0d1a18", clear: 0.11 },
  sounds: ["birds"],
  seasons: "woodland",
  first: ["water-lily", "fern", "moss", "rock-river", "wood-forest", "vine"],
  sample: [
    ["wood-forest", -0.42, 0.02, 1.3, 0.5],
    ["rock-river", 0.72, -0.42, 1.25, 0.6],
    ["rock-river", 0.42, -0.08, 0.7, 2],
    ["rock-river", -0.42, 0.62, 0.75, 1],
    ["fern", -0.5, -0.66, 1.4],
    ["fern", 0.3, -0.84, 1.1],
    ["fern", 0.9, 0.05, 0.75],
    ["moss", -0.82, 0.12, 1.1],
    ["moss", -0.1, -0.68, 1.1],
    ["moss", -0.72, 0.5, 0.8],
    ["water-lily", 0.5, 0.42, 0.95],
  ],
} satisfies Landscape;
