import type { Landscape } from "../landscape";

export default {
  label: "Vegetable patch",
  group: "Meadows and gardens",
  feel: "Useful and proud of it",
  terrain: [
    { kind: "level", height: 0.02 },
    { kind: "furrows", towards: 90, height: 0.09, apart: 0.36 },
  ],
  backdrop: { top: "#b9d6e6", bottom: "#eeeed6" },
  sky: { horizon: { shape: "hills", color: "#a5bd92", height: 0.1, shows: 0.6, from: 0.42 } },
  light: { color: "#fff4d8", strength: 2.9, from: [-3.4, 5, 2.6] },
  fill: 0.68,
  ground: {
    color: "#4a3325",
    crumbs: "#7a5a42",
    crumbsShow: 0.5,
    fine: 0.8,
    layers: [
      { to: 0.16, color: "#5a4030", stones: { size: 0.05, dark: "#6c6152", light: "#ab9f8a" } },
      { to: 0.3, color: "#442f23", wavy: 0.02 },
    ],
  },
  first: ["cabbage", "pumpkin", "clover", "wheat", "lavender", "meadow-daisy"],
  sample: [
    ["pumpkin", 0.42, 0.3, 1.5],
    ["wheat", -0.36, -0.8, 1],
    ["wheat", 0, -0.84, 1.05],
    ["wheat", 0.36, -0.8, 1],
    ["cabbage", -0.55, -0.45, 0.68],
    ["cabbage", -0.1, -0.45, 0.68],
    ["cabbage", 0.35, -0.45, 0.68],
    ["cabbage", -0.7, -0.08, 0.68],
    ["cabbage", -0.25, -0.08, 0.68],
    ["cabbage", 0.2, -0.08, 0.68],
    ["cabbage", -0.5, 0.28, 0.68],
    ["cabbage", -0.05, 0.28, 0.68],
    ["cabbage", -0.3, 0.64, 0.68],
    ["cabbage", 0.12, 0.64, 0.68],
    ["clover", 0.82, -0.2, 0.6],
    ["meadow-daisy", -0.78, 0.4, 0.6],
  ],
} satisfies Landscape;
