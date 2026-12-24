import type { Landscape } from "../landscape";

export default {
  label: "Raked garden",
  group: "Meadows and gardens",
  feel: "Ordered, silent and pale",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "mound", x: -0.42, z: -0.36, height: 0.13, width: 0.36 },
  ],
  backdrop: { top: "#dcdcd4", bottom: "#ebe8de" },
  light: { color: "#fffaf0", strength: 2.4, from: [1.6, 7, 2.4] },
  fill: 0.72,
  wind: { strength: 0.3 },
  ground: {
    sound: "pebbles",
    color: "#cfcabd",
    crumbs: "#f2eee3",
    crumbsShow: 0.35,
    fine: 2.2,
    raked: { size: 0.072, depth: 0.75, towards: 90 },
    patches: [{ color: "#5c7038", amount: 1, size: 0.5, fuzzy: true, between: [0.415, 1] }],
    layers: [
      { to: 0.1, color: "#2c2c2d", stones: { size: 0.05, dark: "#29292b", light: "#55565a" } },
      { to: 0.2, color: "#8d897e" },
    ],
  },
  sounds: ["stream"],
  seasons: "woodland",
  first: ["pine", "moss", "bamboo", "rock-craggy", "rock-river"],
  sample: [
    ["pine", -0.42, -0.36, 1.25],
    ["rock-crag", 0.36, 0, 1.2, 0.3],
    ["rock-craggy", 0.62, 0.28, 0.65],
    ["rock-craggy", 0.16, -0.62, 0.7],
    ["moss", -0.66, -0.2, 0.62],
    ["moss", -0.2, -0.5, 0.6],
    ["rock-river", -0.35, 0.6, 0.6],
  ],
} satisfies Landscape;
