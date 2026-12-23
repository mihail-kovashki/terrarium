import type { Species } from "../species";
import { growTuft } from "../shapes/tuft";

export default {
  label: "Green grass",
  group: "grasses",
  foot: 0.09,
  rustle: { brushes: 4, spread: 0.2, frequency: 3600, fade: 0.04, level: 0.09 },
  grow: (seed, growth) =>
    growTuft(seed, growth, {
      blades: 210,
      height: [0.2, 0.42],
      spread: 0.075,
      arch: [0.25, 1.15],
      width: 0.0062,
      root: "#4c5f33",
      middle: "#7d9a4c",
      tip: "#b4c376",
      dead: 0.05,
    }),
} satisfies Species;
