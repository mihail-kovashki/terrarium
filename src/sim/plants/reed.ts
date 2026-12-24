import { createRandom, deriveSeed } from "../random";
import { along, bend, between, blade, ease, GOLDEN, lathe, lerp, subtract, tube } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Reeds",
  group: "water",
  turns: "gold",
  foot: 0.1,
  rustle: { brushes: 6, spread: 0.3, frequency: 2900, fade: 0.05, level: 0.1 },
  grow: reed,
} satisfies Species;

const MUD = linear("#76744f");
const DEEP = linear("#5f7a4a");
const LEAF = linear("#88a262");
const TIP = linear("#b3b878");
const STRAW = linear("#c4ab72");
const STEM = linear("#8d9a58");
const HEAD = linear("#6b4a36");
const HEAD_LIGHT = linear("#8a6549");
const SPIKE = linear("#bb9a62");

/** Cattails: each shoot is a flat fan of stiff blades, and some send up a stem with a brown head. */
function reed(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const shoots = 11 + Math.floor(whole() * 4);
  const heads = 4 + Math.floor(whole() * 3);
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.82, 0.96);
  const tint = between(whole, -0.15, 0.15);
  const lean = { towards: whole() * Math.PI * 2, by: between(whole, 0, 0.06) };

  for (let i = 0; i < shoots; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.4) / shoots);
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const foot: Vec3 = [Math.cos(around) * out * 0.085, -0.02, Math.sin(around) * out * 0.085];
    const plane = random() * Math.PI;
    const blades = 5 + Math.floor(random() * 2);
    const late = (i / shoots) * 0.22;
    const tall = size * between(random, 0.86, 1.05) * lerp(1.02, 0.86, out);

    for (let b = 0; b < blades; b++) {
      // The outer blades of a fan are the oldest and the shortest.
      const inner = b / (blades - 1);
      const born = -0.75 + inner * 0.6 + late;
      const age = ease(born, born + 0.95, growth);
      const hand = b % 2 ? 1 : -1;
      const length = tall * lerp(0.56, 0.84, inner) * between(random, 0.92, 1.08) * age;
      const heading = plane + (hand > 0 ? 0 : Math.PI) + between(random, -0.25, 0.25);
      const splay = lerp(0.17, 0.03, inner) * between(random, 0.7, 1.25) - lean.by * Math.cos(heading - lean.towards);
      const nods = random() < 0.13 ? between(random, 0.7, 1.4) : between(random, 0, 0.2);
      const dry = random() < 0.07 ? 0.55 : 0;
      const wide = 0.0072 * between(random, 0.85, 1.2) * lerp(0.6, 1, age);
      const roll = heading + Math.PI / 2 + between(random, -0.7, 0.7);
      const shade = between(random, -0.2, 0.2) + tint;
      if (length < 0.01) continue;
      const start = along(foot, [Math.cos(heading), 0, Math.sin(heading)], 0.007 * (1 - inner));
      const path = bend(start, 8, length, () => heading, (t) => Math.PI / 2 - splay - nods * ease(0.45, 1.1, t) - splay * t * 0.5);
      shape.leaf(start, () =>
        blade(shape, path, {
          // A blade twists slowly on its way up, so that light runs along it.
          side: [Math.cos(roll), 0, Math.sin(roll)],
          width: (t) => wide * Math.min(1, 0.75 + t) * (1 - t ** 5),
          fold: 0.35,
          soften: [0, 0.35, 0],
          color: (t, edge) => {
            const green = t < 0.3 ? mix(MUD, DEEP, t / 0.3) : mix(DEEP, LEAF, (t - 0.3) / 0.45 + shade);
            const color = mix(green, TIP, ease(0.6, 1, t) * 0.7 + Math.abs(edge) * 0.1);
            return mix(color, STRAW, Math.max(dry, ease(0.86, 1, t) * 0.7));
          },
        }),
      );
    }

    if (i >= heads) continue;
    const up = ease(0.3 + late, 0.8 + late, growth);
    if (up <= 0) continue;
    const ripe = ease(0.55 + late * 0.5, 0.86 + late * 0.5, growth);
    const heading = around + between(random, -0.8, 0.8);
    const tilt = between(random, 0.02, 0.13);
    const path = bend(foot, 5, tall * between(random, 0.68, 0.84) * up, () => heading, (t) => Math.PI / 2 - tilt * (0.6 + t));
    const top = path.at(-1)!;
    const forward = subtract(top, path.at(-2)!);
    const long = between(random, 0.095, 0.135) * ripe;
    const thick = between(random, 0.0155, 0.019) * ripe;
    shape.leaf(foot, () => {
      tube(shape, path, { radius: (t) => lerp(0.0062, 0.0042, t) * lerp(0.5, 1, up), color: (t) => mix(DEEP, STEM, t * 1.3) });
      if (ripe <= 0) return;
      // It turns from green to brown as it fills out.
      const brown = (t: number, angle: number) =>
        mix(STEM, mix(HEAD, HEAD_LIGHT, 0.25 + 0.3 * Math.sin(angle * 2 + t * 9) + t * 0.3), ripe * 1.4 - 0.2);
      const profile = [[0, -0.02], [0.72, 0], [0.97, 0.06], [1, 0.3], [1, 0.7], [0.95, 0.94], [0.65, 1], [0.2, 1.01]] as const;
      lathe(shape, top, profile.map(([r, h]) => [r * thick, h * long] as const), { sides: 9, up: forward, color: brown });
      const spike = [[0.17, 0.98], [0.24, 1.15], [0.2, 1.4], [0, 1.6]] as const;
      lathe(shape, top, spike.map(([r, h]) => [r * thick, h * long] as const), { sides: 5, up: forward, color: () => SPIKE });
    });
  }
  return shape.build();
}
