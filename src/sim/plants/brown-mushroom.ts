import { createRandom, deriveSeed } from "../random";
import { between, clamp, ease, GOLDEN, lerp } from "../shapes/kit";
import { addMushroom } from "../shapes/mushroom";
import { linear, mix, noise, ShapeBuilder, type Shape } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Brown mushrooms",
  group: "fungi",
  foot: 0.13,
  rustle: { brushes: 3, spread: 0.1, frequency: 900, fade: 0.06, level: 0.13 },
  grow: brownMushrooms,
} satisfies Species;

const CROWN = linear("#4e3122");
const HONEY = linear("#93693f");
const AMBER = linear("#ab8250");
const RIM = linear("#d8c19c");
const STEM = linear("#d3bf9f");
const STEM_FOOT = linear("#6a4a30");
const GILL = linear("#e8d3ae");
const GILL_GAP = linear("#a98a62");

/** A tuft of honey mushrooms: stems pressed together at the foot, caps crowding each other above. */
function brownMushrooms(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const count = 12 + Math.floor(whole() * 4);
  const size = between(whole, 0.88, 1.1);
  const slant = { towards: whole() * Math.PI * 2, by: between(whole, 0, 0.18) };
  /** Above 0 is more golden, below 0 is darker. */
  const tint = between(whole, -0.25, 0.3);

  for (let i = 0; i < count; i++) {
    const own = deriveSeed(seed, i + 1);
    const random = createRandom(own);
    const rank = Math.sqrt((i + 0.2) / count);
    const born = lerp(-0.55, 0.3, i / (count - 1)) + between(random, -0.08, 0.08);
    const age = clamp((growth - born) / (1 - born));
    const grown = ease(-0.1, 1.05, age) - ease(-0.1, 1.05, 0) * (1 - age);
    if (grown <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const out = rank * 0.1 * size;
    const heading = around + between(random, -0.3, 0.3);
    const lean = lerp(0.04, 0.78, rank) * between(random, 0.85, 1.15) + slant.by * Math.cos(heading - slant.towards);
    const height = lerp(0.36, 0.14, rank ** 1.2) * between(random, 0.85, 1.15) * size * grown * lerp(0.7, 1, grown);
    const open = ease(0.25, 1, age) * between(random, 0.55, 1) * lerp(1, 0.75, rank);
    const radius = lerp(0.105, 0.068, rank) * between(random, 0.8, 1.15) * size * lerp(0.62, 1, open) * grown ** 0.6;
    const thick = lerp(0.016, 0.0125, rank) * between(random, 0.9, 1.15) * grown ** 0.6;
    const phase = random() * 6;
    const ripe = clamp(random() + tint);

    addMushroom(shape, {
      foot: [Math.cos(around) * out, -0.018, Math.sin(around) * out],
      heading,
      lean: [lean, lean * 0.4],
      height: height + 0.018,
      stem: {
        sides: 5,
        steps: 6,
        radius: (t) => thick * lerp(1.3, 0.85, ease(0, 0.7, t)),
        color: (t) => mix(STEM_FOOT, STEM, ease(0, 0.75, t)),
      },
      cap: {
        radius,
        height: radius * lerp(0.95, 0.4, open),
        roll: lerp(1.85, 1.3, open),
        flare: 0.05 * open,
        knob: 0.16,
        sides: 14,
        rows: 5,
        wave: (angle) => 1 + open * (0.04 * Math.sin(angle * 2 + phase) + 0.03 * Math.sin(angle * 3 + phase * 2)),
        // Small dark scales crowd the middle and thin out towards the pale rim.
        color: (q, angle) => {
          const scales = noise(own, Math.cos(angle) * q * 7 + 20, 0, Math.sin(angle) * q * 7 + 20);
          const skin = mix(mix(HONEY, AMBER, ripe), RIM, ease(0.55, 1, q) * lerp(0.35, 0.85, open));
          return mix(skin, CROWN, clamp((1 - ease(0.1, 0.8, q)) * lerp(0.95, 0.65, ripe) + (scales - 0.5) * 0.7 * (1 - q)));
        },
        gills: { count: 11, edge: GILL, gap: GILL_GAP },
      },
      ring: {
        at: 0.7,
        reach: thick * 0.7 * ease(0.1, 0.6, open),
        drop: thick * 0.7,
        color: (t) => mix(AMBER, STEM, t + 0.3),
      },
    });
  }
  return shape.build();
}
