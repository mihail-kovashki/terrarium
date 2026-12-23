import type { Landscape } from "../landscape";

export default {
  label: "Pebble beach",
  group: "Coasts",
  feel: "Smooth, cool and easy to sort",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "terraces", towards: 100, steps: 3, height: 0.42 },
  ],
  backdrop: { top: "#cbd5d8", bottom: "#eef0ea" },
  light: { color: "#fdf6ea", strength: 1.8, from: [-3, 5, 2.4] },
  fill: 0.95,
  tint: { sky: "#d4e0e8", ground: "#b9b7ac", strength: 0.4 },
  ground: {
    sound: "pebbles",
    color: "#8b8d8a",
    crumbs: "#c3c4be",
    crumbsShow: 0.4,
    fine: 1.6,
    pebbles: { size: 0.085, amount: 0.95, dark: "#6b7276", light: "#d5d3ca" },
    layers: [
      { to: 0.12, color: "#7c7d79", stones: { size: 0.035, dark: "#6f7577", light: "#cdcbc2" } },
      { to: 0.26, color: "#77797a", stones: { size: 0.06, dark: "#687074", light: "#d2d0c7" } },
      { to: 0.5, color: "#737678", stones: { size: 0.1, dark: "#626a6f", light: "#d8d6cd" } },
    ],
  },
  water: { level: 0.29, shallow: "#a9c0bf", deep: "#557377", clear: 0.3 },
  first: ["rock-river", "wood-driftwood", "dry-grass", "thrift", "lichen"],
  sample: [
    ["wood-driftwood", 0.1, -0.12, 1.6, 0.25],
    ["rock-river", -0.58, -0.5, 1.5],
    ["rock-river", -0.16, -0.66, 1.15],
    ["rock-river", -0.68, -0.04, 0.85],
    ["rock-river", 0.66, -0.34, 0.95],
    ["rock-river", -0.4, 0.2, 0.7],
    ["rock-river", 0.3, 0.3, 0.55],
    ["rock-river", 0.56, 0.24, 0.45],
    ["rock-river", 0, 0.5, 0.4],
    ["dry-grass", 0.24, -0.74, 1],
    ["dry-grass", 0.5, -0.66, 0.8],
    ["thrift", -0.36, -0.34, 0.6],
  ],
} satisfies Landscape;
