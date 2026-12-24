import type { Landscape } from "../landscape";

export default {
  label: "Northern lights",
  group: "Winter",
  feel: "Too beautiful to go to sleep",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "mound", x: -0.5, z: -0.6, height: 0.26, width: 0.5 },
    { kind: "mound", x: 0.66, z: -0.3, height: 0.12, width: 0.4 },
    { kind: "mound", x: -0.06, z: 0.36, height: -0.3, width: 0.62 },
    { kind: "rough", height: 0.02, size: 0.7 },
  ],
  backdrop: { top: "#0b1230", bottom: "#1f4a62" },
  sky: {
    stars: 0.8,
    lights: { low: "#4df0a4", high: "#8a55d8", strength: 1.5 },
    horizon: { shape: "peaks", color: "#101b36", height: 0.13, shows: 0.95, from: 0.38 },
  },
  light: { color: "#bdf3e0", strength: 1.8, from: [-2.4, 5, -2.2] },
  fill: 0.24,
  tint: { sky: "#59d6a8", ground: "#6a4fc0", strength: 0.7 },
  dusting: { color: "#dff2f0", amount: 0.6 },
  water: { level: 0.38, shallow: "#2f8a7c", deep: "#0a1f36", clear: 0.12, mirror: 0.75 },
  ground: {
    sound: "snow",
    color: "#c3d6e2",
    crumbs: "#ffffff",
    crumbsShow: 0.45,
    fine: 2.6,
    layers: [
      { to: 0.14, color: "#1d3550", streaks: "#3f8f9a" },
      { to: 0.26, color: "#5f98b0", streaks: "#9fd0d4", wavy: 0.02 },
    ],
  },
  sounds: ["wind"],
  first: ["pine", "birch", "lichen", "rock-ice", "rock-craggy", "ornament-campfire"],
  sample: [
    ["pine", -0.5, -0.56, 1.7],
    ["pine", -0.8, -0.24, 1.2],
    ["pine", -0.16, -0.78, 1.15],
    ["ornament-tent-cloth", 0.52, -0.42, 1.1, -0.3],
    ["ornament-campfire-burning", 0.36, -0.06, 0.8],
    ["rock-ice-slabs", 0.62, 0.34, 0.7, 0.4],
  ],
} satisfies Landscape;
