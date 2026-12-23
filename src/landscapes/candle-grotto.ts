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
  first: ["fern", "moss", "lichen", "vine", "ornament-lantern", "rock-limestone"],
  sample: [
    ["rock-limestone-arch", -0.36, -0.4, 1.65, 0.3],
    ["rock-limestone-tall", 0.56, -0.44, 1.6, 2.2],
    ["ornament-lantern-tall", 0.12, -0.12, 1.35, 0.3],
    ["ornament-lantern-snow", -0.5, 0.22, 0.95],
    ["ornament-lantern-snow", 0.6, 0.22, 0.8],
    ["fern", -0.82, -0.02, 0.75],
    ["fern", 0.84, -0.1, 0.7],
    ["lichen", -0.12, 0.46, 0.7],
    ["moss", 0.28, 0.6, 0.65],
  ],
} satisfies Landscape;
