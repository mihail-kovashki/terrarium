import { createRandom, deriveSeed } from "../random";
import { between, clamp, ease, GOLDEN, lerp } from "../shapes/kit";
import { addMushroom } from "../shapes/mushroom";
import { linear, mix, ShapeBuilder, type Shape } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Glowing mushrooms",
  group: "fungi",
  foot: 0.11,
  rustle: { brushes: 3, spread: 0.12, frequency: 1500, fade: 0.05, level: 0.09 },
  grow: glowcaps,
} satisfies Species;

const CROWN = linear("#4d7a7a");
const SKIN = linear("#86b5aa");
const RIM = linear("#c2e2cf");
const STEM = linear("#a9c9bb");
const STEM_FOOT = linear("#5f6f62");
const GILL = linear("#c9f2dc");
const GILL_GAP = linear("#74b3a4");

/** A cluster of slender bonnets that share a foot and lean apart. The tallest stand in the middle. */
function glowcaps(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const count = 11 + Math.floor(whole() * 5);
  const size = between(whole, 0.88, 1.1);
  const slant = { towards: whole() * Math.PI * 2, by: between(whole, 0, 0.16) };
  /** Above 0 is bluer. */
  const tint = between(whole, -0.15, 0.3);
  const blue = linear("#7fb4c4");

  for (let i = 0; i < count; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const rank = Math.sqrt((i + 0.3) / count);
    const born = lerp(-0.5, 0.42, i / (count - 1)) + between(random, -0.06, 0.06);
    const age = clamp((growth - born) / (1 - born));
    const grown = ease(-0.1, 1.05, age) - ease(-0.1, 1.05, 0) * (1 - age);
    if (grown <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.35, 0.35);
    const out = rank * 0.085 * size;
    const heading = around + between(random, -0.5, 0.5);
    const lean = lerp(0.05, 0.62, rank) * between(random, 0.8, 1.2) + slant.by * Math.cos(heading - slant.towards);
    const height = lerp(0.44, 0.15, rank ** 1.3) * between(random, 0.8, 1.15) * size * grown;
    const radius = lerp(0.062, 0.04, rank) * between(random, 0.8, 1.2) * size * lerp(0.5, 1, grown) * grown ** 0.5;
    const open = ease(0.3, 1, age) * between(random, 0.5, 1);
    const thick = between(random, 0.0055, 0.0075) * lerp(0.5, 1, grown);
    const lines = 9;
    const phase = random() * 6;
    const [crown, skin] = [mix(CROWN, blue, tint + 0.1), mix(SKIN, blue, tint)];

    addMushroom(shape, {
      foot: [Math.cos(around) * out, -0.015, Math.sin(around) * out],
      heading,
      // Stems come up slanting and straighten towards the light.
      lean: [lean * 1.15, lean * 0.45],
      height: height + 0.015,
      stem: {
        sides: 5,
        steps: 6,
        radius: (t) => thick * lerp(1.35, 0.85, t),
        color: (t) => mix(STEM_FOOT, STEM, ease(0, 0.6, t)),
        glow: 0.35,
      },
      cap: {
        radius,
        height: radius * lerp(1.5, 0.85, open),
        roll: lerp(1.7, 1.35, open),
        point: 1.25,
        flare: 0.16 * open,
        knob: 0.1,
        sides: lines * 2,
        rows: 6,
        wave: (angle) => 1 + 0.04 * Math.sin(angle * 3 + phase),
        // The gills show through the thin skin as fine lines.
        color: (q, angle) => {
          const line = Math.round((angle / Math.PI) * lines) % 2 ? ease(0.25, 0.8, q) * 0.55 : 0;
          return mix(mix(mix(crown, skin, ease(0, 0.7, q)), RIM, ease(0.6, 1, q)), crown, line);
        },
        gills: { count: lines, edge: GILL, gap: GILL_GAP },
        glow: { top: (q) => 0.05 + 0.6 * q ** 3, under: 1.4 },
      },
    });
  }
  return shape.build();
}
