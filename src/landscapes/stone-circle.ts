import type { Landscape } from "../landscape";

export default {
  label: "Stone circle",
  group: "Meadows and gardens",
  feel: "Old, open and watchful",
  vessel: "bowl",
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
  seasons: "woodland",
  first: ["grass", "clover", "meadow-daisy", "edelweiss", "lichen", "rock-crag", "rock-craggy"],
  sample: [
    ["rock-crag-ridge", 0, -0.62, 1.05, 0.2],
    ["rock-crag-twin", -0.48, -0.39, 0.9, 1.1],
    ["rock-crag-peak", -0.6, 0.14, 0.8, 2.4],
    ["rock-crag-ridge", -0.27, 0.56, 0.65, 0.6],
    ["rock-crag-peak", 0.27, 0.56, 0.62, 3.1],
    ["rock-crag-twin", 0.6, 0.14, 0.75, 1.7],
    ["rock-crag-peak", 0.48, -0.39, 0.95, 2.8],
    ["meadow-daisy", -0.05, 0.1, 0.8],
    ["meadow-daisy", 0.72, 0.42, 0.7],
    ["clover", 0.2, -0.1, 0.8],
    ["grass", -0.86, 0.14, 0.7],
    ["grass", 0.34, 0.84, 0.6],
    ["grass", -0.4, 0.8, 0.65],
  ],
} satisfies Landscape;
