import { createRandom, deriveSeed } from "../random";
import { along, between, clamp, cross, ease, lerp, tube, unit } from "../shapes/kit";
import { cover, heart, lifted, measured } from "../shapes/clipped";
import { linear, mix, noise, ShapeBuilder, type Shape } from "../shapes/shape";
import { facet } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Cypress",
  group: "trees",
  turns: "evergreen",
  foot: 0.05,
  sways: 0.25,
  rustle: { brushes: 5, spread: 0.2, frequency: 2700, fade: 0.045, level: 0.1 },
  grow: cypress,
} satisfies Species;

const [BARK, INSIDE] = [linear("#77695b"), linear("#1f2f20")];
const [SHADE, GREEN, TIP] = [linear("#304a2d"), linear("#53703f"), linear("#90a263")];

/** A tall narrow flame of upright sprays, on hardly any trunk. */
function cypress(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const size = lerp(0.42, 1, growth);
  const high = between(random, 0.78, 0.96) * size;
  // Young ones are slimmer still.
  const wide = between(random, 0.075, 0.108) * size * lerp(0.85, 1, growth);
  const fullest = between(random, 0.24, 0.4);
  const [heading, lean, nod] = [random() * Math.PI * 2, between(random, 0, 0.035), between(random, -0.03, 0.03)];
  const tint = between(random, -1, 1);
  /** Long upright folds, where one branch lies against the next. 0 in a hollow, 1 on a ridge. */
  const folds = (t: number, angle: number) => ease(0.2, 0.8, noise(seed, Math.cos(angle) * 2.3 + 7, t * 4.5, Math.sin(angle) * 2.3 + 7));
  const body = measured({
    axis(t) {
      const out = (lean * t + nod * t ** 4) * size;
      return [Math.cos(heading) * out, lerp(0.04 * size, high, t), Math.sin(heading) * out];
    },
    radius(t, angle) {
      const outline = t < fullest ? lerp(0.55, 1, Math.sin((t / fullest) * Math.PI * 0.5)) : (1 - ((t - fullest) / (1 - fullest)) ** 1.7) ** 0.95;
      return wide * Math.max(outline, 0) * lerp(0.74, 1.14, folds(t, angle));
    },
    rings: 16,
    sides: 11,
  });

  shape.leaf([0, 0, 0], () => {
    tube(shape, [[0, -0.03, 0], [0, 0.02 * size, 0], [0, 0.12 * size, 0]], {
      sides: 7,
      radius: (t) => 0.026 * size * lerp(1.3, 0.8, Math.min(t * 2, 1)),
      color: (t) => mix(BARK, INSIDE, 0.55 - t * 0.3),
    });
    heart(shape, body, 0.8, ({ t }) => mix(INSIDE, SHADE, 0.35 + t * 0.4));
    cover(body, 1450, random, (place) => {
      const { at, out, t, angle } = place;
      const way = lifted(place, between(random, -0.35, 0.35), between(random, 0.08, 0.4));
      const side = unit(cross(out, way));
      const long = between(random, 0.038, 0.066) * size * lerp(1, 0.75, t);
      const half = long * between(random, 0.1, 0.15);
      const shade = clamp(0.05 + folds(t, angle) * 0.6 + t * 0.3 + between(random, -0.2, 0.2));
      const color = mix(SHADE, GREEN, shade + tint * 0.15);
      const tip = mix(color, TIP, clamp(shade * 0.7 + 0.2 * (1 - growth) + tint * 0.1));
      const root = along(at, out, -0.012 * size);
      const middle = along(root, way, long * 0.45);
      const end = along(root, way, long);
      const normal = along(out, [0, 1, 0], 0.45);
      const dark = mix(color, INSIDE, 0.45);
      for (const hand of [-1, 1]) {
        facet(shape, root, along(middle, side, hand * half), end, along(normal, side, hand * 0.45), dark, color, tip);
      }
    });
  });
  return shape.build();
}
