import type { Landscape } from "../landscape";

export default {
  label: "Black shore",
  group: "Coasts",
  feel: "Stark and windswept",
  terrain: [
    { kind: "level", height: -0.1 },
    { kind: "slope", towards: 160, height: 0.4 },
  ],
  backdrop: { top: "#a9b1b5", bottom: "#d9dcdb" },
  sky: { horizon: { shape: "sea", color: "#8d989e", height: 0.02, shows: 0.7, from: 0.45 } },
  light: { color: "#f1f4f6", strength: 1.7, from: [-2.4, 5, 2.6] },
  fill: 0.95,
  ground: {
    sound: "sand",
    color: "#2e3033",
    crumbs: "#5a5e62",
    crumbsShow: 0.25,
    fine: 2.8,
    ripples: { size: 0.055, depth: 0.5, towards: 200 },
    pebbles: { size: 0.05, amount: 0.06, dark: "#232528", light: "#85898c" },
    layers: [
      { to: 0.1, color: "#1b1c1f" },
      { to: 0.17, color: "#46494d", wavy: 0.02 },
      { to: 0.185, color: "#dfe0dc", wavy: 0.02 },
      { to: 0.26, color: "#232427", streaks: "#3b3e42", wavy: 0.02 },
    ],
  },
  water: { level: 0.27, shallow: "#7d8f94", deep: "#273338", clear: 0.16 },
  first: ["dry-grass", "thrift", "wood-driftwood", "rock-craggy", "rock-river", "lichen"],
  sample: [
    ["wood-driftwood", -0.22, -0.2, 1.45, 0.4],
    ["wood-driftwood", -0.1, -0.28, 1.2, 2.2],
    ["wood-driftwood", 0.05, 0.16, 0.85, 1.2],
    ["rock-craggy", -0.6, -0.55, 1.4],
    ["rock-river", 0.45, 0.3, 0.7],
    ["rock-river", 0.62, 0.08, 0.6],
    ["dry-grass", -0.82, 0, 1.15],
    ["dry-grass", -0.66, 0.36, 0.85],
    ["dry-grass", -0.2, -0.76, 1.1],
    ["thrift", -0.45, 0.55, 0.8],
  ],
} satisfies Landscape;
