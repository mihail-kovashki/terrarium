import type { Landscape } from "../landscape";

export default {
  label: "The moon gate",
  group: "Storybook",
  feel: "Set out on Tuesday",
  vessel: "globe",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "rough", height: 0.02, size: 0.5 },
  ],
  backdrop: { top: "#8f9dc4", bottom: "#f3b98a" },
  sky: { horizon: { shape: "hills", color: "#b08a94", height: 0.1, shows: 0.55, from: 0.36 } },
  light: { color: "#ffd09a", strength: 3.6, from: [-3.8, 2.6, 2.2] },
  fill: 0.46,
  tint: { sky: "#cbbbd8", ground: "#d99a6a", strength: 0.5 },
  wind: { strength: 0.3 },
  seasons: "desert",
  ground: {
    sound: "sand",
    color: "#c69a62",
    crumbs: "#ead0a0",
    crumbsShow: 0.35,
    patches: [{ color: "#9a9a52", amount: 0.3, size: 0.34, fuzzy: true }],
    layers: [
      { to: 0.16, color: "#b8a488", stones: { size: 0.07, dark: "#8f8068", light: "#e2d4b8" } },
      { to: 0.6, color: "#b9834e", streaks: "#d9ab72", wavy: 0.03 },
    ],
  },
  sounds: ["crickets"],
  first: ["ornament-tortoise", "ornament-gate", "ornament-wall", "olive", "lavender", "ornament-bench"],
  sample: [
    ["ornament-gate-moon", 0, -0.16, 2.2, 0],
    ["ornament-tortoise-looking", 0.06, 0.16, 1.6, -0.4],
    ["ornament-bench-plank", -0.44, 0.5, 1.35, 0.75],
    ["olive", 0.72, -0.44, 1.7],
    ["lavender", 0.66, 0.12, 0.95],
    ["lavender", -0.66, 0.02, 0.8],
    ["ornament-lantern-snow", 0.5, 0.46, 0.75, 0.3],
  ],
} satisfies Landscape;
