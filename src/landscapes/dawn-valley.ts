import type { Landscape } from "../landscape";

export default {
  label: "Dawn in the valley",
  group: "Mountains and moors",
  feel: "Beginning",
  terrain: [
    { kind: "level", height: 0.12 },
    { kind: "ridge", x: 0, z: 0, angle: 72, height: -0.4, width: 0.42, winding: 0.06 },
    { kind: "slope", towards: 90, height: 0.12 },
  ],
  backdrop: { top: "#b3bcd6", bottom: "#f8d3b0" },
  sky: {
    moon: { x: 0.12, y: 0.5, size: 0.045, color: "#fff2cf", halo: 0.4 },
    horizon: { shape: "peaks", color: "#a98fa3", height: 0.2, shows: 0.6, from: 0.38 },
  },
  light: { color: "#ffd2a0", strength: 3.2, from: [2.2, 2.6, -4.6] },
  fill: 0.66,
  tint: { sky: "#c8c2e2", ground: "#8d8a56", strength: 0.65 },
  mist: { color: "#fbe9da", amount: 0.7, from: 0.12, to: 0.72 },
  ground: {
    color: "#4a3a2b",
    crumbs: "#776148",
    crumbsShow: 0.35,
    patches: [
      { color: "#58703a", amount: 1, size: 0.5, fuzzy: true },
      { color: "#83904e", amount: 0.3, size: 0.2, fuzzy: true },
    ],
    layers: [{ to: 0.16, color: "#4b4136", stones: { size: 0.075, dark: "#5f5c56", light: "#a39e92" } }, { to: 0.4, color: "#503e2c", streaks: "#725b41", wavy: 0.03 }],
  },
  sounds: ["birds"],
  first: ["birch", "grass", "meadow-daisy", "clover", "poppy", "rock-craggy"],
  sample: [
    ["birch", -0.62, -0.4, 1.35],
    ["birch", -0.82, -0.06, 1],
    ["birch", 0.66, -0.5, 1.2],
    ["rock-craggy", 0.76, -0.02, 1],
    ["rock-craggy", -0.55, 0.14, 0.65],
    ["grass", 0.6, 0.36, 0.8],
    ["grass", -0.7, 0.4, 0.75],
    ["meadow-daisy", 0.48, 0.12, 0.7],
    ["poppy", -0.42, -0.16, 0.8],
    ["clover", 0.1, 0.55, 0.8],
  ],
} satisfies Landscape;
