import type { Landscape } from "../landscape";

export default {
  label: "Fynbos hill",
  group: "Mountains and moors",
  feel: "Rich and odd",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.06 },
    { kind: "slope", towards: 60, height: 0.42 },
    { kind: "rough", height: 0.03, size: 0.45 },
  ],
  backdrop: { top: "#8fbfda", bottom: "#eaf0ea" },
  sky: { horizon: { shape: "peaks", color: "#8ba6b6", height: 0.16, shows: 0.6, from: 0.41 } },
  light: { color: "#fff6e2", strength: 3.1, from: [-3.8, 4.8, 2.6] },
  fill: 0.72,
  ground: {
    sound: "sand",
    color: "#8f7b62",
    crumbs: "#cdbfa6",
    crumbsShow: 0.4,
    fine: 1.8,
    patches: [
      { color: "#eae4d6", amount: 0.4, size: 0.36 },
      { color: "#7e8650", amount: 0.35, size: 0.3, fuzzy: true },
    ],
    pebbles: { size: 0.06, amount: 0.2, dark: "#8a8b8a", light: "#d3d2cc" },
    layers: [
      { to: 0.2, color: "#a4532f", wavy: 0.02 },
      { to: 0.34, color: "#e8e1d0", streaks: "#cfc4ac", wavy: 0.03 },
    ],
  },
  sounds: ["birds"],
  first: ["protea", "heather", "feather-grass", "succulent", "rock-layered", "wood-root"],
  sample: [
    ["rock-layered", 0.56, -0.5, 1.2],
    ["rock-layered", -0.66, 0.3, 0.6],
    ["protea", -0.22, -0.28, 1.5],
    ["protea", 0.22, 0, 1.2],
    ["protea", -0.6, -0.2, 1.05],
    ["heather", 0.12, -0.6, 1],
    ["heather", 0.62, 0.06, 0.85],
    ["heather", -0.24, 0.3, 0.8],
    ["feather-grass", -0.46, -0.6, 0.9],
    ["feather-grass", 0.44, 0.44, 0.65],
    ["wood-root", 0.04, 0.56, 0.75, 0.5],
    ["succulent", -0.38, 0.62, 0.5],
  ],
} satisfies Landscape;
