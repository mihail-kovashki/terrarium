import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, between, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Reindeer lichen",
  group: "ground cover",
  foot: 0.2,
  sways: 0,
  rustle: { brushes: 3, spread: 0.08, frequency: 2600, fade: 0.03, level: 0.08 },
  grow: lichen,
} satisfies Species;

const HEADS = 7;
/** Main branches in the whole cushion. Each head has about as many, so that small ones are not bald. */
const BRANCHES = 370;

const INNER = linear("#7f8a72");
const STEM = linear("#a9b59b");
const TIP = linear("#dfe6d3");
const TIP_WARM = linear("#d9d3b4");

/** A little light comes through a twig, so that its back is never black. */
const GLOW = 0.22;

/** A cushion of rounded heads, each a tiny bush that forks again and again. */
interface Head {
  middle: Vec3;
  radius: number;
}

function lichen(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.9, 1.12);
  /** From silver to straw. */
  const warm = whole();

  const buds = Array.from({ length: HEADS }, (_, i) => {
    const random = createRandom(deriveSeed(seed, i + 1));
    const rank = i / (HEADS - 1);
    const full = (i === 0 ? between(random, 0.125, 0.145) : lerp(0.115, 0.07, rank) * between(random, 0.85, 1.2)) * size;
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const out = i === 0 ? 0 : lerp(0.12, 0.175, rank) * between(random, 0.9, 1.08) * size;
    return { full, around, out, born: lerp(-0.6, 0.35, rank) };
  });
  const at = (moment: number): Head[] =>
    buds.map(({ full, around, out, born }) => {
      const age = Math.max((moment - born) / (1 - born), 0);
      const radius = full * (ease(-0.3, 1.1, age) - ease(-0.3, 1.1, 0) * Math.max(1 - age, 0)) * 1.05;
      const spread = out * lerp(0.42, 1, moment);
      return { middle: [Math.cos(around) * spread, radius * 0.22, Math.sin(around) * spread], radius };
    });
  const heads = at(growth);
  // What is hidden is decided once, for the mature cushion, so that no branch comes or goes.
  const mature = at(1);
  const total = buds.reduce((sum, { full }) => sum + full, 0);

  heads.forEach(({ middle, radius }, i) => {
    if (radius <= 0) return;
    const random = createRandom(deriveSeed(seed, 50 + i));
    const foot: Vec3 = [middle[0], 0, middle[2]];
    const count = Math.round((BRANCHES * buds[i]!.full) / total);
    shape.leaf(foot, () => {
      // The dark inside, where no light gets to.
      lathe(shape, middle, [[0.56, -0.3], [0.56, 0.05], [0.4, 0.36], [0, 0.5]].map(([r, h]) => [r! * radius, h! * radius] as const), {
        sides: 8,
        color: (t) => mix(scale(INNER, 0.5), scale(INNER, 0.95), t),
      });
      for (let b = 0; b < count; b++) {
        const own = createRandom(deriveSeed(seed, 1000 + i * 500 + b));
        const up = 1 - ((b + 0.5) / count) * 1.24;
        const round = b * GOLDEN + between(own, -0.25, 0.25);
        const level = Math.sqrt(1 - up * up);
        const way: Vec3 = [Math.cos(round) * level, up, Math.sin(round) * level];
        const end = along(mature[i]!.middle, way, mature[i]!.radius * 0.85);
        const hidden = mature.some((other, j) => j !== i && Math.hypot(...subtract(end, other.middle)) < other.radius * 0.72);
        if (!hidden) addBranch(shape, own, middle, way, radius, mix(TIP, TIP_WARM, warm * 0.6 + random() * 0.4));
      }
    });
  });
  return shape.build();
}

/** A branch that forks twice on its way out, and ends in a tuft of fine points. */
function addBranch(shape: ShapeBuilder, random: Random, middle: Vec3, way: Vec3, radius: number, tip: Vec3): void {
  const start = along(middle, way, radius * 0.5);
  const fork = along(middle, unit(add(way, wobble(random, 0.12))), radius * between(random, 0.6, 0.84));
  const thick = radius * 0.05;
  const shade = (at: Vec3): Vec3 => {
    const out = Math.hypot(...subtract(at, middle)) / radius;
    // Low branches get less light.
    const low = ease(-0.3, 0.5, way[1]);
    return scale(mix(mix(INNER, STEM, ease(0.5, 0.72, out)), tip, ease(0.68, 0.98, out)), lerp(0.72, 1, low));
  };
  const [inner, middling] = [shade(start), shade(fork)];
  twig(shape, start, fork, thick, thick * 0.8, way, inner, middling);
  const turn = random() * Math.PI * 2;
  const across = sideOf(way);
  const other = cross(across, way);
  for (let i = 0; i < 3; i++) {
    const angle = turn + (i / 3) * Math.PI * 2 + between(random, -0.4, 0.4);
    const lean = add(scale(across, Math.cos(angle)), scale(other, Math.sin(angle)));
    const out = unit(along(way, lean, between(random, 0.9, 1.6)));
    const second = along(fork, out, radius * between(random, 0.15, 0.22));
    const outer = shade(second);
    twig(shape, fork, second, thick * 0.75, thick * 0.55, way, middling, outer);
    for (let j = 0; j < 3; j++) {
      const point = unit(add(add(scale(out, 0.55), scale(way, 0.45)), wobble(random, 1.9)));
      const end = along(second, point, radius * between(random, 0.11, 0.18));
      twig(shape, second, end, thick * 0.55, 0, way, outer, shade(end));
    }
  }
}

const wobble = (random: Random, by: number): Vec3 => [between(random, -by, by) / 2, between(random, -by, by) / 2, between(random, -by, by) / 2];

/**
 * A twig, or a point when it ends in nothing. It is so thin that a flat sliver
 * does, turned to be seen from outside and shaded as part of the whole head.
 */
function twig(
  shape: ShapeBuilder,
  from: Vec3,
  to: Vec3,
  thick: number,
  thin: number,
  way: Vec3,
  low: Vec3,
  high: Vec3,
): void {
  const forward = unit(subtract(to, from));
  const across = cross(forward, way);
  const side = Math.hypot(...across) < 0.05 ? sideOf(forward) : unit(across);
  const [left, right] = [-0.5, 0.5].map((by) => add(along(way, side, by), [0, 0.3, 0])) as [Vec3, Vec3];
  const a = shape.vertex(along(from, side, -thick), left, low, GLOW);
  const b = shape.vertex(along(from, side, thick), right, low, GLOW);
  const c = shape.vertex(along(to, side, thin), right, high, GLOW);
  shape.triangle(a, b, c);
  if (thin > 0) shape.triangle(a, c, shape.vertex(along(to, side, -thin), left, high, GLOW));
}
