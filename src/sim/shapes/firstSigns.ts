import type { ItemKind } from "../items";
import type { Random } from "../random";
import { along, bend, between, blade, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "./kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "./shape";

/** The first that is seen of a young plant that neither rolls up nor is a mushroom. */
type Sign = (shape: ShapeBuilder, random: Random, part: number) => void;

const CONIFERS: ReadonlySet<ItemKind> = new Set(["pine", "cypress"]);
const CACTI: ReadonlySet<ItemKind> = new Set(["cactus", "saguaro"]);
/** Knobs under water, each with what will come of it showing already. */
const SETTLERS: Partial<Record<ItemKind, Sign>> = { "brain-coral": maze, coral: stubs, "sea-fan": fingers };

export const knobOf = (kind: ItemKind | null): Sign => (kind !== null && SETTLERS[kind]) || purse;
export const seedlingOf = (kind: ItemKind | null, group: string | undefined): Sign =>
  kind !== null && CONIFERS.has(kind) ? needles : kind !== null && CACTI.has(kind) ? cactusChild : group === "grasses" || group === "water" ? spears : pair;

const WHITE = linear("#fff3e2");

/** A soft round column drawn in at the top like a purse, in rows of small warts, with the tips of its arms just showing. */
function purse(shape: ShapeBuilder, random: Random, part: number): void {
  const [low, high, arm] = ([["#7c3f47", "#b8747a", "#e9b9b4"], ["#6b4a35", "#b48a62", "#e8cfa4"], ["#5d3f5c", "#a07aa0", "#e3c4dc"]] as const)[Math.floor(random() * 3)]!.map(linear) as [Vec3, Vec3, Vec3];
  const size = lerp(0.03, 0.042, part);
  const mouth = lerp(0.2, 0.44, part);
  lathe(shape, [0, -0.004, 0], [[1.2, 0], [1.03, 0.14], [0.94, 0.5], [0.98, 0.9], [0.86, 1.16], [mouth + 0.14, 1.3], [mouth, 1.24], [mouth * 0.8, 1.05], [0, 0.98]].map(([r, h]) => [r! * size, h! * size] as const), {
    sides: 32,
    // It is drawn into folds towards its mouth.
    shape: (angle, t) => 1 + 0.05 * Math.cos(angle * 16) * ease(0.45, 0.7, t) + 0.025 * Math.sin(angle * 3 + 1),
    color: (t, angle) => mix(mix(low, high, ease(0, 0.7, t) * (0.75 + 0.25 * Math.cos(angle * 16))), scale(low, 0.45), ease(0.8, 1, t)),
  });
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 12; i++) {
      const angle = ((i + row * 0.5) / 12) * Math.PI * 2;
      const [out, wart]: [Vec3, number] = [[Math.cos(angle), 0.15, Math.sin(angle)], size * 0.05];
      lathe(shape, [out[0] * size * 0.95, size * (0.36 + row * 0.25), out[2] * size * 0.95], [[1, -0.3], [0.8, 0.5], [0, 0.95]].map(([r, h]) => [r! * wart, h! * wart] as const), { sides: 5, up: out, color: (t) => mix(high, WHITE, 0.25 + 0.4 * t) });
    }
  }
  // Two rings of arms, the inner ones longer.
  for (let i = 0; i < 20; i++) {
    const inner = i % 2;
    const heading = (i / 20) * Math.PI * 2;
    const far = size * mouth * (inner ? 0.5 : 0.85);
    const long = size * lerp(0.16, 0.62, part) * (inner ? 1.15 : 0.85) * between(random, 0.85, 1.15);
    tube(shape, bend([Math.cos(heading) * far, size * 1.08, Math.sin(heading) * far], 4, long, (t) => heading + 0.5 * t, (t) => 1.5 - (inner ? 0.35 : 1) * t * part), { sides: 5, radius: (t) => size * lerp(0.075, 0.055, t) * (t === 1 ? 0.5 : 1), color: (t) => mix(mix(low, high, 0.8), arm, ease(0.2, 0.9, t)) });
  }
}

/** A small star with a hollow middle, as every animal of a coral has around its mouth. */
function star(shape: ShapeBuilder, at: Vec3, out: Vec3, size: number, color: Vec3): void {
  lathe(shape, along(at, out, -size * 0.35), [[1, 0], [0.92, 0.75], [0.66, 0.95], [0.34, 0.5], [0, 0.42]].map(([r, h]) => [r! * size, h! * size] as const), {
    sides: 12,
    up: out,
    shape: (angle, t) => 1 + 0.13 * Math.cos(angle * 6) * (t > 0.2 ? 1 : 0.3),
    color: (t) => mix(mix(color, WHITE, 0.7 * ease(0.15, 0.5, t)), scale(color, 0.35), ease(0.6, 0.85, t)),
  });
}

/** A crust that has settled, with a few blunt branches that have just begun, each with a pale tip. */
function stubs(shape: ShapeBuilder, random: Random, part: number): void {
  const [low, high] = [linear("#a8583f"), linear("#e29a78")];
  const size = lerp(0.034, 0.042, part);
  const turn = random() * 7;
  lathe(shape, [0, -0.004, 0], [[1.25, 0], [1.12, 0.16], [0.8, 0.34], [0.4, 0.44], [0, 0.46]].map(([r, h]) => [r! * size, h! * size] as const), {
    sides: 26,
    shape: (angle) => 1 + 0.08 * Math.sin(angle * 3 + turn) + 0.05 * Math.sin(angle * 7 + turn),
    color: (t, angle) => mix(low, high, 0.3 + 0.5 * t + 0.35 * noise(1, Math.cos(angle) * 5, t * 6, Math.sin(angle) * 5)),
  });
  for (let i = 0; i < 6; i++) {
    const heading = turn + i * GOLDEN;
    const far = i === 0 ? 0.08 : 0.62;
    const long = size * lerp(0.35, 1.05, part) * (i === 0 ? 1.2 : between(random, 0.6, 1));
    const from: Vec3 = [Math.cos(heading) * far * size, size * 0.2, Math.sin(heading) * far * size];
    const path = bend(from, 5, long, () => heading, () => (i === 0 ? 1.5 : 1.12));
    const wide = size * 0.2;
    tube(shape, path, { sides: 10, radius: (t) => wide * lerp(1.15, 0.86, t), color: (t) => mix(mix(low, high, 0.45 + 0.4 * t), WHITE, 0.75 * ease(0.55, 1, t)) });
    const [end, up] = [path.at(-1)!, unit(subtract(path.at(-1)!, path.at(-2)!))];
    lathe(shape, end, [[0.86, 0], [0.74, 0.3], [0.45, 0.52], [0, 0.58]].map(([r, h]) => [r! * wide, h! * wide] as const), { sides: 10, up, color: () => mix(high, WHITE, 0.8) });
    const [side, front] = [sideOf(up), cross(sideOf(up), up)];
    for (let k = 0; k < 4; k++) {
      const around = k * GOLDEN + i;
      const out = unit(along(scale(side, Math.cos(around)), front, Math.sin(around)));
      star(shape, along(along(from, up, long * (0.42 + 0.14 * k)), out, wide * 0.98), out, wide * 0.3, high);
    }
  }
}

/** A small dome with winding ridges, the pattern of the old ones already on it. */
function maze(shape: ShapeBuilder, random: Random, part: number): void {
  const [low, high] = [linear("#5f7f47"), linear("#d9c27c")];
  const size = lerp(0.034, 0.045, part);
  const own = random() * 40;
  const ridge = (angle: number, t: number) => {
    const [x, y, z] = [Math.cos(angle) * (1 - t * t), t, Math.sin(angle) * (1 - t * t)];
    const bent = noise(2, x * 2.6 + own, y * 2.6, z * 2.6) * 9 + noise(3, x * 5 + own, y * 5, z * 5) * 3;
    return Math.cos(bent * Math.PI * 1.15);
  };
  const rows = 17;
  lathe(shape, [0, -0.005, 0], Array.from({ length: rows }, (_, i) => {
    const up = (i / (rows - 1)) * (Math.PI / 2);
    return [i === rows - 1 ? 0 : Math.cos(up) ** 0.8 * size, Math.sin(up) * size * 0.82] as const;
  }), {
    sides: 52,
    shape: (angle, t) => 1 + 0.07 * ridge(angle, t) * ease(1, 0.85, t),
    color: (t, angle) => mix(low, high, ease(-0.5, 0.7, ridge(angle, t)) * (0.7 + 0.3 * t)),
  });
}

/** A purple foot that holds on to the ground, with a few short flat fingers side by side. */
function fingers(shape: ShapeBuilder, random: Random, part: number): void {
  const [low, high] = [linear("#4b2f78"), linear("#9c78c8")];
  const size = lerp(0.03, 0.036, part);
  lathe(shape, [0, -0.004, 0], [[1.05, 0], [0.85, 0.18], [0.45, 0.42], [0.24, 0.75], [0, 0.8]].map(([r, h]) => [r! * size, h! * size] as const), { sides: 20, shape: (angle) => 1 + 0.05 * Math.sin(angle * 5 + 1) + 0.03 * Math.sin(angle * 8), color: (t) => mix(low, high, 0.15 + 0.4 * t) });
  // All of them in one plane, as the fan will be.
  for (let i = 0; i < 5; i++) {
    const way = (i - 2) / 2;
    const long = size * lerp(0.7, 1.9, part) * (1 - 0.35 * Math.abs(way)) * between(random, 0.85, 1.1);
    const path = Array.from({ length: 7 }, (_, k): Vec3 => {
      const t = k / 6;
      return [way * (0.18 * size + long * t * 0.62), size * 0.5 + long * t * (1 - 0.18 * Math.abs(way) * t), 0.05 * size * Math.sin(t * 6 + i)];
    });
    tube(shape, path, { sides: 7, radius: (t) => size * lerp(0.13, 0.085, t) * (t === 1 ? 0.55 : 1), color: (t, k) => mix(mix(low, high, 0.3 + 0.5 * t), WHITE, (k % 2) * 0.16 + 0.35 * ease(0.8, 1, t)) });
    for (let k = 0; k < 8; k++) {
      const at = path[1 + (k % 6)]!;
      const side = k % 2 ? 1 : -1;
      const out: Vec3 = unit([k % 3 ? 0 : side * 0.7, 0.2, side]);
      lathe(shape, along(at, out, size * 0.08), [[0.05, 0], [0.045, 0.05], [0, 0.085]].map(([r, h]) => [r! * size, h! * size] as const), { sides: 5, up: out, color: (t) => mix(high, WHITE, 0.3 + 0.5 * t) });
    }
  }
}

const [ROOT, STEM, GREEN, BRIGHT, HUSK, SOIL] = [linear("#d8c3b0"), linear("#a9b878"), linear("#5f8a3e"), linear("#a9cc68"), linear("#7a5434"), linear("#3a2b1f")];

/** Crumbs of ground that were pushed aside. */
function crumbs(shape: ShapeBuilder, random: Random, many: number, far: number): void {
  for (let i = 0; i < many; i++) {
    const [angle, out, size] = [i * GOLDEN + random(), far * between(random, 0.6, 1.25), between(random, 0.0016, 0.0038)];
    lathe(shape, [Math.cos(angle) * out, 0, Math.sin(angle) * out], [[0.8, -0.4], [1, 0.4], [0.5, 1], [0, 1.1]].map(([r, h]) => [r! * size, h! * size] as const), { sides: 5, up: [random() - 0.5, 1, random() - 0.5], color: (t) => mix(SOIL, linear("#7a5d42"), 0.25 + 0.6 * t) });
  }
}

/** Two thick first leaves on a stem that comes up bent like a hook, with the husk of the seed still on one of them. */
function pair(shape: ShapeBuilder, random: Random, part: number): void {
  const turn = random() * 7;
  const tall = lerp(0.034, 0.058, part);
  // It bows its head as it breaks through, and then lifts it.
  const nods = lerp(2.3, 0.35, ease(0, 0.9, part));
  const stem = bend([0, -0.008, 0], 12, tall, () => turn, (t) => 1.5 - nods * ease(0.45, 1, t));
  tube(shape, stem, { sides: 8, radius: (t) => lerp(0.0037, 0.0028, t), color: (t) => mix(mix(ROOT, linear("#b5727a"), 0.4), STEM, ease(0, 0.55, t)) });
  const [end, up] = [stem.at(-1)!, unit(subtract(stem.at(-1)!, stem.at(-2)!))];
  const side = sideOf(up);
  const front = cross(side, up);
  const long = lerp(0.025, 0.036, part);
  const opens = lerp(0.1, 0.95, ease(0.15, 1, part));
  for (const half of [1, -1]) {
    // Each is as thick as a little cushion: one face above, one below.
    for (const face of [1, -1]) {
      const path = Array.from({ length: 9 }, (_, k): Vec3 => {
        const t = k / 8;
        const lean = opens * (0.35 + 0.65 * t);
        const at = along(along(end, up, long * t * Math.cos(lean)), side, half * (0.0012 + long * t * Math.sin(lean)));
        return along(at, along(scale(up, Math.sin(lean)), side, -half * Math.cos(lean)), face * 0.0016 * Math.sin(Math.PI * Math.min(t * 0.95 + 0.05, 1)));
      });
      blade(shape, path, {
        width: (t) => long * 0.36 * Math.sin(Math.PI * Math.min(0.08 + t * 0.92, 1)) ** 0.62,
        side: front,
        fold: -face * half * 0.1,
        color: (t, edge) => (face > 0 ? mix(GREEN, BRIGHT, edge === 0 ? 0.75 : 0.2 + 0.35 * t) : mix(GREEN, linear("#c3cf9a"), 0.65 + 0.25 * t)),
        soften: [0, 0.5, 0],
        glow: 0.25,
      });
    }
  }
  // Between them the first true leaves are a tiny green flame.
  if (part > 0.4) for (const half of [1, -1]) blade(shape, bend(end, 4, long * 0.45 * ease(0.4, 1, part), () => turn + (half > 0 ? 1.57 : -1.57), (t) => 1.35 - 0.5 * t), { width: (t) => long * 0.09 * Math.sin(Math.PI * Math.min(0.15 + t * 0.85, 1)), fold: 0.6, color: (t) => mix(BRIGHT, WHITE, 0.25 * t) });
  // The husk sits askew on one tip, until it falls.
  const lean = opens;
  const tip = along(along(end, up, long * 0.86 * Math.cos(lean)), side, long * 0.86 * Math.sin(lean));
  lathe(shape, tip, [[0.0052, -0.004], [0.0066, 0.001], [0.0056, 0.0065], [0.0028, 0.0105], [0, 0.0118]], { sides: 12, up: unit(along(up, side, 0.5 + lean)), shape: (angle, t) => 1 + 0.05 * Math.sin(angle * 6 + t * 3), color: (t, angle) => mix(HUSK, linear("#c79a62"), 0.2 + 0.5 * noise(4, angle * 3, t * 8, 0)) });
  crumbs(shape, random, 12, 0.012);
}

/** A tuft of soft needles on a thin red stem. It lifts the husk of its seed on their tips. */
function needles(shape: ShapeBuilder, random: Random, part: number): void {
  const turn = random() * 7;
  const stem = bend([0, -0.008, 0], 10, lerp(0.036, 0.062, part), () => turn, (t) => 1.5 - lerp(1.5, 0.15, part) * ease(0.5, 1, t));
  tube(shape, stem, { sides: 7, radius: (t) => lerp(0.0032, 0.0024, t), color: (t) => mix(linear("#a85f4e"), STEM, ease(0.4, 1, t)) });
  const [end, up] = [stem.at(-1)!, unit(subtract(stem.at(-1)!, stem.at(-2)!))];
  const [side, front] = [sideOf(up), cross(sideOf(up), up)];
  const long = lerp(0.026, 0.038, part);
  const loose = 0.42 * ease(0.2, 1, part);
  for (let i = 0; i < 13; i++) {
    const angle = (i / 13) * Math.PI * 2;
    const out = along(scale(side, Math.cos(angle)), front, Math.sin(angle));
    // They bulge like the ribs of a lantern while their tips are still held together.
    const path = Array.from({ length: 6 }, (_, k) => along(along(end, up, long * (k / 5)), out, 0.0014 + long * (loose * Math.sin((k / 5) * Math.PI * 0.86) * 0.8)));
    tube(shape, path, { sides: 4, radius: (t) => 0.0012 * (1 - 0.35 * t), color: (t) => mix(linear("#4f7a4a"), linear("#a4c582"), 0.2 + 0.6 * t) });
  }
  lathe(shape, along(end, up, long * 0.86), [[0.0062, 0], [0.0074, 0.004], [0.0058, 0.0095], [0.0026, 0.0135], [0, 0.0145]].map(([r, h]) => [r! * lerp(1, 0.95, part), h!] as const), { sides: 12, up, color: (t, angle) => mix(HUSK, linear("#b98d5a"), 0.2 + 0.6 * noise(5, angle * 3, t * 7, 0)) });
  crumbs(shape, random, 10, 0.011);
}

/** A few pointed spears, one of them just beginning to unroll. */
function spears(shape: ShapeBuilder, random: Random, part: number): void {
  const turn = random() * 7;
  for (let i = 0; i < 6; i++) {
    const heading = turn + i * GOLDEN;
    const far = i === 0 ? 0 : 0.008 + 0.0016 * i;
    const long = lerp(0.034, 0.078, part) * [1, 0.8, 0.66, 0.55, 0.42, 0.3][i]!;
    const from: Vec3 = [Math.cos(heading) * far, -0.006, Math.sin(heading) * far];
    const path = bend(from, 9, long, () => heading, (t) => 1.48 - (0.1 + 0.05 * i) * t);
    shape.leaf(from, () => {
      tube(shape, path, { sides: 7, radius: (t) => 0.0034 * (1 - 0.06 * i) * Math.max(1 - t ** 2.2, 0.03), color: (t, _, angle) => mix(mix(linear("#d9b3a6"), GREEN, ease(0, 0.3, t)), BRIGHT, 0.7 * ease(0.2, 1, t) + 0.2 * Math.cos(angle * 3)) });
      if (i > 2) return;
      const at = path[4]!;
      blade(shape, bend(at, 6, long * 0.5 * lerp(0.4, 1, part), () => heading + 1.2 + i, (t) => 1.35 - 1.3 * t * part), { width: (t) => 0.0034 * (1 - t ** 1.6), fold: 0.7, color: (t, edge) => mix(GREEN, BRIGHT, edge === 0 ? 0.9 : 0.35 + 0.5 * t), glow: 0.1 });
    });
  }
  crumbs(shape, random, 12, 0.014);
}

/** Two fat first leaves that have parted around a tiny ball with soft white spines. */
function cactusChild(shape: ShapeBuilder, random: Random, part: number): void {
  const turn = random() * 7;
  const size = lerp(0.013, 0.02, part);
  lathe(shape, [0, -0.006, 0], [[0.55, 0], [0.7, 0.5], [0.9, 1.1], [0.7, 1.7], [0, 1.9]].map(([r, h]) => [r! * size * 0.8, h! * size * 0.8] as const), { sides: 14, color: (t) => mix(linear("#c9a99a"), linear("#7fa06a"), ease(0.1, 0.7, t)) });
  for (const half of [0, Math.PI]) {
    const out: Vec3 = [Math.cos(turn + half), 0.75, Math.sin(turn + half)];
    lathe(shape, [out[0] * size * 0.35, size * 0.75, out[2] * size * 0.35], [[0.4, 0], [0.6, 0.4], [0.5, 0.95], [0.2, 1.35], [0, 1.42]].map(([r, h]) => [r! * size, h! * size] as const), { sides: 14, up: out, color: (t) => mix(linear("#7fa06a"), linear("#b9cc8a"), 0.2 + 0.7 * t) });
  }
  const ball = size * lerp(0.35, 0.78, part);
  const middle: Vec3 = [0, size * 1.35, 0];
  lathe(shape, along(middle, [0, 1, 0], -ball * 0.8), [[0.5, 0], [0.95, 0.5], [1, 0.95], [0.75, 1.5], [0, 1.78]].map(([r, h]) => [r! * ball, h! * ball] as const), { sides: 20, shape: (angle) => 1 + 0.07 * Math.cos(angle * 8), color: (t, angle) => mix(linear("#4f7a4c"), linear("#95b878"), 0.3 + 0.4 * t + 0.25 * Math.cos(angle * 8)) });
  for (let i = 0; i < 26; i++) {
    const high = 1 - (i / 26) * 1.15;
    const level = Math.sqrt(Math.max(1 - high * high, 0));
    const root: Vec3 = [Math.cos(i * GOLDEN) * level, high, Math.sin(i * GOLDEN) * level];
    for (const k of [0, 1, 2]) {
      const way = unit([root[0] + (random() - 0.5) * 1.2, root[1] + (random() - 0.5) * 1.2 + 0.2, root[2] + (random() - 0.5) * 1.2]);
      const from = along(middle, root, ball * 0.93);
      blade(shape, [from, along(from, way, ball * between(random, 0.4, 0.75))], { width: () => 0.0004, soften: [0, 0.6, 0], color: () => mix(linear("#f3ead2"), linear("#e3c79a"), k / 3) });
    }
  }
  crumbs(shape, random, 10, 0.017);
}
