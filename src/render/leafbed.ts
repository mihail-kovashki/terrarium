import * as THREE from "three";
import type { Find } from "../sim/finds";
import type { Item } from "../sim/items";
import { BED, bedSize, isOpen, keepsakeOf, LEAF_STEPS, RIM } from "../sim/leafbed";
import { bed, trail, underTree, type Lie } from "../sim/shapes/leafbed";
import type { Shape } from "../sim/shapes/shape";
import { soilHeight } from "../sim/soil";
import type { JarState } from "../sim/state";
import { MATERIALS, shapeGeometry } from "./shape";

/** Draws the leaves that the hedgehog gathers, from under the tree to its bed. */
export function createLeafbedView() {
  const group = new THREE.Group();
  const lying: THREE.Mesh[] = [];
  return {
    group,
    show(steps: readonly Find[], hedgehog: Item | undefined, state: JarState, water: number | undefined) {
      for (const { geometry } of lying) geometry.dispose();
      lying.length = 0;
      group.clear();
      const [tree, home] = [steps[0], steps[2]];
      if (!tree || !hedgehog) return;
      const lie: Lie = { size: bedSize(hedgehog), floor: (x, z) => soilHeight(state.soil, x, z), open: (x, z) => isOpen(state, water, x, z, hedgehog.id) };
      const { seed, plant } = tree;
      const add = (shape: Shape) => {
        if (shape.positions.length === 0) return;
        const mesh = new THREE.Mesh(shapeGeometry(shape), MATERIALS.plain);
        mesh.castShadow = mesh.receiveShadow = true;
        lying.push(mesh);
        group.add(mesh);
      };
      add(underTree(seed, plant, steps.length, lie, tree));
      if (!home) return;
      if (steps.length < BED) return add(trail(seed, plant, lie, tree, home));
      const last = steps.at(-1)!;
      const eye = Math.atan2(home.x, home.z);
      add(bed(seed, plant, lie, home, RIM, hedgehog.turn, steps.length >= LEAF_STEPS ? { eye, keepsake: keepsakeOf(last) } : undefined));
    },
  };
}
