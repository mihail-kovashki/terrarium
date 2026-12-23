import type { Landscape } from "../landscape";

export default {
  label: "Moon garden",
  group: "Imagined",
  feel: "Alone, and fine with it",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.04 },
    { kind: "mound", x: 0.2, z: 0.1, height: 0.2, width: 0.4 },
    { kind: "mound", x: 0.2, z: 0.1, height: -0.36, width: 0.27 },
    { kind: "mound", x: -0.55, z: -0.4, height: 0.17, width: 0.3 },
    { kind: "mound", x: -0.55, z: -0.4, height: -0.3, width: 0.19 },
    { kind: "mound", x: -0.5, z: 0.5, height: -0.12, width: 0.14 },
    { kind: "rough", height: 0.008, size: 0.35 },
  ],
  backdrop: { top: "#05060a", bottom: "#0c0e15" },
  sky: { stars: 1, moon: { x: -0.6, y: 0.78, size: 0.07, color: "#6fa3d8", halo: 0.06 } },
  light: { color: "#ffffff", strength: 4, from: [4.6, 3, 0.6] },
  fill: 0.13,
  wind: { strength: 0 },
  ground: {
    sound: "sand",
    color: "#8b8b8c",
    crumbs: "#c4c4c4",
    crumbsShow: 0.4,
    fine: 2.4,
    pebbles: { size: 0.055, amount: 0.12, dark: "#5b5b5e", light: "#a5a5a5" },
    layers: [
      { to: 0.14, color: "#3a3a3e", stones: { size: 0.09, dark: "#3c3c40", light: "#6f6f73" } },
      { to: 0.32, color: "#68686b", streaks: "#8a8a8c", wavy: 0.03 },
    ],
  },
  first: ["glowcap", "fern", "succulent", "moss", "rock-limestone", "rock-craggy"],
  sample: [
    ["glowcap", 0.2, 0.08, 1.7],
    ["glowcap", 0.42, 0.18, 0.75],
    ["rock-limestone-arch", -0.36, -0.5, 1.4, 0.2],
    ["rock-craggy", 0.68, -0.46, 0.85],
    ["rock-craggy", -0.74, 0.12, 0.65],
    ["rock-craggy", 0.72, 0.42, 0.6],
  ],
} satisfies Landscape;
