import type { Landscape } from "../landscape";

export default {
  label: "Basalt coast",
  group: "Coasts",
  feel: "Monumental and orderly",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "slope", towards: 150, height: 0.42 },
    { kind: "rough", height: 0.015, size: 0.4 },
  ],
  backdrop: { top: "#7d8f9e", bottom: "#e6e6dc" },
  sky: { horizon: { shape: "sea", color: "#6f8793", height: 0.02, shows: 0.8, from: 0.45 } },
  light: { color: "#fff4e0", strength: 2.9, from: [4.4, 3.6, 1.6] },
  fill: 0.66,
  ground: {
    sound: "grit",
    color: "#2d2f32",
    crumbs: "#5d6165",
    crumbsShow: 0.35,
    fine: 1.6,
    patches: [{ color: "#66803a", amount: 0.7, size: 0.4, fuzzy: true, between: [0.47, 1] }],
    pebbles: { size: 0.06, amount: 0.25, dark: "#1f2124", light: "#73777a" },
    layers: [
      { to: 0.24, color: "#26282b", stones: { size: 0.13, dark: "#2f3236", light: "#62676c" } },
      { to: 0.34, color: "#3a3d40", wavy: 0.02 },
    ],
  },
  water: { level: 0.37, shallow: "#6fa3a6", deep: "#1c4a59", clear: 0.2 },
  sounds: ["waves"],
  seasons: "coast",
  first: ["thrift", "grass", "feather-grass", "rock-basalt", "wood-driftwood", "lichen"],
  sample: [
    ["rock-basalt-cluster", -0.42, -0.4, 1.7, 0.3],
    ["rock-basalt-low", 0.24, -0.5, 1.7, 0.8],
    ["rock-basalt-broken", 0.5, 0.2, 1.3],
    ["rock-basalt-broken", -0.2, 0.36, 1.05, 1.4],
    ["thrift", -0.72, 0.1, 1.05],
    ["thrift", -0.5, 0.36, 0.85],
    ["grass", -0.82, -0.18, 0.8],
    ["feather-grass", -0.14, -0.84, 0.95],
  ],
} satisfies Landscape;
