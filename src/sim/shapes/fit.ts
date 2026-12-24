import { heightsOf, type Ground } from "../ground";
import { tiltedUp, type Placement } from "../items";
import { FLOOR, fromCore, innerRadiusAt, narrowestRadius, pullIn } from "../vessel";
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

/** How far apart the ground is felt under a cushion, how steeply it can lie, and how it finds its way there. */
const FEELS = 0.05;
const STEEPEST = 2.5;
const PACES = 8;
/** On a slope cushions lie further apart and wider, or they would cover less of a stone than of level ground. */
const REACHES = 1.3;
const WIDENS = 0.45;

type Fitted = Pick<Shape, "positions" | "normals">;
type Plant = Fitted & Pick<Shape, "anchors" | "drapes" | "own">;

/**
 * Bends a plant to where it stands: its low parts follow the soil and climb
 * over rocks and wood, and anything that would reach through the glass leans
 * along it instead. The plant's own place never changes. The result is turned,
 * scaled and relative to the foot of the plant.
 */
export function fitPlant(
  plant: Plant,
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

  const under = heightsOf(ground);
  const foot = under(x, z);
  const lean = leanOf(plant);
  const { core } = vessel;
  /** Closer to the core than this, no leaf comes near the glass. Squared, and a little less, to spare working out the distance. */
  const free = Math.max(narrowestRadius(vessel) - GAP - BEND - 1e-6, 0) ** 2;

  /** The leaf being fitted: where it is attached, before and after, and the way up there. */
  const leaf = { x: NaN, y: NaN, z: NaN, atX: 0, atY: 0, atZ: 0, upX: 0, upY: 1, upZ: 0 };
  const attach = (ax: number, ay: number, az: number) => {
    const atX = x + (ax * cos + az * sin) * scale;
    const atZ = z + (az * cos - ax * sin) * scale;
    const height = ay * scale;
    const hug = hugAt(height);
    const slopeX = ((under(atX + STEP, atZ) - under(atX - STEP, atZ)) / (2 * STEP)) * hug * lean;
    const slopeZ = ((under(atX, atZ + STEP) - under(atX, atZ - STEP)) / (2 * STEP)) * hug * lean;
    const length = Math.hypot(slopeX, 1, slopeZ);
    Object.assign(leaf, { x: ax, y: ay, z: az, atX, atZ });
    leaf.atY = foot + height + (under(atX, atZ) - foot) * hug;
    [leaf.upX, leaf.upY, leaf.upZ] = [-slopeX / length, 1 / length, -slopeZ / length];
  };

  const drapes = plant.drapes && !tilt;
  const cushion = cushionLayer(ground, { x, z, turn, scale });
  const lay = (ax: number, ay: number, az: number) => {
    Object.assign(leaf, { x: ax, y: ay, z: az }, cushion(ax, az));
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
    let below = NaN;

    if (anchors && !Number.isNaN(ax)) {
      const [ay, az] = [anchors[i + 1]!, anchors[i + 2]!];
      if (ax !== leaf.x || ay !== leaf.y || az !== leaf.z) (drapes ? lay : attach)(ax, ay, az);
      // The shortest turn that takes straight up to the way up here.
      const { upX, upY, upZ } = leaf;
      const outX = ((px - ax) * cos + (pz - az) * sin) * scale;
      const outY = (py - ay) * scale;
      const outZ = ((pz - az) * cos - (px - ax) * sin) * scale;
      const across = (upX * outX + upZ * outZ) / (1 + upY);
      if (drapes) {
        // Along the slope first, then down to what is really there, and out from it by the cushion's own height.
        const wide = widthOn(upY);
        const [onX, onZ] = ay > 0 ? [leaf.atX, leaf.atZ] : [leaf.atX + (outX - upX * across) * wide, leaf.atZ + (outZ - upZ * across) * wide];
        const out = ay > 0 ? ay * scale : outY;
        [px, py, pz] = [onX + upX * out, under(onX, onZ) + upY * out, onZ + upZ * out];
        // A stalk starts on its cushion, and grows straight up from there.
        if (ay > 0) [px, py, pz] = [px + outX, py + outY, pz + outZ];
      } else {
        px = leaf.atX + outX + upX * (outY - across);
        py = leaf.atY + upY * outY - upX * outX - upZ * outZ;
        pz = leaf.atZ + outZ + upZ * (outY - across);
      }
      const facing = (upX * nx + upZ * nz) / (1 + upY);
      [nx, ny, nz] = [
        nx + upX * (ny - facing),
        upY * ny - upX * nx - upZ * nz,
        nz + upZ * (ny - facing),
      ];
    } else {
      [px, pz] = [x + (px * cos + pz * sin) * scale, z + (pz * cos - px * sin) * scale];
      const here = under(px, pz);
      below = here;
      const hug = hugAt(height);
      py = foot + height + (here - foot) * hug;
      // Lean the shading with the slope as well.
      const slope = (ny * hug) / STEP;
      nx -= (under(px + STEP, pz) - here) * slope;
      nz -= (under(px, pz + STEP) - here) * slope;
    }
    // Whatever hangs over something rests on it, and does not sink in.
    if (Number.isNaN(below)) below = under(px, pz);
    py = Math.max(py, below + Math.min(height, CLEAR));

    const high = py + lift;
    const outX = px - Math.min(Math.max(px, -core.x), core.x);
    const outZ = pz - Math.min(Math.max(pz, -core.z), core.z);
    // Above an open rim it may spread again, little by little, so that it never turns sharply over the edge.
    // Under a closed top it cannot.
    if (outX * outX + outZ * outZ > free || high < FLOOR + 0.001) {
      const distance = fromCore(vessel, px, pz);
      const above = Math.max(high - vessel.rim, 0);
      const wall = innerRadiusAt(vessel, Math.min(Math.max(high, FLOOR), vessel.rim)) + (vessel.closed ? 0 : above * SPREADS) - GAP;
      const bendsAt = wall - BEND;
      if (distance > bendsAt) {
        const bent = bendsAt + BEND * (1 - Math.exp(-(distance - bendsAt) / BEND));
        [px, pz] = pullIn(vessel, px, pz, Math.max(bent, 0));
      }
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

/** How much wider a cushion is where the ground's way up is this much upwards. */
const widthOn = (upY: number) => 1 + WIDENS * (1 - upY);

/** Puts a cushion as far from the foot as it is on level ground, but measured along the ground, and lays it on the slope. */
export function cushionLayer(ground: Ground, { x, z, turn, scale }: Pick<Placement, "x" | "z" | "turn" | "scale">) {
  const under = heightsOf(ground);
  const foot = under(x, z);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return (ax: number, az: number) => {
    const goX = (ax * cos + az * sin) * scale;
    const goZ = (az * cos - ax * sin) * scale;
    const far = Math.hypot(goX, goZ);
    let [part, walked, height] = [0, 0, foot];
    for (let i = 1; i <= PACES && walked < far * REACHES; i++) {
      const next = under(x + (goX * i) / PACES, z + (goZ * i) / PACES);
      const pace = Math.hypot(far / PACES, next - height);
      part += Math.min((far * REACHES - walked) / pace, 1) / PACES;
      walked += pace;
      height = next;
    }
    const [atX, atZ] = [x + goX * part, z + goZ * part];
    let slopeX = (under(atX + FEELS, atZ) - under(atX - FEELS, atZ)) / (2 * FEELS);
    let slopeZ = (under(atX, atZ + FEELS) - under(atX, atZ - FEELS)) / (2 * FEELS);
    const steep = Math.min(STEEPEST / (Math.hypot(slopeX, slopeZ) + 1e-6), 1);
    [slopeX, slopeZ] = [slopeX * steep, slopeZ * steep];
    const length = Math.hypot(slopeX, 1, slopeZ);
    const upY = 1 / length;
    return { atX, atZ, upX: -slopeX / length, upY, upZ: -slopeZ / length, wide: widthOn(upY) };
  };
}

/** The plant leaning over from its foot, so that its top points another way. */
function leaned(
  { positions, normals, anchors }: Plant,
  [ux, uy, uz]: readonly [number, number, number],
): Plant {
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
function leanOf({ positions, own }: Plant): number {
  const known = leans.get(positions);
  if (known !== undefined) return known;
  let [high, wide] = [0, 0];
  for (let i = 0; i < (own === undefined ? positions.length : own * 3); i += 3) {
    high = Math.max(high, positions[i + 1]!);
    wide = Math.max(wide, Math.hypot(positions[i]!, positions[i + 2]!));
  }
  const lean = 1 - 0.88 * Math.min(Math.max((high / (2 * wide + 1e-6) - 0.55) / 0.5, 0), 1);
  leans.set(positions, lean);
  return lean;
}

/** A plant that was cut goes on standing as it did, although it is lower now. */
export const standsLike = (cut: Plant, whole: Plant): void => void leans.set(cut.positions, leanOf(whole));

/** How much something this far up its plant follows the ground, from 1 down to 0. */
const hugAt = (height: number) => 1 - Math.min(Math.max((height - HUGS) / (FREE - HUGS), 0), 1);
