import type { Landscape } from "../landscape";

export default {
  label: "Iceberg bay",
  group: "Winter",
  feel: "Immense and slow",
  vessel: "globe",
  terrain: [
    { kind: "level", height: -0.12 },
    { kind: "slope", towards: 230, height: 0.3 },
  ],
  backdrop: { top: "#5d7f9c", bottom: "#d6e4ea" },
  sky: { horizon: { shape: "peaks", color: "#a9c3d4", height: 0.12, shows: 0.7, from: 0.44 } },
  light: { color: "#f4faff", strength: 3, from: [3.6, 4, -1.6] },
  fill: 0.7,
  tint: { sky: "#a9cbea", ground: "#3b5b6c", strength: 0.6 },
  night: { lights: { low: "#4df0a4", high: "#7a6be0", strength: 1.1 }, noFireflies: true },
  ground: {
    sound: "pebbles",
    color: "#26292c",
    crumbs: "#565c60",
    crumbsShow: 0.35,
    pebbles: { size: 0.07, amount: 0.7, dark: "#1b1d20", light: "#676e73" },
    layers: [{ to: 0.3, color: "#1d2023", stones: { size: 0.07, dark: "#25292c", light: "#5b6267" } }],
  },
  water: { level: 0.46, shallow: "#4e8fa6", deep: "#0b2a3d", clear: 0.16 },
  sounds: ["waves"],
  first: ["lichen", "moss", "edelweiss", "rock-ice", "rock-basalt", "rock-river"],
  sample: [
    ["rock-ice-shards", -0.12, -0.36, 1.7, 0.4],
    ["rock-ice-block", 0.5, -0.3, 1.35, 1.2],
    ["rock-ice-slabs", 0.32, 0.36, 1.15, 0.6],
    ["rock-ice-block", -0.62, -0.42, 0.9, 2.1],
    ["rock-river", -0.52, 0.34, 0.75],
    ["rock-river", -0.72, 0.12, 0.6],
    ["lichen", -0.42, 0.62, 0.7],
  ],
} satisfies Landscape;
