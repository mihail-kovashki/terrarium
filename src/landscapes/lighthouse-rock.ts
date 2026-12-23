import type { Landscape } from "../landscape";

export default {
  label: "Lighthouse rock",
  group: "Coasts",
  feel: "Someone is watching over you",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.16 },
    { kind: "table", x: 0.02, z: -0.16, height: 0.44, width: 0.6 },
    { kind: "rough", height: 0.03, size: 0.3 },
  ],
  backdrop: { top: "#141d3d", bottom: "#b5706c" },
  sky: { stars: 0.4, horizon: { shape: "sea", color: "#2c3354", height: 0.02, shows: 0.8, from: 0.4 } },
  light: { color: "#8fa3dc", strength: 0.95, from: [-2.6, 4.6, 2] },
  fill: 0.22,
  tint: { sky: "#5666a8", ground: "#4a3d4c", strength: 0.6 },
  wind: { strength: 1, pace: 1.1 },
  ground: {
    sound: "pebbles",
    color: "#4c4f55",
    crumbs: "#777b80",
    crumbsShow: 0.4,
    patches: [{ color: "#5b7040", amount: 0.8, size: 0.3, fuzzy: true, between: [0.6, 1.2] }],
    pebbles: { size: 0.06, amount: 0.3, dark: "#36393f", light: "#868b90" },
    layers: [
      { to: 0.2, color: "#2f3238", stones: { size: 0.07, dark: "#34373d", light: "#6f747a" } },
      { to: 0.5, color: "#44484e", streaks: "#5f646a", wavy: 0.03 },
    ],
  },
  water: { level: 0.42, shallow: "#3f6078", deep: "#0d1a33", clear: 0.2, mirror: 0.45 },
  sounds: ["waves"],
  first: ["ornament-lighthouse", "thrift", "cushion", "dry-grass", "rock-basalt", "ornament-boat"],
  sample: [
    ["ornament-lighthouse-standing", 0.04, -0.22, 1.6, 0.2],
    ["rock-basalt-low", 0.6, -0.32, 1.1, 0.4],
    ["rock-basalt-broken", -0.6, 0.02, 1, 1.4],
    ["dry-grass", -0.3, -0.36, 0.75],
    ["dry-grass", 0.34, -0.02, 0.6],
    ["thrift", -0.24, 0.08, 0.7],
    ["cushion", 0.16, 0.16, 0.55],
    ["thrift", -0.02, 0.24, 0.5],
  ],
} satisfies Landscape;
