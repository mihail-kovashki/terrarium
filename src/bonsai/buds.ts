import * as THREE from "three";
import { addCut, rounded } from "../sim/bonsai/keep";
import { growLimbs, pointAt, type Deed } from "../sim/bonsai/tree";
import { DAY_MS } from "../sim/growth";
import { lerp } from "../sim/math";

const MOST = 40;
/** They show once the shears have rested at a place for this long, in seconds, so that a hand in motion sees none. */
const RESTS = 0.35;
const FADES = 5;
/** All that a cut wakes has opened by then. */
const OPEN_BY = 8 * DAY_MS;

/** Where buds would wake after a cut, and how strong each would get, from 0 to 1. */
export function wakesAt(seed: number, deeds: readonly Deed[], cut: { limb: string; from: number; regrows: boolean }, at: number): { at: readonly [number, number, number]; strong: number }[] {
  const after = growLimbs(seed, addCut(deeds, { do: "cut", at, limb: cut.limb, from: rounded(cut.from) }, cut.regrows), at + OPEN_BY, cut.limb);
  const woken = after.filter(({ name }) => name.startsWith(cut.limb) && /^[~+][^/~+]*$/.test(name.slice(cut.limb.length)));
  const longest = Math.max(...woken.map(({ full }) => full));
  return woken.slice(-MOST).map((limb) => ({ at: pointAt(limb, Math.min(0.02, limb.length)), strong: limb.full / longest }));
}

/** A faint light on each bud that would wake. */
export function createBuds() {
  const material = new THREE.MeshBasicMaterial({ color: "#dcf08c", transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), material, MOST);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 15;
  const matrix = new THREE.Matrix4();
  const large = (size: number) => matrix.makeScale(size, size, size);
  let shown: string | undefined;
  let rested = 0;
  return {
    mesh,
    /** `where` names the place, and `find` works out the buds only once they are wanted. Returns whether anything moves. */
    step(seconds: number, where: string | undefined, find: () => ReturnType<typeof wakesAt>, foot: THREE.Vector3, camera: THREE.Camera): boolean {
      if (where !== shown) {
        shown = where;
        rested = 0;
        mesh.count = 0;
        material.opacity = 0;
        return true;
      }
      if (where === undefined) return false;
      const before = rested;
      rested += seconds;
      if (rested < RESTS) return true;
      if (before < RESTS) {
        const size = camera.position.distanceTo(foot) * 0.0017;
        const buds = find();
        buds.forEach(({ at, strong }, i) => mesh.setMatrixAt(i, large(size * lerp(0.55, 1.25, strong)).setPosition(at[0] + foot.x, at[1] + foot.y, at[2] + foot.z)));
        mesh.count = buds.length;
        mesh.instanceMatrix.needsUpdate = true;
      }
      const want = 0.7 * (1 - Math.exp(-FADES * (rested - RESTS)));
      const moves = want - material.opacity > 0.002;
      material.opacity = want;
      return moves;
    },
  };
}
