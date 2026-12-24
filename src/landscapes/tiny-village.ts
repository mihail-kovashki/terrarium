import type { Landscape } from "../landscape";

export default {
  label: "Village at dusk",
  group: "Storybook",
  feel: "Coming home",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "terraces", towards: 90, steps: 3, height: 0.42 },
    { kind: "rough", height: 0.015, size: 0.4 },
  ],
  backdrop: { top: "#26315c", bottom: "#c98a78" },
  sky: {
    stars: 0.25,
    horizon: { shape: "hills", color: "#3d3f63", height: 0.2, shows: 0.7, from: 0.3 },
  },
  light: { color: "#8fa0e0", strength: 1.1, from: [-2.4, 5, 2] },
  fill: 0.24,
  tint: { sky: "#5e6bb0", ground: "#6a4a3a", strength: 0.6 },
  wind: { strength: 0.2 },
  ground: {
    color: "#6d5540",
    crumbs: "#97795a",
    crumbsShow: 0.35,
    patches: [{ color: "#4d6a35", amount: 0.72, size: 0.42, fuzzy: true }],
    layers: [
      { to: 0.14, color: "#4b4238", stones: { size: 0.08, dark: "#5d5a55", light: "#9d978b" } },
      { to: 0.5, color: "#57412e", streaks: "#785b41", wavy: 0.03 },
    ],
  },
  sounds: ["crickets"],
  first: ["ornament-cottage", "ornament-well", "apple", "box-ball", "grass", "ornament-signpost"],
  sample: [
    ["ornament-cottage-thatched", -0.4, -0.36, 1.35, 0.35],
    ["ornament-cottage-stump", 0.32, -0.52, 1.35, -0.45],
    ["ornament-cottage-thatched", 0.68, 0.16, 0.95, -0.6],
    ["ornament-well-roofed", -0.36, 0.3, 0.8, 0.4],
    ["apple", -0.8, -0.1, 0.95],
    ["apple", -0.06, -0.84, 1.15],
    ["box-ball", -0.02, -0.16, 0.5],
    ["box-ball", 0.76, -0.3, 0.6],
    ["ornament-step-a", 0.08, 0.3, 0.7],
    ["ornament-step-b", 0.02, 0.56, 0.7],
    ["grass", -0.68, 0.42, 0.6],
    ["grass", 0.46, 0.62, 0.5],
    ["ornament-signpost-arrows", 0.26, 0.42, 0.62, -0.2],
  ],
} satisfies Landscape;
