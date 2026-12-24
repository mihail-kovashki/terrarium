import * as THREE from "three";
import { groundHeight, type Ground } from "../sim/ground";
import { MATURE_MS } from "../sim/growth";
import type { Item } from "../sim/items";
import { itemShape } from "../sim/shapes";
import { fitPlant } from "../sim/shapes/fit";
import type { Shape } from "../sim/shapes/shape";
import { groundOf, onWater } from "../sim/surface";
import { setShape, shapeGeometry } from "./shape";

/** How much of it can be seen at most. Less is lost on snow, and more looks like a plant that is there. */
const FAINT = 0.42;

/**
 * The same plant as it will be when it is full-grown, drawn as faintly as
 * something one only imagines. It throws no shadow and can't be picked.
 */
export function createFullSizeView() {
  const group = new THREE.Group();
  group.visible = false;
  // Its nearest side is found first, or every leaf behind another would show through and add up.
  const nearest = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, transparent: true });
  const faint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, emissive: "#fff6dc", emissiveIntensity: 0.16 });
  let known: { look: string; shape: Shape; geometry: THREE.BufferGeometry } | undefined;
  let at = "";
  let rests = 0;

  return {
    group,
    /** Stands where the plant is now, on whatever is there. */
    follow(item: Item, ground: Ground, water: number | undefined) {
      const look = `${item.kind} ${item.seed}`;
      if (known?.look !== look) {
        known?.geometry.dispose();
        const shape = itemShape(item.kind, item.seed, MATURE_MS);
        known = { look, shape, geometry: shapeGeometry(shape) };
        at = "";
        group.clear();
        [nearest, faint].forEach((material, i) => {
          const mesh = new THREE.Mesh(known!.geometry, material);
          mesh.renderOrder = 1 + i / 2;
          mesh.frustumCulled = false;
          mesh.raycast = () => {};
          group.add(mesh);
        });
      }
      const { x, z, turn, scale, tilt, lift } = item;
      const place = [x, z, turn, scale, tilt, lift, water].join();
      // The hand comes first, so the heaviest plants are laid over the ground less often than they move.
      if (place === at || performance.now() < rests) return;
      at = place;
      const started = performance.now();
      const under = groundOf(item, ground);
      setShape(known.geometry, { ...known.shape, ...fitPlant(onWater(known.shape, item, under, water), item, under) });
      group.position.set(x, groundHeight(under, x, z) + lift, z);
      rests = performance.now() + 4 * (performance.now() - started);
    },
    /** From 0, where nothing shows, to 1. */
    show(strength: number) {
      group.visible = strength > 0;
      faint.opacity = strength * FAINT;
    },
  };
}
