import * as THREE from "three";
import { climb, lerp } from "../sim/math";
import { blend } from "./colors";

/** So many plants can be put in soon after each other, each with so much loose earth. */
const HOLES = 5;
const CLODS = 90;
/** Earth comes out in clods, and sand in so much smaller bits, but more of them. */
const EARTH = 46;
const GRAIN = 0.55;
/** In seconds: how long the hollow takes to open, how long the earth takes to come back, and how much later the last of it does. */
const OPENS = 0.24;
const CLOSES = 0.42;
const LATE = 0.3;
/** How long it lies in a little mound, and how long it takes to be level again. */
const LIES = 2.2;
const SETTLES = 3;
/** How large the clods are for a hollow of 1, and how large at most. */
const CLOD = { from: 0.1, to: 0.3, most: 0.036 };
/** How high the heap around the hollow and the mound around the stem are, for a hollow of 1. */
const HEAP = 0.22;
const MOUND = 0.34;
/** Just over the ground, for the dark inside of the hollow. */
const ABOVE = 0.006;

interface Clod {
  angle: number;
  /** How far from the stem it lies on the heap, and afterwards. In hollows. */
  heaped: number;
  back: number;
  /** How late it comes back, from 0 to 1, and how high it hops. */
  late: number;
  hops: number;
  size: number;
  turn: THREE.Quaternion;
}

interface Hole {
  x: number;
  z: number;
  radius: number;
  clods: Clod[];
  /** Seconds since it was opened. */
  open: number;
  /** Seconds since the earth began to come back, once it has. */
  closed: number | undefined;
}

/** How far out from the stem a clod lies, in hollows, and how high it is over the ground. `size` is its own. */
export function clodAt({ heaped, back, late, hops }: Omit<Clod, "angle" | "size" | "turn">, open: number, closed: number | undefined): { out: number; up: number; left: number } {
  const opened = climb(open / OPENS);
  const heap = HEAP * Math.max(1 - Math.abs(heaped - 1.12) * 2.6, 0);
  if (closed === undefined) return { out: lerp(0.15, heaped, opened), up: heap * opened + hops * 4 * opened * (1 - opened), left: 1 };
  const home = climb((closed - late * LATE) / CLOSES);
  const mound = MOUND * (1 - back) ** 1.5;
  const level = climb((closed - CLOSES - LATE - LIES) / SETTLES);
  return {
    out: lerp(heaped, back, home),
    up: lerp(heap, mound * (1 - level), home) + hops * 1.6 * home * (1 - home),
    left: 1 - level,
  };
}

/**
 * The small hollow a plant is put into. The earth that was in it lies around
 * it for as long as the plant is held, and rolls back to the stem afterwards.
 * It is only drawn, and the ground stays as it is.
 */
export function createDug() {
  const group = new THREE.Group();
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), HOLES * CLODS);
  clods.frustumCulled = false;
  clods.castShadow = clods.receiveShadow = true;
  const inside = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#120c08", transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }),
    HOLES,
  );
  inside.frustumCulled = false;
  group.add(inside, clods);
  group.visible = false;
  const holes: (Hole | undefined)[] = new Array(HOLES).fill(undefined);
  const matrix = new THREE.Matrix4();
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  const place = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const flat = new THREE.Quaternion();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < HOLES * CLODS; i++) {
    clods.setMatrixAt(i, none);
    clods.setColorAt(i, color);
  }
  for (let i = 0; i < HOLES; i++) inside.setMatrixAt(i, none);
  let next = 0;

  return {
    group,
    /** Opens a hollow. `colors` are the darkest and the lightest of what comes out of it, and sand is `fine`. */
    open(at: { x: number; z: number }, radius: number, colors: readonly [string, string], fine: boolean) {
      const which = next++ % HOLES;
      holes[which] = {
        x: at.x,
        z: at.z,
        radius,
        open: 0,
        closed: undefined,
        clods: Array.from({ length: fine ? CLODS : EARTH }, (_, i) => ({
          // Around evenly, but not in a row.
          angle: (i + Math.random() * 0.8) * 2.4,
          heaped: 0.88 + Math.random() ** 1.3 * 0.55,
          back: 0.12 + Math.sqrt(Math.random()) * 0.88,
          late: Math.random(),
          hops: 0.15 + Math.random() * 0.35,
          size: Math.min(lerp(CLOD.from, CLOD.to, Math.random() ** 2) * radius, CLOD.most) * (fine ? GRAIN : 1),
          turn: new THREE.Quaternion().random(),
        })),
      };
      for (let i = 0; i < CLODS; i++) clods.setMatrixAt(which * CLODS + i, none);
      for (let i = 0; i < CLODS; i++) clods.setColorAt(which * CLODS + i, color.set(blend(colors[0], colors[1], Math.random() ** 1.4)));
      clods.instanceColor!.needsUpdate = true;
      group.visible = true;
    },
    /** Moves the earth on, and returns whether it still has to move. While `holding`, the newest hollow stays open. */
    step(seconds: number, holding: boolean, heightAt: (x: number, z: number) => number): boolean {
      if (!group.visible) return false;
      const newest = (next - 1) % HOLES;
      let moves = false;
      holes.forEach((hole, which) => {
        if (!hole) return;
        hole.open += seconds;
        if (hole.closed !== undefined) hole.closed += seconds;
        else if (hole.open >= OPENS && !(holding && which === newest)) hole.closed = 0;
        const { x, z, radius, open, closed } = hole;
        if (closed !== undefined && closed > CLOSES + LATE + LIES + SETTLES) {
          holes[which] = undefined;
          for (let i = 0; i < CLODS; i++) clods.setMatrixAt(which * CLODS + i, none);
          return;
        }
        if (closed !== undefined || open < OPENS + seconds) moves = true;
        hole.clods.forEach((clod, i) => {
          const { out, up, left } = clodAt(clod, open, closed);
          const [atX, atZ] = [x + Math.cos(clod.angle) * out * radius, z + Math.sin(clod.angle) * out * radius];
          const size = clod.size * (0.35 + 0.65 * left);
          // At the end it goes under.
          place.set(atX, heightAt(atX, atZ) + up * radius - clod.size * (1 - left) * 1.2, atZ);
          clods.setMatrixAt(which * CLODS + i, matrix.compose(place, clod.turn, scale.set(size, size * 0.75, size)));
        });
        const dark = climb(open / OPENS) * (closed === undefined ? 1 : 1 - climb(closed / (CLOSES + LATE)));
        const near = radius * 0.5;
        normal.set(heightAt(x - near, z) - heightAt(x + near, z), 2 * near, heightAt(x, z - near) - heightAt(x, z + near)).normalize();
        flat.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, normal);
        place.set(x, heightAt(x, z), z).addScaledVector(normal, ABOVE);
        inside.setMatrixAt(which, dark > 0.01 ? matrix.compose(place, flat, scale.setScalar(radius * 0.82 * dark)) : none);
      });
      clods.instanceMatrix.needsUpdate = inside.instanceMatrix.needsUpdate = true;
      group.visible = holes.some((hole) => hole !== undefined);
      return moves || !group.visible;
    },
  };
}
