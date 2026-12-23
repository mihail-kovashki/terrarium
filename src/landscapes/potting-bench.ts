import type { Landscape } from "../landscape";

export default {
  label: "Potting bench",
  group: "Meadows and gardens",
  feel: "Homely and half finished",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "mound", x: 0.5, z: -0.36, height: 0.26, width: 0.36 },
    { kind: "rough", height: 0.012, size: 0.3 },
  ],
  backdrop: { top: "#cfd3c2", bottom: "#d9bf98" },
  light: { color: "#fff0cf", strength: 3.2, from: [-5, 3.6, 1.2] },
  fill: 0.58,
  tint: { sky: "#dfe3dc", ground: "#a07850", strength: 0.4 },
  ground: {
    color: "#3a2b22",
    crumbs: "#e6dfd2",
    crumbsShow: 0.55,
    fine: 1.1,
    layers: [
      { to: 0.15, color: "#a9583a", stones: { size: 0.1, dark: "#8c452c", light: "#cf8158" } },
      { to: 0.3, color: "#35271f", streaks: "#4a382c", wavy: 0.02 },
    ],
  },
  first: ["ornament-pot", "succulent", "tulip", "lavender", "cactus", "clover", "rose"],
  sample: [
    ["ornament-pot-up", -0.42, -0.32, 1.7],
    ["ornament-pot-up", 0.08, -0.56, 1.45, 0.8],
    ["ornament-pot-up", -0.72, 0.12, 1.15, 0.3],
    ["ornament-pot-up", 0.52, -0.42, 1.7, 2],
    ["ornament-pot-tipped", 0.5, 0.12, 1.3, 0.5],
    ["ornament-pot-broken", 0.02, 0.52, 1.2, 0.4],
    ["ornament-pot-up", 0.1, 0.02, 1.15, 1.2],
    ["olive", 0.52, -0.42, 1.3],
    ["lavender", -0.42, -0.32, 0.9],
    ["tulip", 0.08, -0.56, 0.9],
    ["succulent", -0.72, 0.12, 0.65],
    ["cactus", 0.1, 0.02, 0.62],
    ["clover", 0.72, 0.36, 0.7],
    ["succulent", -0.36, 0.42, 0.7],
  ],
} satisfies Landscape;
