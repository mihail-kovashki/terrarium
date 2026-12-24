import type { Landscape } from "../landscape";

export default {
  label: "Cinder vineyard",
  group: "Dry places",
  feel: "Stubborn and clever",
  vessel: "bowl",
  terrain: [
    { kind: "level", height: 0.12 },
    { kind: "pits", height: -0.2, width: 0.27, apart: 0.62, centred: true },
  ],
  backdrop: { top: "#7fb0d2", bottom: "#f0ead8" },
  sky: { horizon: { shape: "peaks", color: "#8d8e99", height: 0.12, shows: 0.55, from: 0.43 } },
  light: { color: "#fff2d8", strength: 3.4, from: [3.6, 4.4, 2.2] },
  fill: 0.7,
  ground: {
    sound: "grit",
    color: "#2b2828",
    crumbs: "#5b5352",
    crumbsShow: 0.55,
    fine: 1.3,
    pebbles: { size: 0.035, amount: 0.3, dark: "#1e1b1b", light: "#6e5a54" },
    layers: [
      { to: 0.18, color: "#8e3d26", stones: { size: 0.05, dark: "#7a3220", light: "#b5583a" } },
      { to: 0.3, color: "#a24a2e", wavy: 0.02 },
    ],
  },
  seasons: "mild",
  first: ["grapevine", "olive", "dry-grass", "prickly-pear", "rock-lava", "rock-basalt"],
  sample: [
    ["grapevine", 0, 0, 1.1],
    ["grapevine", 0.62, 0, 1.05],
    ["grapevine", -0.62, 0, 1.05],
    ["grapevine", 0.31, 0.54, 1],
    ["grapevine", -0.31, 0.54, 1.05],
    ["grapevine", 0.31, -0.54, 1.05],
    ["grapevine", -0.31, -0.54, 1],
  ],
} satisfies Landscape;
