import type { Landscape } from "../landscape";

export default {
  label: "Ruined abbey",
  group: "Meadows and gardens",
  feel: "Solemn and overgrown",
  vessel: "bell",
  terrain: [
    { kind: "level", height: 0 },
    { kind: "mound", x: -0.6, z: -0.3, height: 0.12, width: 0.35 },
    { kind: "rough", height: 0.02, size: 0.5 },
  ],
  backdrop: { top: "#a8b2a6", bottom: "#f0d6a2" },
  sky: { horizon: { shape: "hills", color: "#a9a583", height: 0.12, shows: 0.55, from: 0.42 } },
  light: { color: "#ffdc9c", strength: 3.6, from: [3.4, 3.2, -3.4] },
  fill: 0.56,
  tint: { sky: "#c6cfca", ground: "#8b8048", strength: 0.5 },
  mist: { color: "#fbeccb", amount: 0.14, from: 0.4, to: 0.9 },
  ground: {
    color: "#51422f",
    crumbs: "#a79a80",
    crumbsShow: 0.35,
    patches: [
      { color: "#9b937f", amount: 0.4, size: 0.3 },
      { color: "#6b8038", amount: 0.72, size: 0.36, fuzzy: true },
    ],
    layers: [
      { to: 0.18, color: "#4b3d2d", stones: { size: 0.11, dark: "#7c7565", light: "#b9b19c" } },
      { to: 0.22, color: "#b0573a", wavy: 0.006 },
      { to: 0.34, color: "#4a3a2a", wavy: 0.02 },
    ],
  },
  seasons: "meadow",
  first: ["vine", "rose", "fern", "meadow-daisy", "grass", "ornament-arch", "ornament-wall"],
  sample: [
    ["ornament-arch-broken", 0, -0.24, 1.7],
    ["ornament-wall-corner", -0.62, 0.1, 1.05, 0.4],
    ["ornament-wall-long", 0.66, 0.06, 0.8, 1.3],
    ["vine", -0.32, -0.2, 1.1],
    ["rose", 0.4, -0.3, 1.2],
    ["fern", -0.66, -0.52, 1.15],
    ["fern", 0.7, -0.5, 1],
    ["meadow-daisy", 0.06, 0.3, 0.85],
    ["meadow-daisy", -0.26, 0.6, 0.8],
    ["grass", 0.36, 0.56, 0.75],
    ["grass", -0.08, -0.72, 0.9],
  ],
} satisfies Landscape;
