import type { Landscape } from "../landscape";

export default {
  label: "Giant's table",
  group: "Mountains and moors",
  feel: "Strange and balanced",
  retired: true,
  vessel: "bowl",
  terrain: [
    { kind: "level", height: -0.02 },
    { kind: "mound", x: 0, z: -0.1, height: 0.16, width: 0.6 },
    { kind: "rough", height: 0.012, size: 0.6 },
  ],
  backdrop: { top: "#8c9cba", bottom: "#f0c9a0" },
  sky: { horizon: { shape: "hills", color: "#9c93a0", height: 0.08, shows: 0.6, from: 0.42 } },
  light: { color: "#ffcf98", strength: 3.4, from: [-5, 2.7, 1.2] },
  fill: 0.55,
  tint: { sky: "#b4c0e0", ground: "#8a7446", strength: 0.5 },
  ground: {
    color: "#594631",
    crumbs: "#7d6547",
    crumbsShow: 0.3,
    patches: [{ color: "#98944e", amount: 0.9, size: 0.45, fuzzy: true }],
    layers: [
      { to: 0.26, color: "#6d6f70", stones: { size: 0.16, dark: "#5c6063", light: "#9a9d9c" } },
      { to: 0.32, color: "#4a3a2a", wavy: 0.03 },
    ],
  },
  seasons: "heights",
  first: ["grass", "dry-grass", "poppy", "lichen", "rock-craggy", "rock-slate"],
  sample: [
    ["rock-craggy-round", -0.36, -0.14, 0.85, 0.2],
    ["rock-craggy-round", 0.36, -0.14, 0.85, 2.3],
    ["rock-craggy-round", 0, -0.42, 0.85, 1.1],
    ["rock-slate-wide", 0, -0.2, 1.7, 0.1],
    ["dry-grass", -0.74, 0.1, 0.9],
    ["dry-grass", 0.76, -0.1, 0.9],
    ["dry-grass", 0.6, 0.4, 0.7],
    ["grass", -0.42, 0.42, 0.7],
    ["poppy", 0.12, 0.44, 0.9],
    ["poppy", -0.12, 0.7, 0.75],
    ["poppy", -0.7, -0.4, 0.85],
  ],
} satisfies Landscape;
