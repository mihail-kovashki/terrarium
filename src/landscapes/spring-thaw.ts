import type { Landscape } from "../landscape";

export default {
  label: "Spring thaw",
  group: "Winter",
  feel: "Patient, then sudden",
  vessel: "bell",
  terrain: [
    { kind: "mound", x: -0.4, z: -0.4, height: 0.2, width: 0.5 },
    { kind: "mound", x: 0.5, z: -0.1, height: 0.12, width: 0.4 },
    { kind: "rough", height: 0.03, size: 0.5 },
  ],
  backdrop: { top: "#bcd2e0", bottom: "#f1ecdc" },
  sky: { horizon: { shape: "trees", color: "#a9bac0", height: 0.14, shows: 0.55, from: 0.42 } },
  light: { color: "#fff3d6", strength: 2.8, from: [3.6, 4.4, 1.8] },
  fill: 0.76,
  tint: { sky: "#c3dcf0", ground: "#8f8262", strength: 0.4 },
  ground: {
    color: "#4b3a2c",
    gloss: 0.25,
    crumbs: "#6f5a44",
    crumbsShow: 0.35,
    patches: [
      { color: "#7f9348", amount: 0.5, size: 0.34, fuzzy: true },
      { color: "#eef3f8", amount: 0.46, size: 0.5, level: true },
    ],
    layers: [
      { to: 0.15, color: "#33271f", stones: { size: 0.07, dark: "#5a5852", light: "#a7a498" } },
      { to: 0.3, color: "#5b4634", streaks: "#745b44", wavy: 0.03 },
    ],
  },
  sounds: ["drips"],
  first: ["crocus", "birch", "grass", "moss", "rock-river", "wood-forest"],
  sample: [
    ["birch", -0.42, -0.42, 1.4],
    ["birch", 0.58, -0.44, 1.05],
    ["wood-forest", 0.3, -0.02, 1.1, 0.4],
    ["rock-river", -0.68, 0.1, 0.8],
    ["crocus", -0.3, 0.12, 1],
    ["crocus", -0.08, 0.32, 1.1],
    ["crocus", -0.42, 0.42, 0.95],
    ["crocus", 0.16, 0.54, 1],
    ["crocus", 0.46, 0.42, 0.9],
    ["crocus", -0.12, -0.1, 0.85],
    ["crocus", -0.16, 0.68, 0.8],
    ["grass", 0.72, 0.22, 0.6],
    ["moss", 0.1, -0.44, 0.6],
  ],
} satisfies Landscape;
