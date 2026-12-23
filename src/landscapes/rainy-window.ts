import type { Landscape } from "../landscape";

export default {
  label: "Rain on the glass",
  group: "Woods",
  feel: "Snug",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "mound", x: -0.45, z: -0.35, height: 0.2, width: 0.45 },
    { kind: "mound", x: 0.55, z: -0.1, height: 0.16, width: 0.38 },
    { kind: "mound", x: 0.05, z: 0.4, height: -0.1, width: 0.36 },
    { kind: "rough", height: 0.025, size: 0.45 },
  ],
  backdrop: { top: "#8b979c", bottom: "#bcc2bf" },
  sky: { horizon: { shape: "trees", color: "#76837f", height: 0.18, shows: 0.45, from: 0.4 } },
  light: { color: "#eef2ee", strength: 1.5, from: [-2.6, 5.6, 2] },
  fill: 0.82,
  rain: 0.85,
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
  first: ["fern", "monstera", "moss", "toadstool", "rock-river", "wood-forest"],
  sample: [
    ["wood-forest", 0.12, -0.3, 1.4, 0.2],
    ["rock-river", -0.5, -0.38, 1.25],
    ["monstera", 0.62, -0.18, 1.15],
    ["fern", -0.72, 0.02, 1.05],
    ["fern", -0.1, -0.68, 1.4],
    ["fern", 0.76, 0.24, 0.7],
    ["moss", -0.36, 0.22, 0.9],
    ["moss", 0.42, 0.24, 0.7],
    ["toadstool", -0.12, -0.02, 0.85],
  ],
} satisfies Landscape;
