import type { Landscape } from "../landscape";

export default {
  label: "Floating islands",
  group: "Imagined",
  feel: "They have got used to it by now",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.2 },
    { kind: "rough", height: 0.008, size: 0.5 },
  ],
  backdrop: { top: "#4f86cf", bottom: "#ffd2b8" },
  light: { color: "#fff2d8", strength: 3.6, from: [-3.4, 3.6, 2.2] },
  fill: 0.72,
  tint: { sky: "#cfe8ff", ground: "#ffe9d2", strength: 0.5 },
  mist: { color: "#fff3e8", amount: 0.3, from: 0.3, to: 0.9 },
  wind: { strength: 0.6 },
  ground: {
    color: "#5a4632",
    crumbs: "#8a7050",
    crumbsShow: 0.3,
    patches: [{ color: "#7c9a44", amount: 1, size: 0.5, fuzzy: true }, { color: "#a8b85c", amount: 0.4, size: 0.3, fuzzy: true }],
    layers: [{ to: 0.6, color: "#5f4a36", streaks: "#7d6448", wavy: 0.04 }],
  },
  sounds: ["wind", "birds"],
  seasons: "meadow",
  first: ["rock-island", "cherry", "grass", "fern", "clover", "vine"],
  sample: [
    ["rock-island-high", 0.06, -0.08, 1.7, 0.6],
    ["cherry", 0.06, -0.08, 0.9],
    ["grass", 0.24, 0.02, 0.35],
    ["ornament-cottage-thatched", -0.54, 0.34, 0.62, 0.3],
    ["apple", 0.78, 0.02, 0.6],
    ["apple", 0.6, 0.3, 0.6],
  ],
} satisfies Landscape;
