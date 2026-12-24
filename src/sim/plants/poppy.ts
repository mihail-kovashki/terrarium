import { createRandom, deriveSeed } from "../random";
import { flake, swell } from "../shapes/flower";
import { add, along, bend, between, blade, clamp, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { seeding } from "../shapes/seedlings";
import type { Species } from "../species";

export default {
  label: "Poppy",
  group: "flowers",
  foot: 0.09,
  rustle: { brushes: 5, spread: 0.24, frequency: 2900, fade: 0.036, level: 0.09 },
  grow: seeding(poppy, 0.09),
} satisfies Species;

const DEEP = linear("#4d6040");
const LEAF = linear("#7f9562");
const FRESH = linear("#b0bd84");
const STALK = linear("#8a9a68");
const RED = { orange: linear("#c4532f"), red: linear("#ad3630") };
const PALE = linear("#e08a62");
const BLOTCH = linear("#35232b");
const STAMEN = linear("#4a3b45");
const POD = linear("#a3aa82");
const RIPE = linear("#b79f72");

/** What a stalk carries in the end. A plant has all three at once. */
type Head = "flower" | "bud" | "pod";

/** Ferny leaves low down, and thin stalks that nod until their flower opens. */
function poppy(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.85, 1.15);
  const tint = between(whole, -0.15, 0.15);
  const red = mix(RED.orange, RED.red, whole());
  const leaves = Math.round(between(whole, 15, 19));
  const flowers = Math.round(between(whole, 2.6, 5.4));
  const buds = Math.round(between(whole, 1.6, 3.4));
  const pods = Math.round(between(whole, 1.6, 3.4));

  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    // The first leaves lie lowest, and later ones stand up in the middle.
    const rank = i / (leaves - 1);
    const born = lerp(-0.7, 0.12, rank);
    const age = ease(born, born + 0.75, growth);
    if (age <= 0) continue;
    addLeaf(shape, random, turn + i * GOLDEN + between(random, -0.3, 0.3), lerp(0.75, 1.3, rank) + between(random, -0.1, 0.1), between(random, 0.15, 0.215) * tall * lerp(0.72, 1, ease(0, 0.6, growth)), age, tint);
  }

  for (let i = 0; i < flowers + buds + pods; i++) {
    const random = createRandom(deriveSeed(seed, i + 101));
    const head: Head = i < flowers ? "flower" : i < flowers + pods ? "pod" : "bud";
    const born = between(random, 0.2, 0.34) + (head === "bud" ? 0.18 : 0);
    const age = ease(born, born + 0.5, growth);
    if (age <= 0) continue;
    const around = turn + 0.7 + i * GOLDEN + between(random, -0.4, 0.4);
    const out = between(random, 0.25, 1);
    const height = (head === "bud" ? between(random, 0.24, 0.36) : between(random, 0.34, 0.5)) * tall;
    const opened = head === "bud" ? 0 : ease(0.56, 0.9, growth - between(random, 0, 0.1)) * ease(0.6, 0.95, age);
    // It still stretches while its flower opens, so that the plant never gets smaller by it.
    const length = height * swell(age, 0.2) * lerp(0.6, 1, growth) * (head === "bud" ? 1 : lerp(0.86, 1, opened));
    addStalk(shape, random, { head, around, out, length, age, opened, red });
  }
  return shape.build();
}

function addLeaf(shape: ShapeBuilder, random: () => number, around: number, pitch: number, full: number, age: number, tint: number): void {
  const length = full * swell(age, 0.4);
  const from: Vec3 = [Math.cos(around) * 0.009, -0.012, Math.sin(around) * 0.009];
  const sway = between(random, -0.4, 0.4);
  const droop = between(random, 0.7, 1.2) * lerp(0.6, 1, age);
  const path = bend(from, 5, length, (t) => around + sway * t, (t) => pitch - droop * t ** 1.5);
  const shade = clamp(0.5 + tint + between(random, -0.25, 0.25));
  const colorAt = (t: number, edge: number) => mix(mix(DEEP, LEAF, clamp(t * 0.9 + edge * 0.35 + shade - 0.35)), FRESH, clamp(t * 0.45 + edge * 0.3 - 0.4 + shade * 0.4));
  shape.leaf(from, () => {
    blade(shape, path, {
      width: (t) => length * 0.026 * (t < 0.2 ? 0.45 : 1.15 - t * 0.7),
      fold: 0.3,
      soften: [0, 0.9, 0],
      color: (t, edge) => colorAt(t, Math.abs(edge) * 0.4),
    });
    const pairs = 6;
    for (let p = 0; p < pairs; p++) {
      const t = lerp(0.24, 0.9, p / (pairs - 1));
      const step = Math.min(Math.floor(t * 5), 4);
      const forward = unit(subtract(path[step + 1]!, path[step]!));
      const at = along(path[step]!, forward, (length / 5) * (t * 5 - step));
      const side = sideOf(forward);
      const up = cross(side, forward);
      for (const hand of [-1, 1]) {
        // Longest in the middle of the leaf.
        const reach = length * 0.3 * Math.sin(Math.PI * lerp(0.22, 0.88, t)) * between(random, 0.8, 1.2);
        const towards = unit(add(add(scale(side, hand), scale(forward, lerp(0.5, 1.1, t))), scale(up, between(random, 0, 0.35))));
        const lobe = (start: Vec3, way: Vec3, size: number) =>
          flake(shape, start, way, up, {
            length: size,
            width: size * 0.17,
            widest: 0.45,
            ridge: -0.4,
            root: colorAt(t, 0),
            edge: colorAt(t, 0.6),
            tip: colorAt(t, 1),
            soften: [0, 0.9, 0],
          });
        lobe(at, towards, reach);
        // Each lobe is cut again, which is what makes the leaf look ferny.
        lobe(along(at, towards, reach * 0.35), unit(along(towards, forward, 1.1)), reach * 0.55);
        lobe(along(at, towards, reach * 0.4), unit(along(towards, forward, -0.8)), reach * 0.42);
      }
    }
  });
}

interface Stalk {
  head: Head;
  around: number;
  /** How far out it leans, from 0 to 1. */
  out: number;
  length: number;
  age: number;
  opened: number;
  red: Vec3;
}

function addStalk(shape: ShapeBuilder, random: () => number, { head, around, out, length, age, opened, red }: Stalk): void {
  const from: Vec3 = [Math.cos(around) * 0.02, -0.01, Math.sin(around) * 0.02];
  // Leaning out further makes up for the reach it loses when it straightens.
  const pitch = 1.5 - out * lerp(0.12, 0.44, opened);
  const wave = between(random, -0.5, 0.5);
  // A bud hangs from its stalk like a crook, and lifts its head as it opens.
  const nod = 1 - ease(0, 0.7, opened);
  const path = bend(
    from,
    11,
    length,
    (t) => around + wave * Math.sin(t * 3),
    (t) => pitch + 0.2 * Math.sin(t * 5 + wave * 8) - nod * 2.7 * ease(0.6, 1, t),
  );
  const top = path.at(-1)!;
  const up = unit(subtract(top, path.at(-2)!));
  shape.leaf(from, () => {
    tube(shape, path, {
      sides: 3,
      radius: (t) => lerp(0.0042, 0.0028, t) * lerp(0.5, 1, age),
      color: (t) => mix(DEEP, STALK, 0.25 + t * 0.9),
    });
    if (head === "pod") {
      addPod(shape, along(top, up, -0.002), up, lerp(0.35, 1, opened) * age * between(random, 0.85, 1.15), opened, random());
      return;
    }
    // The green bud gives way to the petals inside it.
    const bud = age * (1 - ease(0.05, 0.6, opened));
    if (bud > 0) {
      lathe(shape, along(top, up, -0.003), [[0, 0], [0.0125, 0.01], [0.0135, 0.024], [0.0075, 0.038], [0, 0.043]].map(([r, h]) => [r! * bud, h! * bud] as const), {
        sides: 6,
        up,
        color: (t) => mix(mix(DEEP, STALK, 0.4 + t * 0.6), red, 0.25 * ease(0.6, 1, t)),
      });
    }
    if (opened > 0) {
      // Flowers face up and a little outwards.
      const facing = unit(along(up, [Math.cos(around), 0.6, Math.sin(around)], 0.35));
      addFlower(shape, random, top, facing, opened, mix(red, PALE, random() * 0.35));
    }
  });
}

/** An urn with a flat, ribbed lid. */
function addPod(shape: ShapeBuilder, at: Vec3, up: Vec3, size: number, ripe: number, dryness: number): void {
  const body = mix(STALK, mix(POD, RIPE, dryness), ripe);
  const profile = [[0.003, 0], [0.012, 0.009], [0.0165, 0.024], [0.0135, 0.037], [0.0185, 0.039], [0.0165, 0.0435], [0, 0.047]] as const;
  lathe(shape, at, profile.map(([r, h]) => [r * size, h * size] as const), {
    sides: 8,
    up,
    color: (t) => (t > 0.6 ? mix(body, DEEP, t > 0.95 ? 0.5 : 0.15) : mix(mix(body, DEEP, 0.35), body, t * 2.4)),
  });
}

/** Two pairs of crumpled petals in a cup, around a dark middle. */
function addFlower(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, opened: number, red: Vec3): void {
  const right = sideOf(up);
  const front = cross(right, up);
  const size = between(random, 0.056, 0.074) * lerp(0.35, 1, opened);
  const spin = random() * Math.PI * 2;
  const crumple = Math.floor(random() * 1e6);
  // From folded upright to a wide bowl.
  const wide = lerp(0.12, between(random, 0.75, 1), opened);
  const [columns, rows] = [6, 4];

  for (let p = 0; p < 4; p++) {
    const inner = p < 2;
    const middle = spin + (p % 2) * Math.PI + (inner ? Math.PI / 2 : 0);
    const reach = size * (inner ? 0.9 : 1);
    const point = (u: number, v: number): Vec3 => {
      // The rim is round, and lower at the sides of each petal.
      const long = v * (1 - 0.16 * u * u);
      const angle = middle + u * lerp(0.95, 1.05, v);
      const wrinkle = (noise(crumple + p, u * 3.2 + 9, v * 2, 0) - 0.5) * 0.5 * v * v;
      const radius = reach * (Math.sin(long * 1.25) * wide + wrinkle * 0.5) + 0.002;
      const height = reach * ((1 - Math.cos(long * 1.25)) * lerp(0.95, 0.75, wide) + long * lerp(0.75, 0.22, wide) + wrinkle * 0.6) + (inner ? 0.002 : 0);
      return along(along(along(at, right, Math.cos(angle) * radius), front, Math.sin(angle) * radius), up, height);
    };
    const vertices: number[] = [];
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= columns; c++) {
        const u = (c / columns) * 2 - 1;
        const [across, outward] = [subtract(point(u + 0.05, v), point(u - 0.05, v)), subtract(point(u, v + 0.04), point(u, v - 0.04))];
        const face = unit(cross(across, outward));
        const inside = face[0] * up[0] + face[1] * up[1] + face[2] * up[2] < 0 ? scale(face, -1) : face;
        const streak = noise(crumple, u * 9 + p * 20, v, 3) - 0.5;
        const color = mix(mix(red, PALE, clamp(v * 0.8 - 0.42 + streak * 0.7)), BLOTCH, 0.92 * (1 - ease(0.1, 0.5, v)));
        // Thin enough for some light to shine through.
        vertices.push(shape.vertex(point(u, v), along(inside, [0, 1, 0], 0.35), color, 0.12 * v));
      }
    }
    shape.grid(vertices, columns + 1);
  }

  const heart = ease(0.2, 0.8, opened);
  if (heart <= 0) return;
  lathe(shape, at, [[0.004, 0], [0.0085, 0.01], [0.009, 0.017], [0, 0.0205]].map(([r, h]) => [r! * heart, h! * heart] as const), {
    sides: 6,
    up,
    color: (t) => mix(DEEP, POD, t),
  });
  for (let s = 0; s < 14; s++) {
    const angle = s * GOLDEN;
    const out = add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
    flake(shape, along(at, out, 0.004), along(up, out, between(random, 0.7, 1.3)), up, {
      length: between(random, 0.017, 0.025) * heart,
      width: 0.0022 * heart,
      widest: 0.82,
      root: BLOTCH,
      edge: STAMEN,
      tip: STAMEN,
    });
  }
}
