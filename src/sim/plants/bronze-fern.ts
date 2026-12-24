import type { Random } from "../random";
import { ease } from "../shapes/kit";
import { growFern, type FrondColors } from "../shapes/frond";
import { linear, mix } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Bronze fern",
  group: "ferns and leaves",
  foot: 0.13,
  clings: "rooted",
  rustle: { brushes: 7, spread: 0.26, frequency: 3300, fade: 0.032, level: 0.12 },
  grow: (seed, growth, elder) => growFern(seed, growth, elder, { earthy: linear("#5f4a34"), frond }),
} satisfies Species;

const RUST: FrondColors = { deep: linear("#5e3a2e"), leaf: linear("#955842"), fresh: linear("#c99264") };
const COPPER: FrondColors = { deep: linear("#6c5038"), leaf: linear("#a97553"), fresh: linear("#d8af7e") };
const GOLD: FrondColors = { deep: linear("#756437"), leaf: linear("#b1965e"), fresh: linear("#d9c88e") };
const GREEN: FrondColors = { deep: linear("#56693a"), leaf: linear("#849a54"), fresh: linear("#bdc678") };

/** Old fronds have turned, each to a shade of its own. The newest, at the heart, are still green. */
function frond(newness: number, random: Random): FrondColors {
  const shade = random() * 2;
  const turned = shade < 1 ? blend(RUST, COPPER, shade) : blend(COPPER, GOLD, shade - 1);
  return blend(turned, GREEN, ease(0.4, 0.85, newness));
}

const blend = (a: FrondColors, b: FrondColors, t: number): FrondColors => ({
  deep: mix(a.deep, b.deep, t),
  leaf: mix(a.leaf, b.leaf, t),
  fresh: mix(a.fresh, b.fresh, t),
});
