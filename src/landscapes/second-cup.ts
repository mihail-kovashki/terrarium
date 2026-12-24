import type { Landscape } from "../landscape";

export default {
  label: "Campfire clearing",
  group: "Storybook",
  feel: "The second cup is still warm",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "bowl", height: 0.1, width: 0.6 },
    { kind: "mound", x: 0, z: -0.7, height: 0.22, width: 0.6 },
    { kind: "rough", height: 0.015, size: 0.5 },
  ],
  backdrop: { top: "#152350", bottom: "#6f6a9c" },
  sky: { stars: 0.7, horizon: { shape: "trees", color: "#26305c", height: 0.15, shows: 0.75, from: 0.34 } },
  light: { color: "#a3b4f0", strength: 1.7, from: [-2.4, 5, 2.4] },
  fill: 0.2,
  tint: { sky: "#6f80cc", ground: "#6a5a78", strength: 0.6 },
  wind: { strength: 0.2 },
  seasons: "woodland",
  ground: {
    color: "#5b4636",
    crumbs: "#8a7058",
    crumbsShow: 0.35,
    patches: [{ color: "#5d7a3c", amount: 0.9, size: 0.5, fuzzy: true }],
    litter: { colors: ["#b5763a", "#c99a4a", "#8a5a34"], amount: 0.12, size: 0.05, narrow: 0.4 },
    layers: [
      { to: 0.18, color: "#3a312a", stones: { size: 0.08, dark: "#494640", light: "#857e72" } },
      { to: 0.6, color: "#4c3a2a", streaks: "#6d5740", wavy: 0.03 },
    ],
  },
  specks: { color: "#ffb45e", count: 12, size: 0.014, from: 0.5, to: 1.6, glow: 1, moves: 0.12, sways: 0.05 },
  sounds: ["crickets"],
  first: ["ornament-campfire", "ornament-tea", "ornament-mouse", "wood-birch", "pine", "fern", "ornament-tent"],
  sample: [
    ["ornament-campfire-kettle", 0.02, -0.08, 1.9, 0.3],
    ["ornament-mouse-sipping", -0.5, 0.26, 1.7, 0.7],
    ["ornament-tea-table", 0.06, 0.54, 0.9, 0.1],
    ["wood-stump-wide", 0.58, 0.34, 0.85, 0.4],
    ["pine", -0.52, -0.64, 1.5],
    ["pine", 0.42, -0.74, 1.25],
    ["fern", 0.8, -0.24, 0.7],
  ],
} satisfies Landscape;
