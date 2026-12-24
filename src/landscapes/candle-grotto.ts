import type { Landscape } from "../landscape";

export default {
  label: "Lantern grotto",
  group: "Night",
  feel: "Private and thankful",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "terraces", towards: 90, steps: 3, height: 0.5 },
    { kind: "rough", height: 0.02, size: 0.35 },
  ],
  backdrop: { top: "#120d0c", bottom: "#3a2418" },
  light: { color: "#8f86a8", strength: 0.7, from: [-1.4, 7, 1.4] },
  fill: 0.13,
  tint: { sky: "#4a4460", ground: "#5a3420", strength: 0.6 },
  wind: { strength: 0.1 },
  ground: {
    sound: "grit",
    color: "#a8997f",
    crumbs: "#d3c7ac",
    crumbsShow: 0.3,
    fine: 1.6,
    patches: [{ color: "#4a5f30", amount: 0.45, size: 0.26, fuzzy: true }],
    layers: [
      { to: 0.2, color: "#7d6f5b", streaks: "#a39478", wavy: 0.03 },
      { to: 0.6, color: "#93856c", streaks: "#c2b495", wavy: 0.03 },
    ],
  },
  sounds: ["drips"],
  indoors: "cave",
  first: ["fern", "moss", "lichen", "vine", "ornament-lantern", "rock-dripstone"],
  sample: [
    ["rock-dripstone-cluster", -0.42, -0.42, 1.6, 0.3],
    ["rock-dripstone-column", 0.5, -0.46, 1.5, 0.4],
    ["ornament-lantern-tall", 0.08, 0.06, 1.3, 0.3],
    ["ornament-lantern-snow", -0.5, 0.22, 0.95],
    ["ornament-lantern-snow", 0.6, 0.22, 0.8],
    ["fern", -0.82, -0.02, 0.75],
    ["fern", 0.84, -0.1, 0.7],
    ["lichen", -0.12, 0.46, 0.7],
  ],
} satisfies Landscape;
