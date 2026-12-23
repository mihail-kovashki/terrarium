import { createRandom, deriveSeed } from "../random";
import { flesh, rosette } from "../shapes/flesh";
import { add, along, between, blade, cross, ease, lerp, scale, subtract, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Agave",
  group: "dry",
  foot: 0.11,
  sways: 0,
  rustle: { brushes: 4, spread: 0.18, frequency: 2100, fade: 0.03, level: 0.1 },
  grow: agave,
} satisfies Species;

const DEEP = linear("#4b625e");
const BLUE = linear("#86a09c");
const GREY = linear("#a3b0a4");
const HEART = linear("#b0c0a4");
const EDGE = linear("#d3cda4");
const THORN = linear("#5a4034");

const ALONG = [0, 0.14, 0.34, 0.56, 0.76, 0.91, 1];
/** Broad at the foot, a slight waist, widest before the middle, and then a long point. */
const WIDTH = [0.9, 0.78, 0.98, 0.95, 0.66, 0.24, 0];
/** The pale edge is a narrow band of its own, so there is a corner just inside it on both sides. */
const CORNERS = [0, 0.62, Math.PI / 2, Math.PI - 0.62, Math.PI, Math.PI + 0.75, Math.PI * 2 - 0.75];

function agave(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const mature = Math.round(between(random, 27, 34));
  const size = between(random, 0.29, 0.342) * lerp(0.72, 1, growth);
  const slender = between(random, 0.105, 0.14);
  const open = between(random, -0.08, 0.14);
  const body = mix(BLUE, GREY, random());
  const edge = mix(body, EDGE, between(random, 0.6, 1));

  // It is stiff, so on a slope it tilts as one.
  shape.leaf([0, 0, 0], () =>
    rosette(deriveSeed(seed, 1), {
      at: [0, 0, 0],
      mature,
      leaves: mature * lerp(0.34, 1, growth),
      ts: ALONG,
      length: (age) => size * lerp(0.35, 1, Math.min(age * 1.5, 1) ** 0.7),
      pitch: (age, t, out) => lerp(1.52, 0.3 + open, lerp(age, out, 0.5) ** 0.85) + (t - 0.4) * 0.28 * out,
      stem: (age) => [size * 0.13 * age, size * lerp(0.13, 0, age) - 0.004],
      leaf: ({ path, side, age, length, random: own }) => {
        const wide = length * slender * lerp(0.75, 1, age);
        const color = mix(mix(body, GREY, own() * 0.35), HEART, 0.6 * (1 - age) ** 2);
        const tint = between(own, 0.9, 1.06);
        flesh(shape, path, ALONG, side, {
          corners: CORNERS,
          width: (t) => wide * WIDTH[ALONG.indexOf(t)]!,
          over: (t) => wide * 0.02 * (1 - t),
          // Deep enough to stay below the hollow of the upper side.
          under: (t) => wide * (0.42 * (1 - t) + 0.36 * WIDTH[ALONG.indexOf(t)]!) + 0.0015,
          cup: 0.38,
          soften: [0, 0.35, 0],
          color: (t, across, top) => {
            if (t > 0.99) return THORN;
            const shaded = scale(mix(DEEP, color, ease(0, 0.5, t) * (top ? 1 : 0.8)), tint);
            return mix(Math.abs(across) > 0.9 ? mix(shaded, edge, ease(0.05, 0.3, t)) : shaded, THORN, ease(0.85, 1, t) * 0.75);
          },
        });
        addTeeth(shape, path, side, wide, length);
      },
    }),
  );
  return shape.build();
}

/** Small dark hooks along both edges. */
function addTeeth(shape: ShapeBuilder, path: readonly Vec3[], side: Vec3, wide: number, length: number): void {
  for (const hand of [-1, 1]) {
    for (let i = 2; i < 5; i++) {
      const [from, to] = [path[i]!, path[i + 1]!];
      const forward = unit(subtract(to, from));
      const face = cross(side, forward);
      for (const part of [0.1, 0.6]) {
        const w = wide * lerp(WIDTH[i]!, WIDTH[i + 1]!, part);
        const root = along(along(add(from, scale(subtract(to, from), part)), side, hand * w * 0.96), face, w * 0.38);
        const tip = along(along(root, side, hand * length * 0.02), forward, length * 0.012);
        blade(shape, [root, tip], { side: forward, width: (t) => length * 0.009 * (1 - t), soften: [0, 0.6, 0], color: () => THORN });
      }
    }
  }
}
