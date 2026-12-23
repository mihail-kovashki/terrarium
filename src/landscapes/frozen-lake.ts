import type { Landscape } from "../landscape";

export default {
  label: "Frozen lake",
  group: "Winter",
  feel: "Clear, blue and silent",
  terrain: [
    { kind: "level", height: -0.03 },
    { kind: "mound", x: -0.72, z: -0.62, height: 0.3, width: 0.52 },
    { kind: "mound", x: 0.86, z: -0.42, height: 0.22, width: 0.4 },
    { kind: "mound", x: -0.95, z: 0.42, height: 0.12, width: 0.34 },
  ],
  backdrop: { top: "#9fb7d2", bottom: "#eadfe0" },
  sky: {
    moon: { x: -0.55, y: 0.5, size: 0.035, color: "#fff3df", halo: 0.22 },
    horizon: { shape: "trees", color: "#7389a6", height: 0.12, shows: 0.7, from: 0.42 },
  },
  light: { color: "#ffe9d2", strength: 2.6, from: [-4.4, 2.8, -1.8] },
  fill: 0.78,
  tint: { sky: "#a5c0e8", ground: "#bccbe0", strength: 0.7 },
  dusting: { color: "#edf2f9", amount: 0.55 },
  wind: { strength: 0.3 },
  ground: {
    sound: "snow",
    color: "#2f5266",
    crumbs: "#5f879a",
    crumbsShow: 0.25,
    fine: 1.4,
    gloss: 0.9,
    cracks: { size: 0.42, width: 0.005, color: "#dcecf4" },
    patches: [
      { color: "#dfe8f2", amount: 1.1, size: 0.6, between: [0.425, 1] },
    ],
    layers: [
      { to: 0.12, color: "#20303a", stones: { size: 0.09, dark: "#2e3c44", light: "#5f727c" } },
      { to: 0.3, color: "#4f7f97", streaks: "#8fb8ca" },
    ],
  },
  sounds: ["wind"],
  first: ["pine", "birch", "reed", "heather", "rock-ice", "wood-snag"],
  sample: [
    ["pine", -0.66, -0.52, 1.4],
    ["pine", -0.34, -0.78, 0.95],
    ["pine", 0.78, -0.4, 0.95],
    ["rock-ice-slabs", 0.3, -0.5, 1.6],
    ["rock-ice-shards", -0.06, 0.02, 0.95],
    ["reed", -0.82, 0.16, 0.85],
    ["reed", 0.62, 0.02, 0.65],
  ],
} satisfies Landscape;
