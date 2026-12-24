import type { Landscape } from "../landscape";

export default {
  label: "Salt mirror",
  group: "Far places",
  feel: "The line ends in the sky",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "mound", x: 0, z: -0.62, height: 0.07, width: 0.36 },
  ],
  backdrop: { top: "#5d74c0", bottom: "#ffc3a0" },
  sky: {
    moon: { x: 0.42, y: 0.5, size: 0.055, color: "#fff0c9", halo: 0.3 },
    horizon: { shape: "hills", color: "#8a6f9f", height: 0.07, shows: 0.75, from: 0.44 },
  },
  light: { color: "#ffcfa8", strength: 2.8, from: [3.6, 2.4, -3.2] },
  fill: 0.95,
  tint: { sky: "#b3b9ea", ground: "#f2cfc9", strength: 0.6 },
  night: { glow: "stars", noFireflies: true },
  ground: {
    sound: "grit",
    color: "#e6e2e4",
    crumbs: "#ffffff",
    crumbsShow: 0.5,
    fine: 2.6,
    gloss: 0.5,
    cracks: { size: 0.28, width: 0.012, color: "#fbf9fa" },
    layers: [
      { to: 0.12, color: "#d3ccd2", streaks: "#f4f1f3" },
      { to: 0.3, color: "#f1edef", streaks: "#dcd3da" },
    ],
  },
  water: { level: 0.4, shallow: "#b9a9d0", deep: "#7a7fc0", clear: 0.12, mirror: 0.72 },
  first: ["ornament-rail", "rock-limestone", "dry-grass", "rock-pebbles", "cactus", "rock-quartz"],
  sample: [
    ["ornament-rail-straight", -0.5, 0.36, 0.95, 0.35],
    ["ornament-rail-cart", 0.34, 0.04, 1.35, 0.35],
    ["rock-quartz-block", -0.56, -0.56, 0.95],
    ["rock-limestone-round", 0.36, -0.66, 0.7],
    ["dry-grass", -0.78, -0.28, 0.6],
    ["dry-grass", 0.62, -0.56, 0.55],
    ["rock-pebbles", 0.62, 0.52, 0.55],
  ],
} satisfies Landscape;
