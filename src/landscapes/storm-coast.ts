import type { Landscape } from "../landscape";

export default {
  label: "Coming storm",
  group: "Coasts",
  feel: "Charged, and safe behind glass",
  terrain: [
    { kind: "level", height: -0.14 },
    { kind: "table", x: -0.6, z: -0.3, height: 0.48, width: 0.62 },
  ],
  backdrop: { top: "#343f4b", bottom: "#d8c98f" },
  sky: { horizon: { shape: "sea", color: "#4d5f68", height: 0.02, shows: 0.8, from: 0.45 } },
  light: { color: "#ffe7a8", strength: 3, from: [4.6, 2.8, 1.8] },
  fill: 0.5,
  tint: { sky: "#76848f", ground: "#8d8663", strength: 0.6 },
  wind: { strength: 2.2, pace: 1.7 },
  ground: {
    sound: "grit",
    color: "#3f4649",
    crumbs: "#6d777a",
    crumbsShow: 0.4,
    fine: 1.8,
    gloss: 0.6,
    patches: [{ color: "#70703a", amount: 1, size: 0.4, fuzzy: true, between: [0.5, 1] }],
    pebbles: { size: 0.075, amount: 0.35, dark: "#4b4e50", light: "#93958f" },
    layers: [
      { to: 0.24, color: "#4c4d4b", wavy: 0.03, stones: { size: 0.095, dark: "#45484b", light: "#85888a" } },
      { to: 0.5, color: "#5a564c", streaks: "#37383a", wavy: 0.03 },
    ],
  },
  water: { level: 0.34, shallow: "#5f7d80", deep: "#15272f", clear: 0.12, mirror: 0.35 },
  sounds: ["wind", "waves"],
  first: ["feather-grass", "dry-grass", "thrift", "rock-basalt", "rock-pebbles", "wood-driftwood"],
  sample: [
    ["feather-grass", -0.6, -0.34, 1.45],
    ["feather-grass", -0.36, -0.52, 1.3],
    ["feather-grass", -0.78, -0.02, 1.15],
    ["feather-grass", -0.44, -0.08, 1.05],
    ["rock-basalt-cluster", 0.38, -0.3, 1.5, 0.7],
    ["rock-basalt-low", 0.66, 0.2, 0.9, 2],
    ["rock-pebbles", 0.1, 0.44, 0.8],
    ["thrift", -0.62, 0.24, 0.75],
  ],
} satisfies Landscape;
