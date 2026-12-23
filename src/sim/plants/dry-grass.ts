import type { Species } from "../species";
import { growTuft } from "../shapes/tuft";

export default {
  label: "Dry grass",
  group: "grasses",
  foot: 0.09,
  sways: 1,
  rustle: { brushes: 5, spread: 0.24, frequency: 4400, fade: 0.03, level: 0.1 },
  grow: (seed, growth) =>
    growTuft(seed, growth, {
      blades: 190,
      height: [0.18, 0.46],
      spread: 0.065,
      arch: [0.15, 0.95],
      width: 0.0052,
      root: "#8c7440",
      middle: "#c2a662",
      tip: "#e9d9a4",
      dead: 0.12,
      seedHeads: { share: 0.12, color: "#d8bd80" },
    }),
} satisfies Species;
