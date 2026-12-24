import type { Landscape } from "../landscape";

export default {
  label: "Floating islands",
  group: "Imagined",
  feel: "They have got used to it by now",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.16 },
    { kind: "table", x: -0.5, z: 0.36, height: 0.26, width: 0.42 },
    { kind: "mound", x: 0.6, z: 0.42, height: 0.2, width: 0.3 },
    { kind: "rough", height: 0.008, size: 0.5 },
  ],
  backdrop: { top: "#4f86cf", bottom: "#ffd2b8" },
  light: { color: "#fff2d8", strength: 3.6, from: [-3.4, 3.6, 2.2] },
  fill: 0.72,
  tint: { sky: "#cfe8ff", ground: "#ffe9d2", strength: 0.5 },
  mist: { color: "#fff4ec", amount: 1.6, from: 0.24, to: 0.5 },
  wind: { strength: 0.6 },
  night: { calls: ["crickets"] },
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
    ["rock-island-high", 0.02, 0.02, 1.6, 0.6],
    ["cherry", 0.02, 0.02, 0.9],
    ["rock-island-small", 0.52, -0.56, 1, 2],
    ["pine", 0.52, -0.56, 0.45],
    ["ornament-cottage-thatched", -0.5, 0.36, 0.62, 0.3],
    ["apple", 0.6, 0.42, 0.6],
  ],
} satisfies Landscape;
