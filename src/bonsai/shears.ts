import * as THREE from "three";
import { clamp, lerp } from "../sim/math";

/** Measured in the length of the shears: how far from the joint the branch lies between the blades. */
const BITES = 0.23;
/** How large they are for each unit that the camera is away, so that they are the same size in the hand from near and far. */
const SIZE = 0.088;
/** How quickly they follow the hand. Per second. */
const FOLLOWS = 20;
/** How far they are turned from flat towards the branch, which has to lie between the blades and yet be seen. */
const TURNED = 0.6;

/** They are seen whole, even in the middle of the leaves. */
const ALWAYS = { depthFunc: THREE.AlwaysDepth } as const;

/** One half: a short blade, and beyond the joint a wide loop on the other side for the hand. */
function createHalf(side: 1 | -1, order: number): THREE.Group {
  const steel = new THREE.MeshStandardMaterial({ color: "#d9dcd6", metalness: 0.45, roughness: 0.32, ...ALWAYS });
  const iron = new THREE.MeshStandardMaterial({ color: "#45443f", metalness: 0.35, roughness: 0.55, ...ALWAYS });
  const outline = new THREE.Shape();
  outline.moveTo(-0.012, -0.05);
  outline.lineTo(-0.012, 0.36);
  outline.quadraticCurveTo(0.03, 0.3, 0.052, 0.12);
  outline.quadraticCurveTo(0.06, 0, 0.03, -0.06);
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.012, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }), steel);
  const loop = new THREE.CatmullRomCurve3(
    [[0.02, -0.02], [-0.03, -0.12], [-0.13, -0.18], [-0.225, -0.3], [-0.235, -0.45], [-0.16, -0.56], [-0.07, -0.54], [-0.035, -0.4], [-0.03, -0.22], [-0.005, -0.1]].map(([x, y]) => new THREE.Vector3(x, y, 0.006)),
  );
  const handle = new THREE.Mesh(new THREE.TubeGeometry(loop, 56, 0.017, 8), iron);
  const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0, 0.012), iron);
  const half = new THREE.Group();
  half.add(blade, handle, joint);
  half.position.z = side * -0.012;
  half.scale.x = side;
  // What is drawn later lies on top.
  [handle, blade, joint].forEach((mesh, i) => (mesh.renderOrder = order + i));
  return half;
}

/** Where the shears are wanted: a place on a branch, the way the branch goes there, and how thick it is. */
export interface Bite {
  at: THREE.Vector3;
  forward: THREE.Vector3;
  radius: number;
}

/** Shears that stand open around the place where they would cut. */
export function createShears() {
  const group = new THREE.Group();
  const far = createHalf(1, 20);
  const near = createHalf(-1, 23);
  group.add(far, near);
  // They are in the first picture, too small to be seen, or the game would stop for a moment when they are first needed.
  group.scale.setScalar(1e-5);
  let prepared = false;

  const place = new THREE.Vector3();
  const wanted = new THREE.Quaternion();
  const [right, up, back, normal, blades, level] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const basis = new THREE.Matrix4();
  /** From 0 for put away to 1. */
  let out = 0;
  let spread = 0.3;

  return {
    group,
    /** `closed` goes from 0 to 1. Returns whether they still move. */
    step(seconds: number, bite: Bite | undefined, closed: number, camera: THREE.Camera, calm: boolean): boolean {
      if (!prepared) {
        prepared = true;
        return true;
      }
      const was = group.visible && out > 0;
      const part = calm ? 1 : 1 - Math.exp(-FOLLOWS * seconds);
      out = lerp(out, bite ? 1 : 0, bite ? part : calm ? 1 : 1 - Math.exp(-12 * seconds));
      if (!bite && out < 0.04) {
        out = 0;
        group.visible = false;
        return was;
      }
      group.visible = true;
      let moves = out < 0.995;
      if (bite) {
        camera.matrixWorld.extractBasis(right, up, back);
        const { forward } = bite;
        // The hand comes from below, and from the side that the branch does not go to, or it would hide what falls.
        const hand = forward.dot(right) > 0.12 ? -1 : 1;
        normal.copy(back).multiplyScalar(Math.sqrt(1 - TURNED ** 2)).addScaledVector(forward, forward.dot(back) < 0 ? -TURNED : TURNED).normalize();
        blades.copy(right).multiplyScalar(-hand * 0.62).addScaledVector(up, 0.78).addScaledVector(back, -0.3);
        blades.addScaledVector(normal, -blades.dot(normal)).normalize();
        level.crossVectors(blades, normal);
        wanted.setFromRotationMatrix(basis.makeBasis(level, blades, normal));
        const first = !was;
        place.lerp(bite.at, first ? 1 : part);
        group.quaternion.slerp(wanted, first ? 1 : part);
        if (place.distanceTo(bite.at) > 1e-3 || group.quaternion.angleTo(wanted) > 0.01) moves = true;
      }
      const size = camera.position.distanceTo(place) * SIZE;
      if (bite) spread = lerp(spread, clamp(Math.atan((bite.radius / size) * 1.5 / BITES + 0.12), 0.2, 0.75), part);
      group.scale.setScalar(size * lerp(0.7, 1, out));
      // Drawn back a little towards the hand while they come and go.
      group.position.copy(place).addScaledVector(up.set(0, 1, 0).applyQuaternion(group.quaternion), -size * (BITES + (1 - out) * 0.35));
      const angle = spread * (1 - closed);
      far.rotation.z = -angle;
      near.rotation.z = angle;
      return moves;
    },
  };
}
