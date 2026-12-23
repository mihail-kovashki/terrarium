import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, bend, between, blade, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { strand } from "../shapes/strand";
import type { Species } from "../species";

export default {
  label: "Wheat",
  group: "grasses",
  foot: 0.1,
  rustle: { brushes: 6, spread: 0.3, frequency: 3400, fade: 0.05, level: 0.1 },
  grow: wheat,
} satisfies Species;

const ROOT = linear("#5c6236");
const GREEN = linear("#7f9f52");
const FRESH = linear("#abc272");
const DRY_ROOT = linear("#857145");
const STRAW = linear("#cdb06f");
const PALE = linear("#e2cd95");
const GRAIN_GREEN = linear("#9db56a");
const GRAIN_SHADE = linear("#a5823f");
const GRAIN = linear("#dfbd76");
const BEARD = linear("#f0dfae");

/** Along an ear, how many rows of grain it has on each of its two sides. */
const ROWS = 6;

/** A stand of straight stalks. It is green for its first days, and ripens from the ears down. */
function wheat(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const stalks = 14 + Math.floor(whole() * 4);
  const turn = whole() * Math.PI * 2;
  // All of it stretches a little to the end, also after its last stem has come up.
  const size = between(whole, 0.86, 1.06) * lerp(0.93, 1, growth);
  const lean = { towards: whole() * Math.PI * 2, by: between(whole, 0.02, 0.09) };
  const deep = between(whole, -0.12, 0.18);

  for (let i = 0; i < stalks; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.4) / stalks);
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const late = random() * 0.12;
    const age = ease(-0.34 + late, 0.8 + late, growth);
    const ripe = ease(0.6 + late, 0.94 + late * 0.5, growth);
    const swell = ease(0.34 + late, 0.8 + late, growth);
    const foot: Vec3 = [Math.cos(around) * out * 0.088, -0.02, Math.sin(around) * out * 0.088];
    const tall = size * between(random, 0.4, 0.56) * age;
    const tilt = [
      Math.cos(around) * out * 0.09 + Math.cos(lean.towards) * lean.by + between(random, -0.04, 0.04),
      Math.sin(around) * out * 0.09 + Math.sin(lean.towards) * lean.by + between(random, -0.04, 0.04),
    ] as const;
    const heading = Math.atan2(tilt[1], tilt[0]);
    const by = Math.hypot(...tilt);
    const path = bend(foot, 4, tall, () => heading, (t) => Math.PI / 2 - by * (0.5 + t));
    const shade = between(random, -0.15, 0.15) + deep;
    const straw = (t: number) => mix(mix(DRY_ROOT, STRAW, t * 2 - shade), PALE, t * 0.3);
    const stalkColor = (t: number) => mix(mix(ROOT, GREEN, t * 2.2 + shade), straw(t), ripe * 1.15);

    shape.leaf(foot, () => {
      tube(shape, path, { sides: 3, radius: (t) => lerp(0.0054, lerp(0.0008, 0.0034, swell), t) * lerp(0.6, 1, age), color: stalkColor });
      for (let l = 0; l < 3; l++) {
        const node = path[l]!;
        const opens = ease(-0.36 + l * 0.14, 0.2 + l * 0.18, growth);
        if (opens <= 0) continue;
        const side = heading + l * 2.7 + between(random, -0.6, 0.6) + i;
        const length = size * between(random, 0.17, 0.25) * opens * lerp(0.85, 1, age);
        const arch = between(random, 0.9, 1.9) + ripe * 0.25;
        const leaf = bend(node, 5, length, (t) => side + t * 0.3, (t) => 1.38 - arch * t ** 1.4);
        const roll = side + Math.PI / 2 + between(random, -0.5, 0.5);
        const wide = 0.0082 * between(random, 0.8, 1.15) * lerp(0.5, 1, opens);
        const height = l / 5;
        blade(shape, leaf, {
          side: [Math.cos(roll), 0, Math.sin(roll)],
          width: (t) => wide * Math.min(1, 0.55 + t * 2) * (1 - t ** 2.6),
          fold: 0.35,
          soften: [0, 0.7, 0],
          glow: 0.1,
          color: (t) => mix(mix(mix(ROOT, GREEN, height + t + shade), FRESH, t * 0.7), mix(straw(height + t * 0.5), PALE, t * 0.5), ripe * 1.2 + t * ripe),
        });
      }
      if (swell > 0) addEar(shape, random, path.at(-1)!, unit(subtract(path.at(-1)!, path.at(-2)!)), heading, size, swell, ripe, shade);
    });
  }
  return shape.build();
}

/** Two ranks of plump grains that overlap like a plait, each with a long bristle. */
function addEar(shape: ShapeBuilder, random: Random, from: Vec3, up: Vec3, heading: number, size: number, swell: number, ripe: number, shade: number): void {
  const long = size * between(random, 0.115, 0.15) * swell;
  // Ripe ears are heavy, and nod.
  const nod = between(random, 0.05, 0.5) * ripe;
  const upright = Math.asin(up[1]);
  const spine = bend(from, ROWS, long, () => heading, (t) => upright - nod * t);
  const flat = random() * Math.PI;
  const level = sideOf(up);
  const across = unit(add(scale(level, Math.cos(flat)), scale(cross(level, up), Math.sin(flat))));
  const color = (t: number, tone: number) => mix(mix(GREEN, GRAIN_GREEN, t + tone), mix(GRAIN_SHADE, GRAIN, t * 1.3 + tone + 0.1), ripe * 1.1);
  for (let g = 0; g < ROWS * 2; g++) {
    const row = g / 2;
    const step = Math.min(Math.floor(row), ROWS - 1);
    const ahead = unit(subtract(spine[step + 1]!, spine[step]!));
    const at = along(spine[step]!, subtract(spine[step + 1]!, spine[step]!), row - step);
    const hand = g % 2 ? 1 : -1;
    // Fullest below the middle, and small again at the top.
    const full = Math.sin(Math.PI * (0.22 + (0.66 * row) / ROWS));
    const out = unit(along(ahead, across, hand * 0.42));
    const thick = 0.0125 * size * full * swell;
    const start = along(at, across, hand * thick * 0.45);
    const tone = shade + between(random, -0.12, 0.12);
    const grain = long * 0.34;
    lathe(shape, start, [[0.35, 0], [1, 0.42], [0, 1]].map(([r, h]) => [r! * thick, h! * grain] as const), {
      sides: 4,
      up: out,
      color: (t) => color(t, tone),
    });
    const bristle = size * between(random, 0.075, 0.115) * swell * lerp(1, 0.75, row / ROWS);
    const tip = unit(add(along(ahead, across, hand * between(random, 0.16, 0.36)), scale(cross(across, ahead), between(random, -0.2, 0.2))));
    const base = along(start, out, grain * 0.7);
    strand(shape, [base, along(base, tip, bristle)], {
      width: () => 0.002,
      color: (t) => mix(color(0.6 + t * 0.3, tone), mix(FRESH, BEARD, ripe), 0.3 + t * 0.6),
      soften: [0, 1, 0],
      glow: 0.12,
    });
  }
}
