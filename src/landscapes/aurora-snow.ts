import type { Landscape } from "../landscape";

export default {
  label: "Northern lights",
  group: "Winter",
  feel: "Wonder in the cold",
  retired: true,
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.12 },
    { kind: "ridge", x: 0, z: -0.62, angle: 8, height: 0.4, width: 0.42, winding: 0.12 },
    { kind: "mound", x: -0.85, z: 0.1, height: 0.24, width: 0.4 },
    { kind: "rough", height: 0.02, size: 0.7 },
  ],
  backdrop: { top: "#0d1630", bottom: "#28466a" },
  sky: {
    stars: 0.6,
    lights: { low: "#3fbf83", high: "#6a4fb0", strength: 1.1 },
    horizon: { shape: "peaks", color: "#141f38", height: 0.16, shows: 0.9, from: 0.38 },
  },
  light: { color: "#c9ecec", strength: 1.6, from: [-2, 6, -2.6] },
  fill: 0.3,
  tint: { sky: "#7fb3c4", ground: "#5a5f98", strength: 0.75 },
  dusting: { color: "#dfeaf6", amount: 0.6 },
  water: { level: 0.34, shallow: "#3f6f8c", deep: "#0b1a34", clear: 0.1, mirror: 0.6 },
  ground: {
    sound: "snow",
    color: "#c3cfe2",
    crumbs: "#ffffff",
    crumbsShow: 0.45,
    fine: 2.6,
    layers: [
      { to: 0.14, color: "#233a55", streaks: "#4f7fa3" },
      { to: 0.26, color: "#6f9dbd", streaks: "#a7c9dd", wavy: 0.02 },
    ],
  },
  sounds: ["wind"],
  first: ["pine", "birch", "lichen", "rock-ice", "rock-craggy", "wood-root"],
  sample: [
    ["rock-ice-shards", 0.34, -0.44, 1.7, 0.7],
    ["pine", -0.42, -0.6, 1.3],
    ["pine", -0.72, -0.34, 0.95],
    ["pine", 0.8, -0.34, 0.8],
    ["rock-craggy", -0.12, -0.24, 0.8],
    ["rock-ice-block", 0.5, 0.26, 0.75],
    ["wood-root", -0.6, 0.3, 0.75, 0.5],
  ],
} satisfies Landscape;
