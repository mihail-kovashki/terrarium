import type { Landscape } from "../landscape";

export default {
  label: "Moss temple",
  group: "Woods",
  feel: "Ancient and green",
  vessel: "bottle",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "table", x: -0.05, z: -0.3, height: 0.2, width: 0.78 },
    { kind: "table", x: -0.05, z: -0.38, height: 0.18, width: 0.46 },
  ],
  backdrop: { top: "#33483a", bottom: "#8ba070" },
  sky: { horizon: { shape: "trees", color: "#3e5641", height: 0.3, shows: 0.6, from: 0.4 } },
  light: { color: "#f6f5c0", strength: 3.6, from: [0.8, 7, 1] },
  fill: 0.36,
  tint: { sky: "#a6cc92", ground: "#3f4a2a", strength: 0.6 },
  mist: { color: "#dfe9c6", amount: 0.18, from: 0.35, to: 1 },
  ground: {
    color: "#3a3128",
    crumbs: "#8c8672",
    crumbsShow: 0.35,
    gloss: 0.2,
    patches: [{ color: "#557b2e", amount: 0.9, size: 0.4, fuzzy: true }],
    layers: [
      { to: 0.2, color: "#8b8673", stones: { size: 0.17, dark: "#6d6959", light: "#a9a48f" } },
      { to: 0.4, color: "#342a21", streaks: "#4c3e30", wavy: 0.02 },
    ],
  },
  first: ["moss", "vine", "monstera", "tree-fern", "bromeliad", "ornament-arch", "ornament-wall"],
  sample: [
    ["ornament-arch-broken", -0.04, -0.36, 1.6],
    ["ornament-wall-long", -0.6, 0.12, 0.85, 0.7],
    ["ornament-wall-long", 0.62, 0.16, 0.8, 2.3],
    ["moss", -0.4, -0.3, 1.2],
    ["moss", 0.3, -0.24, 1.1],
    ["moss", 0, 0.26, 0.9],
    ["vine", 0.3, -0.4, 1.3],
    ["monstera", 0.7, -0.36, 1.4],
    ["tree-fern", -0.7, -0.42, 1.3],
    ["fern", -0.3, 0.52, 0.8],
    ["bromeliad", 0.3, 0.54, 0.85],
  ],
} satisfies Landscape;
