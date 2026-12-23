import { createRandom, deriveSeed, type Random } from "../random";
import type { Species } from "../species";
import { add, along, bend, between, clamp, cross, ease, lathe, lerp, scale, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/broadleaf";

export default {
  label: "Orchid",
  group: "flowers",
  turns: "evergreen",
  foot: 0.07,
  rustle: { brushes: 3, spread: 0.24, frequency: 1400, fade: 0.055, level: 0.12 },
  grow: orchid,
} satisfies Species;

const DEEP = linear("#3f5d42");
const LEAF = linear("#6d8b57");
const FRESH = linear("#a4b96f");
const BASE = linear("#8d9468");
const ROOT = linear("#a3aa92");
const ROOT_TIP = linear("#8fa36a");
const SPRAY = linear("#6f7a4c");
const SPRAY_DARK = linear("#6d5147");
const YELLOW = linear("#cf9f45");

/** The colours of a flower: the ends of its petals, their middle, and its lip. */
const FLOWERS = [
  ["#f0ece0", "#dfdcb8", "#b8854a"],
  ["#eee3df", "#cf93ac", "#9c3f66"],
  ["#d79dba", "#b9668f", "#8a2f58"],
  ["#c06f98", "#e0b4c4", "#7f2b4e"],
  ["#e6dcae", "#cdbb78", "#a4553f"],
].map((flower) => flower.map(linear) as [Vec3, Vec3, Vec3]);

interface Habit {
  leaves: number;
  /** The leaves stand in two ranks, on either side of this line. */
  turn: number;
  size: number;
  broad: number;
  tint: number;
  colors: [Vec3, Vec3, Vec3];
}

function orchid(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const habit: Habit = {
    leaves: 5 + Math.floor(whole() * 3),
    turn: whole() * Math.PI * 2,
    size: between(whole, 0.9, 1.1),
    broad: between(whole, 0.85, 1.12),
    tint: between(whole, -0.2, 0.2),
    colors: FLOWERS[Math.floor(whole() * FLOWERS.length)]!,
  };
  const sprays = whole() < 0.45 ? 1 : 2;
  const side = whole() < 0.5 ? 1 : -1;

  for (let i = 0; i < habit.leaves; i++) addLeaf(shape, createRandom(deriveSeed(seed, i + 1)), i, habit, growth);
  for (let i = 0; i < 5; i++) addRoot(shape, createRandom(deriveSeed(seed, i + 50)), i, habit, growth);
  for (let i = 0; i < sprays; i++) {
    addSpray(shape, createRandom(deriveSeed(seed, i + 100)), i, side, habit, growth);
  }
  return shape.build();
}

const LEAF_ROWS = [0, 0.1, 0.24, 0.4, 0.56, 0.72, 0.86, 0.95, 1] as const;

/** A thick, leathery tongue. */
function addLeaf(shape: ShapeBuilder, random: Random, i: number, habit: Habit, growth: number): void {
  const rank = i / (habit.leaves - 1);
  const born = lerp(-1, 0.3, rank);
  const age = clamp((growth - born) / 0.7);
  if (age <= 0) return;
  const heading = habit.turn + (i % 2) * Math.PI + between(random, -0.38, 0.38);
  const length = habit.size * lerp(0.22, 0.29, rank) * between(random, 0.9, 1.1) * ease(-0.08, 0.95, age) * lerp(0.6, 1, growth);
  const width = 0.19 * habit.broad * length * lerp(0.7, 1, age);
  const lying = ease(0, 1, clamp((growth - born) / 1.4));
  const pitch = lerp(1.35, 0.42, lying) + between(random, -0.1, 0.1);
  const at: Vec3 = [Math.cos(heading) * 0.01, -0.012 + rank * 0.03 * growth, Math.sin(heading) * 0.01];
  const tilt = between(random, -0.2, 0.2);
  const bent = sheet({
    at,
    forward: [Math.cos(pitch) * Math.cos(heading), Math.sin(pitch), Math.cos(pitch) * Math.sin(heading)],
    up: [
      -Math.sin(pitch) * Math.cos(heading) - Math.sin(heading) * tilt,
      Math.cos(pitch),
      -Math.sin(pitch) * Math.sin(heading) + Math.cos(heading) * tilt,
    ],
    curl: (lerp(0.1, 0.85, lying) * between(random, 0.7, 1.25)) / length,
    roll: 0.28 / width,
    fold: 0.18,
  });
  const color = mix(mix(DEEP, LEAF, 0.4 + habit.tint + between(random, -0.12, 0.12)), FRESH, 0.7 * (1 - ease(0.2, 0.9, age)));
  shape.leaf(at, () => {
    const rows = LEAF_ROWS.map((t) =>
      [-1, -0.6, 0, 0.6, 1].map((across) => {
        const half = width * lerp(0.42, 1, ease(0, 0.5, t)) * Math.sqrt(1 - clamp((t - 0.4) / 0.6) ** 2.1);
        const spot = bent(across * half, t * length);
        const lit = across === 0 ? mix(color, DEEP, 0.55) : mix(color, FRESH, Math.abs(across) === 1 ? 0.3 : 0.08 + 0.12 * t);
        return shape.vertex(spot.at, add(spot.normal, [0, 0.35, 0]), mix(BASE, lit, ease(0, 0.3, t)), 0.08);
      }),
    );
    shape.grid(rows.flat(), 5);
  });
}

/** Silvery roots that wander off over the ground. */
function addRoot(shape: ShapeBuilder, random: Random, i: number, habit: Habit, growth: number): void {
  const grown = ease(-0.45 + i * 0.2, 0.4 + i * 0.15, growth);
  const heading = habit.turn + 0.9 + i * 1.3 + between(random, -0.3, 0.3);
  const wander = between(random, -1.2, 1.2);
  if (grown <= 0) return;
  const start: Vec3 = [Math.cos(heading) * 0.008, 0.012, Math.sin(heading) * 0.008];
  const path = bend(start, 6, between(random, 0.08, 0.13) * grown, (t) => heading + wander * t, (t) => lerp(0.55, -0.62, t));
  shape.leaf(start, () =>
    tube(shape, path, {
      sides: 4,
      radius: (t) => 0.0052 * lerp(0.6, 1, grown) * (1 - 0.75 * t ** 5),
      color: (t) => mix(ROOT, ROOT_TIP, ease(0.6, 1, t)),
    }),
  );
}

function addSpray(shape: ShapeBuilder, random: Random, i: number, side: number, habit: Habit, growth: number): void {
  const flowers = 7 + Math.floor(random() * 4);
  const length = habit.size * between(random, 0.62, 0.74) * (i ? 0.85 : 1);
  // It comes up between the two ranks of leaves and arches over to one side.
  const heading = habit.turn + (side * Math.PI) / 2 + (i ? between(random, 0.5, 0.95) * side : between(random, -0.25, 0.25));
  const steep = between(random, 1.3, 1.5);
  const arch = between(random, 1.5, 1.95);
  const grown = ease(0.16 + i * 0.08, 0.85, growth);
  if (grown <= 0) return;
  const root: Vec3 = [Math.cos(heading) * 0.012, 0, Math.sin(heading) * 0.012];
  // The end stays nodding while it lengthens, so the arch only opens out.
  const path = bend(root, 14, length * grown + 0.004, (t) => heading + 0.25 * side * t, (t) => steep - arch * lerp(0.55, 1, grown) * t ** 2.2);
  const thick = 0.0042 * lerp(0.7, 1, grown);

  shape.leaf(root, () => {
    tube(shape, path, {
      sides: 4,
      radius: (t) => thick * lerp(1.1, 0.4, t),
      color: (t) => mix(SPRAY_DARK, SPRAY, 0.25 + t),
    });
    for (let k = 0; k < flowers; k++) {
      const place = k / (flowers - 1);
      const t = lerp(0.52, 0.995, place ** 0.9) * (path.length - 1);
      const [below, above] = [path[Math.floor(t)]!, path[Math.min(Math.floor(t) + 1, path.length - 1)]!];
      const at = along(below, subtract(above, below), t % 1);
      const forward = unit(subtract(path[Math.min(Math.floor(t) + 1, path.length - 1)]!, path[Math.min(Math.floor(t), path.length - 2)]!));
      const hand = k % 2 ? 1 : -1;
      const swell = ease(0.42 + place * 0.2, 0.75 + place * 0.2, growth);
      // They open from the stem outwards, and the last few stay buds.
      const opens = 0.58 + place * 0.34;
      const open = ease(opens, opens + 0.2, growth) * ease(0.98, 0.72, place);
      if (swell <= 0) continue;
      const across = unit(cross(forward, [0, 1, 0]));
      const down = place > 0.8 ? 0.4 : 0.15;
      const reach = 0.026 * swell * lerp(1, 0.45, place);
      const out = unit(add(scale(across, hand * 0.9), [Math.cos(heading) * 0.45, down, Math.sin(heading) * 0.45]));
      const center = along(at, out, reach);
      tube(shape, [at, center], { sides: 3, radius: () => thick * 0.35, color: () => SPRAY });
      // All of them look the way the spray leans, a little apart and a little down.
      const look = heading + hand * between(random, 0.15, 0.5);
      const face = unit([Math.cos(look), between(random, -0.3, 0), Math.sin(look)]);
      addFlower(shape, random, center, face, { swell, open, size: habit.size * between(random, 0.043, 0.05) * lerp(1.05, 0.85, place), colors: habit.colors });
    }
  });
}

interface Bloom {
  swell: number;
  open: number;
  size: number;
  colors: [Vec3, Vec3, Vec3];
}

const PETAL = [[0, 0.1], [0.25, 0.42], [0.55, 0.62], [0.85, 0.46], [1, 0.12]] as const;
const SEPAL = [[0, 0.1], [0.4, 0.34], [0.75, 0.3], [1, 0.05]] as const;

/** A moth orchid: three narrow sepals, two broad petals over them, and a small dark lip. */
function addFlower(shape: ShapeBuilder, random: Random, at: Vec3, face: Vec3, { swell, open, size, colors }: Bloom): void {
  const [ends, middle, lip] = colors;
  const right = unit(cross([0, 1, 0], face));
  const top = cross(face, right);
  const roll = between(random, -0.25, 0.25);
  const bud = 0.36 * size * swell * (1 - ease(0.15, 0.7, open));
  if (bud > 0) {
    lathe(shape, at, [[0, -0.6], [0.7, -0.1], [0.75, 0.35], [0, 1.1]].map(([r, h]) => [r! * bud, h! * bud] as const), {
      sides: 5,
      up: along(face, [0, 1, 0], -0.4),
      color: (t) => mix(mix(SPRAY, FRESH, 0.5), ends, 0.25 + t * 0.6),
    });
  }
  if (open <= 0) return;

  const petal = (angle: number, outline: readonly (readonly [number, number])[], long: number, lift: number, tone: (t: number) => Vec3) => {
    const turned = angle + roll;
    const flat = add(scale(right, Math.cos(turned)), scale(top, Math.sin(turned)));
    // Closed they point forwards, together. Open they lie flat, bent back a little.
    const raised = lerp(1.35, 0.12, open);
    const length = long * size * lerp(0.35, 1, open) * ease(0, 0.25, open);
    if (length <= 0) return;
    const bent = sheet({
      at: along(at, face, lift * size),
      forward: add(scale(flat, Math.cos(raised)), scale(face, Math.sin(raised))),
      up: add(scale(face, Math.cos(raised)), scale(flat, -Math.sin(raised))),
      curl: (0.45 * open) / length,
      roll: lerp(1.6, -0.35, open) / length,
    });
    const rows = outline.map(([t, half]) =>
      [-1, 0, 1].map((across) => {
        const spot = bent(across * half * length, (t - (across && t === 1 ? 0.03 : 0)) * length);
        return shape.vertex(spot.at, add(spot.normal, [0, 0.4, 0]), tone(t), 0.28);
      }),
    );
    shape.grid(rows.flat(), 3);
  };
  const plain = (t: number) => mix(middle, ends, ease(0, 0.6, t));
  for (const angle of [Math.PI / 2, Math.PI * 1.2, Math.PI * 1.8]) petal(angle, SEPAL, 0.95, 0, (t) => mix(plain(t), SPRAY, 0.12));
  for (const angle of [0.18, Math.PI - 0.18]) petal(angle, PETAL, 1, 0.05, plain);
  for (const angle of [Math.PI * 1.32, Math.PI * 1.5, Math.PI * 1.68]) {
    petal(angle, SEPAL, angle === Math.PI * 1.5 ? 0.55 : 0.36, 0.12, (t) => mix(YELLOW, lip, ease(0, 0.45, t)));
  }
  const column = size * 0.13 * open;
  lathe(shape, along(at, face, 0.08 * size), [[column, 0], [column, column * 1.2], [0, column * 2]], { sides: 4, up: face, color: (t) => mix(ends, YELLOW, 0.5 * t) });
}
