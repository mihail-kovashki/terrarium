import type { Landscape } from "../landscape";

export default {
  label: "Alpine cushions",
  group: "Mountains and moors",
  feel: "Tiny, tough and jewel-like",
  terrain: [
    { kind: "level", height: 0.12 },
    { kind: "terraces", towards: 120, steps: 4, height: 0.5 },
    { kind: "rough", height: 0.03, size: 0.35 },
  ],
  backdrop: { top: "#7fa6cf", bottom: "#d5e3ee" },
  light: { color: "#fffaf0", strength: 3, from: [3.4, 5.6, 2.4] },
  fill: 0.7,
  tint: { sky: "#8fb8ea", ground: "#8b8a88", strength: 0.6 },
  ground: {
    sound: "pebbles",
    color: "#73757a",
    crumbs: "#a6a8ac",
    crumbsShow: 0.4,
    pebbles: { size: 0.075, amount: 0.6, dark: "#5d6167", light: "#b4b7ba" },
    layers: [
      { to: 0.24, color: "#4c4f54", stones: { size: 0.12, dark: "#595d63", light: "#a5a9ad" } },
      { to: 0.42, color: "#5e6166", stones: { size: 0.07, dark: "#666a70", light: "#adb1b4" } },
    ],
  },
  first: ["thrift", "edelweiss", "moss", "lichen", "grass", "rock-craggy"],
  sample: [
    ["rock-craggy", -0.36, -0.54, 1.5, 0.5],
    ["rock-craggy", 0.46, -0.4, 1.1],
    ["rock-craggy", -0.66, 0.02, 0.8],
    ["rock-craggy", 0.2, 0.14, 0.7],
    ["rock-craggy", 0.76, 0.26, 0.6],
    ["thrift", -0.08, -0.18, 0.9],
    ["thrift", 0.48, 0.02, 0.8],
    ["thrift", -0.42, 0.34, 0.85],
    ["thrift", 0.36, 0.52, 0.7],
    ["edelweiss", -0.1, 0.36, 0.9],
    ["edelweiss", 0.72, -0.12, 0.8],
    ["edelweiss", 0.02, 0.76, 0.7],
    ["moss", -0.36, 0, 0.5],
    ["grass", 0.12, -0.64, 0.6],
  ],
} satisfies Landscape;
