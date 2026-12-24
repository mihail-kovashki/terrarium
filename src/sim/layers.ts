import { dabSoil, type Dab, type HeldBrush } from "./brushes";
import type { Piece } from "./scatter";
import type { Line } from "./lines";
import { wipeTrails, type Trail } from "./path";
import { wipeFurrows, type Furrow } from "./rake";
import { easeSoil, SOIL, SOIL_PRECISION, soilPoint, shapeSoil, type Soil } from "./soil";
import { CELL } from "./vessel";

/**
 * Something the player laid on the jar's own ground. Its thickness is given on
 * the soil's grid. Layers lie on top of each other in the order of their list,
 * and the top of the last one is the surface of the soil.
 */
export interface Layer {
  /** The name of what it is made of. What that looks like is not the simulation's business. */
  material: string;
  thickness: readonly number[];
}

/** The ground: how high it is, what was laid on it, and what is strewn on top. */
export interface Bed {
  soil: Soil;
  layers: readonly Layer[];
  scatter: readonly Piece[];
  /** Lines drawn through the layers at the glass, oldest first. */
  lines: readonly Line[];
  /** Where the ground was raked, oldest first. */
  furrows: readonly Furrow[];
  /** Where feet went, oldest first. */
  trails: readonly Trail[];
}

/** What was raked or trodden is gone where the ground is worked on. A brush does little near its edge. */
export const wiped = ({ furrows, trails }: Bed, { x, z, reach }: Pick<Dab, "x" | "z" | "reach">) => {
  const spot = { x, z, reach: reach * 0.8 };
  return { furrows: wipeFurrows(furrows, spot), trails: wipeTrails(trails, spot) };
};

/** A layer of this is the landscape's own ground, lying on top of what was laid below it. */
export const OWN_GROUND = "ground";

/** Drawing the ground takes longer with every layer. */
export const MOST_LAYERS = 12;
/** How deep painting goes. */
export const SKIN = 0.035;
/** How far it is from the rim of what is painted to where it is that deep. */
const SLOPE = 2.5 * CELL;
/** Thinner than this is nothing. */
const TRACE = 0.0005;

const round = (value: number) => Math.round(value * SOIL_PRECISION) / SOIL_PRECISION;

/** How `layers` are left when the ground is dug away from one height to a lower one. Where it rose they stay whole. */
export function dug(layers: readonly Layer[], before: Soil, after: Soil): readonly Layer[] {
  return without(layers, (at) => before.heights[at]! - after.heights[at]!);
}

/** Takes so much off the top everywhere, through as many layers as that takes, down to `lowest`. */
function without(layers: readonly Layer[], amount: (at: number) => number, lowest = 0): readonly Layer[] {
  if (layers.length === 0) return layers;
  const left = layers.map(({ thickness }) => [...thickness]);
  let changed = false;
  for (let at = 0; at < layers[0]!.thickness.length; at++) {
    let rest = amount(at);
    for (let i = layers.length - 1; i >= lowest && rest > 0; i--) {
      const taken = Math.min(rest, left[i]![at]!);
      if (taken <= 0) continue;
      left[i]![at] = round(left[i]![at]! - taken);
      rest -= taken;
      changed = true;
    }
  }
  if (!changed) return layers;
  return layers
    .map(({ material }, i) => ({ material, thickness: left[i]! }))
    .filter(({ thickness }) => thickness.some((value) => value > TRACE));
}

/** Lays so much of a material on top. It joins a layer of the same kind if nothing lies on that here. */
export function withOnTop({ soil, layers }: Pick<Bed, "soil" | "layers">, material: string, amount: (at: number) => number): readonly Layer[] {
  const added = soil.heights.map((_, at) => Math.max(amount(at), 0));
  if (!added.some((value) => value > 0)) return layers;
  let into = layers.findLastIndex((layer) => layer.material === material);
  const covered = layers
    .slice(into + 1)
    .some(({ thickness }) => thickness.some((value, at) => value > TRACE && added[at]! > 0));
  if (into < 0 || (covered && layers.length < MOST_LAYERS)) into = layers.length;
  // With no room for another layer, it mixes into the topmost one.
  into = Math.min(into, MOST_LAYERS - 1);
  const under = layers[into] ?? { material, thickness: added.map(() => 0) };
  const thickness = under.thickness.map((value, at) => round(value + added[at]!));
  return Object.assign([...layers], { [into]: { ...under, thickness } });
}

/** Works on the ground with a brush. What is lowered or cut away uncovers what lies below. */
export function dabBed(bed: Bed, brush: HeldBrush, dab: Dab): Bed {
  const { soil, layers } = bed;
  const after = dabSoil(soil, brush, dab);
  return { ...bed, soil: after, layers: dug(layers, soil, after), ...wiped(bed, dab) };
}

/** Pours a material on the ground around a point. */
export function pour(bed: Bed, material: string, dab: Dab): Bed {
  const { soil, layers } = bed;
  const speed = (0.08 + 0.5 * dab.strength) * dab.seconds;
  const after = shapeSoil(soil, (x, z, height) => {
    const away = Math.hypot(x - dab.x, z - dab.z) / dab.reach;
    return away >= 1 ? height : easeSoil(height, speed * (1 - away * away) ** 2);
  });
  // What slides off a steep side takes some of what was there with it.
  return {
    ...bed,
    ...wiped(bed, dab),
    soil: after,
    layers: withOnTop({ soil, layers: dug(layers, soil, after) }, material, (at) => after.heights[at]! - soil.heights[at]!),
  };
}

/**
 * Lays a material over the whole ground at once. More of it runs into the
 * hollows, so that what is laid next lies flatter.
 */
export function spread(bed: Bed, material: string, amount: number): Bed {
  const { soil, layers } = bed;
  const mean = soil.heights.reduce((sum, height) => sum + height, 0) / soil.heights.length;
  const after = shapeSoil(soil, (_x, _z, height) => easeSoil(height, amount * Math.min(Math.max(1 + (mean - height) * 4, 0.35), 2.5)));
  return {
    ...bed,
    furrows: [],
    trails: [],
    soil: after,
    layers: withOnTop({ soil, layers: dug(layers, soil, after) }, material, (at) => after.heights[at]! - soil.heights[at]!),
  };
}

/** Takes out everything that can be dug, for a new start from the bottom. */
export function digOut(bed: Bed): Bed {
  return { ...bed, soil: shapeSoil(bed.soil, () => SOIL.lowest), layers: [], lines: [], furrows: [], trails: [] };
}

/** Changes what the surface is made of around a point, and leaves its height alone. */
export function paint(bed: Bed, material: string, dab: Dab): Bed {
  const { soil, layers } = bed;
  const share = 1 - Math.exp(-(6 + 24 * dab.strength) * dab.seconds);
  const top = layers.findLastIndex((layer) => layer.material === material);
  const amount = (at: number) => {
    const { x, z } = soilPoint(soil.vessel, at);
    const away = Math.hypot(x - dab.x, z - dab.z) / dab.reach;
    if (away >= 1) return 0;
    const bare = layers.slice(top + 1).every(({ thickness }) => thickness[at]! <= TRACE);
    const there = top >= 0 && bare ? layers[top]!.thickness[at]! : 0;
    // Up from the rim in one short, even slope. On a thin fringe, every unevenness of the ground would show as a ragged edge.
    const full = SKIN * Math.min(((1 - away) * dab.reach) / SLOPE, 1);
    const missing = full - there;
    // Quick to arrive in full, so that a stroke leaves no thin places.
    return missing <= 0 ? 0 : round(Math.min(missing, full * share));
  };
  const amounts = soil.heights.map((_, at) => amount(at));
  // Only what covers it makes room, because more of the same just grows thicker.
  const uncovered = without(layers, (at) => amounts[at]!, top + 1);
  return { ...bed, ...wiped(bed, dab), layers: withOnTop({ soil, layers: uncovered }, material, (at) => amounts[at]!) };
}

/** What the surface is made of at one of the grid's points, or nothing where it is the jar's own ground. */
export function surfaceAt(layers: readonly Layer[], at: number): string | undefined {
  return layers.findLast(({ thickness }) => thickness[at]! > TRACE)?.material;
}

/** What the ground is made of on top at a place. */
export function groundAt({ soil: { vessel: { grid, half } }, layers }: Pick<Bed, "soil" | "layers">, x: number, z: number): string {
  const column = Math.min(Math.max(Math.round((x + half.x) / CELL), 0), grid.columns - 1);
  const row = Math.min(Math.max(Math.round((z + half.z) / CELL), 0), grid.rows - 1);
  return surfaceAt(layers, row * grid.columns + column) ?? OWN_GROUND;
}
