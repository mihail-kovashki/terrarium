import type { Landscape } from "../landscape";

export default {
  label: "Dry sands",
  group: "Dry places",
  feel: "Warm, still and spare",
  terrain: [
    { kind: "level", height: -0.04 },
    { kind: "ridge", x: 0, z: -0.42, angle: 14, height: 0.3, width: 0.36, winding: 0.1 },
    { kind: "mound", x: 0.5, z: 0.4, height: 0.05, width: 0.4 },
  ],
  backdrop: { top: "#eadfcb", bottom: "#e0ccab" },
  light: { color: "#ffdfb4", strength: 3.1, from: [5.2, 3.3, 1.4] },
  fill: 0.5,
  tint: { sky: "#cfd8e6", ground: "#dcb98a", strength: 0.35 },
  ground: {
    sound: "sand",
    color: "#c4a680",
    crumbs: "#e2cfa8",
    crumbsShow: 0.16,
    fine: 3,
    ripples: { size: 0.07, depth: 0.42, towards: 35 },
    layers: [
      { to: 0.07, color: "#7a4630", wavy: 0.012 },
      { to: 0.13, color: "#b6916a", wavy: 0.02 },
      { to: 0.17, color: "#8a553a", wavy: 0.02 },
      { to: 0.24, color: "#d9c6a2", wavy: 0.03 },
      { to: 0.28, color: "#a5714c", wavy: 0.03 },
    ],
  },
  first: ["succulent", "cactus", "dry-grass", "agave", "rock-layered", "wood-driftwood"],
  sample: [
    ["rock-layered", -0.45, -0.38, 1.6, 0.5],
    ["rock-layered", 0.62, -0.52, 0.9],
    ["wood-driftwood", 0.32, 0.02, 1, 2.6],
    ["cactus", -0.05, -0.62, 1],
    ["cactus", 0.74, -0.08, 0.75],
    ["succulent", -0.32, 0.3, 1],
    ["succulent", 0.05, 0.52, 0.8],
    ["agave", -0.74, 0.08, 0.75],
    ["dry-grass", 0.36, -0.74, 1.05],
    ["dry-grass", 0.52, 0.52, 0.65],
  ],
} satisfies Landscape;
