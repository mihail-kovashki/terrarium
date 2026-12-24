import type { Landscape } from "../landscape";

export default {
  label: "Old bones",
  group: "Imagined",
  feel: "Tender about endings",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "ridge", x: 0, z: -0.1, angle: 12, height: 0.14, width: 0.6, winding: 0.05 },
  ],
  backdrop: { top: "#c9d3da", bottom: "#eee7dc" },
  sky: { horizon: { shape: "hills", color: "#b9c1bd", height: 0.12, shows: 0.5, from: 0.36 } },
  light: { color: "#fff3e0", strength: 2.9, from: [-3.2, 4.6, 2] },
  fill: 0.64,
  tint: { sky: "#dfe6ea", ground: "#a7a780", strength: 0.4 },
  mist: { color: "#f3f1ea", amount: 0.4, from: 0.3, to: 0.75 },
  night: { calls: ["crickets"] },
  ground: {
    color: "#a3947a",
    crumbs: "#d3c7ac",
    crumbsShow: 0.35,
    patches: [
      { color: "#738f4a", amount: 0.92, size: 0.5, fuzzy: true },
      { color: "#9fae68", amount: 0.3, size: 0.2, fuzzy: true },
    ],
    layers: [
      { to: 0.18, color: "#8d826e", stones: { size: 0.07, dark: "#77705f", light: "#c9c0aa" } },
      { to: 0.5, color: "#a08f73", streaks: "#c6b897", wavy: 0.03 },
    ],
  },
  sounds: ["wind"],
  seasons: "meadow",
  first: ["ornament-whale", "meadow-daisy", "moss", "fern", "poppy", "vine"],
  sample: [
    ["grass", 0.06, -0.34, 0.6],
    ["meadow-daisy", -0.14, -0.1, 0.8],
    ["meadow-daisy", 0.3, -0.72, 0.85],
    ["poppy", -0.5, 0.52, 0.75],
    ["poppy", -0.02, 0.6, 0.65],
    ["clover", -0.8, 0.2, 0.7],
    ["grass", 0.84, -0.26, 0.7],
    ["ornament-whale-ribs", -0.12, -0.2, 1.6, 0.45],
    ["ornament-whale-spine", 0.56, 0.24, 1, 0.5],
  ],
} satisfies Landscape;
