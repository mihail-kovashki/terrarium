import type { Landscape } from "../landscape";

export default {
  label: "Walled garden",
  group: "Meadows and gardens",
  feel: "Sheltered and generous",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0 },
    { kind: "slope", towards: 95, height: 0.12 },
  ],
  backdrop: { top: "#a9c8d8", bottom: "#f6dcb2" },
  sky: { horizon: { shape: "trees", color: "#a6b08a", height: 0.15, shows: 0.5, from: 0.42 } },
  light: { color: "#ffe3b0", strength: 3.2, from: [-3.4, 4, 3] },
  fill: 0.62,
  tint: { sky: "#cddbe0", ground: "#b98a5c", strength: 0.4 },
  ground: {
    color: "#3f2d22",
    crumbs: "#6f5540",
    crumbsShow: 0.4,
    patches: [{ color: "#718a3c", amount: 0.6, size: 0.5, fuzzy: true }],
    layers: [
      { to: 0.17, color: "#a5563a", stones: { size: 0.09, dark: "#8e4630", light: "#c47c58" } },
      { to: 0.34, color: "#3b2a20", streaks: "#523c2d", wavy: 0.02 },
    ],
  },
  seasons: "meadow",
  first: ["rose", "lavender", "box-ball", "tulip", "meadow-daisy", "ornament-wall", "ornament-pot"],
  sample: [
    ["ornament-wall-long", -0.14, -0.6, 1.7, 0.1],
    ["ornament-wall-corner", 0.68, -0.12, 0.8, -0.9],
    ["rose", -0.6, -0.26, 1.2],
    ["rose", 0.34, -0.36, 1.1],
    ["box-ball", -0.12, -0.08, 0.85],
    ["lavender", -0.66, 0.2, 0.9],
    ["lavender", -0.4, 0.3, 0.9],
    ["lavender", -0.12, 0.38, 0.9],
    ["tulip", 0.62, 0.16, 0.9],
    ["tulip", 0.42, 0.24, 0.8],
    ["ornament-pot-up", 0.3, 0.6, 1],
    ["meadow-daisy", -0.3, 0.7, 0.75],
    ["clover", 0.02, 0.72, 0.65],
  ],
} satisfies Landscape;
