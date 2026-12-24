import type { Landscape } from "../landscape";

export default {
  label: "Dawn in the valley",
  group: "Mountains and moors",
  feel: "You slept well",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.12 },
    { kind: "ridge", x: 0, z: 0, angle: 72, height: -0.4, width: 0.42, winding: 0.06 },
    { kind: "slope", towards: 90, height: 0.12 },
  ],
  backdrop: { top: "#8f9cc8", bottom: "#ffbf8a" },
  sky: {
    moon: { x: 0.04, y: 0.56, size: 0.085, color: "#fff3c9", halo: 0.5 },
    horizon: { shape: "peaks", color: "#a98fa3", height: 0.2, shows: 0.6, from: 0.38 },
  },
  light: { color: "#ffc07a", strength: 4.4, from: [0.5, 2.1, -4.8] },
  fill: 0.5,
  tint: { sky: "#c8c2e2", ground: "#8d8a56", strength: 0.65 },
  mist: { color: "#ffe6cc", amount: 1.15, from: 0.1, to: 0.62 },
  seasons: "meadow",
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
  first: ["willow", "ornament-tent", "grass", "feather-grass", "meadow-daisy", "clover"],
  sample: [
    ["willow", -0.52, -0.4, 1.75],
    ["ornament-tent-cloth", 0.56, -0.18, 1.45, -0.45],
    ["ornament-campfire-kettle", 0.36, 0.42, 0.75, 0.2],
    ["feather-grass", 0.24, -0.76, 0.95],
    ["feather-grass", 0.86, 0.2, 0.75],
    ["grass", -0.72, 0.22, 0.75],
    ["meadow-daisy", -0.5, 0.52, 0.7],
    ["clover", 0.66, 0.6, 0.6],
  ],
} satisfies Landscape;
