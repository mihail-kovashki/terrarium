import type { Ground, Thing } from "./ground";
import { ease } from "./math";
import { cushionLayer } from "./shapes/fit";
import type { Shape } from "./shapes/shape";

/** Beyond a cushion the moss gives way little by little, so that nothing jumps as it grows. */
const FADES = 0.05;

interface Cushion {
  x: number;
  z: number;
  /** How far it reaches across the slope, and up and down it as seen from above. */
  across: number;
  along: number;
  /** Which way is down. */
  downX: number;
  downZ: number;
}

/** How well moss carries something with a foot this wide, from 0 to 1. The cushions are worked out only once something asks. */
export function coverOf(ground: Ground, mosses: () => readonly Thing[]): (x: number, z: number, foot: number) => number {
  let cushions: Cushion[] | undefined;
  return (x, z, foot) => {
    cushions ??= mosses().flatMap((moss) => cushionsOf(ground, moss));
    let most = 0;
    for (const { x: cx, z: cz, across, along, downX, downZ } of cushions) {
      const [dx, dz] = [x - cx, z - cz];
      const far = Math.hypot(dx, dz);
      if (far > across + foot + FADES) continue;
      const [down, aside] = [(dx * downX + dz * downZ) / along, (dz * downX - dx * downZ) / across];
      const out = Math.hypot(down, aside);
      // How far it is from the edge of the cushion, along the line to its middle.
      const beyond = out > 1 ? far * (1 - 1 / out) : 0;
      most = Math.max(most, 1 - ease(foot, foot + FADES, beyond));
      if (most === 1) break;
    }
    return most;
  };
}

function cushionsOf(ground: Ground, { item, shape }: Thing): Cushion[] {
  const lay = cushionLayer(ground, item);
  return bedOf(shape).map(({ x, z, radius }) => {
    const { atX, atZ, upX, upY, upZ, wide } = lay(x, z);
    const slope = Math.hypot(upX, upZ);
    const across = radius * item.scale * wide;
    return {
      x: atX,
      z: atZ,
      across,
      along: across * upY,
      downX: slope > 1e-6 ? upX / slope : 1,
      downZ: slope > 1e-6 ? upZ / slope : 0,
    };
  });
}

const beds = new WeakMap<Shape, { x: number; z: number; radius: number }[]>();

/** The cushions of a shape on level ground. */
function bedOf(shape: Shape) {
  const known = beds.get(shape);
  if (known) return known;
  const cushions = new Map<string, { x: number; z: number; radius: number }>();
  const { positions, anchors } = shape;
  for (let i = 0; anchors && i < positions.length; i += 3) {
    // Stalks have their anchor above the ground.
    if (anchors[i + 1] !== 0) continue;
    const [x, z] = [anchors[i]!, anchors[i + 2]!];
    const key = `${x},${z}`;
    const cushion = cushions.get(key) ?? { x, z, radius: 0 };
    cushion.radius = Math.max(cushion.radius, Math.hypot(positions[i]! - x, positions[i + 2]! - z));
    cushions.set(key, cushion);
  }
  const bed = [...cushions.values()];
  beds.set(shape, bed);
  return bed;
}
