import type { Landscape } from "../landscape";

export default {
  label: "Miller's hill",
  group: "Storybook",
  feel: "Any minute now",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.04 },
    { kind: "mound", x: -0.4, z: -0.4, height: 0.5, width: 0.7 },
    { kind: "rough", height: 0.012, size: 0.6 },
  ],
  daylit: true,
  backdrop: { top: "#26344f", bottom: "#d9d2bd" },
  sky: { horizon: { shape: "hills", color: "#4f6470", height: 0.13, shows: 0.85, from: 0.36 } },
  light: { color: "#ffe6ae", strength: 3.2, from: [4, 2.2, 2.2] },
  fill: 0.36,
  tint: { sky: "#8da3c4", ground: "#a9a27a", strength: 0.55 },
  wind: { strength: 1.3, pace: 1.3 },
  seasons: "meadow",
  ground: {
    color: "#6f553a",
    crumbs: "#a08560",
    crumbsShow: 0.3,
    patches: [
      { color: "#56703f", amount: 0.93, size: 0.5, fuzzy: true },
      { color: "#83884a", amount: 0.45, size: 0.36, fuzzy: true },
    ],
    layers: [
      { to: 0.18, color: "#6b5a48", stones: { size: 0.07, dark: "#6f675b", light: "#b8ae9a" } },
      { to: 0.62, color: "#6a4d34", streaks: "#93714e", wavy: 0.03 },
    ],
  },
  sounds: ["wind"],
  first: ["ornament-windmill", "ornament-washing", "wheat", "poppy", "wood-fence", "ornament-basket"],
  sample: [
    ["ornament-windmill-wooden", -0.4, -0.4, 1.7, 0.3],
    ["ornament-washing-line", 0.3, 0.2, 1.7, -0.15],
    ["ornament-basket-empty", -0.12, 0.6, 1.5, 0.5],
    ["wheat", 0.2, -0.76, 1.05],
    ["wheat", 0.5, -0.66, 1],
    ["poppy", -0.7, 0.3, 0.85],
    ["grass", 0.8, 0.42, 0.7],
    ["meadow-daisy", -0.5, 0.66, 0.6],
    ["grass", -0.86, -0.02, 0.6],
  ],
} satisfies Landscape;
