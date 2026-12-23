import type { Landscape } from "../landscape";

export default {
  label: "Sugar hills",
  group: "Imagined",
  feel: "A childhood afternoon",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.04 },
    { kind: "pits", height: 0.17, width: 0.46, apart: 0.82 },
  ],
  backdrop: { top: "#bfe6dc", bottom: "#fbe3e6" },
  sky: { horizon: { shape: "hills", color: "#e7b8c8", height: 0.16, shows: 0.65, from: 0.4 } },
  light: { color: "#fff1ee", strength: 2.2, from: [2, 6, 3] },
  fill: 0.95,
  tint: { sky: "#d8f3ec", ground: "#f7c9d6", strength: 0.6 },
  wind: { strength: 0.3 },
  ground: {
    sound: "snow",
    color: "#f1c3cf",
    crumbs: "#ffffff",
    crumbsShow: 0.6,
    fine: 2.4,
    patches: [
      { color: "#fbf1df", amount: 0.75, size: 0.6, between: [0.5, 1] },
      { color: "#b9e3cf", amount: 0.6, size: 0.4, between: [0, 0.42] },
    ],
    pebbles: { size: 0.04, amount: 0.12, dark: "#e88fa8", light: "#fff3c4" },
    layers: [
      { to: 0.08, color: "#c98a6a" },
      { to: 0.15, color: "#fbeedb", wavy: 0.01 },
      { to: 0.22, color: "#a9dcc6", wavy: 0.01 },
      { to: 0.29, color: "#fbeedb", wavy: 0.01 },
      { to: 0.36, color: "#eba2b8", wavy: 0.012 },
    ],
  },
  first: ["cherry", "cushion", "tulip", "clover", "living-stones", "rock-river"],
  sample: [
    ["cherry", -0.36, -0.36, 1.3],
    ["cherry", 0.55, -0.42, 1],
    ["cushion", 0.1, 0, 0.9],
    ["cushion", -0.55, 0.22, 0.8],
    ["cushion", 0.6, 0.3, 0.75],
    ["tulip", 0.12, -0.6, 1],
    ["tulip", -0.1, 0.5, 0.75],
    ["clover", 0.35, 0.62, 0.65],
  ],
} satisfies Landscape;
