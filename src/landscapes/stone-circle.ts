import type { Landscape } from "../landscape";

export default {
  label: "Stone circle",
  group: "Meadows and gardens",
  feel: "Old, open and watchful",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "mound", x: 0, z: 0, height: 0.2, width: 0.8 },
  ],
  backdrop: { top: "#b9c3d6", bottom: "#f6d3ae" },
  sky: {
    moon: { x: 0.45, y: 0.55, size: 0.055, color: "#fff0c8", halo: 0.32 },
    horizon: { shape: "hills", color: "#a8a08e", height: 0.09, shows: 0.6, from: 0.42 },
  },
  light: { color: "#ffd19a", strength: 3.3, from: [4.6, 2.5, -2.6] },
  fill: 0.6,
  tint: { sky: "#bccbe6", ground: "#8c8a52", strength: 0.5 },
  mist: { color: "#f7e3c8", amount: 0.12, from: 0.4, to: 0.8 },
  ground: {
    color: "#6b6248",
    crumbs: "#8f8765",
    crumbsShow: 0.3,
    patches: [{ color: "#74843f", amount: 0.95, size: 0.5, fuzzy: true }],
    layers: [
      { to: 0.3, color: "#e2ddcd", streaks: "#cfc8b4", wavy: 0.02 },
      { to: 0.35, color: "#5a4a36", wavy: 0.03 },
    ],
  },
  sounds: ["wind"],
  first: ["grass", "clover", "edelweiss", "lichen", "rock-craggy", "rock-layered"],
  sample: [
    ["rock-craggy-tall", 0, -0.6, 1.38, 0.2],
    ["rock-craggy-tall", -0.47, -0.37, 1.26, 1.1],
    ["rock-craggy-tall", -0.58, 0.13, 1.14, 2.4],
    ["rock-craggy-tall", -0.26, 0.54, 0.9, 0.6],
    ["rock-craggy-tall", 0.26, 0.54, 0.96, 3.1],
    ["rock-craggy-tall", 0.58, 0.13, 1.2, 1.7],
    ["rock-craggy-tall", 0.47, -0.37, 1.32, 2.8],
    ["edelweiss", -0.14, 0.16, 0.7],
    ["edelweiss", 0.74, 0.44, 0.6],
    ["clover", 0.2, -0.1, 0.6],
    ["grass", -0.84, 0.1, 0.55],
    ["grass", 0.36, 0.76, 0.5],
    ["grass", -0.3, 0.78, 0.45],
  ],
} satisfies Landscape;
