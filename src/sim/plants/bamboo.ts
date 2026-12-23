import { createRandom, deriveSeed, type Random } from "../random";
import type { Species } from "../species";
import { add, along, bend, between, blade, clamp, ease, GOLDEN, lerp, scale, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";

export default {
  label: "Bamboo",
  group: "grasses",
  turns: "evergreen",
  foot: 0.12,
  sways: 0.55,
  rustle: { brushes: 7, spread: 0.32, frequency: 3900, fade: 0.035, level: 0.1 },
  grow: bamboo,
} satisfies Species;

/** Canes already up when it is planted. They stay the thinnest and lowest. */
const FIRST = 3;
const NODES = 9;

const YOUNG = linear("#7d9d5b");
const OLD = linear("#b3a35c");
const BLOOM = linear("#c3cba6");
const RING = linear("#6f6a3e");
const SHEATH = linear("#8d7350");
const EARTHY = linear("#5f5636");
const LEAF_DEEP = linear("#55783f");
const LEAF = linear("#7f9f4f");
const LEAF_TIP = linear("#b2c070");
const STRAW = linear("#bba972");

interface Habit {
  canes: number;
  turn: number;
  size: number;
  /** How golden the canes of this plant turn with age. */
  golden: number;
  tint: number;
}

function bamboo(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const habit: Habit = {
    canes: 6 + Math.floor(whole() * 3),
    turn: whole() * Math.PI * 2,
    size: between(whole, 0.84, 1),
    golden: between(whole, 0.25, 1),
    tint: between(whole, -0.2, 0.2),
  };
  for (let i = 0; i < habit.canes; i++) addCane(shape, createRandom(deriveSeed(seed, i + 1)), i, habit, growth);
  return shape.build();
}

function addCane(shape: ShapeBuilder, random: Random, i: number, habit: Habit, growth: number): void {
  const first = i < FIRST;
  const rank = clamp((i - FIRST) / (habit.canes - FIRST - 1));
  const born = first ? -0.75 + i * 0.14 : lerp(-0.05, 0.42, rank);
  const age = clamp((growth - born) / 0.6);
  if (age <= 0) return;

  // Every new cane of a bamboo is thicker and taller than the ones before it.
  const full = habit.size * (first ? between(random, 0.36, 0.5) : lerp(0.6, 0.86, rank ** 0.7) * between(random, 0.9, 1.04));
  const height = full * ease(-0.06, 0.95, age) * (first ? lerp(0.32, 1, growth ** 0.7) : 1);
  const thick = lerp(0.006, 0.0115, clamp((full - 0.3) / 0.5)) * lerp(0.75, 1, ease(0, 0.4, age));
  const around = habit.turn + i * GOLDEN + between(random, -0.3, 0.3);
  const out = lerp(0.03, 0.1, ((i * 0.618) % 1) ** 0.5);
  const root: Vec3 = [Math.cos(around) * out, -0.02, Math.sin(around) * out];
  const lean = between(random, 0.03, 0.17);
  const nod = between(random, 0.12, 0.45) * ease(0.4, 1, age);
  const heading = around + between(random, -0.6, 0.6);
  const path = bend(root, NODES, height + 0.02, () => heading, (t) => Math.PI / 2 - lean - nod * t ** 3);

  // A shoot is wrapped in brown sheaths, turns fresh green, and yellows with the years.
  const wrapped = 1 - ease(0.15, 0.6, age);
  const seasoned = ease(0.5, 1.5, growth - born) * habit.golden * between(random, 0.7, 1);
  const skin = mix(YOUNG, OLD, clamp(seasoned + habit.tint * 0.5));

  shape.leaf(root, () => {
    // Three rings at each joint: the bloom under it, the ridge, and the clean skin above.
    const rings: { at: Vec3; radius: number; color: Vec3 }[] = [];
    path.forEach((at, node) => {
      const t = node / NODES;
      const point = lerp(1, 0.35, wrapped * t) * (1 - 0.62 * t ** 1.8);
      const radius = thick * point;
      const color = mix(mix(EARTHY, mix(skin, YOUNG, t * 0.35), ease(0, 0.12, t) * 0.75 + 0.25), SHEATH, wrapped * 0.85);
      const forward = unit(subtract(path[Math.min(node + 1, NODES)]!, path[Math.max(node - 1, 0)]!));
      if (node === 0) rings.push({ at, radius: radius * 1.05, color });
      else if (node === NODES) rings.push({ at, radius: thick * 0.12, color });
      else {
        const gap = Math.min(0.006, height * 0.02);
        rings.push({ at: along(at, forward, -gap * 1.6), radius: radius * 0.95, color: mix(color, BLOOM, 0.5 * (1 - wrapped)) });
        rings.push({ at, radius: radius * 1.24, color: mix(color, RING, 0.6) });
        rings.push({ at: along(at, forward, gap), radius: radius * 0.97, color });
      }
    });
    tube(shape, rings.map(({ at }) => at), { radius: (_, k) => rings[k]!.radius, color: (_, k) => rings[k]!.color });

    for (let node = first ? 3 : 4; node <= NODES; node++) {
      const t = node / NODES;
      const leafing = ease(0.35 + t * 0.2, 0.7 + t * 0.25, age);
      const twigs = node === NODES ? 1 : 1 + (node % 2);
      for (let twig = 0; twig < twigs; twig++) {
        const turn = heading + node * 2.7 + twig * 2.1 + between(random, -0.5, 0.5);
        const long = between(random, 0.07, 0.12) * (1.25 - 0.5 * t) * lerp(0.75, 1, full / 0.8) * lerp(0.6, 1, growth);
        addTwig(shape, random, path[node]!, node === NODES ? heading : turn, long, leafing, node === NODES, habit.tint);
      }
    }
  });
}

/** A thin twig that ends in a hand of narrow, hanging leaves. */
function addTwig(shape: ShapeBuilder, random: Random, at: Vec3, heading: number, long: number, grown: number, top: boolean, tint: number): void {
  const leaves = 3 + Math.floor(random() * 3);
  const rise = top ? 1.2 : between(random, 0.45, 0.95);
  const path = bend(at, 2, long * grown * (top ? 0.45 : 1) + 1e-4, () => heading, (t) => rise - 0.7 * t);
  if (grown > 0) {
    tube(shape, path, { sides: 3, radius: (t) => 0.0021 * lerp(1, 0.5, t) * grown, color: (t) => mix(YOUNG, LEAF, t) });
  }
  for (let k = 0; k < leaves; k++) {
    const place = k / (leaves - 1);
    const hand = k % 2 ? 1 : -1;
    const spread = hand * lerp(1.15, 0.25, place) + between(random, -0.2, 0.2);
    const length = between(random, 0.08, 0.125) * grown;
    const droop = between(random, 0.7, 1.4);
    const start = between(random, 0, 0.45);
    const dry = random() < 0.05;
    const shade = clamp(0.5 + tint + between(random, -0.35, 0.35));
    if (grown <= 0) continue;
    const from = along(path[1]!, subtract(path[2]!, path[1]!), place);
    const width = length * between(random, 0.075, 0.1);
    const color = mix(LEAF_DEEP, LEAF, shade);
    blade(shape, bend(from, 3, length, () => heading + spread, (t) => start - droop * t), {
      width: (t) => width * Math.min(1, 0.35 + t * 2.4) * (1 - t ** 2.5),
      fold: 0.3,
      soften: add([0, 0.8, 0], scale([Math.cos(heading), 0, Math.sin(heading)], 0.3)),
      color: (t) => mix(mix(color, LEAF_TIP, t * 0.6), STRAW, dry ? 0.65 : 0),
      glow: 0.1,
    });
  }
}
