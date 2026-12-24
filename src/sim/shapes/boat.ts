import { createRandom } from "../random";
import { bend, between, blade, ease, lathe, lerp, skin, tube } from "./kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

const [NUT, NUT_DARK, INSIDE, RIM] = ["#cfa36c", "#7a5230", "#a0713f", "#e6c79a"].map(linear) as [Vec3, Vec3, Vec3, Vec3];
const [TWIG, BARK, CUT] = ["#7a5a3c", "#4f3a28", "#dcc095"].map(linear) as [Vec3, Vec3, Vec3];
const [THREAD, FELT] = ["#efe6d2", "#c2503a"].map(linear) as [Vec3, Vec3];
const [LEAF, LEAF_LIGHT, VEIN] = ["#7f9a3e", "#b9c763", "#e0e0a0"].map(linear) as [Vec3, Vec3, Vec3];
const [LAMP, LAMP_HOT] = ["#e8742a", "#ffd27a"].map(linear) as [Vec3, Vec3];

/** Half the length, half the width and the depth of the shell. */
const [LONG, WIDE, DEEP] = [0.17, 0.108, 0.092];
/** How high the shell stands on its two twigs. */
const RESTS = 0.018;
/** Where the mast stands, a little before the middle. */
const MAST = 0.03;
const TOP = 0.31;

type Place = (at: Vec3) => Vec3;
type Floor = (x: number, z: number) => number;

/**
 * The mouse's boat as it is after so many `steps`, on a `floor` that says how
 * high the ground is around it. It is half a walnut shell, and its bow points
 * along x.
 */
export function boatShape(seed: number, steps: number, floor: Floor = () => 0): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(seed);
  if (steps <= 1) {
    // As it was found, tipped on its side with its hollow to whoever looks.
    const lean = 1.05;
    hull(shape, seed, ([x, y, z]) => [x, floor(0, 0) + 0.088 + (y - DEEP * 0.5) * Math.cos(lean) - z * Math.sin(lean), z * Math.cos(lean) + (y - DEEP * 0.5) * Math.sin(lean)], false);
    crumbs(shape, random, floor, 4);
    return shape.build();
  }
  const high = floor(0, 0) + RESTS;
  props(shape, floor);
  hull(shape, seed, ([x, y, z]) => [x, y + high, z]);
  crumbs(shape, random, floor, steps === 2 ? 11 : 5);
  bucket(shape, [-0.16, floor(-0.16, 0.135), 0.135]);
  if (steps === 2) {
    // The mast lies ready.
    const ends: Vec3[] = [0, 0.33, 0.66, 1].map((t) => {
      const [x, z] = [lerp(-0.11, 0.18, t), lerp(0.158, 0.186, t)];
      return [x, floor(x, z) + 0.009, z + 0.006 * Math.sin(t * 5)];
    });
    twig(shape, ends, 0.0075);
    return shape.build();
  }
  const lifted: Place = ([x, y, z]) => [x, y + high, z];
  mast(shape, lifted);
  if (steps === 3) {
    // Its sail lies on the ground still, beside the needle.
    leaf(shape, (up, side) => {
      const [x, z] = [lerp(0.12, -0.09, up), 0.175 + side * 0.06];
      return [x, floor(x, z) + 0.007 + 0.012 * Math.abs(side) + 0.01 * Math.sin(up * 3), z];
    });
    const [x, z] = [0.17, 0.14];
    tube(shape, [[x - 0.03, floor(x, z) + 0.006, z + 0.05], [x + 0.02, floor(x, z) + 0.008, z - 0.03]], { sides: 5, radius: (t) => lerp(0.0028, 0.0006, t), color: () => linear("#d5d8dc") });
    return shape.build();
  }
  rigging(shape, lifted, steps >= STEPS_READY);
  return shape.build();
}

const STEPS_READY = 5;

/** The boat alone, as it lies on the water. */
export function floatingBoat(seed: number): Shape {
  const shape = new ShapeBuilder();
  hull(shape, seed, (at) => at);
  mast(shape, (at) => at);
  rigging(shape, (at) => at, true);
  return shape.build();
}

/** What stays on land when the boat has gone. */
export function emptyYard(seed: number, floor: Floor): Shape {
  const shape = new ShapeBuilder();
  props(shape, floor);
  crumbs(shape, createRandom(seed), floor, 5);
  bucket(shape, [-0.16, floor(-0.16, 0.135), 0.135]);
  return shape.build();
}

/** Half a walnut shell with its wrinkles outside, a pale rim, and a plank to sit on. */
function hull(shape: ShapeBuilder, seed: number, put: Place, seat = true): void {
  const [rows, columns] = [26, 97];
  /** The furrows of the nut, which run from end to end and wander. */
  const furrow = (c: number, t: number, s: number) => {
    const wander = noise(seed, c * 3 + 9, t * 3, s * 3 + 9) * 5;
    return (0.5 + 0.5 * Math.sin(s * t * 15 + wander)) * 0.65 + noise(seed + 1, c * 9 + 9, t * 9, s * 9 + 9) * 0.35;
  };
  const at = (t: number, angle: number, thick: number): Vec3 => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const out = Math.sin((t * Math.PI) / 2) ** 0.85;
    // Drawn out to a small point at both ends, where the two halves met.
    const point = 1 + 0.13 * Math.abs(c) ** 14 * t;
    const wrinkle = thick === 0 ? 0.0085 * (furrow(c, t, s) - 0.5) * Math.min(t * 3, 1) * (1 - t ** 8) : 0;
    const sheer = 0.014 * c * c * t;
    return [c * (LONG - thick) * out * point + c * wrinkle, thick + (DEEP - thick) * (1 - Math.cos((t * Math.PI) / 2)) ** 1.15 + sheer, s * (WIDE - thick) * out + s * wrinkle];
  };
  const turn = (column: number) => (column / (columns - 1)) * Math.PI * 2;
  skin(shape, rows, columns, (row, column) => put(at(row / (rows - 1), -turn(column), 0)), (row, column) => {
    const [t, angle] = [row / (rows - 1), -turn(column)];
    return mix(NUT_DARK, NUT, ease(0.12, 0.6, furrow(Math.cos(angle), t, Math.sin(angle))) * 0.85 + 0.15 * t);
  });
  const thick = 0.009;
  skin(shape, 2, columns, (row, column) => put(at(1, -turn(column), row * thick)), () => RIM);
  skin(shape, 10, columns, (row, column) => put(at(1 - row / 9, -turn(column), thick)), (row, column) => mix(INSIDE, NUT_DARK, 0.1 + (row / 9) * 0.55 + 0.12 * Math.sin(turn(column) * 6)));
  if (!seat) return;
  // A plank to sit on.
  const [y, x] = [DEEP * 0.66, -0.065];
  skin(shape, 5, 2, (row, column) => {
    const corner = [[-0.02, 0], [-0.02, 0.008], [0.02, 0.008], [0.02, 0], [-0.02, 0]][row]!;
    return put([x + corner[0]!, y + corner[1]!, (column === 0 ? -1 : 1) * WIDE * 0.76]);
  }, () => CUT);
}

function twig(shape: ShapeBuilder, path: readonly Vec3[], thick: number): void {
  tube(shape, path, { sides: 7, radius: (t, i) => thick * lerp(1, 0.72, t) * (i % 2 ? 1.08 : 1), color: (_, i) => mix(TWIG, BARK, 0.3 + 0.3 * Math.sin(i * 2.4)) });
  // Cut clean at both ends.
  for (const [end, next] of [[path[0]!, path[1]!], [path.at(-1)!, path.at(-2)!]] as const) {
    const out: Vec3 = [end[0] - next[0], end[1] - next[1], end[2] - next[2]];
    lathe(shape, end, [[thick * 0.74, 0], [0, thick * 0.12]], { sides: 7, up: out, color: () => CUT });
  }
}

/** Two twigs that lie across, for the shell to stand on. */
function props(shape: ShapeBuilder, floor: Floor): void {
  for (const x of [-0.06, 0.062]) {
    const middle = floor(0, 0) + RESTS - 0.004;
    twig(shape, [-0.1, -0.035, 0.035, 0.1].map((z): Vec3 => [x + z * 0.12, Math.max(middle, floor(x, z) + 0.008), z]), 0.0095);
  }
}

/** Crumbs of nut and bark around the work. */
function crumbs(shape: ShapeBuilder, random: () => number, floor: Floor, many: number): void {
  for (let i = 0; i < many; i++) {
    const angle = 0.3 + random() * 2.5;
    const far = between(random, 0.125, 0.19);
    const [x, z] = [Math.cos(angle) * far * 1.15, Math.sin(angle) * far];
    const size = between(random, 0.006, 0.012);
    lathe(shape, [x, floor(x, z) - size * 0.2, z], [[size, 0], [size * 0.9, size * 0.5], [0, size * 0.9]], { sides: 5, shape: (a) => 1 + 0.3 * Math.sin(a * 2 + i), color: () => (i % 3 === 0 ? CUT : i % 3 === 1 ? NUT : NUT_DARK) });
  }
}

/** The cap of an acorn, with a little glue in it. */
function bucket(shape: ShapeBuilder, at: Vec3): void {
  const size = 0.032;
  lathe(shape, at, [[size * 0.35, -0.002], [size * 0.8, size * 0.25], [size, size * 0.7], [size * 0.96, size * 0.86], [size * 0.84, size * 0.84], [size * 0.8, size * 0.62], [0, size * 0.6]], {
    sides: 16,
    shape: (angle, t) => (t < 0.6 ? 1 + 0.05 * Math.sin(angle * 8 + t * 22) : 1),
    color: (t, angle) => (t > 0.8 ? linear("#f1dfa6") : mix(BARK, TWIG, 0.5 + 0.5 * Math.sin(angle * 8 + t * 22))),
  });
  tube(shape, bend([at[0] + size * 0.3, at[1] + size * 0.62, at[2]], 4, 0.06, () => 0.7, () => 1), { sides: 5, radius: () => 0.0028, color: () => CUT });
}

function mast(shape: ShapeBuilder, put: Place): void {
  twig(shape, [0, 0.25, 0.5, 0.75, 1].map((t) => put([MAST + 0.005 * Math.sin(t * 6), lerp(0.008, TOP, t), 0.004 * Math.sin(t * 9)])), 0.0072);
  // Moss holds it in its place.
  for (let i = 0; i < 6; i++) lathe(shape, put([MAST + Math.cos(i * 1.05) * 0.015, 0.012, Math.sin(i * 1.05) * 0.015]), [[0.011, 0], [0.012, 0.007], [0.005, 0.014], [0, 0.015]], { sides: 7, color: (t) => mix(linear("#55692c"), linear("#94a84c"), t) });
  // Threads from its top to the ends of the boat.
  for (const x of [LONG * 1.02, -LONG * 1.02]) tube(shape, [put([MAST, TOP * 0.93, 0]), put([x, DEEP + 0.012, 0])], { sides: 4, radius: () => 0.0016, color: () => THREAD });
}

/** A leaf as a sheet: `up` from its stalk to its tip, and `side` from -1 to 1. */
function leaf(shape: ShapeBuilder, at: (up: number, side: number) => Vec3): void {
  const [rows, columns] = [15, 11];
  const wide = (t: number) => Math.sin(Math.PI * Math.min(t ** 0.72 * 0.97 + 0.02, 1)) ** 0.85;
  skin(shape, rows, columns, (row, column) => {
    const t = row / (rows - 1);
    return at(t, ((column / (columns - 1)) * 2 - 1) * wide(t));
  }, (row, column) => {
    const [t, side] = [row / (rows - 1), (column / (columns - 1)) * 2 - 1];
    const rib = Math.abs(side) < 0.12 ? 1 : Math.max(Math.cos((t * 7 - Math.abs(side) * 1.6) * Math.PI * 2), 0) ** 6 * 0.45;
    return mix(mix(LEAF, LEAF_LIGHT, 0.25 + 0.5 * t + 0.2 * Math.abs(side)), VEIN, rib);
  });
}

/** The sail on its mast, and at the end a red flag and a lamp. */
function rigging(shape: ShapeBuilder, put: Place, ready: boolean): void {
  // It bellies out before the mast, which holds it at the bottom and at the top.
  leaf(shape, (up, side) => {
    const belly = 0.052 * Math.sin(Math.PI * Math.min(up * 0.94 + 0.05, 1));
    return put([MAST + belly - 0.03 * side * side + 0.004, lerp(0.1, 0.292, up), side * 0.088]);
  });
  if (!ready) return;
  const top = put([MAST, TOP - 0.002, 0]);
  blade(shape, [top, [top[0] - 0.028, top[1] - 0.001, top[2] + 0.004], [top[0] - 0.06, top[1] - 0.009, top[2] - 0.003]], { width: (t) => 0.014 * (1 - t), side: [0, 1, 0], color: () => FELT });
  // A lamp hangs from a bent twig at the stern: the husk of a lantern flower, lit from inside.
  const arm = [[-LONG * 0.86, DEEP * 0.7, 0], [-LONG * 1.0, DEEP + 0.05, 0], [-LONG * 1.12, DEEP + 0.078, 0], [-LONG * 1.27, DEEP + 0.077, 0]].map((at) => put(at as unknown as Vec3));
  tube(shape, arm, { sides: 6, radius: (t) => lerp(0.0055, 0.003, t), color: (t) => mix(BARK, TWIG, t) });
  const [x, y, z] = arm.at(-1)!;
  tube(shape, [[x, y, z], [x, y - 0.014, z]], { sides: 4, radius: () => 0.0014, color: () => THREAD });
  lathe(shape, [x, y - 0.062, z], [[0, 0], [0.008, 0.005], [0.019, 0.02], [0.021, 0.03], [0.015, 0.042], [0.005, 0.049], [0, 0.05]], {
    sides: 18,
    shape: (angle) => 1 + 0.07 * Math.cos(angle * 6),
    color: (t, angle) => mix(LAMP, LAMP_HOT, Math.sin(Math.PI * t) * (0.55 - 0.3 * Math.cos(angle * 6))),
    glow: () => 0.75,
  });
}
