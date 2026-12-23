import { growTuft } from "../shapes/tuft";
import type { Species } from "../species";

export default {
  label: "Rice",
  group: "grasses",
  foot: 0.1,
  rustle: { brushes: 5, spread: 0.28, frequency: 3300, fade: 0.05, level: 0.09 },
  grow: (seed, growth) =>
    growTuft(seed, growth, {
      blades: 110,
      height: [0.17, 0.3],
      spread: 0.11,
      arch: [0.25, 0.9],
      width: 0.0056,
      root: "#5d7f3c",
      middle: "#8dba4c",
      tip: "#cfe07c",
      dead: 0.02,
      seedHeads: { share: 0.3, color: "#d9c06a" },
    }),
} satisfies Species;
