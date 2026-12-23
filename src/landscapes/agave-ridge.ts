import type { Landscape } from "../landscape";

export default {
  label: "Agave ridge",
  group: "Dry places",
  feel: "Sharp, sculpted and blue",
  terrain: [
    { kind: "level", height: -0.04 },
    { kind: "ridge", x: 0, z: -0.1, angle: 24, height: 0.42, width: 0.3, winding: 0.1 },
    { kind: "rough", height: 0.02, size: 0.3 },
  ],
  backdrop: { top: "#d98f63", bottom: "#f6d5a5" },
  light: { color: "#ffd9a6", strength: 3.6, from: [-5, 3, 1.8] },
  fill: 0.55,
  tint: { sky: "#a9bfe0", ground: "#b56f45", strength: 0.6 },
  ground: {
    sound: "grit",
    color: "#b58a66",
    crumbs: "#e0c9a6",
    crumbsShow: 0.4,
    fine: 1.6,
    pebbles: { size: 0.07, amount: 0.4, dark: "#a28d75", light: "#ede3d0" },
    layers: [
      { to: 0.14, color: "#a4532f", wavy: 0.012 },
      { to: 0.26, color: "#ecdfc4", wavy: 0.016 },
      { to: 0.38, color: "#b5653c", streaks: "#cf8a5c", wavy: 0.016 },
    ],
  },
  first: ["agave", "succulent", "cactus", "prickly-pear", "dry-grass", "rock-layered", "wood-driftwood"],
  sample: [
    ["rock-layered", 0.62, -0.5, 1.15],
    ["rock-layered", -0.16, -0.36, 0.8],
    ["agave", -0.44, -0.02, 1.7],
    ["agave", 0.26, -0.16, 1.45],
    ["agave", 0.06, 0.4, 1.05],
    ["agave", -0.6, -0.52, 1],
    ["prickly-pear", -0.02, -0.7, 1.2],
    ["cactus", 0.72, 0.12, 0.8],
    ["succulent", 0.46, 0.4, 0.7],
    ["succulent", -0.4, 0.56, 0.65],
    ["wood-driftwood", 0.36, 0.68, 0.7, 0.2],
    ["dry-grass", -0.78, 0.26, 0.6],
  ],
} satisfies Landscape;
