import * as THREE from "three";
import type { Find } from "../sim/finds";
import type { Item } from "../sim/items";
import { boatShape, emptyYard, floatingBoat } from "../sim/shapes/boat";
import type { Shape } from "../sim/shapes/shape";
import { soilHeight, type Soil } from "../sim/soil";
import { sizeOf, STEPS } from "../sim/craft";
import { MATERIALS, shapeGeometry } from "./shape";

/** So much of the shell is under water when it floats. */
const DRAWS = 0.03;

/** Draws what somebody small has made so far: the boat where it is built, and at last where it floats. */
export function createCraftView() {
  const group = new THREE.Group();
  const show = (shape: Shape, x: number, y: number, z: number, turn: number, size: number) => {
    const mesh = new THREE.Mesh(shapeGeometry(shape), MATERIALS.plain);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.scale.setScalar(size);
    group.add(mesh);
  };
  return {
    group,
    show(steps: readonly Find[], maker: Item | undefined, soil: Soil, water: number | undefined) {
      for (const child of group.children) (child as THREE.Mesh).geometry.dispose();
      group.clear();
      const [first, last] = [steps[0], steps.at(-1)];
      if (!first || !last || !maker) return;
      const { x, z, seed } = first;
      const size = sizeOf(maker);
      // Its work lies on the side of the glass, a little askew.
      const turn = Math.atan2(x, z) + ((seed % 100) / 100 - 0.5) * 0.7;
      const y = soilHeight(soil, x, z);
      const floor = (dx: number, dz: number) =>
        (soilHeight(soil, x + (dx * Math.cos(turn) + dz * Math.sin(turn)) * size, z + (dz * Math.cos(turn) - dx * Math.sin(turn)) * size) - y) / size;
      const away = last.x !== x || last.z !== z;
      if (!away) return show(boatShape(seed, Math.min(steps.length, STEPS), floor), x, y, z, turn, size);
      show(emptyYard(seed, floor), x, y, z, turn, size);
      const ground = soilHeight(soil, last.x, last.z);
      const floats = water !== undefined && water > ground;
      show(floatingBoat(seed), last.x, floats ? Math.max(water - DRAWS * size, ground) : ground, last.z, turn + 0.5, size);
    },
  };
}
