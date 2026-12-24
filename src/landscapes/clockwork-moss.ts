import type { Landscape } from "../landscape";

export default {
  label: "Sunken machine",
  group: "Imagined",
  feel: "Rust can be beautiful",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.04 },
    { kind: "mound", x: -0.4, z: -0.4, height: 0.2, width: 0.5 },
    { kind: "rough", height: 0.035, size: 0.35 },
  ],
  daylit: true,
  backdrop: { top: "#2f3a2c", bottom: "#b08a4c" },
  light: { color: "#ffd48a", strength: 3.4, from: [3, 4.6, 1.4] },
  fill: 0.38,
  tint: { sky: "#b9b070", ground: "#4f6a34", strength: 0.6 },
  mist: { color: "#e6cf96", amount: 0.45, from: 0.35, to: 1 },
  wind: { strength: 0.12 },
  ground: {
    color: "#7a4526",
    crumbs: "#b8763f",
    crumbsShow: 0.5,
    patches: [{ color: "#4f7030", amount: 0.72, size: 0.4, fuzzy: true }],
    layers: [
      { to: 0.2, color: "#4a3526", stones: { size: 0.06, dark: "#4d4238", light: "#9c7a4a" } },
      { to: 0.5, color: "#6d3d22", streaks: "#9d5c30", wavy: 0.03 },
    ],
  },
  sounds: ["drips"],
  first: ["ornament-cog", "fern", "moss", "vine", "bronze-fern", "brown-mushroom"],
  sample: [
    ["ornament-cog-standing", -0.28, -0.36, 1.8, 0.3],
    ["ornament-cog-sunken", 0.52, -0.16, 1.25, -0.5],
    ["ornament-cog-works", -0.1, 0.38, 0.9, 0.4],
    ["fern", 0.16, -0.72, 1],
    ["fern", -0.82, -0.08, 0.75],
    ["vine", -0.56, -0.1, 0.9],
    ["fern", 0.62, 0.42, 0.55],
    ["brown-mushroom", -0.5, 0.42, 0.7],
  ],
} satisfies Landscape;
