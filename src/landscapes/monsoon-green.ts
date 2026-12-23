import type { Landscape } from "../landscape";

export default {
  label: "After the monsoon",
  group: "Woods",
  feel: "Washed and steaming",
  terrain: [
    { kind: "level", height: 0 },
    { kind: "slope", towards: 95, height: 0.34 },
    { kind: "ridge", x: 0.02, z: 0, angle: 84, height: -0.2, width: 0.2, winding: 0.12 },
    { kind: "rough", height: 0.03, size: 0.45 },
  ],
  backdrop: { top: "#a9cbbf", bottom: "#f3ecc6" },
  sky: { horizon: { shape: "peaks", color: "#7fa58f", height: 0.28, shows: 0.55, from: 0.38 } },
  light: { color: "#fff1c4", strength: 3.2, from: [3.4, 4.8, 2] },
  fill: 0.7,
  tint: { sky: "#c6e6d3", ground: "#94713f", strength: 0.5 },
  mist: { color: "#f7f8ea", amount: 0.5, from: 0.3, to: 1 },
  ground: {
    color: "#96492c",
    crumbs: "#a96a4a",
    crumbsShow: 0.35,
    gloss: 0.3,
    patches: [{ color: "#4f7a2c", amount: 0.6, size: 0.4, fuzzy: true }],
    layers: [
      { to: 0.16, color: "#5a2f22", stones: { size: 0.07, dark: "#6b4a3a", light: "#b18f78" } },
      { to: 0.5, color: "#87492f", streaks: "#b4714c", wavy: 0.03 },
    ],
  },
  water: { level: 0.3, shallow: "#b98a5c", deep: "#7a4a2c", clear: 0.1 },
  brook: { path: [[0.1, -1.05], [0.04, -0.5], [0, 0.1], [0, 0.6]], width: 0.14 },
  sounds: ["drips", "stream"],
  first: ["bamboo", "monstera", "vine", "moss", "rock-limestone", "rock-river"],
  sample: [
    ["rock-limestone-tall", -0.44, -0.4, 1.7, 0.3],
    ["rock-limestone-arch", 0.44, -0.46, 1.5, 1.7],
    ["vine", -0.44, -0.4, 1.2],
    ["bamboo", -0.8, 0, 1.25],
    ["bamboo", 0.82, -0.04, 1.1],
    ["monstera", 0.52, 0.24, 0.95],
    ["moss", -0.62, 0.5, 0.7],
    ["rock-river", 0.1, 0.3, 0.6],
  ],
} satisfies Landscape;
