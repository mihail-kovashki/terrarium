import * as THREE from "three";
import { MATERIALS, setShape } from "../render/shape";
import { bonsaiShape, type BonsaiShape } from "../sim/bonsai/shape";
import { beyond, collarOf, growLimbs, LEAST_TRUNK, radiusAt, STEP, type Deed, type Limb } from "../sim/bonsai/tree";

/** A place on the tree that the pointer is on. */
export interface Spot {
  /** Its limb's place in the list. */
  limb: number;
  from: number;
}

/** The pointer finds a branch from this many pixels away, because twigs are thin. */
const NEAR_PX = 26;
/** How much further in pixels something seems for each unit it lies behind something else. */
const DEEPER_PX = 26;
const GRAVITY = 5.5;
/** How long what was cut lies in the tray, in seconds, and how long it takes to go. */
const LIES = 1.1;
const GOES = 0.7;

interface Falling {
  mesh: THREE.Mesh;
  speed: number;
  spin: THREE.Vector3;
  lowest: number;
  landed: number;
}

/** Draws the tree, finds what the pointer is on, and lets fall what was cut. */
export function createTreeView(seed: number, foot: THREE.Vector3) {
  const group = new THREE.Group();
  group.position.copy(foot);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), MATERIALS.plain);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  let limbs: Limb[] = [];
  let shape: BonsaiShape | undefined;
  let now = 0;
  let marked: string | undefined;
  const falling: Falling[] = [];

  /** Whether each vertex lies beyond a place on the tree. */
  const goesWith = ({ limb, from }: Spot): ((vertex: number) => boolean) => {
    const gone = beyond(limbs, limb, from);
    const { owner, along } = shape!;
    return (vertex) => gone.has(owner[vertex]!) || (owner[vertex] === limb && along[vertex]! >= from - 1e-6);
  };

  const mark = (spot: Spot | undefined) => {
    const name = spot && `${spot.limb} ${spot.from}`;
    if (!shape || name === marked) return;
    marked = name;
    const colors = mesh.geometry.getAttribute("color") as THREE.BufferAttribute;
    colors.array.set(shape.colors);
    if (spot) {
      const goes = goesWith(spot);
      for (let v = 0; v < shape.owner.length; v++) {
        if (!goes(v)) continue;
        // Paler and warmer, as if the light fell on it.
        const [r, g, b] = [shape.colors[v * 3]!, shape.colors[v * 3 + 1]!, shape.colors[v * 3 + 2]!];
        colors.setXYZ(v, r * 0.55 + 0.42, g * 0.55 + 0.27, b * 0.55 + 0.12);
      }
    }
    colors.needsUpdate = true;
  };

  const at = new THREE.Vector3();
  return {
    group,
    get limbs(): readonly Limb[] {
      return limbs;
    },
    show(deeds: readonly Deed[], age: number) {
      now = age;
      limbs = growLimbs(seed, deeds, age);
      shape = bonsaiShape(limbs, seed, age);
      setShape(mesh.geometry, shape);
      marked = undefined;
    },
    mark,

    /** The place on the tree nearest to the pointer. Clicking on leaves means the twig that carries them. */
    pick(x: number, y: number, camera: THREE.Camera, width: number, height: number, only: (limb: Limb) => boolean = () => true): Spot | undefined {
      let best: Spot | undefined;
      let least = Infinity;
      const eye = camera.position.distanceTo(foot);
      const place = (limb: Limb, i: number) => {
        at.fromArray(limb.path[i]!).add(group.position);
        const depth = at.distanceTo(camera.position) - eye;
        at.project(camera);
        return [((at.x + 1) / 2) * width, ((1 - at.y) / 2) * height, depth] as const;
      };
      limbs.forEach((limb, index) => {
        if (!only(limb)) return;
        let from = place(limb, 0);
        for (let i = 1; i < limb.path.length; i++) {
          const to = place(limb, i);
          const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
          const t = Math.min(Math.max(((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy || 1), 0), 1);
          // Thick wood is wider than its middle.
          const thick = (radiusAt(limb, (i - 1) * STEP, now) / (eye * 0.57)) * height;
          const off = Math.max(Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t) - thick, 0);
          const far = off + (from[2] + (to[2] - from[2]) * t) * DEEPER_PX;
          if (off < NEAR_PX && far < least) {
            least = far;
            const s = Math.min((i - 1 + t) * STEP, limb.length);
            // Near its foot, a branch goes as a whole.
            const from_ = limb.order === 0 && limb.name === "0" ? Math.max(s, LEAST_TRUNK) : s < collarOf(limb) ? Math.min(0.012, limb.full * 0.15) : s;
            best = { limb: index, from: Math.min(from_, limb.length * 0.97) };
          }
          from = to;
        }
      });
      return best;
    },

    /** Lets everything beyond a place fall, just before the tree is shown without it. */
    drop(spot: Spot, ground: number) {
      if (!shape) return;
      const goes = goesWith(spot);
      const { indices } = shape;
      const kept: number[] = [];
      for (let i = 0; i < indices.length; i += 3) if (goes(indices[i]!) && goes(indices[i + 1]!) && goes(indices[i + 2]!)) kept.push(indices[i]!, indices[i + 1]!, indices[i + 2]!);
      if (kept.length === 0) return;
      const names = new Map<number, number>();
      const positions: number[] = [];
      const normals: number[] = [];
      const colors: number[] = [];
      const own = kept.map((v) => {
        let name = names.get(v);
        if (name === undefined) {
          names.set(v, (name = names.size));
          for (const [to, of] of [[positions, shape!.positions], [normals, shape!.normals], [colors, shape!.colors]] as const) to.push(of[v * 3]!, of[v * 3 + 1]!, of[v * 3 + 2]!);
        }
        return name;
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      geometry.setIndex(own);
      geometry.computeBoundingBox();
      const middle = geometry.boundingBox!.getCenter(new THREE.Vector3());
      const size = geometry.boundingBox!.getSize(new THREE.Vector3());
      geometry.translate(-middle.x, -middle.y, -middle.z);
      const piece = new THREE.Mesh(geometry, MATERIALS.plain);
      piece.castShadow = true;
      piece.position.copy(middle);
      group.add(piece);
      // Tips over towards the side it reaches to.
      const spin = new THREE.Vector3(middle.z, 0, -middle.x).normalize().multiplyScalar(1.5);
      falling.push({ mesh: piece, speed: 0, spin, lowest: ground - foot.y + Math.min(size.x, size.y, size.z) * 0.35, landed: 0 });
    },

    /** Moves what is falling, and returns whether anything still is. */
    step(seconds: number): boolean {
      for (const piece of [...falling]) {
        const { mesh: fallen, spin } = piece;
        if (piece.landed === 0) {
          piece.speed += GRAVITY * seconds;
          fallen.position.y -= piece.speed * seconds;
          fallen.rotation.x += spin.x * seconds;
          fallen.rotation.z += spin.z * seconds;
          if (fallen.position.y > piece.lowest) continue;
          fallen.position.y = piece.lowest;
        }
        piece.landed += seconds;
        const left = 1 - Math.max(piece.landed - LIES, 0) / GOES;
        if (left > 0) {
          fallen.scale.setScalar(left);
          continue;
        }
        group.remove(fallen);
        fallen.geometry.dispose();
        falling.splice(falling.indexOf(piece), 1);
      }
      return falling.length > 0;
    },
  };
}
