import { createRandom, deriveSeed } from "../random";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lathe, lerp, sideOf, subtract, tube, unit } from "../shapes/kit";
import { sheet } from "../shapes/sheet";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Kelp",
  group: "water",
  foot: 0.09,
  rustle: { brushes: 5, spread: 0.36, frequency: 1300, fade: 0.08, level: 0.1 },
  grow: kelp,
} satisfies Species;

const HOLDFAST = linear("#6b5532");
const STIPE = linear("#857543");
const DEEP = linear("#5f5a30");
const GOLD = linear("#938547");
const TIP = linear("#c2ad68");
const FLOAT = linear("#b3a05c");

const STEPS = 14;
/** Along a stem, from one ribbon to the next. */
const NODE = 0.105;

/** Giant kelp: stems from one holdfast, each with ribbons all the way up that a small float holds out. */
function kelp(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const stems = 5 + Math.floor(whole() * 2);
  const turn = whole() * Math.PI * 2;
  // The water moves all of it the same way.
  const current = whole() * Math.PI * 2;
  const flow = between(whole, 0.05, 0.14);
  const tint = between(whole, -0.18, 0.18);

  for (let i = 0; i < 9; i++) {
    const angle = turn + (i / 9) * Math.PI * 2;
    const reach = between(whole, 0.05, 0.085) * lerp(0.6, 1, growth);
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    tube(shape, [[x * 0.012, 0.04, z * 0.012], [x * reach * 0.55, 0.026, z * reach * 0.55], [x * reach, -0.015, z * reach]], {
      sides: 4,
      radius: (t) => lerp(0.011, 0.006, t),
      color: (t) => mix(HOLDFAST, DEEP, t * 0.5),
    });
  }

  for (let i = 0; i < stems; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const around = turn + i * GOLDEN;
    const rank = i / (stems - 1);
    const full = lerp(1.02, 0.58, rank) * between(random, 0.94, 1.05);
    const length = full * lerp(lerp(0.32, 0.2, rank), 1, ease(-0.25, 1, growth));
    const phase = random() * Math.PI * 2;
    const splay = lerp(0.1, 0.2, rank) * between(random, 0.7, 1.2);
    // The stem's own shape is fixed, and it only grows on at its tip.
    const steps = Math.max(3, Math.ceil((length / full) * STEPS));
    const foot: Vec3 = [Math.cos(around) * 0.022, 0.015, Math.sin(around) * 0.022];
    const path = [foot];
    const stride = length / steps;
    for (let s = 0; s < steps; s++) {
      const up = (s + 0.5) * stride;
      const sway = 0.24 * Math.sin(up * 7.5 + phase);
      const outward = splay * (1 - up);
      const side = current + Math.PI / 2;
      const direction: Vec3 = [
        Math.cos(around) * outward + Math.cos(current) * flow * up * 2 + Math.cos(side) * sway,
        1,
        Math.sin(around) * outward + Math.sin(current) * flow * up * 2 + Math.sin(side) * sway,
      ];
      path.push(along(path[s]!, unit(direction), stride));
    }
    const point = (distance: number): Vec3 => {
      const at = clamp(distance / stride, 0, steps - 1e-6);
      const [a, b] = [path[Math.floor(at)]!, path[Math.floor(at) + 1]!];
      return along(a, subtract(b, a), at % 1);
    };
    shape.leaf(foot, () => tube(shape, path, { sides: 5, radius: (t) => lerp(0.0065, 0.0025, t), color: (t) => mix(DEEP, STIPE, 0.3 + t) }));

    // The youngest ribbon carries on from the end of the stem.
    const top = path.at(-1)!;
    const way = subtract(top, path.at(-2)!);
    const ahead = Math.atan2(way[2], way[0]);
    const crest = bend(top, 9, between(random, 0.16, 0.22) * lerp(0.6, 1, growth), () => ahead, (t) => 1.3 - t * 0.5 + 0.4 * Math.sin(t * 6 + phase));
    shape.leaf(top, () => addRibbon(shape, crest, 0.015, phase, (t) => mix(GOLD, TIP, 0.3 + t * 0.7)));

    const nodes = Math.floor((full - 0.1) / NODE);
    for (let n = 0; n <= nodes; n++) {
      const node = createRandom(deriveSeed(seed, 1000 + i * 40 + n));
      const from = 0.08 + n * NODE + between(node, -0.015, 0.015);
      // How far the stem has grown past it decides how big a ribbon is.
      const age = ease(-0.03, 0.22, length - from);
      if (length <= from) continue;
      const at = point(from);
      const heading = around + n * 2.5 + between(node, -0.4, 0.4);
      const long = between(node, 0.27, 0.38) * lerp(1, 0.8, from / full) * age;
      if (long < 0.004) continue;
      const wave = node() * Math.PI * 2;
      const rises = between(node, 0.45, 0.95);
      const shade = tint + between(node, -0.25, 0.25);
      const out: Vec3 = [Math.cos(heading) * Math.cos(rises), Math.sin(rises), Math.sin(heading) * Math.cos(rises)];
      const buoy = 0.0115 * between(node, 0.85, 1.15) * ease(0, 0.6, age);
      const start = along(at, out, buoy * 2.4);
      const ribbon = bend(
        start,
        13,
        long,
        (t) => heading + Math.sin(current - heading) * 0.9 * t,
        (t) => rises + 0.5 * t + 0.5 * Math.sin(t * 6 + wave),
      );
      shape.leaf(at, () => {
        lathe(shape, at, [[0.15, 0], [0.75, 0.7], [1, 1.35], [0.7, 2.05], [0.1, 2.6]].map(([r, h]) => [r! * buoy, h! * buoy] as const), {
          sides: 5,
          up: out,
          color: (t) => mix(STIPE, FLOAT, t * 1.5),
        });
        const wide = 0.0215 * between(node, 0.85, 1.2) * lerp(0.4, 1, age);
        addRibbon(shape, ribbon, wide, wave, (t, edge) =>
          mix(mix(DEEP, GOLD, 0.35 + t * 0.6 + shade), TIP, ease(0.45, 1, t) * 0.55 + Math.abs(edge) * 0.22 + (1 - age) * 0.3),
        );
      });
    }
  }
  return shape.build();
}

/** A ribbon with a flat middle and ruffled edges. */
function addRibbon(shape: ShapeBuilder, path: readonly Vec3[], wide: number, wave: number, color: (t: number, edge: number) => Vec3): void {
  const last = path.length - 1;
  const rows = path.map((at, i) => {
    const t = i / last;
    const forward = unit(subtract(path[Math.min(i + 1, last)]!, path[Math.max(i - 1, 0)]!));
    const twist = 0.5 * Math.sin(wave + t * 3);
    const level = sideOf(forward);
    const across = add(along([0, 0, 0], level, Math.cos(twist)), along([0, 0, 0], cross(level, forward), Math.sin(twist)));
    const face = cross(across, forward);
    const half = Math.max(0.0006, wide * lerp(0.12, 1, ease(0, 0.3, t)) * (1 - t ** 2.6));
    return [-1, 0, 1].map((edge) => along(along(at, across, edge * half), face, edge && half * 0.35 * Math.sin(i * 1.3 + wave + edge)));
  });
  sheet(shape, rows, { soften: [0, 0.3, 0], glow: 0.24, color: (i, j) => color(i / last, j - 1) });
}
