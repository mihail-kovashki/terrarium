import type { Landscape } from "../landscape";

export default {
  label: "Above the clouds",
  group: "Imagined",
  feel: "Free",
  terrain: [
    { kind: "level", height: -0.2 },
    { kind: "peak", x: -0.32, z: -0.36, height: 0.8, width: 0.52 },
    { kind: "peak", x: 0.46, z: -0.12, height: 0.6, width: 0.42 },
    { kind: "peak", x: -0.12, z: 0.42, height: 0.42, width: 0.36 },
    { kind: "peak", x: 0.24, z: -0.78, height: 0.5, width: 0.36 },
  ],
  backdrop: { top: "#7fb0dc", bottom: "#fbe9d4" },
  sky: { horizon: { shape: "peaks", color: "#a9bcd4", height: 0.16, shows: 0.55, from: 0.4 } },
  light: { color: "#ffe6bd", strength: 3.1, from: [4.4, 3.6, 1.4] },
  fill: 0.78,
  tint: { sky: "#bcd8f2", ground: "#fff3e2", strength: 0.6 },
  mist: { color: "#ffffff", amount: 1.7, from: 0.2, to: 0.56 },
  ground: {
    sound: "grit",
    color: "#7b7568",
    crumbs: "#aba490",
    crumbsShow: 0.5,
    patches: [{ color: "#5f7a3a", amount: 0.75, size: 0.28, fuzzy: true, between: [0.42, 1] }],
    pebbles: { size: 0.06, amount: 0.3, dark: "#5d5b55", light: "#a8a499" },
    layers: [{ to: 0.7, color: "#6a655a", streaks: "#8d8676", wavy: 0.04 }],
  },
  first: ["pine", "moss", "edelweiss", "cushion", "rock-craggy", "wood-root"],
  sample: [
    ["pine", -0.32, -0.34, 1.15],
    ["pine", 0.48, -0.12, 0.85],
    ["pine", -0.1, 0.42, 0.65],
    ["rock-craggy", -0.55, -0.25, 0.8],
    ["rock-craggy", 0.62, 0.05, 0.62],
    ["edelweiss", 0.36, 0.06, 0.65],
    ["moss", -0.2, -0.12, 0.62],
  ],
} satisfies Landscape;
