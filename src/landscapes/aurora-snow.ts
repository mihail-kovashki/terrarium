import type { Landscape } from "../landscape";

export default {
  label: "Northern lights",
  group: "Winter",
  feel: "Wonder in the cold",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "mound", x: -0.5, z: -0.45, height: 0.24, width: 0.55 },
    { kind: "rough", height: 0.02, size: 0.7 },
  ],
  backdrop: { top: "#0d1630", bottom: "#28466a" },
  sky: {
    stars: 0.6,
    lights: { low: "#3fbf83", high: "#6a4fb0", strength: 0.75 },
    horizon: { shape: "peaks", color: "#141f38", height: 0.16, shows: 0.9, from: 0.38 },
  },
  light: { color: "#c9ecec", strength: 1.6, from: [-2, 6, -2.6] },
  fill: 0.3,
  tint: { sky: "#7fb3c4", ground: "#5a5f98", strength: 0.75 },
  dusting: { color: "#dfeaf6", amount: 0.6 },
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
  first: ["pine", "birch", "lichen", "rock-craggy", "wood-root"],
  sample: [
    ["pine", -0.5, -0.4, 1.4],
    ["pine", -0.12, -0.7, 1],
    ["pine", 0.6, -0.42, 1.15],
    ["pine", 0.78, -0.02, 0.7],
    ["rock-craggy", 0.12, 0, 0.95],
    ["rock-craggy", -0.7, 0.2, 0.65],
    ["wood-root", 0.25, 0.5, 0.8, 0.5],
  ],
} satisfies Landscape;
