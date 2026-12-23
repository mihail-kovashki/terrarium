import { createRandom, deriveSeed } from "../random";
import { around } from "../shapes/corolla";
import { flake, floret, overBall } from "../shapes/flower";
import { add, along, between, clamp, ease, lathe, lerp, scale, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Cushion flowers",
  group: "flowers",
  foot: 0.19,
  sways: 0.03,
  rustle: { brushes: 4, spread: 0.14, frequency: 3600, fade: 0.026, level: 0.07 },
  grow: cushion,
} satisfies Species;

const INSIDE = linear("#3a4f25");
const DEEP = linear("#4a6330");
const LEAF = linear("#7b9649");
const FRESH = linear("#a9bd6c");

/** The petals, their paler tips, and the eye. */
const COLORS: readonly (readonly [petal: Vec3, tip: Vec3, eye: Vec3])[] = [
  ["#d0709a", "#e6a3bf", "#e8cf7a"],
  ["#e9e8df", "#f5f4ee", "#d9ae3c"],
  ["#dfc254", "#efdd8c", "#b98a24"],
].map((row) => row.map(linear) as [Vec3, Vec3, Vec3]);

/** A tight, round cushion of tiny rosettes, which flowers nearly hide in the end. */
function cushion(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tint = between(whole, -0.15, 0.15);
  const colors = COLORS[Math.floor(whole() * COLORS.length)]!;
  const grown = lerp(0.46, 1, growth * (1.5 - 0.5 * growth));
  const wide = between(whole, 0.165, 0.215) * grown;
  const high = between(whole, 0.12, 0.165) * grown;
  const lumps = Math.floor(whole() * 1e6);

  /** Turned, so that rosettes and flowers don't line up, and moved up a little, because the flat top has more room than the sides. */
  const turned = ([x, y, z]: Vec3, by: number): Vec3 => {
    const height = y > 0 ? y ** 0.72 : y;
    const level = Math.sqrt((1 - height * height) / Math.max(1 - y * y, 1e-6));
    return [(x * Math.cos(by) - z * Math.sin(by)) * level, height, (x * Math.sin(by) + z * Math.cos(by)) * level];
  };
  /** Where the surface is in this direction, a little lumpy. */
  const surface = (out: Vec3): Vec3 => {
    const r = 0.8 + 0.4 * noise(lumps, out[0] * 1.7 + 9, out[1] * 1.7, out[2] * 1.7 + 9);
    return [out[0] * wide * r, out[1] * high * r, out[2] * wide * r];
  };
  const facing = (out: Vec3): Vec3 => unit([out[0] / wide, out[1] / high, out[2] / wide]);

  // Dark and just below the rosettes, so that nobody sees through between them.
  const rings = 5;
  lathe(shape, [0, 0, 0], Array.from({ length: rings + 2 }, (_, i) => {
    const angle = (Math.max(i - 1, 0) / rings) * (Math.PI / 2);
    return [Math.cos(angle) * wide * 0.92, i === 0 ? -0.02 : Math.sin(angle) * high * 0.93] as const;
  }), {
    sides: 14,
    shape: (angle, t) => {
      // The same lumps as on the surface.
      const rise = clamp((t * (rings + 1) - 1) / rings) * (Math.PI / 2);
      return 0.8 + 0.4 * noise(lumps, Math.cos(angle) * Math.cos(rise) * 1.7 + 9, Math.sin(rise) * 1.7, Math.sin(angle) * Math.cos(rise) * 1.7 + 9);
    },
    color: (t) => mix(INSIDE, DEEP, 0.5 + t * 0.5),
  });

  const rosettes = 165;
  overBall(rosettes, [0, 1, 0], -0.06, (ball, height, i) => {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = turned(ball, turn);
    // Every second one squeezes in between the others later on, which make room for it.
    const late = i % 2 === 1;
    const size = 0.028 * lerp(0.62, 1, grown) * (late ? ease(-0.1, 0.55, growth - random() * 0.15) : lerp(1.3, 1, ease(0, 0.6, growth))) * between(random, 0.85, 1.15);
    if (size <= 0) return;
    const at = surface(out);
    const up = unit(add(facing(out), [between(random, -0.2, 0.2), 0, between(random, -0.2, 0.2)]));
    const way = around(up);
    const spin = random() * 6;
    const shade = clamp(0.45 + tint + between(random, -0.3, 0.3) + height * 0.15);
    const dark = mix(INSIDE, DEEP, 0.4 + shade * 0.5);
    const middle = mix(DEEP, LEAF, 0.3 + shade * 0.8);
    shape.leaf(at, () => {
      for (let l = 0; l < 7; l++) {
        const inner = l > 4;
        const side = way(spin + (inner ? 0.6 + l * Math.PI : (l / 5) * Math.PI * 2));
        flake(shape, along(at, up, -size * 0.12), add(side, scale(up, inner ? 1.7 : 0.55)), up, {
          length: size * (inner ? 0.72 : 1),
          width: size * 0.24,
          widest: 0.6,
          ridge: 0.4,
          root: dark,
          edge: middle,
          tip: mix(middle, FRESH, inner ? 0.8 : 0.35 + shade * 0.3),
          soften: [0, 0.4, 0],
        });
      }
    });
  });

  overBall(175, [0, 1, 0], 0.03, (ball, height, i) => {
    const random = createRandom(deriveSeed(seed, i + 501));
    const out = turned(ball, turn + 1.3);
    // Here and there the cushion stays bare.
    const bare = noise(lumps + 1, out[0] * 3.6 + 9, out[1] * 3.6, out[2] * 3.6 + 9);
    if (bare < 0.2 + random() * 0.12) return;
    const [petal, tip, eye] = colors;
    const born = between(random, 0, 0.16) + (1 - height) * 0.08;
    const bud = ease(0.32 + born, 0.55 + born, growth);
    if (bud <= 0) return;
    const open = ease(0.52 + born, 0.76 + born, growth);
    const root = surface(out);
    const up = unit(add(facing(out), [between(random, -0.3, 0.3), 0.25, between(random, -0.3, 0.3)]));
    const at = along(root, up, lerp(0.006, 0.017, bud) * between(random, 0.7, 1.2));
    const size = between(random, 0.0195, 0.0255) * bud * lerp(0.4, 1, open);
    const way = around(up);
    const spin = random() * 6;
    const own = mix(petal, tip, random() * 0.5);
    shape.leaf(root, () => {
      for (let p = 0; p < 5; p++) {
        const side = way(spin + (p / 5) * Math.PI * 2);
        flake(shape, at, add(side, scale(up, lerp(2.2, 0.16, open))), up, {
          length: size,
          width: size * 0.33,
          widest: 0.62,
          ridge: 0.15,
          root: mix(own, petal, 0.6),
          edge: own,
          tip: mix(own, tip, 0.7),
          soften: [0, 0.4, 0],
          glow: 0.2,
        });
      }
      floret(shape, along(at, up, size * 0.12), up, { size: size * 0.27 * open, petals: 5, cup: -0.2, spin, eye, rim: eye, glow: 0.15 });
    });
  });
  return shape.build();
}
