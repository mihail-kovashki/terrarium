import type { Landscape } from "../landscape";

export default {
  label: "Rain on the glass",
  group: "Woods",
  feel: "Snug",
  vessel: "bottle",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "mound", x: 0, z: -0.3, height: 0.2, width: 0.6 },
    { kind: "mound", x: 0.1, z: 0.5, height: -0.12, width: 0.36 },
    { kind: "rough", height: 0.02, size: 0.45 },
  ],
  daylit: true,
  backdrop: { top: "#2f3e50", bottom: "#71808a" },
  sky: { horizon: { shape: "trees", color: "#33444f", height: 0.22, shows: 0.6, from: 0.4 } },
  light: { color: "#b9cbe0", strength: 1.3, from: [-2.6, 5.6, 2] },
  fill: 0.3,
  rain: 0.6,
  ground: {
    color: "#33271f",
    crumbs: "#5d4a3a",
    crumbsShow: 0.3,
    gloss: 0.55,
    patches: [{ color: "#4a6230", amount: 0.55, size: 0.36, fuzzy: true }],
    layers: [
      { to: 0.16, color: "#1f1814", stones: { size: 0.075, dark: "#3f423f", light: "#7f837c" } },
      { to: 0.3, color: "#2a201a", streaks: "#443528" },
    ],
  },
  water: { level: 0.355, shallow: "#6f7a6c", deep: "#28332c", clear: 0.14 },
  sounds: ["rain"],
  indoors: "room",
  first: ["fern", "moss", "toadstool", "pine", "ornament-cottage", "ornament-lantern"],
  sample: [
    ["ornament-cottage-thatched", 0, -0.22, 1.5, 0.35],
    ["pine", -0.68, -0.44, 1.4],
    ["pine", 0.66, -0.54, 1.1],
    ["fern", 0.76, 0.06, 0.9],
    ["fern", -0.76, 0.14, 0.8],
    ["moss", -0.46, 0.5, 0.7],
    ["toadstool", 0.44, 0.44, 0.7],
  ],
} satisfies Landscape;
