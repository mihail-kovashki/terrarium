import type { Placement } from "../items";
import { innerRadiusAt, JAR } from "../jar";
import { soilHeight, type Soil } from "../soil";
import type { Shape } from "./shape";

/** Leaves start to bend this far from the glass, and never come closer than the gap. */
const BEND = 0.14;
const GAP = 0.02;
/** Up to this height a plant follows the ground completely, and less and less above it. */
const HUGS = 0.1;
const FREE = 0.6;
const STEP = 0.03;

/**
 * Bends a plant to where it stands: its low parts follow the soil, and anything
 * that would reach through the glass leans along it instead. The plant's own
 * place never changes. The result is turned, scaled and relative to the foot of
 * the plant.
 */
export function fitPlant(
  { positions, normals }: Pick<Shape, "positions" | "normals">,
  { x, z, turn, scale }: Placement,
  soil: Soil,
): Pick<Shape, "positions" | "normals"> {
  const fitted = {
    positions: new Float32Array(positions.length),
    normals: new Float32Array(normals.length),
  };
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const foot = soilHeight(soil, x, z);

  for (let i = 0; i < positions.length; i += 3) {
    let px = x + (positions[i]! * cos + positions[i + 2]! * sin) * scale;
    let pz = z + (positions[i + 2]! * cos - positions[i]! * sin) * scale;
    const height = positions[i + 1]! * scale;

    const hug = 1 - Math.min(Math.max((height - HUGS) / (FREE - HUGS), 0), 1);
    // The soil ends at the glass, so beyond it the ground carries on level.
    const distance = Math.hypot(px, pz);
    const onSoil = distance > JAR.innerRadius ? JAR.innerRadius / distance : 1;
    const ground = soilHeight(soil, px * onSoil, pz * onSoil);
    const rise = (ground - foot) * hug;
    const py = foot + height + rise;

    const wall = (py < JAR.rim ? innerRadiusAt(Math.max(py, JAR.floor)) : Infinity) - GAP;
    const bendsAt = wall - BEND;
    if (distance > bendsAt) {
      const bent = bendsAt + BEND * (1 - Math.exp(-(distance - bendsAt) / BEND));
      px *= bent / distance;
      pz *= bent / distance;
    }

    fitted.positions[i] = px - x;
    fitted.positions[i + 1] = py - foot;
    fitted.positions[i + 2] = pz - z;

    // Lean the shading with the slope as well.
    const ny = normals[i + 1]!;
    const slope = (ny * hug) / STEP;
    fitted.normals[i] =
      normals[i]! * cos + normals[i + 2]! * sin - (soilHeight(soil, px + STEP, pz) - soilHeight(soil, px, pz)) * slope;
    fitted.normals[i + 1] = ny;
    fitted.normals[i + 2] =
      normals[i + 2]! * cos - normals[i]! * sin - (soilHeight(soil, px, pz + STEP) - soilHeight(soil, px, pz)) * slope;
  }
  return fitted;
}
