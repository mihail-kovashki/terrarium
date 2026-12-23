import type { Landscape } from "../landscape";

export default {
  label: "Moss temple",
  group: "Woods",
  feel: "Ancient and green",
  vessel: "bottle",
  terrain: [
    { kind: "level", height: 0 },
    { kind: "table", x: 0, z: -0.34, height: 0.2, width: 0.95 },
    { kind: "table", x: 0, z: -0.42, height: 0.16, width: 0.6 },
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
  first: ["moss", "vine", "monstera", "tree-fern", "ornament-column", "ornament-block"],
  sample: [
    ["ornament-column-standing", -0.44, -0.5, 1.7],
    ["ornament-column-standing", 0.34, -0.56, 1.65],
    ["ornament-column-standing", -0.62, 0.06, 1.5],
    ["ornament-column-standing", 0.6, 0, 1.15],
    ["ornament-block-a", -0.04, -0.3, 1.2, 0.2],
    ["ornament-column-fallen", 0.16, 0.5, 0.95, 0.5],
    ["vine", 0.34, -0.54, 1.3],
    ["tree-fern", 0.82, -0.36, 1.3],
    ["monstera", -0.84, -0.26, 1],
    ["fern", -0.5, 0.52, 0.65],
    ["fern", 0.7, 0.36, 0.6],
  ],
} satisfies Landscape;
