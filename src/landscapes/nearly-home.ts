import type { Landscape } from "../landscape";

export default {
  label: "Nearly home",
  group: "Storybook",
  feel: "They have seen you from the window",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "mound", x: -0.26, z: -0.42, height: 0.52, width: 0.72 },
    { kind: "rough", height: 0.015, size: 0.5 },
  ],
  backdrop: { top: "#27356e", bottom: "#e39a86" },
  sky: { stars: 0.4, horizon: { shape: "hills", color: "#5a4a78", height: 0.13, shows: 0.7, from: 0.35 } },
  light: { color: "#ffc6a0", strength: 1.9, from: [-3.6, 2.4, 2.4] },
  fill: 0.26,
  tint: { sky: "#8a86cc", ground: "#a07080", strength: 0.55 },
  wind: { strength: 0.3 },
  seasons: "meadow",
  ground: {
    color: "#6a5240",
    crumbs: "#97805f",
    crumbsShow: 0.35,
    patches: [
      { color: "#66803e", amount: 0.93, size: 0.5, fuzzy: true },
      { color: "#8a9450", amount: 0.45, size: 0.34, fuzzy: true },
    ],
    layers: [
      { to: 0.18, color: "#4a3f36", stones: { size: 0.07, dark: "#5a554d", light: "#9a9284" } },
      { to: 0.62, color: "#5a4230", streaks: "#7d624a", wavy: 0.03 },
    ],
  },
  sounds: ["crickets"],
  first: ["ornament-cottage", "ornament-mouse", "ornament-step", "ornament-basket", "apple", "grass"],
  sample: [
    ["ornament-cottage-thatched", -0.24, -0.4, 1.45, 0.25],
    ["ornament-step-a", 0.02, -0.02, 0.9, 0.2],
    ["ornament-step-b", 0.12, 0.17, 0.85, 1],
    ["ornament-step-c", 0.14, 0.44, 0.95, 0.4],
    ["ornament-mouse-scarf", 0.36, 0.6, 1.4, 2.7],
    ["ornament-basket-full", 0.04, 0.72, 1.25, 0.4],
    ["apple", 0.5, -0.44, 1.35],
    ["grass", -0.72, 0.2, 0.7],
    ["meadow-daisy", -0.46, 0.56, 0.7],
    ["grass", 0.8, 0.1, 0.6],
  ],
} satisfies Landscape;
