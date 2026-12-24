import type { Landscape } from "../landscape";

export default {
  label: "Ink landscape",
  group: "Imagined",
  feel: "Few strokes, much space",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.16 },
    { kind: "peak", x: -0.36, z: -0.46, height: 0.7, width: 0.5 },
    { kind: "peak", x: 0.3, z: -0.7, height: 0.46, width: 0.42 },
    { kind: "peak", x: 0.62, z: -0.05, height: 0.32, width: 0.36 },
  ],
  backdrop: { top: "#efebe0", bottom: "#f7f4ec" },
  sky: { horizon: { shape: "peaks", color: "#a9a79f", height: 0.34, shows: 0.6, from: 0.36 } },
  light: { color: "#ffffff", strength: 2.2, from: [-2.4, 5.6, 2.4] },
  fill: 0.95,
  filter: "saturate(0.22) contrast(1.16) brightness(1.02) sepia(0.1)",
  mist: { color: "#f6f4ed", amount: 1.35, from: 0.1, to: 0.52 },
  wind: { strength: 0.25, pace: 0.7 },
  ground: {
    color: "#8a8881",
    crumbs: "#4c4b48",
    crumbsShow: 0.55,
    patches: [{ color: "#4b4c47", amount: 0.5, size: 0.26, fuzzy: true, between: [0.4, 1] }],
    layers: [
      { to: 0.12, color: "#77756f", wavy: 0.04 },
      { to: 0.2, color: "#b9b6ad", wavy: 0.05 },
      { to: 0.6, color: "#96938b", streaks: "#6e6c66", wavy: 0.05 },
    ],
  },
  seasons: "woodland",
  first: ["pine", "bamboo", "maple", "moss", "rock-craggy", "wood-root"],
  sample: [
    ["pine", -0.34, -0.44, 1.35],
    ["pine", 0.3, -0.68, 0.85],
    ["bamboo", 0.72, 0.02, 1.1],
    ["rock-craggy", -0.62, -0.2, 0.95],
    ["rock-craggy", 0.42, 0.12, 0.7],
    ["maple", -0.1, 0.32, 0.75],
  ],
} satisfies Landscape;
