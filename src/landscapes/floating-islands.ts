import type { Landscape } from "../landscape";

export default {
  label: "Floating islands",
  group: "Imagined",
  feel: "Light-hearted",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.2 },
    { kind: "rough", height: 0.03, size: 0.5 },
  ],
  backdrop: { top: "#5aa7dc", bottom: "#ffe3c2" },
  light: { color: "#fff2d8", strength: 3.4, from: [-3, 5, 2.4] },
  fill: 0.72,
  tint: { sky: "#cfe8ff", ground: "#ffe9d2", strength: 0.5 },
  mist: { color: "#ffffff", amount: 1.7, from: 0.2, to: 0.52 },
  wind: { strength: 0.6 },
  ground: {
    color: "#dfe9ef",
    crumbs: "#ffffff",
    crumbsShow: 0.3,
    fine: 2.6,
    layers: [{ to: 0.6, color: "#c4d8e4", streaks: "#eef5f8", wavy: 0.05 }],
  },
  sounds: ["wind", "birds"],
  seasons: "meadow",
  first: ["rock-island", "cherry", "grass", "fern", "clover", "vine"],
  sample: [
    ["rock-island-wide", -0.3, 0.12, 1.25, 0.3],
    ["rock-island-high", 0.36, -0.42, 1.3, 1],
    ["rock-island-small", 0.52, 0.34, 1.2, 2],
    ["cherry", -0.34, 0.08, 0.75],
    ["pine", 0.36, -0.42, 0.5],
    ["birch", 0.5, 0.32, 0.42],
    ["grass", -0.1, 0.2, 0.32],
    ["meadow-daisy", -0.52, 0.2, 0.36],
    ["clover", 0.6, 0.4, 0.3],
  ],
} satisfies Landscape;
