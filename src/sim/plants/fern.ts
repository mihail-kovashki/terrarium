import { growFern } from "../shapes/frond";
import { linear } from "../shapes/shape";
import type { Species } from "../species";

const GREEN = { deep: linear("#456540"), leaf: linear("#6f9150"), fresh: linear("#b3bf6c") };

export default {
  label: "Fern",
  group: "ferns and leaves",
  foot: 0.13,
  clings: "rooted",
  rustle: { brushes: 7, spread: 0.26, frequency: 3000, fade: 0.032, level: 0.12 },
  grow: (seed, growth, elder) => growFern(seed, growth, elder, { earthy: linear("#655a3c"), frond: () => GREEN }),
} satisfies Species;
