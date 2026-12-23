import type { Landscape } from "../landscape";

export default {
  label: "Petrified plain",
  group: "Dry places",
  feel: "Time turned to stone",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.06 },
    { kind: "mound", x: -0.45, z: -0.5, height: 0.34, width: 0.3 },
    { kind: "mound", x: 0.2, z: -0.72, height: 0.26, width: 0.26 },
    { kind: "mound", x: 0.7, z: -0.4, height: 0.2, width: 0.24 },
    { kind: "rough", height: 0.02, size: 0.3 },
  ],
  backdrop: { top: "#9d96ba", bottom: "#efe0dc" },
  sky: { horizon: { shape: "hills", color: "#a79db4", height: 0.13, shows: 0.6, from: 0.42 } },
  light: { color: "#fff0e4", strength: 3, from: [3.8, 4, 2.2] },
  fill: 0.7,
  tint: { sky: "#c9c0e2", ground: "#b8a4a0", strength: 0.5 },
  ground: {
    sound: "grit",
    color: "#a39aa6",
    crumbs: "#d9d0d2",
    crumbsShow: 0.35,
    fine: 1.8,
    patches: [
      { color: "#e6dfdc", amount: 1, size: 0.8, between: [0.52, 0.58] },
      { color: "#7f7090", amount: 1, size: 0.8, between: [0.6, 0.67] },
      { color: "#c8a2a0", amount: 1, size: 0.8, between: [0.69, 0.95] },
    ],
    pebbles: { size: 0.035, amount: 0.2, dark: "#8c5a48", light: "#dcb890" },
    layers: [
      { to: 0.16, color: "#8a7f98", wavy: 0.01 },
      { to: 0.22, color: "#e4dcd8", wavy: 0.01 },
      { to: 0.3, color: "#c49c9a", wavy: 0.012 },
      { to: 0.36, color: "#e9e2de", wavy: 0.01 },
    ],
  },
  first: ["dry-grass", "living-stones", "lichen", "wood-petrified", "rock-layered", "rock-sandstone"],
  sample: [
    ["wood-petrified-whole", -0.3, 0.12, 1.25, 0.5],
    ["wood-petrified-broken", 0.52, 0.02, 1.05, -0.4],
    ["wood-petrified-broken", 0.12, 0.6, 0.65, 1.2],
    ["dry-grass", 0.12, -0.3, 0.85],
    ["dry-grass", -0.84, 0.02, 0.8],
    ["dry-grass", 0.62, 0.42, 0.7],
    ["living-stones", -0.36, 0.62, 0.75],
  ],
} satisfies Landscape;
