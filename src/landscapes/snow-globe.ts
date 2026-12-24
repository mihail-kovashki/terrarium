import type { Landscape } from "../landscape";

export default {
  label: "Snow globe",
  group: "Storybook",
  feel: "Someone left the light on",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "mound", x: -0.1, z: -0.3, height: 0.2, width: 0.6 },
    { kind: "rough", height: 0.02, size: 0.5 },
  ],
  backdrop: { top: "#1c2a55", bottom: "#8f9cc4" },
  sky: { stars: 0.35, horizon: { shape: "trees", color: "#33426f", height: 0.13, shows: 0.7, from: 0.34 } },
  light: { color: "#a9bcf2", strength: 1.5, from: [-2.4, 5, 2.2] },
  fill: 0.3,
  tint: { sky: "#7f92d6", ground: "#8d9cc9", strength: 0.55 },
  wind: { strength: 0.2 },
  dusting: { color: "#eef3ff", amount: 0.62 },
  ground: {
    sound: "snow",
    color: "#e6ecf8",
    crumbs: "#ffffff",
    crumbsShow: 0.25,
    fine: 2.4,
    layers: [
      { to: 0.24, color: "#4a3b33", stones: { size: 0.07, dark: "#4a4644", light: "#8f8a86" } },
      { to: 0.62, color: "#5a4638", streaks: "#7a6250", wavy: 0.03 },
    ],
  },
  specks: { color: "#ffffff", count: 130, size: 0.02, from: 0.45, to: 2, moves: -0.1, sways: 0.06 },
  first: ["ornament-cottage", "pine", "ornament-lantern", "wood-fence", "ornament-well", "ornament-signpost"],
  sample: [
    ["ornament-cottage-thatched", -0.12, -0.3, 1.7, 0.2],
    ["pine", -0.7, -0.36, 1.05],
    ["pine", 0.5, -0.62, 1.25],
    ["pine", 0.86, -0.24, 0.7],
    ["wood-fence-pickets", -0.5, 0.36, 0.62, 0.35],
    ["wood-fence-gate", 0.04, 0.46, 0.62, 0],
    ["wood-fence-pickets", 0.56, 0.36, 0.62, -0.35],
    ["ornament-lantern-snow", 0.66, 0.1, 0.8],
    ["ornament-signpost-postbox", 0.34, 0.62, 0.72, -0.2],
  ],
} satisfies Landscape;
