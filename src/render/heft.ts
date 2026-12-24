import * as THREE from "three";
import { ease } from "../sim/math";

/**
 * What weighs something moves like it: it follows the hand a little late and
 * leans against its way, falls instead of gliding down, and works itself into
 * the earth for the last bit. All of this is only for show. The state is
 * already where it ends up, and nothing that was put down moves for it.
 */

/** Something with sides of this much is as light as a pebble, and of this much as heavy as anything in a jar. */
const WEIGHS = { from: 0.09, to: 0.42 };
/** Lighter than this, it moves like everything else. */
const LIGHT = 0.05;
/** How quickly things fall. As grains from the spoon do. */
const FALLS = 4;
/** How high over its place the earth begins to give way, for the heaviest, and how quickly it does. Per second. */
const GIVES = { high: 0.026, quick: 6.5 };
/** How quickly the lightest and the heaviest catch up with the hand. Per second. */
const FOLLOWS = { light: 45, heavy: 12 };
/** The furthest that anything stays behind, and how far it leans for that. */
const BEHIND = { most: 0.16, leans: 1.1 };
/** From further away it was not moved there but appeared. */
const JUMP = 0.5;
/** A plant beside a stone that lands trembles: how far, how quickly to and fro, how soon it stops, and from which height on less. */
const TREMBLES = { far: 0.1, quick: 24, calms: 4.2, over: 1.3, tall: 0.4 };

/** From 0 for a pebble to 1 for a boulder. */
export function heftOf({ min, max }: THREE.Box3, scale: number): number {
  const side = Math.cbrt((max.x - min.x) * (max.y - min.y) * (max.z - min.z)) * scale;
  const heft = ease(WEIGHS.from, WEIGHS.to, side);
  return heft < LIGHT ? 0 : heft;
}

/** Falls for a moment. `height` is how far it is over its place. Says when it touches the ground. */
export function fallOn(fall: { value: number; speed: number }, heft: number, seconds: number): boolean {
  const gives = GIVES.high * heft;
  if (fall.value <= gives) {
    fall.speed = 0;
    fall.value *= Math.exp(-GIVES.quick * seconds);
    if (fall.value < 2e-4) fall.value = 0;
    return false;
  }
  fall.speed = Math.min(fall.speed, 0) - FALLS * seconds;
  fall.value = Math.max(fall.value + fall.speed * seconds, gives);
  return fall.value === gives;
}

/** How far something stays behind the hand that carries it. */
export class Trail {
  readonly behind = new THREE.Vector3();
  private was: { x: number; z: number } | undefined;

  /** Returns whether it has still to catch up. */
  follow({ x, z }: { x: number; z: number }, heft: number, held: boolean, seconds: number): boolean {
    const { behind, was } = this;
    if (held && was && Math.hypot(x - was.x, z - was.z) < JUMP) {
      behind.x += was.x - x;
      behind.z += was.z - z;
      behind.clampLength(0, BEHIND.most * heft);
    }
    this.was = held ? { x, z } : undefined;
    // Once it is let go there is only the way down left for it.
    behind.multiplyScalar(Math.exp(-(held ? THREE.MathUtils.lerp(FOLLOWS.light, FOLLOWS.heavy, heft) : FOLLOWS.light) * seconds));
    if (behind.lengthSq() > 1e-8) return true;
    behind.set(0, 0, 0);
    return false;
  }

  /** Hanging from the hand, its foot stays behind further than its top. */
  lean(target: THREE.Quaternion): THREE.Quaternion {
    const { x, z } = this.behind;
    return target.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, UP.set(-x * BEHIND.leans, 1, -z * BEHIND.leans).normalize());
  }
}
const UP = new THREE.Vector3();

/** A plant that was shaken by something heavy beside it. */
export class Tremble {
  private since = 0;
  /** Around which axis it goes to and fro, as long as it goes far. */
  private readonly axis: THREE.Vector3;
  private readonly far: number;

  /** `x` and `z` lead from the stone to the plant. `strong` is from 0 to 1. A tall plant sways less, or its top would fly about. */
  constructor(x: number, z: number, strong: number, height: number) {
    this.axis = new THREE.Vector3(z, 0, -x).normalize();
    this.far = TREMBLES.far * strong * Math.min(TREMBLES.tall / Math.max(height, 0.01), 1);
  }

  /** Returns whether it still moves. */
  step(turn: THREE.Quaternion, seconds: number): boolean {
    this.since += seconds;
    const { quick, calms, over } = TREMBLES;
    if (this.since > over) {
      turn.identity();
      return false;
    }
    turn.setFromAxisAngle(this.axis, this.far * Math.exp(-calms * this.since) * Math.sin(quick * this.since));
    return true;
  }
}

/** How far away from the edge of something heavy the earth still shakes. */
export const shakesFor = (heft: number): number => 0.18 + 0.5 * heft;
