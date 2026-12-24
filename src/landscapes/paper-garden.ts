import type { Landscape } from "../landscape";

export default {
  label: "Paper garden",
  group: "Imagined",
  feel: "Made by hand",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "terraces", towards: 112, steps: 4, height: 0.52 },
  ],
  backdrop: { top: "#f0e4cf", bottom: "#f7ecd9" },
  sky: { horizon: { shape: "peaks", color: "#e3b7a0", height: 0.24, shows: 0.6, from: 0.36 }, moon: { x: 0.36, y: 0.74, size: 0.075, color: "#f3a65a", halo: 0.02 } },
  light: { color: "#fff3df", strength: 2.6, from: [-3, 5.2, 3] },
  fill: 0.8,
  paper: true,
  wind: { strength: 0.35 },
  ground: {
    sound: "leaves",
    color: "#e9a56f",
    crumbs: "#f3c79d",
    crumbsShow: 0.1,
    fine: 3,
    patches: [
      { color: "#8fb98a", amount: 1.2, size: 0.6, between: [0.3, 0.44] },
      { color: "#5f9a8b", amount: 1.2, size: 0.6, between: [0.44, 0.58] },
      { color: "#e7c65f", amount: 1.2, size: 0.6, between: [0.58, 1] },
    ],
    layers: [
      { to: 0.07, color: "#4f6d8f", wavy: 0.012 },
      { to: 0.14, color: "#7fa6b8", wavy: 0.016 },
      { to: 0.21, color: "#f2e3c4", wavy: 0.018 },
      { to: 0.29, color: "#d9746a", wavy: 0.02 },
      { to: 0.38, color: "#f2c9a4", wavy: 0.022 },
    ],
  },
  seasons: "meadow",
  first: ["maple", "tulip", "monstera", "agave", "poppy", "rock-river"],
  sample: [
    ["maple", -0.42, -0.48, 1.4],
    ["cypress", 0.3, -0.72, 1.3],
    ["cypress", 0.5, -0.62, 1.05],
    ["rock-river", 0.72, -0.2, 1],
    ["tulip", -0.05, -0.12, 1.1],
    ["tulip", 0.3, 0.1, 0.9],
    ["agave", -0.6, 0.12, 0.85],
    ["poppy", 0.56, 0.32, 0.85],
    ["monstera", -0.22, 0.46, 0.85],
  ],
} satisfies Landscape;
