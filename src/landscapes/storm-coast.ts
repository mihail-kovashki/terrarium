import type { Landscape } from "../landscape";

export default {
  label: "Coming storm",
  group: "Coasts",
  feel: "Charged, and safe behind glass",
  terrain: [
    { kind: "level", height: -0.14 },
    { kind: "table", x: -0.6, z: -0.3, height: 0.48, width: 0.62 },
  ],
  backdrop: { top: "#4b5660", bottom: "#c9c3a4" },
  sky: { horizon: { shape: "sea", color: "#4d5f68", height: 0.02, shows: 0.8, from: 0.45 } },
  light: { color: "#ffe7a8", strength: 3, from: [4.6, 2.8, 1.8] },
  fill: 0.5,
  tint: { sky: "#76848f", ground: "#8d8663", strength: 0.6 },
  ground: {
    sound: "grit",
    color: "#77746a",
    crumbs: "#a5a192",
    crumbsShow: 0.4,
    fine: 1.8,
    patches: [{ color: "#77753f", amount: 1, size: 0.4, fuzzy: true, between: [0.5, 1] }],
    pebbles: { size: 0.075, amount: 0.35, dark: "#4b4e50", light: "#93958f" },
    layers: [
      { to: 0.24, color: "#4c4d4b", wavy: 0.03, stones: { size: 0.095, dark: "#45484b", light: "#85888a" } },
      { to: 0.5, color: "#5a564c", streaks: "#37383a", wavy: 0.03 },
    ],
  },
  water: { level: 0.3, shallow: "#7d8d86", deep: "#2b3c42", clear: 0.16 },
  sounds: ["wind", "waves"],
  first: ["feather-grass", "dry-grass", "thrift", "rock-craggy", "wood-driftwood"],
  sample: [
    ["feather-grass", -0.62, -0.32, 1.35],
    ["feather-grass", -0.36, -0.55, 1.2],
    ["feather-grass", -0.8, 0, 1.05],
    ["dry-grass", -0.42, -0.08, 0.95],
    ["dry-grass", -0.62, 0.2, 0.8],
    ["rock-craggy", 0.12, 0.22, 1],
    ["rock-craggy", 0.32, -0.42, 1.2],
    ["rock-craggy", 0.66, 0.1, 0.65],
    ["wood-driftwood", 0.2, 0.62, 0.95, 0.3],
    ["thrift", -0.2, -0.3, 0.75],
  ],
} satisfies Landscape;
