import type { ItemKind } from "../items";
import { createRandom } from "../random";
import { along, bend, between, clamp, ease, lathe, lerp, skin, tube, unit } from "./kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** Only beside these is it a clam of the reef. Everywhere else under water it is a mussel. */
const REEF: ReadonlySet<ItemKind> = new Set(["anemone", "brain-coral", "coral", "sea-fan"]);
export const inReef = (on: ItemKind | undefined): boolean => on !== undefined && REEF.has(on);

/**
 * A shell with two halves that stands on its hinge in the sand, as they do.
 * `open` goes from 0, when there is only a chink, to 1. A clam then spreads its
 * bright lips over the edges, and a mussel only shows a frilled one. It leans
 * towards z, so that whoever looks from there sees into it.
 */
export function clam(seed: number, on: ItemKind | undefined, open: number): Shape {
  const shape = new ShapeBuilder();
  if (inReef(on)) giant(shape, seed, open);
  else mussel(shape, seed, open);
  return shape.build();
}

/** Turns everything about the line it stands on, towards whoever looks. */
const leaning = (angle: number, down: number) => ([x, y, z]: Vec3): Vec3 => [x, y * Math.cos(angle) - z * Math.sin(angle) - down, z * Math.cos(angle) + y * Math.sin(angle)];

/** The deep colour of a clam's lips, the bright one of their spots and hem, and what clouds them. */
const LIPS = [["#142f8c", "#3fc8ee", "#4c4a2c"], ["#0d5a66", "#79eccb", "#5b5326"], ["#43257f", "#56b2f0", "#54402f"]] as const;
/** How often the edge swings to and fro on its way from one end to the other. */
const FOLDS = 7.6;
/** Rows of scales on the outside, and where the points of each are: it rises slowly, and ends in a lip with a step behind it. */
const SCALES = 5;
const LEDGE = [0, 0.5, 0.86, 1] as const;

function giant(shape: ShapeBuilder, seed: number, open: number): void {
  const random = createRandom(seed);
  const [deep, bright, cloud] = LIPS[Math.floor(random() * LIPS.length)]!.map(linear) as [Vec3, Vec3, Vec3];
  const [chalk, cream, stain, inside] = ["#d8cbb4", "#f6efe0", "#8c7a5c", "#fbf6ec"].map(linear) as [Vec3, Vec3, Vec3, Vec3];
  const size = between(random, 0.092, 0.108);
  const shift = between(random, -0.35, 0.35);
  const lean = lerp(0.055, 0.34, open);
  const tip = leaning(0.34, size * 0.14);
  /** Folds with round backs and narrow valleys. */
  const fold = (side: number) => Math.sin(side * FOLDS + shift);

  /** A place on one half: `t` from the hinge to the edge, `side` from -1 to 1 along it, and how far a scale lifts it. */
  const place = (half: 1 | -1, t: number, side: number, lifts = 0): Vec3 => {
    const angle = side * 1.28;
    const back = Math.max(half * fold(side), 0);
    const calm = 1 - side ** 6;
    const up = Math.cos(angle) ** 0.85 * size * t * (1 + 0.09 * fold(side) * calm * t);
    // The edges of the two halves swing together, so that they fit when they are closed.
    const swing = size * 0.19 * fold(side) * calm * t ** 1.6;
    const out = size * 0.33 * Math.sin(Math.PI * Math.min(t * 0.84 + 0.13, 1)) * Math.cos(angle * 0.92);
    const fine = size * 0.008 * Math.cos(side * FOLDS * 5 + shift * 5) * t;
    const lift = size * 0.135 * lifts * back ** 0.7 * t * calm;
    const [y, z] = [up + lift * 0.35, half * (out + fine + lift) + swing];
    // It turns about its hinge.
    return [Math.sin(angle) * size * 1.12 * t ** 0.72, y * Math.cos(lean) - half * z * Math.sin(lean), z * Math.cos(lean) + half * y * Math.sin(lean)];
  };

  const columns = 65;
  const sideAt = (column: number, count = columns) => (column / (count - 1)) * 2 - 1;
  const rows = SCALES * LEDGE.length + 4;
  for (const half of [1, -1] as const) {
    skin(shape, rows, columns, (row, column) => {
      const side = sideAt(column);
      if (row === 0) return tip(place(half, 0.02, side));
      const over = row - 1 - SCALES * LEDGE.length;
      if (over >= 0) {
        // The edge is as thick as porcelain, and goes a little way down inside.
        const [x, y, z] = place(half, 1, side);
        const within = [0.012, 0.04, 0.06][over]! * size * (1 - side ** 8);
        return tip([x * (1 - 0.01 * over), y + [0.006, -0.004, -0.09][over]! * size * (1 - side ** 8), z - half * within]);
      }
      const [scale, p] = [Math.floor((row - 1) / LEDGE.length), LEDGE[(row - 1) % LEDGE.length]!];
      // The older ones, near the hinge, are closer together.
      const from = ((scale + p * 0.97) / SCALES) ** 0.8;
      return tip(place(half, lerp(0.05, 0.99, from), side, p ** 2 * (scale === SCALES - 1 ? 0.35 : 1)));
    }, (row, column, at) => {
      const side = sideAt(column);
      if (row > SCALES * LEDGE.length) return inside;
      const p = row === 0 ? 0 : LEDGE[(row - 1) % LEDGE.length]!;
      const back = Math.max(half * fold(side), 0);
      const age = row / rows;
      const rough = noise(seed % 97, at[0] * 90, at[1] * 90, at[2] * 90);
      const plain = mix(chalk, cream, 0.25 + 0.5 * p + 0.25 * back);
      // Shade lies under every scale and in the valleys, and what is old has gone brown.
      const shaded = mix(plain, stain, (p === 0 ? 0.55 * back : 0) + 0.38 * (1 - back) * (0.6 + 0.4 * rough));
      return mix(shaded, linear("#6f6a48"), ease(0.55, 0.05, age) * (0.35 + 0.5 * rough));
    });
  }

  /** The lips: one soft sheet from edge to edge, which swells over both and sinks to the slit in the middle. */
  const [across, long] = [19, 91];
  const spread = ease(0, 1, open);
  /** Only when it is nearly open do they come over the edge. Before, they stay well inside. */
  const out = ease(0.55, 1, open);
  const reach = 0.95;
  const lipAt = (v: number, side: number): Vec3 => {
    const half = v < 0 ? 1 : -1;
    const far = Math.abs(v);
    const [front, behind] = [place(1, 1, side), place(-1, 1, side)];
    const inner = clamp(far / 0.72);
    const over = clamp((far - 0.72) / 0.28);
    const share = 0.5 - half * lerp(0.4, 0.47, out) * inner;
    const ends = 1 - Math.abs(side / reach) ** 5;
    // It lies in small waves of its own along the hem.
    const frill = Math.sin(side * 27 + half * 1.3 + 2 * Math.sin(side * 5)) * size * 0.032 * spread * ends * ease(0.35, 1, far);
    const swell = size * ((0.075 * Math.sin(Math.PI * clamp(far * 1.05 - 0.1)) + 0.035 * out * ease(0.45, 0.75, far)) * spread - 0.035 * (1 - out));
    const sink = size * lerp(0.05, 0.2, spread) * (1 - inner ** 1.6) * ends;
    const hangs = size * 0.13 * over * out * ends;
    return [
      lerp(front[0], behind[0], share) * (1 + 0.03 * over * out),
      lerp(front[1], behind[1], share) + swell * ends - sink - hangs * over + frill,
      lerp(front[2], behind[2], share) + half * (hangs * 0.95 + frill * 0.5 * over),
    ];
  };
  skin(shape, across, long, (row, column) => tip(lipAt((row / (across - 1)) * 2 - 1, sideAt(column, long) * reach)), (row, column) => {
    const [v, side] = [(row / (across - 1)) * 2 - 1, sideAt(column, long) * reach];
    const far = Math.abs(v);
    const own = noise(seed % 89, side * 9, v * 3.2, 0);
    const clouds = ease(0.45, 0.75, noise(seed % 83, side * 6 + 20, v * 2, 0)) * 0.75;
    // Spots stand in rows along the hem, and grow finer towards the middle.
    const lane = Math.floor(far * 7);
    const spot = ease(0.25, 0.85, Math.cos(side * (62 + lane * 6) + lane * 2.1 + own * 3)) * ease(0.15, 0.5, far) * ease(1, 0.85, far);
    let hue = mix(mix(deep, cloud, clouds), bright, Math.min(0.12 + 0.35 * own * far + 0.75 * spot, 1));
    hue = mix(hue, linear("#0b1230"), ease(0.8, 0.86, far) * ease(0.96, 0.9, far) * 0.55);
    hue = mix(hue, bright, ease(0.91, 0.95, far) * ease(1, 0.96, far) * 0.9);
    hue = mix(hue, deep, ease(0.96, 1, far) * 0.7);
    // The slit it drinks through.
    const slit = ease(0.17, 0.02, far) * ease(0.62, 0.45, Math.abs(side - 0.22));
    return mix(hue, linear("#070a14"), Math.max(slit * 0.95, ease(0.4, 0, far) * 0.4));
  }, (row) => 0.16 * Math.abs((row / (across - 1)) * 2 - 1) * spread);

  // Beside the slit stands a small chimney, where the water leaves it.
  const chimney = lipAt(0, -0.42);
  const high = size * lerp(0.03, 0.17, spread);
  lathe(shape, tip([chimney[0], chimney[1] - size * 0.02, chimney[2]]), [[0.085, 0], [0.066, 0.45], [0.058, 0.8], [0.064, 1], [0.045, 0.99], [0.036, 0.6]].map(([radius, up]) => [radius! * size, up! * high] as const), {
    sides: 14,
    up: [-0.2, 1, 0.45],
    color: (t) => (t > 0.85 ? linear("#070a14") : mix(mix(deep, cloud, 0.3), bright, ease(0.3, 0.7, t) * 0.8)),
  });
}

/** A mussel that stands with its narrow end in the ground, held there by its threads. */
function mussel(shape: ShapeBuilder, seed: number, open: number): void {
  const random = createRandom(seed);
  const [night, blue, brown, worn, pearl] = ["#1c2338", "#4d5f8c", "#4a3826", "#a7a3b8", "#cdd2e4"].map(linear) as [Vec3, Vec3, Vec3, Vec3, Vec3];
  const [frill, flesh] = [linear("#d98d4c"), linear("#f0cfa4")];
  const size = between(random, 0.125, 0.145);
  const lean = lerp(0.03, 0.115, open);
  const [roll, down] = [between(random, 0.2, 0.42) * (random() < 0.5 ? -1 : 1), size * 0.2];
  const bow = leaning(0.42, down);
  const tip = ([x, y, z]: Vec3): Vec3 => bow([x * Math.cos(roll) + y * Math.sin(roll), y * Math.cos(roll) - x * Math.sin(roll), z]);

  /** Its outline, round from the narrow end and back to it, with one side straighter than the other. */
  const outline = (around: number): [x: number, y: number] => {
    const angle = around * Math.PI;
    const y = 0.5 + 0.5 * Math.cos(angle);
    const wide = Math.sin(angle) * lerp(0.16, 0.36, y ** 0.7) * (around < 0 ? 0.82 : 1.12);
    return [wide * size, y * size];
  };
  // It grew by adding to its edge, so that every line on it is a smaller copy of the edge.
  const place = (half: 1 | -1, t: number, around: number): Vec3 => {
    const [x, y] = outline(around);
    const deep = Math.cos(around * Math.PI * 0.5) ** 0.55 * Math.sin(Math.PI * Math.min(0.2 + 0.8 * t ** 1.25, 1)) ** 0.62;
    const line = 0.012 * Math.sin(t * 58) * ease(0.2, 0.5, t) + 0.02 * ease(0.6, 1, Math.sin(t * 17 + 1));
    const z = half * size * 0.17 * deep * (t < 0.999 ? 1 + line : 0) * ease(0, 0.12, t);
    return [x * t, y * t * Math.cos(lean) - half * z * Math.sin(lean), z * Math.cos(lean) + half * y * t * Math.sin(lean)];
  };
  const [rows, columns] = [30, 45];
  const aroundAt = (column: number, count: number) => (column / (count - 1)) * 2 - 1;
  for (const half of [1, -1] as const) {
    skin(shape, rows + 2, columns, (row, column) => {
      const around = aroundAt(column, columns);
      const [x, y, z] = place(half, Math.min(0.02 + 0.98 * (row / (rows - 1)), 1), around);
      // The edge is thin, and shines like a pearl inside.
      const within = Math.max(row - rows + 1, 0);
      return tip([x * (1 - 0.035 * within), y - size * 0.03 * within, z + half * size * [0, -0.004, 0.02][within]!]);
    }, (row, column, at) => {
      if (row >= rows) return pearl;
      const [t, around] = [row / (rows - 1), aroundAt(column, columns)];
      const rough = noise(seed % 71, at[0] * 70, at[1] * 70, at[2] * 70);
      const rays = 0.5 + 0.5 * Math.sin(around * 38 + noise(seed % 61, around * 8, 1, 0) * 5);
      const lines = ease(0.4, 1, Math.sin(t * 58 - 0.8)) * 0.4;
      const skinned = mix(mix(night, blue, 0.25 + 0.45 * rays * (1 - t) + 0.3 * lines), brown, ease(0.72, 1, t) * (0.1 + 0.5 * rough));
      // The oldest part has lost its dark skin.
      return mix(skinned, worn, ease(0.34, 0.12, t + (rough - 0.5) * 0.25) * 0.8);
    });
  }

  // Between the halves: a frilled lip along each edge, and the dark between them.
  const [across, long] = [11, 73];
  const reach = 0.7;
  skin(shape, across, long, (row, column) => {
    const [v, around] = [(row / (across - 1)) * 2 - 1, aroundAt(column, long) * reach];
    const [front, behind] = [place(1, 1, around), place(-1, 1, around)];
    const far = Math.abs(v);
    const ends = 1 - Math.abs(around / reach) ** 4;
    const share = 0.5 - v * -0.44;
    const teeth = far > 0.55 && far < 0.95 ? (0.5 + 0.5 * Math.sin(around * 62)) * 0.03 * open : 0;
    const sink = 1 - (0.05 + 0.2 * (1 - far ** 1.5)) * ends - 0.02 + teeth;
    return tip([lerp(front[0], behind[0], share) * sink, lerp(front[1], behind[1], share) * sink, lerp(front[2], behind[2], share)]);
  }, (row, column) => {
    const far = Math.abs((row / (across - 1)) * 2 - 1);
    const spots = 0.5 + 0.5 * Math.sin(aroundAt(column, long) * reach * 62);
    return mix(mix(linear("#2a1712"), frill, ease(0.2, 0.6, far)), flesh, ease(0.5, 0.75, far) * (0.35 + 0.65 * spots));
  });

  // The threads that hold it, and a few barnacles that settled on it.
  for (let i = 0; i < 7; i++) {
    const heading = (i / 7) * Math.PI * 2 + between(random, -0.3, 0.3);
    tube(shape, bend([0, size * 0.05, 0], 5, size * between(random, 0.3, 0.5), () => heading, (t) => 0.25 - 1.1 * t), { sides: 4, radius: (t) => lerp(0.0011, 0.0006, t), color: () => linear("#8a6a34") });
  }
  for (let i = 0; i < 4; i++) {
    const [t, around] = [between(random, 0.35, 0.75), between(random, -0.45, 0.45)];
    const at = place(1, t, around);
    const out = unit([at[0] * 1.5, 0.004, size * 0.35]);
    const wide = size * between(random, 0.024, 0.042);
    const [foot, top] = [tip(along(at, out, -wide * 0.25)), tip(along(at, out, wide))];
    lathe(shape, foot, [[1, 0], [0.82, 0.45], [0.55, 0.85], [0.44, 0.88], [0.3, 0.55]].map(([radius, up]) => [radius! * wide, up! * wide] as const), {
      sides: 12,
      up: [top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]],
      shape: (angle) => 1 + 0.12 * Math.cos(angle * 6),
      color: (part, angle) => (part > 0.9 ? linear("#857a69") : mix(linear("#b9ad98"), linear("#efe8d9"), 0.5 + 0.5 * Math.cos(angle * 6))),
    });
  }
}
