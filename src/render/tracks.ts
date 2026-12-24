import * as THREE from "three";
import type { Landscape } from "../landscape";
import { groundHeight, type Ground } from "../sim/ground";
import { soilHeight } from "../sim/soil";
import type { Spot } from "../sim/whereabouts";

/** Somebody's way from home to where they are. */
export interface Walk {
  from: Spot;
  to: Spot;
  /** How large they are. */
  scale: number;
  model: string;
}

/** So many prints at most for one way. */
const MOST = 30;
/** How far apart the prints of each are, how far beside the line, and how large, in units. */
const GAITS: readonly { who: RegExp; step: number; beside: number; long: number; wide: number }[] = [
  { who: /-mouse-/, step: 0.045, beside: 0.022, long: 0.018, wide: 0.01 },
  { who: /-tortoise-/, step: 0.04, beside: 0.055, long: 0.016, wide: 0.014 },
  { who: /./, step: 0.055, beside: 0.034, long: 0.022, wide: 0.014 },
];
/** They end this far from the feet, or they would come out from under them. */
const CLEAR = 0.1;
/** What stands out of the ground by more than this has no prints on it. */
const LOW = 0.004;
/** Just above the ground. */
const ABOVE = 0.012;
/** The slope of the ground is measured this far around a print. */
const NEAR = 0.02;
/** The way is a little bent, as nobody walks along a ruler. */
const BEND = 0.12;

/** Small prints in snow or sand. They are thin shapes that lie on the ground, and nothing of them is kept. */
export function createTracks() {
  const group = new THREE.Group();
  const shape = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  const prints = new THREE.InstancedMesh(shape, material, MOST * 4);
  prints.count = 0;
  prints.frustumCulled = false;
  group.add(prints);
  const [normal, side, ahead] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const matrix = new THREE.Matrix4();

  return {
    group,
    /** Lays the prints for these ways, and takes all others away. */
    lay(walks: readonly Walk[], tops: Ground, look: Landscape): void {
      const { soil } = tops;
      const height = (x: number, z: number) => soilHeight(soil, x, z);
      let count = 0;
      for (const { from, to, scale, model } of walks) {
        const { step, beside, long, wide } = GAITS.find(({ who }) => who.test(model))!;
        const [dx, dz] = [to.x - from.x, to.z - from.z];
        const far = Math.hypot(dx, dz);
        const clear = CLEAR * scale;
        const steps = Math.min(Math.floor((far - clear) / (step * scale)), MOST);
        for (let i = 0; i <= steps && count < MOST * 4; i++) {
          const t = ((far - clear) * i) / Math.max(steps, 1) / far;
          const bent = Math.sin(t * Math.PI) * BEND * far;
          const lean = Math.cos(t * Math.PI) * Math.PI * BEND;
          ahead.set(dx / far - (dz / far) * lean, 0, dz / far + (dx / far) * lean).normalize();
          const off = (i % 2 ? 1 : -1) * beside * scale;
          const x = from.x + dx * t - (dz / far) * bent - ahead.z * off;
          const z = from.z + dz * t + (dx / far) * bent + ahead.x * off;
          const y = height(x, z);
          // Not on a stone, and not under water.
          if (groundHeight(tops, x, z) - y > LOW || (tops.water !== undefined && y < tops.water)) continue;
          normal.set(height(x - NEAR, z) - height(x + NEAR, z), 2 * NEAR, height(x, z - NEAR) - height(x, z + NEAR)).normalize();
          side.crossVectors(normal, ahead).normalize();
          ahead.crossVectors(side, normal);
          matrix.makeBasis(side, normal, ahead).scale(new THREE.Vector3(wide * scale, 1, long * scale));
          matrix.setPosition(x + normal.x * ABOVE, y + normal.y * ABOVE, z + normal.z * ABOVE);
          prints.setMatrixAt(count++, matrix);
        }
      }
      prints.count = count;
      prints.instanceMatrix.needsUpdate = true;
      material.color.set(look.ground.sound === "snow" ? "#3f5486" : "#4a3420");
    },
  };
}
