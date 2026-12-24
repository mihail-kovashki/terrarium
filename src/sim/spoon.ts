import { softly } from "./brushes";
import { dug, OWN_GROUND, surfaceAt, wiped, withOnTop, type Bed } from "./layers";
import { easeSoil, shapeSoil, soilPoint, type Soil } from "./soil";
import { CELL, fromCore } from "./vessel";

/** What lies on a spoon. */
export interface Spoonful {
  material: string;
  /** How much it is, as the heights it would raise on the soil's grid, added up. */
  amount: number;
}

interface Spot {
  x: number;
  z: number;
  /** How far the spoon reaches. */
  reach: number;
}

/** How deep a spoon goes in, for its size. */
const DEEP = 0.45;

const away = ({ x, z, reach }: Spot, px: number, pz: number) => Math.hypot(px - x, pz - z) / reach;

/** How much more ground there is in one bed than in the other. */
const between = (less: Soil, more: Soil) => more.heights.reduce((sum, height, at) => sum + height - less.heights[at]!, 0);

/** A full spoon of something from outside the jar. */
export function spoonOf(material: string, reach: number): Spoonful {
  // What is under a brush that is soft towards its edge, counted in points of the grid.
  return { material, amount: (reach * DEEP * Math.PI * reach * reach) / 3 / (CELL * CELL) };
}

/** Takes ground out of the bed. `full` is how full the spoon is, from 0 to 1. */
export function scoop(bed: Bed, spot: Spot, full: number): { bed: Bed; load: Spoonful } {
  const { soil, layers } = bed;
  const deep = spot.reach * DEEP * full;
  const after = shapeSoil(soil, (x, z, height) => {
    const far = away(spot, x, z);
    return far >= 1 ? height : easeSoil(height, -deep * softly(far));
  });
  let nearest = 0;
  let least = Infinity;
  for (let at = 0; at < soil.heights.length; at++) {
    const { x, z } = soilPoint(soil.vessel, at);
    const far = away(spot, x, z);
    if (far < least) [nearest, least] = [at, far];
  }
  return {
    bed: { ...bed, furrows: wiped(bed, spot), soil: after, layers: dug(layers, soil, after) },
    // It comes up mixed, and looks like what lay on top.
    load: { material: surfaceAt(layers, nearest) ?? OWN_GROUND, amount: Math.max(between(after, soil), 0) },
  };
}

/** Tips what is on the spoon out over the bed. Where it is nearly full, the rest is lost. */
export function tip(bed: Bed, { material, amount }: Spoonful, spot: Spot): Bed {
  const { soil, layers } = bed;
  const { vessel } = soil;
  const parts = soil.heights.map((_, at) => {
    const { x, z } = soilPoint(vessel, at);
    const far = away(spot, x, z);
    return far >= 1 || fromCore(vessel, x, z) > vessel.innerRadius ? 0 : softly(far);
  });
  const under = parts.reduce((sum, part) => sum + part, 0);
  if (under === 0 || amount <= 0) return bed;
  let after = soil;
  // Near the top less of it stays, so what is missing is laid on again.
  for (let round = 0; round < 3; round++) {
    const missing = amount - between(soil, after);
    if (missing < amount * 0.02) break;
    let at = 0;
    after = shapeSoil(after, (_x, _z, height) => easeSoil(height, (missing / under) * parts[at++]!));
  }
  const uncovered = dug(layers, soil, after);
  return {
    ...bed,
    furrows: wiped(bed, spot),
    soil: after,
    // A jar without layers is its own ground all the way down.
    layers:
      material === OWN_GROUND && layers.length === 0
        ? layers
        : withOnTop({ soil, layers: uncovered }, material, (at) => after.heights[at]! - soil.heights[at]!),
  };
}
