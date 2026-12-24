import { createRandom } from "../random";
import { butterfly } from "./creatures";
import { along, bend, between, blade, cross, dot, ease, GOLDEN, join, lathe, lerp, scale, skin, subtract, tube, unit } from "./kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** What a case looks like while it is fresh: green as a leaf with golden beads, or like a dry leaf with a shine of silver. */
const CASES = [
  { skin: "#8fb978", shade: "#5d8f5c", bead: "#e9c04c" },
  { skin: "#b08a5c", shade: "#6d4d33", bead: "#e8dcae" },
] as const;
const PAPER = [linear("#d9cba6"), linear("#8f7a55")] as const;
const LONG = 0.06;
const WIDE = 0.0118;

/**
 * A twig that stands in the ground, with a chrysalis that hangs from it. `ripe`
 * goes from 0 to 1, just before it opens, when the wings show through.
 */
export function chrysalis(seed: number, ripe: number): Shape {
  const shape = new ShapeBuilder();
  const { hook } = twig(shape, seed);
  const wings = wingColors(seed);
  const random = createRandom(seed);
  const { skin: fresh, shade, bead } = CASES[Math.floor(random() * CASES.length)]!;
  const [light, dark, gold] = [linear(fresh), linear(shade), linear(bead)];
  const through = ease(0.35, 1, ripe);
  hang(shape, hook, seed, 0, (t, round) => {
    const fine = noise(1, Math.cos(round) * 2, t * 14, Math.sin(round) * 2 + (seed % 50));
    const rings = t < 0.48 ? 0.35 * ease(0.35, 1, Math.sin(t * 78)) : 0;
    const own = mix(light, dark, 0.15 + 0.35 * fine + rings + 0.4 * ease(0.2, 0, t));
    // The wings lie folded at its sides, darker as they ripen, with the veins between their fields.
    const lies = ease(0.36, 0.46, t + 0.06 * Math.cos(round)) * ease(1, 0.9, t) * ease(0.35, 0.65, Math.abs(Math.sin(round / 2)) + 0.1);
    const vein = ease(0.75, 1, Math.cos(round * 9 + (t - 0.4) * 5));
    const wing = mix(mix(wings.pale, wings.dark, ease(0.62, 0.95, t) * 0.85), wings.dark, 0.7 * vein);
    return mix(mix(own, dark, lies * vein * 0.4), scale(wing, 0.62), through * (0.45 + 0.5 * lies));
  });
  // Beads of gold: a row where the body meets the wings, and a few at the head.
  for (let i = 0; i < 9; i++) {
    const [t, round] = i < 6 ? [0.4 + 0.012 * Math.sin(i * 2.3), -1.5 + i * 0.6] : [0.8 + 0.03 * (i % 2), -0.9 + (i - 6) * 0.9];
    const at = caseAt(hook, t, round, 1.0);
    const out = unit(subtract(at, caseAt(hook, t, round, 0)));
    const size = (i < 6 ? 0.0009 : 0.0007) * between(random, 0.7, 1.2);
    lathe(shape, along(at, out, -size * 0.5), [[size, 0], [size * 0.95, size * 0.7], [size * 0.5, size * 1.2], [0, size * 1.35]], { sides: 6, up: out, color: () => mix(gold, wings.dark, through * 0.25), glow: () => 0.35 });
  }
  return shape.build();
}

/**
 * The same twig when it has opened. The case hangs empty and split. Beside it,
 * unless it has `left`, the butterfly holds on and dries its wings: they are
 * small and crumpled at first, and `dry` when that is 1.
 */
export function hatched(seed: number, dry: number, left: boolean): Shape {
  const shape = new ShapeBuilder();
  const { hook, perch } = twig(shape, seed);
  const [pale, brown] = PAPER;
  hang(shape, hook, seed, 1, (t, round) => mix(pale, brown, 0.5 * noise(2, round * 5, t * 16, seed % 50) + (t < 0.48 ? 0.4 * ease(0.35, 1, Math.sin(t * 78)) : 0.3 * ease(0.7, 1, Math.cos(round * 9 + (t - 0.4) * 5))) + 0.3 * ease(0.2, 0, t)));
  if (!left) resting(shape, seed, perch, dry);
  return shape.build();
}

interface Place {
  at: Vec3;
  /** Along the twig there. */
  way: Vec3;
}

/** The same twig every time for the same seed. It leans over, and has one side branch. */
function twig(shape: ShapeBuilder, seed: number): { hook: Place; perch: Place } {
  const random = createRandom(seed ^ 0x7319);
  const [bark, dark, lichen] = [linear("#7a5f47"), linear("#40301f"), linear("#a9b199")];
  const colored = (own: number) => (t: number, i: number, angle: number) => {
    const rough = noise(3, angle * 1.4 + own, i * 0.9, seed % 40);
    return mix(mix(bark, dark, 0.15 + 0.75 * rough), lichen, 0.75 * ease(0.62, 0.74, noise(4, angle * 0.9, i * 0.45 + own, seed % 30)) * ease(0.95, 0.5, t));
  };
  const knots = (i: number) => (i % 5 === 0 ? 1.28 : 1);
  const sway = between(random, -0.25, 0.25);
  const main = bend([0.006, -0.02, 0], 24, 0.285 * between(random, 0.95, 1.05), (t) => sway * t, (t) => 1.62 - 1.95 * ease(0.1, 1, t) + 0.09 * Math.sin(t * 17 + seed));
  tube(shape, main, { sides: 9, radius: (t, i) => lerp(0.0058, 0.0021, t) * knots(i), color: colored(0) });
  const from = main[8]!;
  const side = bend(from, 12, 0.125, () => Math.PI + 0.25 + sway, (t) => 0.75 + 0.75 * ease(0, 0.7, t) + 0.1 * Math.sin(t * 13));
  tube(shape, side, { sides: 8, radius: (t, i) => lerp(0.0037, 0.0018, t) * knots(i), color: colored(9) });
  const spur = bend(main[14]!, 5, 0.026, () => 0.9, (t) => 1.1 + 0.4 * t);
  tube(shape, spur, { sides: 6, radius: (t) => lerp(0.0022, 0.0012, t), color: colored(4) });

  // Every end closes in a bud, and from two of them the first leaves come.
  for (const [i, path] of [main, side, spur].entries()) {
    const [end, before] = [path.at(-1)!, path.at(-2)!];
    const way = unit(subtract(end, before));
    lathe(shape, along(end, way, -0.001), [[0.0018, 0], [0.003, 0.003], [0.0026, 0.0065], [0, 0.011]], { sides: 8, up: way, shape: (angle, t) => 1 + 0.1 * Math.sin(angle * 3 + t * 5), color: (t) => mix(linear("#6b3f2a"), linear("#9aa85a"), t * 0.8) });
    if (i === 1) continue;
    for (const k of [0, 1, 2]) {
      const heading = k * 2.2 + seed;
      const long = between(random, 0.02, 0.032);
      shape.leaf(end, () =>
        blade(shape, bend(end, 7, long, () => heading, (t) => 0.75 - 0.9 * t), {
          width: (t) => long * 0.26 * Math.sin(Math.PI * Math.min(0.06 + t * 0.94, 1)) ** 0.8,
          fold: 0.3,
          color: (t, edge) => mix(linear("#5f8238"), linear("#b7cc70"), edge === 0 ? 0.8 : 0.2 + 0.35 * t),
          glow: 0.15,
        }));
    }
  }
  // Moss has gathered around its foot.
  for (let i = 0; i < 40; i++) {
    const [angle, far] = [i * GOLDEN, 0.007 + 0.014 * Math.sqrt(i / 40)];
    const bright = random();
    shape.leaf([Math.cos(angle) * far, 0, Math.sin(angle) * far], () =>
      blade(shape, bend([Math.cos(angle) * far, -0.003, Math.sin(angle) * far], 3, between(random, 0.008, 0.016), () => angle + bright * 2, (t) => 1.35 - 0.7 * t), { width: (t) => 0.0018 * (1 - 0.6 * t), soften: [0, 1, 0], color: (t) => mix(linear("#3d4f1d"), linear("#8ca04a"), t * (0.4 + 0.6 * bright)) }));
  }
  const placeOn = (path: readonly Vec3[], i: number): Place => ({ at: path[i]!, way: unit(subtract(path[i + 1]!, path[i - 1]!)) });
  return { hook: placeOn(main, 19), perch: placeOn(side, 8) };
}

/** A place on a case that hangs from `hook`: how far down, how far round from the front, and how far out from its axis. */
function caseAt({ at }: Place, t: number, round: number, out: number): Vec3 {
  // A thin stalk, a body in rings, the wings, and a blunt head with two points.
  const body = 0.13 + 0.87 * Math.sin(Math.PI * Math.min(0.02 + 0.6 * ease(0.02, 0.62, t), 0.5)) ** 0.9;
  const narrows = t < 0.62 ? 1 : Math.sqrt(Math.max(1 - ((t - 0.62) / 0.382) ** 1.9, 0));
  const waist = 1 - 0.13 * Math.exp(-(((t - 0.44) / 0.045) ** 2));
  const keel = 1 + 0.16 * Math.max(-Math.cos(round), 0) ** 3 * ease(0.45, 0.6, t) * ease(0.9, 0.72, t);
  const horns = 1 + 0.3 * Math.max(Math.cos(round * 2 + Math.PI), 0) ** 4 * ease(0.84, 0.97, t);
  const rings = t < 0.46 ? 1 + 0.045 * Math.sin(t * 78) * ease(0.08, 0.2, t) : 1;
  const wide = WIDE * body * narrows * waist * keel * horns * rings * out;
  // It hangs a little bent, as if it were asleep.
  const bent = 0.006 * Math.sin(t * 2.6);
  return [at[0] + Math.sin(round) * wide, at[1] - 0.003 - t * LONG, at[2] + 0.0005 + Math.cos(round) * wide + bent];
}

/** The case itself. When it is `open`, it has split down its front, and its edges curl outwards. */
function hang(shape: ShapeBuilder, hook: Place, seed: number, open: 0 | 1, color: (t: number, round: number) => Vec3): void {
  const [rows, columns] = [44, 41];
  const at = (row: number, column: number): readonly [t: number, round: number, curl: number] => {
    const t = row / (rows - 1);
    const s = column / (columns - 1);
    const gap = open * (0.02 + 0.85 * ease(0.4, 0.62, t) + 0.1 * noise(5, t * 22, s > 0.5 ? 1 : 7, seed % 20));
    const edge = Math.max(1 - Math.min(s, 1 - s) * 7, 0);
    return [t, lerp(gap, Math.PI * 2 - gap, s), open * edge * ease(0.4, 0.75, t)];
  };
  skin(shape, rows, columns, (row, column) => {
    const [t, round, curl] = at(row, column);
    // The end where the head was has come off.
    const down = open ? t * 0.93 : t;
    const dents = open ? 0.93 + 0.12 * (noise(6, round * 2, t * 7, seed % 20) - 0.5) : 1;
    return caseAt(hook, down, round, dents * (1 + 0.55 * curl));
  }, (row, column) => {
    const [t, round] = at(row, column);
    return color(t, round);
  }, () => (open ? 0.22 : 0.08));
  // It is spun to the twig with a cushion of silk.
  lathe(shape, along(hook.at, [0, 1, 0], -0.0062), [[0.0008, 0], [0.0022, 0.0015], [0.0034, 0.0032], [0.003, 0.0052]], { sides: 9, shape: (angle) => 1 + 0.2 * Math.sin(angle * 4 + seed), color: () => linear("#e9e4d3") });
}

/** The colours that the wings of this very butterfly will have. */
function wingColors(seed: number): { pale: Vec3; dark: Vec3 } {
  const { colors } = butterfly(seed).wings;
  const all = Array.from({ length: colors.length / 3 }, (_, i): Vec3 => [colors[i * 3]!, colors[i * 3 + 1]!, colors[i * 3 + 2]!]);
  all.sort((a, b) => dot(a, [1, 1, 1]) - dot(b, [1, 1, 1]));
  return { pale: all[Math.floor(all.length * 0.7)]!, dark: all[Math.floor(all.length * 0.03)]! };
}

/** It holds on to the twig with its head up, and lets its wings hang down behind it. */
function resting(shape: ShapeBuilder, seed: number, { at, way }: Place, dry: number): void {
  const { body, wings } = butterfly(seed);
  const legs = linear("#3b3029");
  const forward = way;
  const back = unit(along([-1, 0, 0.25], forward, -dot([-1, 0, 0.25], forward)));
  const side = cross(forward, back);
  const foot = along(at, back, 0.0035);
  const turn = ([x, y, z]: Vec3): Vec3 => along(along(scale(forward, x), back, y), side, z);
  // In the first moment it is still climbing out.
  const size = lerp(0.45, 1, ease(0, 0.1, dry));
  const place = (point: Vec3): Vec3 => along(foot, turn(point), size);
  // Its body is still thick with what will fill the wings.
  const full = lerp(1.35, 1, dry);
  join(shape, body, ([x, y, z]) => place(x < 0.004 ? [x, 0.007 + (y - 0.007) * full, z * full] : [x, y, z]), turn);
  const lifted = lerp(1.52, 1.2, dry);
  for (const half of [1, -1] as const) {
    const fold = ([x, y, z]: Vec3): Vec3 => {
      const reach = z * lerp(0.36, 1, dry);
      const crumpled = (1 - dry) * 0.0035 * Math.sin(x * 420 + z * 160) * ease(0, 0.02, z);
      const [up, out] = [y + reach * Math.sin(lifted) + crumpled * 0.4, reach * Math.cos(lifted) + crumpled + 0.0008];
      // Limp wings hang down, and firm ones stand out from the body.
      return [x * lerp(0.62, 1, dry) - reach * lerp(1, 0.42, dry), up, out * half];
    };
    join(shape, wings, (point) => place(fold(point)), ([x, y, z]) => turn([x, y * Math.cos(lifted) + z * Math.sin(lifted), half * (z * Math.cos(lifted) - y * Math.sin(lifted))]));
    for (const [i, x] of [0.014, 0.009, 0.004].entries()) {
      const reach = [0.009, 0.001, -0.007][i]!;
      tube(shape, [place([x, 0.006, half * 0.003]), place([x + reach * 0.5, 0.0055, half * 0.0085]), place([x + reach, -0.001, half * 0.0022])], { sides: 4, radius: (t) => lerp(0.0008, 0.0005, t), color: () => legs });
    }
  }
}
