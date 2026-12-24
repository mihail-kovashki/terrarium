import * as THREE from "three";
import { clamp, ease, lerp } from "../sim/math";
import { pointAt, radiusAt, type Limb } from "../sim/bonsai/tree";

/** Wood of the first radius bends easily, and of the second it takes patience. */
const [THIN, THICK] = [0.006, 0.034];
/** For thin and for thick wood: how quickly it follows, the most it turns in a second, and how much of the way it holds back. */
const FOLLOWS = [10, 2.4] as const;
const FASTEST = [3.5, 0.55] as const;
const HOLDS = [0.12, 0.42] as const;

export interface Bent {
  turn: number;
  rise: number;
}

/** Where a point is on the screen, in pixels. */
export function onScreen(at: THREE.Vector3, camera: THREE.Camera, width: number, height: number): [number, number] {
  at.project(camera);
  return [((at.x + 1) / 2) * width, ((1 - at.y) / 2) * height];
}

/** How far along a limb it is held. Close to its foot nobody can bend it. */
export const heldAt = ({ length }: Limb, from: number): number => clamp(from, length * 0.45, length);

/**
 * Bends a limb a little further towards the hand. The place that is held goes to where
 * the hand is on the screen, as far as the wood lets it, and slower the thicker the wood is.
 */
export function bendTowards(
  bent: Bent,
  { limb, from, hand, now, seconds, project }: { limb: Limb; from: number; hand: readonly [number, number]; now: number; seconds: number; project(x: number, y: number, z: number): readonly [number, number] },
): Bent {
  const foot = limb.path[0]!;
  const [x, y, z] = pointAt(limb, from);
  const [dx, dy, dz] = [x - foot[0], y - foot[1], z - foot[2]];
  const wide = Math.hypot(dx, dz) || 1e-6;
  const small = 0.01;
  const here = project(x, y, z);
  // Which way it goes on the screen for a little turn around the upright, and for a little rise.
  const turned = project(x - dz * small, y, z + dx * small);
  const risen = project(x - ((dy * dx) / wide) * small, y + wide * small, z - ((dy * dz) / wide) * small);
  const [a, c] = [(turned[0] - here[0]) / small, (turned[1] - here[1]) / small];
  const [b, d] = [(risen[0] - here[0]) / small, (risen[1] - here[1]) / small];
  const heavy = ease(THIN, THICK, radiusAt(limb, 0, now));
  const longest = Math.max(Math.hypot(a, c), Math.hypot(b, d), 1);
  const spring = (longest * lerp(...HOLDS, heavy)) ** 2;
  const [ex, ey] = [hand[0] - here[0], hand[1] - here[1]];
  // The least pull and the least bend together. The spring also keeps it from turning wildly where that hardly shows.
  const [p, q, r] = [a * a + c * c + spring, a * b + c * d, b * b + d * d + spring];
  const [u, v] = [a * ex + c * ey - spring * bent.turn, b * ex + d * ey - spring * bent.rise];
  const whole = p * r - q * q;
  const wanted = [(r * u - q * v) / whole, (p * v - q * u) / whole] as const;
  const part = 1 - Math.exp(-lerp(...FOLLOWS, heavy) * seconds);
  const far = Math.hypot(...wanted) * part;
  const most = lerp(...FASTEST, heavy) * seconds;
  const share = part * Math.min(1, most / (far || 1));
  return { turn: bent.turn + wanted[0] * share, rise: bent.rise + wanted[1] * share };
}
