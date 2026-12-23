import { createRandom, deriveSeed } from "../random";
import { between, ease, GOLDEN, lathe, lerp, tube } from "../shapes/kit";
import { bloom, pad, stalk } from "../shapes/pond";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

/** Still water stands this far above the ground it grows on, until the jar says otherwise. */
const WATER = 0.16;

export default {
  label: "Water lily",
  group: "water",
  foot: 0.08,
  sways: 0.05,
  rustle: { brushes: 3, spread: 0.24, frequency: 1500, fade: 0.06, level: 0.09 },
  floats: WATER,
  grow: waterLily,
} satisfies Species;
/**
 * Leaves attached this far up do not follow the ground at all. Pads lie on the
 * water, which is level however uneven the ground below it is.
 */
const LEVEL = 4;

const STALK = linear("#6d6a42");
const DEEP = linear("#446a48");
const LEAF = linear("#678c4e");
const VEIN = linear("#a3b778");
const FRESH = linear("#a3a75c");
const BRONZE = linear("#8c5560");
const BLUSH = linear("#d98fa6");
const PETAL = linear("#f0cfd6");
const WHITE = linear("#fbf1ee");
const STAMEN = linear("#e0ac3f");
const STAMEN_TIP = linear("#f1cf73");

function waterLily(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const pads = 11 + Math.floor(whole() * 4);
  const flowers = 1 + Math.floor(whole() * 2);
  const turn = whole() * Math.PI * 2;
  const reach = between(whole, 0.25, 0.28);
  const tint = between(whole, -0.15, 0.2);
  const pink = between(whole, 0, 0.7);

  for (let i = 0; i < pads; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    // The oldest pads have drifted furthest out, and new ones come up in the middle.
    const out = Math.sqrt((pads - i - 0.5) / pads);
    const born = (i / pads) * 1.05 - 0.55;
    const age = ease(born, born + 0.6, growth);
    const around = turn + i * GOLDEN + between(random, -0.2, 0.2);
    const radius = between(random, 0.074, 0.1) * lerp(0.8, 1.06, out);
    const heading = around + between(random, -0.9, 0.9);
    const bronze = random() < 0.18 ? 0.3 : 0.04;
    const shade = tint + between(random, -0.2, 0.2);
    const [tiltX, tiltZ] = [between(random, -0.035, 0.035), between(random, -0.035, 0.035)];
    if (age <= 0) continue;
    const far = reach * out * lerp(0.42, 1, age) * lerp(0.72, 1, growth);
    // Each a little higher than the one before, where they overlap.
    const height = (WATER + i * 0.0016) * ease(0, 0.3, age);
    const at: Vec3 = [Math.cos(around) * far, height, Math.sin(around) * far];
    const foot: Vec3 = [Math.cos(around) * 0.02, -0.02, Math.sin(around) * 0.02];
    const young = 1 - ease(0.3, 1, age);
    shape.leaf([at[0], LEVEL, at[2]], () => {
      tube(shape, stalk(foot, [at[0], at[1] - 0.001, at[2]]), { sides: 4, radius: () => 0.0042 * lerp(0.4, 1, age), color: () => STALK });
      pad(shape, at, {
        radius: radius * lerp(0.12, 1, age),
        up: [tiltX, 1, tiltZ],
        heading,
        notch: 0.17,
        cup: 0.03 + 1.1 * (1 - ease(0.05, 0.5, age)),
        wave: 0.018,
        veins: 11,
        color: (r, vein) => {
          const green = mix(mix(DEEP, LEAF, 0.45 + shade + r * 0.3), FRESH, young * 0.7);
          const lined = mix(green, VEIN, (vein ? 0.75 : 0) * (1 - r * 0.6) + (r < 0.1 ? 0.6 : 0));
          return mix(lined, BRONZE, bronze + ease(0.88, 1, r) * 0.3);
        },
      });
    });
  }

  for (let i = 0; i < flowers; i++) {
    const random = createRandom(deriveSeed(seed, 100 + i));
    const swell = ease(0.58 + i * 0.1, 0.9 + i * 0.1, growth);
    if (swell <= 0) continue;
    const around = turn + 1.1 + i * 2.7 + between(random, -0.4, 0.4);
    const far = i ? between(random, 0.15, 0.2) : between(random, 0.03, 0.09);
    const size = between(random, 0.082, 0.098) * (i ? 0.85 : 1) * lerp(0.05, 1, swell);
    const at: Vec3 = [Math.cos(around) * far, WATER + 0.018 + size * 0.06, Math.sin(around) * far];
    shape.leaf([at[0], LEVEL, at[2]], () => {
      tube(shape, stalk([at[0] * 0.2, -0.02, at[2] * 0.2], at), { sides: 4, radius: () => 0.005 * swell, color: () => STALK });
      bloom(shape, random, at, {
        size,
        open: ease(0.35, 1, swell),
        rings: [8, 8, 8, 6],
        width: 0.2,
        stands: [0.16, 1.05],
        base: mix(WHITE, BLUSH, 0.5 + pink),
        middle: mix(WHITE, PETAL, 0.4 + pink),
        tip: mix(WHITE, PETAL, pink * 0.7),
      });
      lathe(shape, at, [[0.14, 0], [0.2, 0.12], [0.2, 0.3], [0.1, 0.27], [0, 0.22]].map(([r, h]) => [r! * size, h! * size] as const), {
        sides: 12,
        shape: (angle, t) => 1 + 0.16 * Math.cos(angle * 6) * t,
        color: (t) => mix(STAMEN, STAMEN_TIP, t < 0.7 ? t * 1.3 : 0),
      });
    });
  }
  return shape.build();
}
