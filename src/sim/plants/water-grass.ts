import { createRandom, deriveSeed } from "../random";
import { add, along, bend, between, cross, ease, GOLDEN, lerp, scale, sideOf, subtract, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/sheet";
import type { Species } from "../species";

export default {
  label: "Water grass",
  group: "water",
  foot: 0.1,
  rustle: { brushes: 5, spread: 0.4, frequency: 1500, fade: 0.08, level: 0.09 },
  grow: waterGrass,
} satisfies Species;

const ROOT = linear("#8c8f5a");
const DEEP = linear("#41663d");
const LEAF = linear("#6b9550");
const LIGHT = linear("#a9c27c");
const OLD = linear("#9a8a4e");

const STEPS = 12;

/** Turns a heading towards another by a share of the way. */
const towards = (from: number, to: number, share: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/** Vallisneria: a few rosettes of long ribbons that stand up in still water near the ground, and stream away above it. */
function waterGrass(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const rosettes = 4 + Math.floor(whole() * 3);
  const turn = whole() * Math.PI * 2;
  const current = whole() * Math.PI * 2;
  const size = between(whole, 0.86, 1.04);
  const tint = between(whole, -0.15, 0.15);
  const phase = whole() * Math.PI * 2;

  for (let i = 0; i < rosettes; i++) {
    const own = createRandom(deriveSeed(seed, 1000 + i));
    const out = Math.sqrt((i + 0.2) / rosettes);
    const at = turn + i * GOLDEN;
    const middle: Vec3 = [Math.cos(at) * out * 0.085, -0.02, Math.sin(at) * out * 0.085];
    const ribbons = 9 + Math.floor(own() * 4);
    const spin = own() * Math.PI * 2;
    for (let b = 0; b < ribbons; b++) {
      const random = createRandom(deriveSeed(seed, i * 40 + b + 1));
      // The outer ribbons of a rosette are the oldest and the longest.
      const inner = b / (ribbons - 1);
      const born = -0.5 + inner * 0.6 + i * 0.04;
      const age = ease(born, born + 1 - inner * 0.12, growth);
      if (age <= 0) continue;
      const around = spin + b * GOLDEN + between(random, -0.3, 0.3);
      const foot: Vec3 = [middle[0] + Math.cos(around) * 0.02, middle[1], middle[2] + Math.sin(around) * 0.02];
      const full = size * lerp(1.05, 0.6, inner) * between(random, 0.8, 1.05);
      const length = full * age;
      const stands = between(random, 0.22, 0.6);
      const bows = between(random, 1.05, 1.5);
      const beat = phase + between(random, -0.5, 0.5);
      // How far up a point is decides how strongly the water takes it, so a short ribbon still stands.
      const path = bend(
        foot,
        STEPS,
        length,
        (t) => towards(around, current, ease(0.02, 0.35, t * length)) + 0.3 * Math.sin(t * length * 8 + beat) * ease(0.1, 0.5, t * length),
        (t) => {
          const up = t * length;
          return lerp(1.42, 1.42 - bows, ease(stands * 0.25, stands * 1.5, up)) + 0.3 * Math.sin(up * 9 + beat) * ease(0.12, 0.5, up);
        },
      );
      const twist = { from: random() * Math.PI, by: between(random, -1.6, 1.6) };
      const wide = 0.0088 * between(random, 0.75, 1.2) * lerp(0.4, 1, ease(0, 0.6, age));
      const shade = tint + between(random, -0.25, 0.25);
      const old = random() < 0.12 ? 0.6 : 0;
      const rows = path.map((point, step) => {
        const t = step / STEPS;
        const forward = unit(subtract(path[Math.min(step + 1, STEPS)]!, path[Math.max(step - 1, 0)]!));
        const level = sideOf(forward);
        // Each turns slowly on its way, so that some show their face and others their edge from every side.
        const angle = twist.from + twist.by * t;
        const across = add(scale(level, Math.cos(angle)), scale(cross(level, forward), Math.sin(angle)));
        const half = Math.max(0.0004, wide * Math.min(1, 0.55 + t * 3) * (1 - t ** 5));
        const face = cross(across, forward);
        return [-1, 0, 1].map((edge) => along(along(point, across, edge * half), face, Math.abs(edge) * half * 0.25));
      });
      shape.leaf(foot, () =>
        sheet(shape, rows, {
          soften: [0, 0.5, 0],
          // Light shines through them.
          glow: 0.22,
          color: (step, column) => {
            const t = step / STEPS;
            const up = t * length;
            const green = mix(mix(ROOT, DEEP, up * 14), LEAF, up * 1.6 + shade);
            return mix(mix(green, LIGHT, ease(0.25, 1, up) * 0.7 + (column === 1 ? 0.18 : 0)), OLD, old * ease(0.5, 1, t));
          },
        }),
      );
    }
  }
  return shape.build();
}
