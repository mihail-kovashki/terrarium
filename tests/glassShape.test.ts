import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createGlass, createGlassShape } from "../src/render/glass";
import { VESSELS } from "../src/sim/vessels";
import { isWall } from "../src/sim/wall";

describe("the plain shape in the place of the glass", () => {
  it.each([...VESSELS.values()])("is met where the glass is: $name", (vessel) => {
    const [glass, shape] = [createGlass(vessel), createGlassShape(vessel)];
    const met = (ray: THREE.Raycaster, object: THREE.Object3D) =>
      ray.intersectObject(object, true).find(({ point: { x, y, z } }) => isWall(vessel, x, y, z))?.point;
    for (let i = 0; i < 24; i++) {
      const from = new THREE.Vector3(Math.sin(i) * 7, 1 + (i % 4), Math.cos(i) * 7);
      const to = new THREE.Vector3(Math.sin(i * 5) * 0.4, vessel.rim * (0.2 + 0.5 * ((i * 0.37) % 1)), Math.cos(i * 3) * 0.4);
      const ray = new THREE.Raycaster(from, to.sub(from).normalize());
      expect(met(ray, shape)!.distanceTo(met(ray, glass)!)).toBeLessThan(0.02);
    }
  });
});
