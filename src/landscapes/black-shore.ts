import type { Landscape } from "../landscape";

export default {
  label: "Black shore",
  group: "Coasts",
  feel: "Stark and windswept",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "slope", towards: 135, height: 0.42 },
  ],
  backdrop: { top: "#8796a0", bottom: "#dfe2df" },
  sky: { horizon: { shape: "sea", color: "#8d989e", height: 0.02, shows: 0.7, from: 0.45 } },
  light: { color: "#f1f4f6", strength: 1.7, from: [-2.4, 5, 2.6] },
  fill: 0.95,
  wind: { strength: 1.1, pace: 1.2 },
  sea: true,
  ground: {
    sound: "sand",
    color: "#2e3033",
    crumbs: "#5a5e62",
    crumbsShow: 0.25,
    fine: 2.8,
    ripples: { size: 0.055, depth: 0.5, towards: 200 },
    pebbles: { size: 0.05, amount: 0.06, dark: "#232528", light: "#85898c" },
    // Surf, where the sea has just drawn back.
    patches: [{ color: "#f3f6f5", amount: 0.85, size: 0.34, between: [0.29, 0.345] }],
    layers: [
      { to: 0.1, color: "#1b1c1f" },
      { to: 0.17, color: "#46494d", wavy: 0.02 },
      { to: 0.185, color: "#dfe0dc", wavy: 0.02 },
      { to: 0.26, color: "#232427", streaks: "#3b3e42", wavy: 0.02 },
    ],
  },
  water: { level: 0.3, shallow: "#7d8f94", deep: "#273338", clear: 0.16, mirror: 0.3 },
  sounds: ["waves"],
  seasons: "coast",
  first: ["dry-grass", "thrift", "lichen", "wood-driftwood", "rock-pebbles", "ornament-shell"],
  sample: [
    ["wood-driftwood-long", -0.08, -0.06, 2.1, 0.35],
    ["dry-grass", -0.76, -0.4, 1.1],
    ["dry-grass", -0.5, -0.68, 1.2],
    ["feather-grass", -0.66, -0.56, 1.1],
    ["rock-pebbles", 0.44, 0.36, 0.7],
    ["ornament-shell-b", -0.3, 0.42, 0.9, 0.4],
  ],
} satisfies Landscape;
