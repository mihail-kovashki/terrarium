import type { Landscape } from "../landscape";

export default {
  label: "Slate steps",
  group: "Mountains and moors",
  feel: "Cool, clean and architectural",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.12 },
    { kind: "terraces", towards: 105, steps: 4, height: 1 },
  ],
  backdrop: { top: "#8fa3b3", bottom: "#d9dfdf" },
  sky: { horizon: { shape: "peaks", color: "#8496a4", height: 0.18, shows: 0.55, from: 0.41 } },
  light: { color: "#eef4ff", strength: 3, from: [-5, 3.6, 1.4] },
  fill: 0.62,
  tint: { sky: "#b3c6da", ground: "#4d5357", strength: 0.5 },
  ground: {
    sound: "grit",
    color: "#56626d",
    crumbs: "#6f7a84",
    crumbsShow: 0.45,
    fine: 1.2,
    gloss: 0.3,
    patches: [{ color: "#5f8538", amount: 0.72, size: 0.3, fuzzy: true, level: true }],
    layers: [
      { to: 0.16, color: "#2a3038", streaks: "#56626e", wavy: 0.006 },
      { to: 0.28, color: "#4a555f", streaks: "#2b3138", wavy: 0.006 },
      { to: 0.42, color: "#333b44", streaks: "#66727d", wavy: 0.006 },
      { to: 0.6, color: "#525e69", streaks: "#2e353c", wavy: 0.006 },
    ],
  },
  first: ["fern", "moss", "cushion", "baby-tears", "rock-slate", "rock-craggy"],
  sample: [
    ["rock-slate-standing", -0.4, -0.6, 1.3, 0.4],
    ["fern", 0.12, -0.8, 1.4],
    ["fern", 0.6, -0.56, 1.2],
    ["fern", -0.86, -0.2, 1],
    ["moss", 0.3, -0.42, 0.7],
    ["cushion", -0.3, -0.1, 0.8],
    ["cushion", 0.5, 0.06, 0.7],
    ["cushion", -0.62, 0.36, 0.75],
    ["cushion", 0.2, 0.5, 0.75],
  ],
} satisfies Landscape;
