import type { Landscape } from "../landscape";

export default {
  label: "Cottage in the clouds",
  group: "Storybook",
  feel: "Nobody knows how they get the milk",
  vessel: "bell",
  terrain: [
    { kind: "level", height: -0.2 },
    { kind: "rough", height: 0.03, size: 0.5 },
  ],
  backdrop: { top: "#20285c", bottom: "#e3a3a8" },
  sky: { stars: 0.5, moon: { x: -0.36, y: 0.72, size: 0.06, color: "#fff1cf", halo: 0.6 } },
  light: { color: "#c3b8f2", strength: 2.1, from: [-3, 4.6, 2.2] },
  fill: 0.3,
  tint: { sky: "#8c86d6", ground: "#e2a9b4", strength: 0.6 },
  mist: { color: "#f6dfe8", amount: 1.6, from: 0.2, to: 0.5 },
  wind: { strength: 0.5 },
  ground: {
    color: "#cdb9cf",
    crumbs: "#f2e3ee",
    crumbsShow: 0.3,
    fine: 2.6,
    layers: [{ to: 0.6, color: "#b7a3c4", streaks: "#dccbdd", wavy: 0.05 }],
  },
  sounds: ["wind"],
  first: ["rock-island", "ornament-cottage", "ornament-lantern", "apple", "grass", "vine"],
  sample: [
    ["rock-island-wide", -0.14, 0.02, 1.8, 0.3],
    ["rock-island-small", 0.66, 0.42, 1.1, 2],
    ["rock-island-high", 0.5, -0.56, 1.1, 1],
    ["ornament-cottage-stump", -0.24, -0.06, 1.25, 0.15],
    ["ornament-lantern-snow", 0.66, 0.4, 0.7],
    ["apple", 0.5, -0.56, 0.55],
    ["grass", 0.24, 0.04, 0.32],
    ["tulip", -0.5, 0.2, 0.34],
    ["tulip", 0.12, 0.28, 0.32],
  ],
} satisfies Landscape;
