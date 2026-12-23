import type { Landscape } from "../landscape";

export default {
  label: "Lichen tundra",
  group: "Winter",
  feel: "Low, soft and endless",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "mound", x: -0.4, z: -0.4, height: 0.14, width: 0.5 },
    { kind: "mound", x: 0.5, z: 0.2, height: 0.08, width: 0.4 },
    { kind: "rough", height: 0.02, size: 0.6 },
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
      { color: "#a3b08a", amount: 0.92, size: 0.5, fuzzy: true },
      { color: "#b8643a", amount: 0.34, size: 0.42, fuzzy: true },
    ],
    layers: [
      { to: 0.26, color: "#8fb0c6", streaks: "#c6dbe6", wavy: 0.02 },
      { to: 0.34, color: "#4b4137", wavy: 0.03 },
    ],
  },
  sounds: ["wind"],
  first: ["lichen", "moss", "thrift", "edelweiss", "heather", "rock-river"],
  sample: [
    ["rock-crag-twin", -0.38, -0.46, 1.1],
    ["rock-river", 0.5, -0.3, 1],
    ["lichen", 0.08, -0.44, 1.4],
    ["lichen", -0.1, -0.08, 1.35],
    ["lichen", 0.4, 0.04, 1.25],
    ["lichen", -0.52, 0.14, 1.2],
    ["lichen", 0.1, 0.4, 1.2],
    ["lichen", -0.3, 0.5, 1],
    ["heather", 0.74, -0.02, 1],
    ["heather", -0.74, -0.18, 1],
    ["thrift", 0.5, 0.44, 0.9],
    ["thrift", -0.1, 0.72, 0.8],
  ],
} satisfies Landscape;
