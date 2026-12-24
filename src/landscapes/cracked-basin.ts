import type { Landscape } from "../landscape";

export default {
  label: "Cracked basin",
  group: "Dry places",
  feel: "Empty and patterned",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.14 },
    { kind: "bowl", height: 0.24, width: 0.55 },
  ],
  backdrop: { top: "#9fc3dc", bottom: "#f3e2c0" },
  sky: { horizon: { shape: "hills", color: "#cdbb9c", height: 0.07, shows: 0.6, from: 0.42 } },
  light: { color: "#fff4dc", strength: 3.6, from: [4, 4, 1.6] },
  fill: 0.62,
  tint: { sky: "#dfe6ea", ground: "#d9c4a0", strength: 0.4 },
  ground: {
    sound: "grit",
    color: "#c7ae8c",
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
  seasons: "desert",
  first: ["dry-grass", "acacia", "succulent", "living-stones", "rock-red", "wood-driftwood"],
  sample: [
    ["acacia", -0.42, -0.44, 1.7],
    ["rock-red", 0.62, -0.46, 1.15],
    ["wood-driftwood", 0.22, 0.12, 1.15, 0.7],
    ["dry-grass", -0.76, -0.12, 1],
    ["dry-grass", -0.08, -0.78, 1.05],
    ["dry-grass", 0.84, -0.02, 0.8],
    ["living-stones", -0.36, 0.34, 0.8],
    ["dry-grass", 0.36, -0.72, 0.9],
  ],
} satisfies Landscape;
