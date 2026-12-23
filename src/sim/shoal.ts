import { createRandom, deriveSeed } from "./random";
import { between, clamp } from "./shapes/kit";
import { pullIn, type Vessel } from "./vessel";

/** One fish, looking along x before it is turned. */
export interface Fish {
  x: number;
  y: number;
  z: number;
  /** Around the upright axis, and how far its nose points up. */
  turn: number;
  rise: number;
  speed: number;
  /** Where it is in the beat of its tail, in radians. */
  beat: number;
  /** How far its body is bent by turning, from -1 to 1. */
  bend: number;
  size: number;
  /** What sets it apart: where it likes to be among the others, and its rhythm. */
  readonly own: { x: number; y: number; z: number; pace: number };
}

/** A few fish that keep each other company. They need nothing, and nothing ever happens to them. */
export interface Shoal {
  readonly fish: Fish[];
  /** How long they have been swimming, in seconds. */
  time: number;
  readonly paths: readonly [number, number, number];
}

/** The water they swim in. */
export interface Pool {
  vessel: Vessel;
  level: number;
  /** The height of the ground and the stones on it. */
  floor(x: number, z: number): number;
}

/** They keep this far from the glass, the ground and the surface. */
const FROM_GLASS = 0.17;
const FROM_FLOOR = 0.15;
const FROM_SURFACE = 0.13;
/** Closer to each other than this, they make room. */
const APART = 0.24;
/** The water has to be this deep on the whole, or no fish would like it. */
const LEAST_DEPTH = 0.55;
/** In radians a second. */
const FASTEST_TURN = 1.7;

const nearestTurn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Whether there is enough water for fish. */
export function canSwim({ vessel, level, floor }: Pool): boolean {
  let deep = 0;
  for (const x of [-0.75, -0.25, 0.25, 0.75]) {
    for (const z of [-0.5, 0.5]) deep += (level - floor(x * vessel.half.x, z * vessel.half.z)) / 8;
  }
  return deep >= LEAST_DEPTH;
}

export function createShoal(seed: number, count: number, pool: Pool): Shoal {
  const random = createRandom(deriveSeed(seed, 9100));
  const paths = [random() * 6.3, random() * 6.3, random() * 6.3] as const;
  const fish = Array.from({ length: count }, (): Fish => {
    const own = { x: between(random, -0.55, 0.55), y: between(random, -0.2, 0.2), z: between(random, -0.35, 0.35), pace: between(random, 0.5, 0.9) };
    return {
      ...middle({ paths, time: 0 }, pool, own),
      turn: random() * 6.3,
      rise: 0,
      speed: 0.05,
      beat: random() * 6.3,
      bend: 0,
      size: between(random, 0.85, 1.12),
      own,
    };
  });
  const shoal = { fish, paths, time: 0 };
  // They have been there for a while.
  for (let i = 0; i < 240; i++) stepShoal(shoal, pool, 0.05);
  return shoal;
}

/** Where one fish would like to be. The whole shoal wanders through the water, without any hurry. */
function middle({ paths, time }: Pick<Shoal, "paths" | "time">, { vessel, level, floor }: Pool, own: Fish["own"]) {
  const x = Math.sin(time * 0.083 + paths[0]) * (vessel.half.x - 0.3) + own.x + 0.1 * Math.sin(time * 0.31 * own.pace + own.z * 20);
  const z = Math.sin(time * 0.127 + paths[1]) * (vessel.half.z - 0.25) * 0.8 + own.z + 0.08 * Math.sin(time * 0.37 * own.pace + own.x * 20);
  const [insideX, insideZ] = pullIn(vessel, x, z, vessel.innerRadius - FROM_GLASS);
  const [low, high] = [floor(insideX, insideZ) + FROM_FLOOR, level - FROM_SURFACE];
  const part = clamp(0.5 + 0.28 * Math.sin(time * 0.071 + paths[2]) + own.y);
  return { x: insideX, y: Math.max(low + (high - low) * part, low), z: insideZ };
}

/** Lets them swim on. */
export function stepShoal(shoal: Shoal, pool: Pool, seconds: number): void {
  const { vessel, level, floor } = pool;
  shoal.time += seconds;
  for (const one of shoal.fish) {
    const goal = middle(shoal, pool, one.own);
    for (const other of shoal.fish) {
      if (other === one) continue;
      const [dx, dy, dz] = [one.x - other.x, one.y - other.y, one.z - other.z];
      const away = Math.hypot(dx, dy, dz) || 1;
      if (away >= APART) continue;
      const push = ((APART - away) / away) * 1.6;
      goal.x += dx * push;
      goal.y += dy * push;
      goal.z += dz * push;
    }
    const [toX, toZ] = [goal.x - one.x, goal.z - one.z];
    const far = Math.hypot(toX, toZ);

    // A few beats of the tail and then a glide.
    const tempo = 0.75 + 0.4 * Math.sin(shoal.time * one.own.pace * 1.7 + one.own.x * 30);
    const off = nearestTurn(Math.atan2(-toZ, toX) - one.turn);
    const wanted = Math.min(0.025 + far * 0.42, 0.34) * tempo * (Math.abs(off) > 1.2 ? 0.5 : 1);
    one.speed += (wanted - one.speed) * (1 - Math.exp(-2.2 * seconds));
    // Close to where it wants to be it no longer turns to every whim.
    const turning = clamp(off * 1.8, -FASTEST_TURN, FASTEST_TURN) * clamp(far / 0.2);
    one.turn += turning * seconds;
    one.bend += (turning / FASTEST_TURN - one.bend) * (1 - Math.exp(-5 * seconds));

    const [aheadX, aheadZ] = [Math.cos(one.turn), -Math.sin(one.turn)];
    const next = pullIn(vessel, one.x + aheadX * one.speed * seconds, one.z + aheadZ * one.speed * seconds, vessel.innerRadius - FROM_GLASS * 0.7);
    // It rises before it comes to a stone, not when it is there.
    const [seenX, seenZ] = pullIn(vessel, one.x + aheadX * 0.28, one.z + aheadZ * 0.28, vessel.innerRadius);
    const under = Math.max(floor(...next), floor(seenX, seenZ)) + FROM_FLOOR * 0.8;
    const height = Math.min(Math.max(goal.y, under), level - FROM_SURFACE * 0.7);
    const climb = clamp((height - one.y) * 1.1, -0.12, one.y < under ? 0.3 : 0.12);
    [one.x, one.z] = next;
    one.y = Math.min(Math.max(one.y + climb * seconds, floor(...next) + 0.05), Math.max(level - 0.05, floor(...next) + 0.05));
    const rise = clamp(Math.atan2(climb, one.speed + 0.12), -0.4, 0.4);
    one.rise += (rise - one.rise) * (1 - Math.exp(-3 * seconds));
    one.beat += (3.5 + Math.max(wanted, one.speed) * 42 + Math.abs(turning) * 2.5) * seconds;
  }
}
