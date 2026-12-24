import type { Landscape } from "../landscape";

export default {
  label: "Lighthouse rock",
  group: "Coasts",
  feel: "Someone left the light on for you",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.2 },
    { kind: "table", x: 0.3, z: -0.3, height: 0.5, width: 0.46 },
    { kind: "rough", height: 0.03, size: 0.3 },
  ],
  backdrop: { top: "#18286a", bottom: "#ff9d6c" },
  dusk: true,
  sky: {
    stars: 0.35,
    horizon: { shape: "sea", color: "#3a3f78", height: 0.02, shows: 0.7, from: 0.42 },
    moon: { x: 0.005, y: 0.452, size: 0.042, color: "#fff3c8", halo: 0.32 },
  },
  light: { color: "#ffb184", strength: 2.1, from: [-4.2, 2.1, 1.4] },
  fill: 0.33,
  tint: { sky: "#6f7fd0", ground: "#c4705a", strength: 0.7 },
  wind: { strength: 1, pace: 1.1 },
  sea: true,
  ground: {
    sound: "pebbles",
    color: "#3d4048",
    crumbs: "#6d7078",
    crumbsShow: 0.4,
    patches: [{ color: "#66793f", amount: 0.85, size: 0.3, fuzzy: true, between: [0.56, 1.2] }],
    layers: [
      { to: 0.2, color: "#2f3238", stones: { size: 0.07, dark: "#34373d", light: "#6f747a" } },
      { to: 0.5, color: "#44484e", streaks: "#5f646a", wavy: 0.03 },
    ],
  },
  water: { level: 0.42, shallow: "#4f6f9c", deep: "#142a62", clear: 0.2, mirror: 0.62 },
  sounds: ["waves"],
  seasons: "coast",
  // The sea is too dark to see a shell on its floor.
  comes: { flower: 3, shoot: 3, feather: 2, flowers: ["thrift"], steepest: 1.3 },
  first: ["ornament-lighthouse", "thrift", "cushion", "dry-grass", "rock-basalt", "ornament-boat"],
  sample: [
    ["ornament-lighthouse-standing", 0.3, -0.34, 1.7, 0.2],
    ["rock-basalt-cluster", -0.4, -0.52, 1.15, 0.4],
    ["rock-basalt-broken", 0.66, -0.02, 1.1, 1.4],
    ["rock-basalt-low", -0.08, -0.22, 0.9, 2.2],
    ["dry-grass", 0.52, -0.1, 0.6],
    ["thrift", 0.2, -0.04, 0.75],
    ["ornament-paperboat-written", -0.24, 0.7, 0.9, 0.35],
  ],
} satisfies Landscape;
