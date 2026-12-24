import type { Landscape } from "../landscape";

export default {
  label: "Giant's table",
  group: "Mountains and moors",
  feel: "Somebody large was here",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.04 },
    { kind: "rough", height: 0.012, size: 0.6 },
    { kind: "foot", x: 0.06, z: 0.36, towards: 152, length: 1.5, depth: 0.2 },
  ],
  backdrop: { top: "#8c9cba", bottom: "#f3c79a" },
  sky: { horizon: { shape: "hills", color: "#8d87a0", height: 0.1, shows: 0.65, from: 0.41 } },
  light: { color: "#ffcf98", strength: 3.5, from: [-5, 2.7, 1.2] },
  fill: 0.55,
  tint: { sky: "#b4c0e0", ground: "#6f7a46", strength: 0.5 },
  ground: {
    color: "#4b3a29",
    crumbs: "#7d6547",
    crumbsShow: 0.3,
    patches: [{ color: "#7d9040", amount: 1, size: 0.5, fuzzy: true, between: [0.41, 2] }],
    layers: [
      { to: 0.22, color: "#6d6f70", stones: { size: 0.16, dark: "#5c6063", light: "#9a9d9c" } },
      { to: 0.32, color: "#4a3a2a", wavy: 0.03 },
    ],
  },
  water: { level: 0.43, shallow: "#a5cbd8", deep: "#3f6f88", clear: 0.16, mirror: 0.45 },
  seasons: "heights",
  first: ["grass", "dry-grass", "poppy", "lichen", "rock-craggy", "rock-slate"],
  sample: [
    ["rock-craggy-round", -0.4, -0.58, 0.95, 0.2],
    ["rock-craggy-round", 0.36, -0.58, 0.95, 2.3],
    ["rock-craggy-round", -0.02, -0.88, 0.95, 1.1],
    ["rock-slate-wide", -0.02, -0.66, 1.8, 0.1],
    ["dry-grass", -0.84, -0.3, 0.95],
    ["dry-grass", 0.8, -0.44, 0.95],
    ["dry-grass", 0.9, -0.06, 0.75],
    ["grass", 0.2, 0.92, 0.5],
    ["poppy", -0.9, 0, 0.85],
    ["poppy", 0.92, 0.24, 0.7],
  ],
} satisfies Landscape;
