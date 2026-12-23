import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, bend, between, blade, clamp, cross, ease, GOLDEN, lerp, scale, sideOf, subtract, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Venus flytrap",
  group: "ferns and leaves",
  foot: 0.12,
  rustle: { brushes: 3, spread: 0.12, frequency: 1600, fade: 0.05, level: 0.1 },
  grow: flytrap,
} satisfies Species;

const LEAVES = 15;
const TEETH = 10;

const ROOT = linear("#66683c");
const GREEN = linear("#6d9040");
const FRESH = linear("#a8bf5c");
const RIM = linear("#c4cc74");
const RED = linear("#b5303f");
const DEEP = linear("#8c2236");
const TOOTH = linear("#bccb7e");

/** A low rosette of winged stalks, each with a trap at its end. */
function flytrap(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.9, 1.12);
  const red = between(whole, 0.6, 1.05);
  /** Some plants hug the ground and others hold their traps up. */
  const upright = between(whole, 0, 0.35);
  for (let i = 0; i < LEAVES; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const rank = i / (LEAVES - 1);
    const born = lerp(-0.7, 0.6, rank) + between(random, -0.03, 0.03);
    const age = clamp((growth - born) / 0.8);
    if (age <= 0) continue;
    addLeaf(shape, random, age, {
      around: turn + i * GOLDEN + between(random, -0.2, 0.2),
      long: lerp(0.15, 0.2, ease(0, 0.5, rank)) * lerp(1, 0.8, ease(0.6, 1, rank)) * between(random, 0.85, 1.12) * size * lerp(0.75, 1, growth),
      pitch: lerp(0.12, 0.75, rank ** 1.5) + upright * between(random, 0.6, 1.2),
      red: clamp(red + between(random, -0.15, 0.15)),
    });
  }
  return shape.build();
}

function addLeaf(
  shape: ShapeBuilder,
  random: Random,
  age: number,
  { around, long, pitch, red }: { around: number; long: number; pitch: number; red: number },
): void {
  const grown = ease(-0.05, 0.8, age) - ease(-0.05, 0.8, 0) * (1 - age);
  const length = long * grown;
  const rise = lerp(1.35, pitch, ease(0, 0.7, age));
  const start: Vec3 = [Math.cos(around) * 0.005, -0.004, Math.sin(around) * 0.006];
  const sway = between(random, -0.3, 0.3);
  const path = bend(start, 8, length, (t) => around + sway * t, (t) => rise + 0.35 * Math.sin(t * 4) - 0.1);
  const wide = long * between(random, 0.17, 0.23) * grown;
  const young = 1 - ease(0.2, 0.9, age);
  shape.leaf(start, () => {
    blade(shape, path, {
      // The wings are widest just below the trap, and stop short of it.
      width: (t) => wide * Math.max(0.1, (0.22 + 0.78 * ease(0.05, 0.72, t)) * Math.sqrt(1 - ease(0.7, 0.98, t))),
      fold: 0.3,
      soften: [0, 0.8, 0],
      color: (t, edge) => mix(mix(mix(ROOT, GREEN, t * 3), FRESH, 0.25 * t + 0.5 * young + 0.12 * Math.abs(edge)), RED, edge === 0 ? red * 0.18 : 0),
    });

    // The trap is a little more upright than its stalk, and opens as the leaf ages.
    const end = path.at(-1)!;
    const stalk = unit(subtract(end, path.at(-2)!));
    const side = sideOf(stalk);
    const lifted = unit(along(stalk, cross(side, stalk), 0.3));
    const shut = random() < 0.18;
    const open = lerp(0.1, shut ? 0.16 : between(random, 0.6, 0.95), ease(0.35, 0.85, age));
    const half = (0.026 + long * 0.13) * between(random, 0.9, 1.15) * grown * lerp(0.65, 1, ease(0.2, 0.9, age));
    addTrap(shape, { at: along(end, lifted, half * 0.93), forward: lifted, side, up: cross(side, lifted) }, half, open, red * lerp(0.35, 1, ease(0.3, 0.9, age)), young);
  });
}

interface Frame {
  at: Vec3;
  forward: Vec3;
  side: Vec3;
  up: Vec3;
}

/** Two toothed lobes on a hinge. `open` is how far each leans away from the middle, in radians. */
function addTrap(shape: ShapeBuilder, { at, forward, side, up }: Frame, half: number, open: number, red: number, young: number): void {
  const columns = 8;
  const rows = 4;
  const deep = half * 0.95;
  for (const hand of [-1, 1]) {
    const outwards = add(scale(up, Math.cos(open)), scale(side, hand * Math.sin(open)));
    /** Away from the other lobe. */
    const back = add(scale(up, -Math.sin(open)), scale(side, hand * Math.cos(open)));
    // Shaped like a clam: a rounded rim, and hollow inside.
    const place = (u: number, v: number, inset: number): Vec3 => {
      const reach = deep * v * Math.max(1 - Math.abs(u) ** 2.8, 0) ** 0.5;
      const hollow = half * 0.26 * Math.sin(Math.min(v, 1) * Math.PI * 0.85) * (1 - u * u) - inset;
      return along(along(along(at, forward, u * half), outwards, reach), back, hollow);
    };
    const normal = (u: number, v: number): Vec3 => add(along(scale(back, 1), outwards, -0.75 * Math.cos(v * Math.PI * 0.85)), scale(forward, u * 0.5));
    for (const inside of [true, false]) {
      const vertices: number[] = [];
      for (let row = 0; row <= rows; row++) {
        const v = row / rows;
        for (let column = 0; column < columns; column++) {
          // The order is turned around where needed, so that each sheet faces its own way.
          const across = (column / (columns - 1)) * 2 - 1;
          const u = Math.sin((across * Math.PI) / 2) * (inside === hand > 0 ? -1 : 1);
          const facing = normal(u, v);
          const green = mix(mix(GREEN, FRESH, 0.4 + young * 0.4), RIM, ease(0.6, 1, v) * 0.7);
          const color = inside
            ? mix(mix(green, mix(RED, DEEP, 1 - v), red * (1 - ease(0.62, 0.98, v))), RED, red * 0.2)
            : mix(green, RED, red * 0.12 * v);
          vertices.push(shape.vertex(place(u, v, inside ? half * 0.035 : 0), add(scale(facing, inside ? -1 : 1), [0, 0.35, 0]), color));
        }
      }
      shape.grid(vertices, columns);
    }
    for (let i = 0; i < TEETH; i++) {
      const u = ((i + (hand > 0 ? 0.25 : 0.75)) / TEETH) * 1.8 - 0.9;
      const foot = place(u, 1, half * 0.018);
      // Teeth lean in over the mouth, and fan out along the rim.
      const way = unit(add(along(outwards, back, -0.32), scale(forward, u * 0.75)));
      const tall = half * 0.62 * (1 - 0.35 * u * u);
      const wide = half * 0.055;
      const facing = add(scale(back, -1), [0, 0.6, 0]);
      const root = (s: number) => shape.vertex(along(foot, forward, s * wide * hand), facing, RIM, 0.12);
      shape.triangle(root(1), root(-1), shape.vertex(along(foot, way, tall), facing, mix(TOOTH, RED, red * 0.25), 0.12));
    }
  }
}
