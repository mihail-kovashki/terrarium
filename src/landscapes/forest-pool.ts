import type { Landscape } from "../landscape";
import forest from "./forest";

export default {
  label: "Forest pool",
  group: "Water",
  feel: "Mind the wet stones",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.07 },
    { kind: "mound", x: 0.14, z: 0.42, height: -0.4, width: 0.66 },
    { kind: "mound", x: -0.5, z: -0.62, height: 0.24, width: 0.42 },
    { kind: "ridge", x: 0.14, z: 0.32, angle: 8, height: 0.24, width: 0.17 },
  ],
  backdrop: { top: "#c3cbbb", bottom: "#aab5a2" },
  light: { color: "#eaf0d0", strength: 1.9, from: [-2.4, 5.4, 1.2] },
  fill: 0.55,
  seasons: "woodland",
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
  first: ["water-lily", "fern", "moss", "ornament-step", "wood-mossbranch", "toadstool"],
  sample: [
    ["wood-mossbranch-leaning", -0.44, -0.32, 1.5, 0.4],
    ["ornament-step-a", -0.36, 0.38, 1.05],
    ["ornament-step-b", -0.02, 0.34, 1.05],
    ["ornament-step-c", 0.32, 0.29, 1.05],
    ["ornament-step-a", 0.64, 0.24, 1],
    ["fern", -0.74, -0.6, 1.25],
    ["fern", 0.3, -0.76, 1.2],
    ["fern", 0.86, -0.3, 0.8],
    ["moss", 0.1, -0.5, 0.65],
    ["toadstool", 0.62, -0.46, 0.75],
    ["water-lily", 0.36, 0.7, 0.85],
  ],
} satisfies Landscape;
