import type { Landscape } from "../landscape";

export default {
  label: "Lichen tundra",
  group: "Winter",
  feel: "Low, soft and endless",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "rough", height: 0.06, size: 0.5 },
  ],
  backdrop: { top: "#a9bcd6", bottom: "#f0d3cf" },
  sky: { horizon: { shape: "hills", color: "#a3a3bb", height: 0.07, shows: 0.6, from: 0.42 } },
  light: { color: "#ffd9c4", strength: 2.8, from: [-5.2, 2.4, 1.2] },
  fill: 0.7,
  tint: { sky: "#a9c0e6", ground: "#c9b3a8", strength: 0.6 },
  wind: { strength: 0.9 },
  ground: {
    color: "#5a5043",
    crumbs: "#857a68",
    crumbsShow: 0.3,
    patches: [
      { color: "#a9b99a", amount: 0.55, size: 0.3, fuzzy: true },
      { color: "#c98a4a", amount: 0.3, size: 0.2, fuzzy: true },
      { color: "#c7ccc2", amount: 0.3, size: 0.24, fuzzy: true },
    ],
    layers: [
      { to: 0.26, color: "#8fb0c6", streaks: "#c6dbe6", wavy: 0.02 },
      { to: 0.34, color: "#4b4137", wavy: 0.03 },
    ],
  },
  sounds: ["wind"],
  first: ["lichen", "moss", "thrift", "edelweiss", "heather", "rock-river"],
  sample: [
    ["rock-river", -0.38, -0.4, 1.2],
    ["rock-river", 0.44, -0.14, 0.85],
    ["rock-river", -0.62, 0.22, 0.6],
    ["lichen", -0.36, -0.36, 1.1],
    ["lichen", 0.08, -0.5, 1.2],
    ["lichen", 0.46, 0.22, 1.1],
    ["lichen", -0.16, 0.1, 1.2],
    ["lichen", 0.76, -0.36, 1],
    ["lichen", -0.3, 0.56, 1],
    ["lichen", 0.22, 0.66, 0.8],
    ["moss", 0.12, -0.12, 0.55],
    ["moss", -0.76, -0.12, 0.6],
    ["thrift", -0.52, 0.44, 0.7],
    ["thrift", 0.64, 0.44, 0.65],
  ],
} satisfies Landscape;
