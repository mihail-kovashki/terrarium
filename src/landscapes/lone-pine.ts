import type { Landscape } from "../landscape";

export default {
  label: "Lone pine",
  group: "Mountains and moors",
  feel: "Brave and quiet",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.16 },
    { kind: "mound", x: -0.36, z: -0.3, height: 0.72, width: 0.46 },
    { kind: "rough", height: 0.03, size: 0.35 },
  ],
  backdrop: { top: "#d7cfbd", bottom: "#f0dcb0" },
  sky: {
    moon: { x: 0.5, y: 0.6, size: 0.07, color: "#fff4d6", halo: 0.3 },
    horizon: { shape: "peaks", color: "#c3ab84", height: 0.16, shows: 0.65, from: 0.4 },
  },
  light: { color: "#ffdca6", strength: 3.1, from: [3.4, 3.4, -3.2] },
  fill: 0.6,
  seasons: true,
  tint: { sky: "#e6dcc4", ground: "#7d7a66", strength: 0.6 },
  wind: { strength: 0.9 },
  ground: {
    sound: "grit",
    color: "#77736a",
    crumbs: "#aaa596",
    crumbsShow: 0.5,
    patches: [{ color: "#5f6e3a", amount: 0.5, size: 0.3, fuzzy: true }],
    pebbles: { size: 0.07, amount: 0.32, dark: "#57565a", light: "#a19e98" },
    layers: [
      { to: 0.26, color: "#45443f", wavy: 0.03, stones: { size: 0.09, dark: "#57585a", light: "#a3a29b" } },
      { to: 0.62, color: "#4d4a42", wavy: 0.03, stones: { size: 0.06, dark: "#5b5a56", light: "#98958a" } },
    ],
  },
  sounds: ["wind"],
  first: ["pine", "moss", "heather", "lichen", "rock-crag", "rock-craggy", "wood-root"],
  sample: [
    ["rock-crag", -0.6, -0.34, 1.35, 0.4],
    ["rock-craggy", -0.22, 0.12, 1.2, 1.4],
    ["rock-craggy", 0.12, -0.24, 0.9],
    ["pine", -0.28, -0.3, 1.5],
    ["rock-craggy", 0.6, 0.35, 0.7],
    ["wood-root", 0.32, 0.5, 0.8, 0.6],
    ["heather", 0.62, -0.15, 0.7],
    ["heather", 0.02, 0.62, 0.65],
  ],
} satisfies Landscape;
