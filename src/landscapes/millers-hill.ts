import type { Landscape } from "../landscape";

export default {
  label: "Miller's hill",
  group: "Storybook",
  feel: "Washing day, with a good wind",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.06 },
    { kind: "mound", x: -0.3, z: -0.32, height: 0.46, width: 0.66 },
    { kind: "mound", x: 0.7, z: 0.1, height: 0.1, width: 0.5 },
  ],
  backdrop: { top: "#6db3e6", bottom: "#fdf1d2" },
  sky: { horizon: { shape: "hills", color: "#a9c08a", height: 0.12, shows: 0.6, from: 0.36 } },
  light: { color: "#fff0c8", strength: 3.6, from: [-3.4, 4.6, 2.4] },
  fill: 0.66,
  tint: { sky: "#cfe6f7", ground: "#c2b06a", strength: 0.45 },
  wind: { strength: 1, pace: 1.1 },
  ground: {
    color: "#7a5c3e",
    crumbs: "#a98a62",
    crumbsShow: 0.35,
    patches: [
      { color: "#7fa044", amount: 0.95, size: 0.5, fuzzy: true },
      { color: "#c9b85c", amount: 0.25, size: 0.24, fuzzy: true },
    ],
    layers: [
      { to: 0.18, color: "#6b5a48", stones: { size: 0.07, dark: "#6f675b", light: "#b8ae9a" } },
      { to: 0.62, color: "#6a4d34", streaks: "#93714e", wavy: 0.03 },
    ],
  },
  sounds: ["wind", "birds"],
  first: ["ornament-windmill", "ornament-washing-line", "wheat", "poppy", "wood-fence", "apple"],
  sample: [
    ["ornament-windmill-wooden", -0.3, -0.34, 1.75, 0.3],
    ["ornament-washing-line", 0.34, 0.3, 1.2, -0.2],
    ["wheat", 0.36, -0.7, 0.85],
    ["wheat", 0.62, -0.56, 0.85],
    ["wheat", 0.82, -0.3, 0.75],
    ["wheat", 0.56, -0.28, 0.7],
    ["poppy", 0.3, -0.42, 0.65],
    ["poppy", -0.8, 0.02, 0.7],
    ["poppy", -0.1, 0.66, 0.55],
    ["meadow-daisy", -0.42, 0.52, 0.6],
    ["wood-fence-pickets", -0.68, 0.32, 0.6, 0.7],
    ["ornament-step-a", -0.12, 0.12, 0.7],
    ["ornament-step-c", -0.16, 0.36, 0.7],
  ],
} satisfies Landscape;
