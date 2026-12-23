import { groundHeight, type Ground } from "../ground";
import { tiltedUp, type Placement } from "../items";
import { FLOOR, fromCore, innerRadiusAt, pullIn } from "../vessel";
import type { Shape } from "./shape";

/** Leaves start to bend this far from the glass, and never come closer than the gap. */
const BEND = 0.14;
const GAP = 0.02;
/** Up to this height a plant follows the ground completely, and less and less above it. */
const HUGS = 0.1;
const FREE = 0.6;
/** How much wider a plant may be for each step it rises above the rim. */
const SPREADS = 0.6;
const STEP = 0.03;
/** Leaves lie this far above whatever they rest on. */
const CLEAR = 0.004;

type Fitted = Pick<Shape, "positions" | "normals">;

/**
 * Bends a plant to where it stands: its low parts follow the soil and climb
 * over rocks and wood, and anything that would reach through the glass leans
 * along it instead. The plant's own place never changes. The result is turned,
 * scaled and relative to the foot of the plant.
 */
export function fitPlant(
  plant: Fitted & Pick<Shape, "anchors">,
  { x, z, turn, scale, tilt, lift }: Placement,
  ground: Ground,
): Fitted {
  const { vessel } = ground.soil;
  const { positions, normals, anchors } = tilt ? leaned(plant, tiltedUp(tilt)) : plant;
  const fitted = {
    positions: new Float32Array(positions.length),
    normals: new Float32Array(normals.length),
  };
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);

  // The soil ends at the glass, so beyond it the ground carries on level.
  const under = (px: number, pz: number) => {
    if (fromCore(vessel, px, pz) > vessel.innerRadius) [px, pz] = pullIn(vessel, px, pz, vessel.innerRadius);
    return groundHeight(ground, px, pz);
  };
  const foot = under(x, z);
  const { least } = ground;
  /** Draws a place that is too far down a steep side back towards the foot, to the edge. */
  const drawIn = (px: number, pz: number): readonly [number, number] => {
    if (least === undefined || under(px, pz) >= least) return [px, pz];
    let [near, far] = [0, 1];
    for (let i = 0; i < 6; i++) {
      const middle = (near + far) / 2;
      if (under(x + (px - x) * middle, z + (pz - z) * middle) >= least) near = middle;
      else far = middle;
    }
    return [x + (px - x) * near, z + (pz - z) * near];
  };
  const lean = leanOf(plant.positions);

  /** The leaf being fitted: where it is attached, before and after, and the way up there. */
  const leaf = { x: NaN, y: NaN, z: NaN, atX: 0, atY: 0, atZ: 0, upX: 0, upY: 1, upZ: 0 };
  const attach = (ax: number, ay: number, az: number) => {
    const [atX, atZ] = drawIn(x + (ax * cos + az * sin) * scale, z + (az * cos - ax * sin) * scale);
    const height = ay * scale;
    const hug = hugAt(height);
    const slopeX = ((under(atX + STEP, atZ) - under(atX - STEP, atZ)) / (2 * STEP)) * hug * lean;
    const slopeZ = ((under(atX, atZ + STEP) - under(atX, atZ - STEP)) / (2 * STEP)) * hug * lean;
    const length = Math.hypot(slopeX, 1, slopeZ);
    Object.assign(leaf, { x: ax, y: ay, z: az, atX, atZ });
    leaf.atY = foot + height + (under(atX, atZ) - foot) * hug;
    [leaf.upX, leaf.upY, leaf.upZ] = [-slopeX / length, 1 / length, -slopeZ / length];
  };

  for (let i = 0; i < positions.length; i += 3) {
    let px = positions[i]!;
    let py = positions[i + 1]!;
    let pz = positions[i + 2]!;
    let nx = normals[i]! * cos + normals[i + 2]! * sin;
    let ny = normals[i + 1]!;
    let nz = normals[i + 2]! * cos - normals[i]! * sin;
    const height = py * scale;
    const ax = anchors ? anchors[i]! : NaN;

    if (anchors && !Number.isNaN(ax)) {
      const [ay, az] = [anchors[i + 1]!, anchors[i + 2]!];
      if (ax !== leaf.x || ay !== leaf.y || az !== leaf.z) attach(ax, ay, az);
      // The shortest turn that takes straight up to the way up here.
      const { upX, upY, upZ } = leaf;
      const outX = ((px - ax) * cos + (pz - az) * sin) * scale;
      const outY = (py - ay) * scale;
      const outZ = ((pz - az) * cos - (px - ax) * sin) * scale;
      const across = (upX * outX + upZ * outZ) / (1 + upY);
      px = leaf.atX + outX + upX * (outY - across);
      py = leaf.atY + upY * outY - upX * outX - upZ * outZ;
      pz = leaf.atZ + outZ + upZ * (outY - across);
      const facing = (upX * nx + upZ * nz) / (1 + upY);
      [nx, ny, nz] = [
        nx + upX * (ny - facing),
        upY * ny - upX * nx - upZ * nz,
        nz + upZ * (ny - facing),
      ];
    } else {
      [px, pz] = drawIn(x + (px * cos + pz * sin) * scale, z + (pz * cos - px * sin) * scale);
      const here = under(px, pz);
      const hug = hugAt(height);
      py = foot + height + (here - foot) * hug;
      // Lean the shading with the slope as well.
      const slope = (ny * hug) / STEP;
      nx -= (under(px + STEP, pz) - here) * slope;
      nz -= (under(px, pz + STEP) - here) * slope;
    }
    // Whatever hangs over something rests on it, and does not sink in.
    py = Math.max(py, under(px, pz) + Math.min(height, CLEAR));

    const distance = fromCore(vessel, px, pz);
    const high = py + lift;
    // Above an open rim it may spread again, little by little, so that it never turns sharply over the edge.
    // Under a closed top it cannot.
    const above = Math.max(high - vessel.rim, 0);
    const wall = innerRadiusAt(vessel, Math.min(Math.max(high, FLOOR), vessel.rim)) + (vessel.closed ? 0 : above * SPREADS) - GAP;
    const bendsAt = wall - BEND;
    if (distance > bendsAt) {
      const bent = bendsAt + BEND * (1 - Math.exp(-(distance - bendsAt) / BEND));
      [px, pz] = pullIn(vessel, px, pz, Math.max(bent, 0));
    }

    fitted.positions[i] = px - x;
    fitted.positions[i + 1] = py - foot;
    fitted.positions[i + 2] = pz - z;
    fitted.normals[i] = nx;
    fitted.normals[i + 1] = ny;
    fitted.normals[i + 2] = nz;
  }
  return fitted;
}

/** The plant leaning over from its foot, so that its top points another way. */
function leaned(
  { positions, normals, anchors }: Fitted & Pick<Shape, "anchors">,
  [ux, uy, uz]: readonly [number, number, number],
): Fitted & Pick<Shape, "anchors"> {
  const lean = (points: Float32Array) => {
    const moved = new Float32Array(points.length);
    for (let i = 0; i < points.length; i += 3) {
      const [px, py, pz] = [points[i]!, points[i + 1]!, points[i + 2]!];
      const across = (ux * px + uz * pz) / (1 + uy);
      moved[i] = px + ux * (py - across);
      moved[i + 1] = uy * py - ux * px - uz * pz;
      moved[i + 2] = pz + uz * (py - across);
    }
    return moved;
  };
  return { positions: lean(positions), normals: lean(normals), ...(anchors && { anchors: lean(anchors) }) };
}

const leans = new WeakMap<Float32Array, number>();

/** Low, wide plants lie on a slope as it is. The taller a plant is for its width, the straighter it stands. */
function leanOf(positions: Float32Array): number {
  const known = leans.get(positions);
  if (known !== undefined) return known;
  let [high, wide] = [0, 0];
  for (let i = 0; i < positions.length; i += 3) {
    high = Math.max(high, positions[i + 1]!);
    wide = Math.max(wide, Math.hypot(positions[i]!, positions[i + 2]!));
  }
  const lean = 1 - 0.88 * Math.min(Math.max((high / (2 * wide + 1e-6) - 0.55) / 0.5, 0), 1);
  leans.set(positions, lean);
  return lean;
}

/** How much something this far up its plant follows the ground, from 1 down to 0. */
const hugAt = (height: number) => 1 - Math.min(Math.max((height - HUGS) / (FREE - HUGS), 0), 1);
