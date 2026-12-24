import type { Landscape } from "../landscape";

export default {
  label: "Lone pine",
  group: "Mountains and moors",
  feel: "Brave and quiet",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.16 },
    { kind: "mound", x: -0.36, z: -0.3, height: 0.6, width: 0.5 },
    { kind: "rough", height: 0.03, size: 0.35 },
  ],
  backdrop: { top: "#d7cfbd", bottom: "#f0dcb0" },
  sky: {
    moon: { x: 0.5, y: 0.6, size: 0.07, color: "#fff4d6", halo: 0.3 },
    horizon: { shape: "peaks", color: "#c3ab84", height: 0.16, shows: 0.65, from: 0.4 },
  },
  light: { color: "#ffdca6", strength: 3.1, from: [3.4, 3.4, -3.2] },
  fill: 0.6,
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
  seasons: "woodland",
  first: ["pine", "moss", "heather", "lichen", "rock-slate", "rock-craggy", "wood-root"],
  sample: [
    ["pine", -0.3, -0.26, 1.7],
    ["rock-slate-wide", 0.34, 0.24, 1.15, 0.5],
    ["heather", -0.62, 0.2, 0.7],
    ["heather", 0.62, -0.3, 0.6],
    ["lichen", -0.02, 0.36, 0.65],
    ["moss", -0.06, 0.02, 0.45],
  ],
} satisfies Landscape;
