import type { Landscape } from "../landscape";

export default {
  label: "Cracked basin",
  group: "Dry places",
  feel: "Empty and patterned",
  terrain: [
    { kind: "level", height: -0.14 },
    { kind: "bowl", height: 0.24, width: 0.55 },
  ],
  backdrop: { top: "#e9e4d6", bottom: "#f3ead6" },
  sky: { horizon: { shape: "hills", color: "#cdbb9c", height: 0.07, shows: 0.6, from: 0.42 } },
  light: { color: "#fff4dc", strength: 3.4, from: [2, 6.4, 1.2] },
  fill: 0.62,
  tint: { sky: "#dfe6ea", ground: "#d9c4a0", strength: 0.4 },
  ground: {
    sound: "grit",
    color: "#bca587",
    crumbs: "#d9c6a8",
    crumbsShow: 0.2,
    fine: 2.4,
    cracks: { size: 0.24, width: 0.05, color: "#5b4635" },
    layers: [
      { to: 0.1, color: "#e8e4da", wavy: 0.012 },
      { to: 0.15, color: "#b59f82", wavy: 0.012 },
      { to: 0.18, color: "#f0ece2", wavy: 0.012 },
    ],
  },
  first: ["dry-grass", "succulent", "living-stones", "agave", "rock-layered", "wood-driftwood"],
  sample: [
    ["wood-driftwood", 0.1, -0.02, 1.4, 0.7],
    ["rock-layered", -0.66, -0.46, 1.1],
    ["rock-layered", 0.72, 0.36, 0.6],
    ["dry-grass", -0.84, -0.1, 0.95],
    ["dry-grass", -0.36, -0.8, 1.05],
    ["dry-grass", 0.62, -0.62, 1],
    ["dry-grass", 0.86, 0.02, 0.7],
    ["living-stones", -0.4, 0.34, 0.7],
  ],
} satisfies Landscape;
