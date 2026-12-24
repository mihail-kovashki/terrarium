import type { Find } from "../finds";
import type { ItemKind } from "../items";
import { createRandom } from "../random";
import { SPECIES } from "../species";
import { youngCaps } from "./caps";
import { chrysalis } from "./chrysalis";
import { FLOWER_BUDS } from "./flowerBuds";
import { bend, between, blade, ease, GOLDEN, lathe, lerp, tube } from "./kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "./shape";

const [STALK, LEAF, FRESH] = [linear("#7f9a55"), linear("#6a8a4a"), linear("#a9c077")];
/** The palest green, so that a rolled frond stands out from the moss. */
const YOUNG = linear("#c9dc8c");
const PLAIN = linear("#e9c9d3");
/** These come up rolled. Everything else comes up as a folded pair of leaves. */
const ROLLED: ReadonlySet<ItemKind> = new Set(["fern", "bronze-fern", "tree-fern"]);
/** A young one of these is a single knob that has settled there, with its arms still drawn in. */
const KNOBS: ReadonlySet<ItemKind> = new Set(["anemone", "brain-coral", "coral", "sea-fan"]);

/** How the young one of a plant shows before it opens. */
export type Form = "rolled" | "knob" | "caps" | "folded";
export const formOf = (kind: ItemKind | null): Form =>
  kind === null ? "folded" : ROLLED.has(kind) ? "rolled" : KNOBS.has(kind) ? "knob" : SPECIES.get(kind)?.group === "fungi" ? "caps" : "folded";

/**
 * What shows of something before it comes: caps that lift the moss, a closed
 * bud, a frond still rolled up. `part` goes from 0, when it can first be seen,
 * to 1, just before it opens. A cactus flower has its own bud, in `found.ts`.
 */
export function budShape({ what, plant, seed }: Find, part: number): Shape {
  if (what === "chrysalis") return chrysalis(seed, part);
  const shape = new ShapeBuilder();
  const random = createRandom(seed);
  const form = formOf(plant);
  if (what === "mushrooms" || form === "caps") youngCaps(shape, random, plant === "toadstool", part);
  else if (what === "flower") {
    const own = plant === null ? undefined : FLOWER_BUDS[plant];
    const petals = petalsOf(plant, seed);
    if (own) own(shape, { random, petals, part, young: (growth) => SPECIES.get(plant!)!.grow(seed, growth, 0) });
    else bud(shape, random, petals, part);
  }
  else if (form === "rolled") rolled(shape, random, part);
  else if (form === "knob") knob(shape, random, part);
  else folded(shape, random, part);
  return shape.build();
}

/**
 * What shows of the petals where a bud is about to part: the colour that this
 * very flower will have, which is all in its upper part that is not green.
 */
function petalsOf(plant: ItemKind | null, seed: number): Vec3 {
  const species = plant === null ? undefined : SPECIES.get(plant);
  if (!species) return PLAIN;
  const { positions, colors } = species.grow(seed, 0.95, 0);
  let top = 0;
  for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i]!);
  const petals: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < positions.length; i += 3) {
    const [r, g, b] = [colors[i]!, colors[i + 1]!, colors[i + 2]!];
    if (positions[i + 1]! < top * 0.6 || (g > r && g > b)) continue;
    for (const [k, value] of [r, g, b].entries()) petals[k]!.push(value);
  }
  // The middle value, because a few bright stamens would tint all of it.
  const middle = (values: number[]) => values.sort((one, other) => one - other)[Math.floor(values.length / 2)]!;
  return petals[0].length === 0 ? PLAIN : [middle(petals[0]), middle(petals[1]), middle(petals[2])];
}

/** One plump bud on a stalk, with the colour of its flower showing at the tip. */
function bud(shape: ShapeBuilder, random: () => number, petals: Vec3, part: number): void {
  const heading = random() * Math.PI * 2;
  const tall = lerp(0.075, 0.12, part);
  const path = bend([0, -0.01, 0], 8, tall, () => heading, (t) => 1.45 - 0.3 * t);
  tube(shape, path, { sides: 6, radius: (t) => lerp(0.0055, 0.004, t), color: (t) => mix(LEAF, STALK, t) });
  const [last, top] = [path.at(-2)!, path.at(-1)!];
  const up: Vec3 = [top[0] - last[0], top[1] - last[1], top[2] - last[2]];
  const size = lerp(0.017, 0.024, part);
  lathe(shape, top, Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    // Fullest below the middle, and drawn out to a tip.
    return [Math.max(size * Math.sin(Math.PI * t ** 0.75) ** 0.8 * (1 - 0.25 * t), i === 0 ? 0.004 : 0), size * 2.85 * t - 0.003] as const;
  }), {
    sides: 18,
    up,
    shape: (angle, t) => 1 + 0.07 * Math.sin(angle * 5 + t * 4),
    color: (t) => mix(STALK, petals, ease(lerp(0.5, 0.12, part), lerp(0.95, 0.5, part), t)),
  });
  for (let i = 0; i < 4; i++) {
    const side = heading + 1.1 + i * GOLDEN;
    const long = between(random, 0.055, 0.08);
    shape.leaf([0, 0, 0], () => blade(shape, bend([0, 0, 0], 6, long, () => side, (t) => 1.05 - 0.75 * t), { width: (t) => 0.011 * Math.sin(Math.PI * Math.min(t * 0.88 + 0.1, 1)), fold: 0.3, color: (t) => mix(LEAF, FRESH, t * 0.7) }));
  }
}

/** Two or three fronds, each still rolled up like the end of a fiddle. */
function rolled(shape: ShapeBuilder, random: () => number, part: number): void {
  const turn = random() * Math.PI * 2;
  for (const [i, size] of [1, 0.72, 0.5].entries()) {
    const heading = turn + i * 2.1;
    const tall = size * lerp(0.09, 0.15, part);
    const ring = size * lerp(0.036, 0.032, part);
    const foot: Vec3 = [Math.cos(heading) * 0.014, -0.008, Math.sin(heading) * 0.014];
    const stem = bend(foot, 7, tall, () => heading, (t) => 1.3 + 0.27 * t);
    const [x, y, z] = stem.at(-1)!;
    const steps = 30;
    // It goes on from the stem, and winds inwards.
    const roll = Array.from({ length: steps }, (_, k): Vec3 => {
      const t = (k + 1) / steps;
      const [angle, far] = [Math.PI - t * Math.PI * 3.6, ring * (1 - 0.8 * t)];
      const across = ring * 1 + Math.cos(angle) * far;
      return [x + Math.cos(heading) * across, y + Math.sin(angle) * far, z + Math.sin(heading) * across];
    });
    tube(shape, [...stem, ...roll], {
      sides: 7,
      radius: (t) => size * lerp(0.0095, 0.0068, t),
      color: (t, k) => mix(mix(linear("#6f5a36"), STALK, ease(0, 0.35, t)), YOUNG, ease(0.3, 0.8, t) * (0.7 + 0.3 * Math.sin(k * 1.9))),
    });
  }
}

/** A round, soft knob, drawn in at the top like a purse, with the tips of its arms just showing. */
function knob(shape: ShapeBuilder, random: () => number, part: number): void {
  const [low, high] = ([["#a8604f", "#eeb9a4"], ["#8c5a6b", "#e6b6cd"], ["#a37a55", "#f0d6ac"]] as const)[Math.floor(random() * 3)]!.map(linear) as [Vec3, Vec3];
  const size = lerp(0.032, 0.044, part);
  const mouth = lerp(0.16, 0.34, part);
  lathe(shape, [0, -0.004, 0], [[size * 1.12, 0], [size, size * 0.22], [size * 1.04, size * 0.65], [size * 0.9, size * 1.1], [size * 0.62, size * 1.34], [size * mouth, size * 1.38], [size * mouth * 0.8, size * 1.24], [0, size * 1.15]], {
    sides: 32,
    shape: (angle, t) => 1 + 0.045 * Math.cos(angle * 8) * Math.min(t * 3, 1),
    color: (t, angle) => mix(mix(low, high, ease(0, 0.75, t) * (0.72 + 0.28 * Math.cos(angle * 8))), low, ease(0.84, 1, t)),
  });
  const arms = 11;
  for (let i = 0; i < arms; i++) {
    const heading = (i / arms) * Math.PI * 2;
    const at: Vec3 = [Math.cos(heading) * size * mouth * 0.75, size * 1.22, Math.sin(heading) * size * mouth * 0.75];
    tube(shape, bend(at, 4, size * lerp(0.16, 0.5, part), () => heading, (t) => 1.5 - 0.7 * t * part), { sides: 6, radius: (t) => size * lerp(0.075, 0.045, t), color: (t) => mix(high, linear("#fff3e2"), t) });
  }
}

/** A pair of leaves that still hold each other. */
function folded(shape: ShapeBuilder, random: () => number, part: number): void {
  const turn = random() * Math.PI * 2;
  const tall = lerp(0.03, 0.05, part);
  tube(shape, bend([0, -0.01, 0], 5, tall, () => turn, () => 1.5), { sides: 6, radius: () => 0.005, color: (t) => mix(linear("#c9cf9c"), STALK, t) });
  for (const side of [0, Math.PI]) {
    const long = lerp(0.045, 0.06, part);
    const at: Vec3 = [Math.cos(turn + side) * 0.002, tall - 0.013, Math.sin(turn + side) * 0.002];
    blade(shape, bend(at, 8, long, () => turn + side, (t) => lerp(1.2, 1, part) + 0.75 * t), {
      width: (t) => 0.017 * Math.sin(Math.PI * Math.min(t * 0.86 + 0.12, 1)) ** 0.8,
      fold: 0.7,
      color: (t) => mix(LEAF, FRESH, 0.3 + 0.7 * t),
    });
  }
}
