import type { Landscape } from "../landscape";

export default {
  label: "Orchard corner",
  group: "Meadows and gardens",
  feel: "Ripe and unhurried",
  vessel: "bell",
  terrain: [
    { kind: "slope", towards: 130, height: 0.24 },
    { kind: "mound", x: 0.3, z: 0.3, height: -0.05, width: 0.35 },
  ],
  backdrop: { top: "#e2cfa6", bottom: "#f3dfae" },
  sky: { horizon: { shape: "hills", color: "#c2ab74", height: 0.12, shows: 0.6, from: 0.42 } },
  light: { color: "#ffd68e", strength: 3.2, from: [-4.6, 3.2, 1.8] },
  fill: 0.58,
  tint: { sky: "#dcd6c0", ground: "#9a7a3c", strength: 0.4 },
  specks: { color: "#fff2c4", count: 18, size: 0.01, from: 0.5, to: 1.6 },
  ground: {
    color: "#50392a",
    crumbs: "#7a5c42",
    crumbsShow: 0.3,
    patches: [{ color: "#7c8a3a", amount: 0.92, size: 0.5, fuzzy: true }],
    layers: [
      { to: 0.14, color: "#3a2a20", stones: { size: 0.05, dark: "#5f574a", light: "#a2977f" } },
      { to: 0.3, color: "#5e4230", streaks: "#745540", wavy: 0.03 },
    ],
  },
  sounds: ["birds"],
  first: ["apple", "grass", "meadow-daisy", "clover", "rose", "ornament-well"],
  sample: [
    ["apple", -0.2, -0.24, 1.7],
    ["grass", -0.72, -0.3, 0.85],
    ["grass", -0.62, 0.12, 0.7],
    ["grass", 0.34, -0.6, 0.9],
    ["grass", 0.06, -0.76, 0.85],
    ["grass", 0.8, 0, 0.7],
    ["grass", -0.14, 0.7, 0.55],
    ["meadow-daisy", 0.14, 0.14, 0.8],
    ["meadow-daisy", -0.44, 0.34, 0.8],
    ["meadow-daisy", 0.74, -0.44, 0.8],
    ["clover", 0.1, 0.56, 0.7],
    ["ornament-well-roofed", 0.46, 0.2, 1.05, -0.3],
  ],
} satisfies Landscape;
