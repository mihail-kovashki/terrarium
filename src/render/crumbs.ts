import * as THREE from "three";
import { blend } from "./colors";

/** More than one stone pushes up, so that two can land soon after each other. */
const MOST = 90;
/** Their sizes, from the many small ones to the few large ones. */
const SIZES = { small: 0.006, large: 0.017 };
/** How quickly they fall, as grains from the spoon do. */
const FALLS = 4;
/** How long they lie there, and how long they take to be part of the ground again, in seconds. */
const LIES = 1.4;
const GOES = 0.9;

interface Crumb {
  at: THREE.Vector3;
  /** Along the ground and up, per second. */
  way: THREE.Vector3;
  turn: THREE.Quaternion;
  size: number;
  ground: number;
  /** Seconds since it came to rest. */
  lain: number;
}

export interface Push {
  /** The middle of what pushes, and half of its foot. */
  x: number;
  z: number;
  wide: number;
  deep: number;
  count: number;
  /** From 0 to 1. */
  strong: number;
  /** What the ground is made of, and the lighter bits in it. */
  colors: readonly [string, string];
}

/** Bits of the ground that hop out from under something heavy, lie there for a moment, and are gone. */
export function createCrumbs() {
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), MOST);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  const crumbs: (Crumb | undefined)[] = new Array(MOST).fill(undefined);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const spins = new THREE.Quaternion();
  const color = new THREE.Color();
  for (let i = 0; i < MOST; i++) {
    mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
    mesh.setColorAt(i, color);
  }
  let next = 0;
  return {
    mesh,
    /** `groundAt` gives the height of the ground, and nothing where no crumbs can come from. */
    push({ x, z, wide, deep, count, strong, colors }: Push, groundAt: (x: number, z: number) => number | undefined) {
      for (let n = 0; n < count; n++) {
        const angle = Math.random() * Math.PI * 2;
        const [toX, toZ] = [Math.cos(angle), Math.sin(angle)];
        const [atX, atZ] = [x + toX * wide, z + toZ * deep];
        const ground = groundAt(atX, atZ);
        if (ground === undefined) continue;
        const i = next++ % MOST;
        const quick = (0.15 + Math.random() * 0.4) * (0.4 + 0.6 * strong);
        crumbs[i] = {
          at: new THREE.Vector3(atX, ground, atZ),
          way: new THREE.Vector3(toX * quick, (0.35 + Math.random() * 0.5) * (0.4 + 0.6 * strong), toZ * quick),
          turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(angle, angle * 3, 0)),
          size: THREE.MathUtils.lerp(SIZES.small, SIZES.large, Math.random() ** 2),
          ground,
          lain: 0,
        };
        mesh.setColorAt(i, color.set(blend(colors[0], colors[1], Math.random())));
      }
      mesh.instanceColor!.needsUpdate = true;
      mesh.visible = true;
    },
    /** Moves them on, and returns whether there are any. */
    step(seconds: number, groundAt: (x: number, z: number) => number | undefined): boolean {
      if (!mesh.visible) return false;
      let left = false;
      crumbs.forEach((crumb, i) => {
        if (!crumb) return;
        const { at, way, turn } = crumb;
        if (crumb.lain === 0) {
          way.y -= FALLS * seconds;
          at.addScaledVector(way, seconds);
          turn.multiply(spins.setFromEuler(new THREE.Euler(9 * seconds, 5 * seconds, 0)));
          crumb.ground = groundAt(at.x, at.z) ?? crumb.ground;
        }
        if (at.y <= crumb.ground && way.y < 0) {
          at.y = crumb.ground;
          crumb.lain += seconds;
        }
        const size = crumb.size * Math.min(Math.max(1 - (crumb.lain - LIES) / GOES, 0), 1);
        if (size === 0) crumbs[i] = undefined;
        else left = true;
        mesh.setMatrixAt(i, matrix.compose(at, turn, scale.set(size, size * 0.7, size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = left;
      return left;
    },
  };
}
