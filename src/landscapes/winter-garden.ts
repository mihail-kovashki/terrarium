import type { Landscape } from "../landscape";

export default {
  label: "Forgotten greenhouse",
  group: "Meadows and gardens",
  feel: "Somebody kept the summer in here",
  vessel: "bell",
  terrain: [
    { kind: "level", height: -0.03 },
    { kind: "table", x: 0, z: -0.5, height: 0.12, width: 0.42 },
    { kind: "rough", height: 0.008, size: 0.5 },
  ],
  backdrop: { top: "#16264f", bottom: "#5f76ae" },
  sky: { stars: 0.25, horizon: { shape: "trees", color: "#30457a", height: 0.2, shows: 0.6, from: 0.4 } },
  light: { color: "#a9c4ff", strength: 0.62, from: [-3, 5, 2.4] },
  fill: 0.18,
  tint: { sky: "#8fb0f0", ground: "#7f8fd0", strength: 0.6 },
  dusting: { color: "#eef4ff", amount: 0.06 },
  specks: { color: "#ffffff", count: 36, size: 0.016, from: 0.4, to: 1.8, moves: -0.1, sways: 0.06 },
  ground: {
    sound: "snow",
    color: "#d5dff2",
    crumbs: "#ffffff",
    crumbsShow: 0.4,
    fine: 2.6,
    patches: [{ color: "#5f8436", amount: 1, size: 0.4, fuzzy: true, between: [0.475, 1.4] }],
    layers: [
      { to: 0.17, color: "#6a5148", stones: { size: 0.08, dark: "#5d4a46", light: "#a08a80" } },
      { to: 0.34, color: "#4a3a34", streaks: "#66514a", wavy: 0.025 },
    ],
  },
  sounds: ["wind"],
  first: ["monstera", "vine", "fern", "rose", "calathea", "ornament-greenhouse", "ornament-lantern"],
  sample: [
    ["ornament-greenhouse-gable", 0, -0.12, 1.7, 0.12],
    ["ornament-lantern-tall", 0.02, -0.46, 1.15],
    ["monstera", -0.36, -0.6, 1.6],
    ["fern", 0.34, -0.66, 1.4],
    ["bromeliad", 0.3, -0.36, 1],
    ["vine", -0.42, -0.22, 1.2],
    ["ornament-lantern-snow", 0.3, 0.32, 0.75, 0.3],
  ],
} satisfies Landscape;
