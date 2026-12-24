import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { addDusting } from "../src/render/shape";
import { addTurning, ARROW, motionOf, type Motion } from "../src/render/turning";

/** As text, which spoils the numbers of the shape. What the file says about its parts comes first, and is plain JSON. */
const mills = import.meta.glob<string>("../public/models/ornament-windmill-*.glb", { query: "?raw", import: "default", eager: true });

describe("a windmill", () => {
  it("brings its sails as a part of their own", () => {
    expect(Object.keys(mills)).toHaveLength(2);
    for (const file of Object.values(mills)) {
      const part = /\{[^{}]*"name":"turning"[^{}]*"translation"[^{}]*\}|\{[^{}]*"translation"[^{}]*"name":"turning"[^{}]*\}/.exec(file)?.[0];
      const { translation } = JSON.parse(part ?? "{}") as { translation?: number[] };
      // The game turns them around this point, which is the hub in front of the house.
      expect(translation?.[1]).toBeGreaterThan(0.35);
      expect(translation?.[2]).toBeGreaterThan(0.1);
    }
  });
});

describe("the parts that move", () => {
  it("move each in their own way", () => {
    expect(motionOf("ornament-windmill-wooden")).toBe("spins");
    expect(motionOf("ornament-swing-branch")).toBe("swings");
    expect(motionOf("ornament-swing-tyre")).toBe("swings");
    expect(motionOf("ornament-weathercock-post")).toBe("points");
    expect(motionOf("ornament-weathercock-roof")).toBe("points");
  });

  it("never share a program, or a swing would turn as a weathercock does and stand on its head", () => {
    const keys = (["spins", "swings", "points"] as Motion[]).map((motion) => {
      const material = new THREE.MeshStandardMaterial();
      addTurning(material, { motion, hub: new THREE.Vector3(), shaft: new THREE.Vector3(0, 0, 1), arrow: ARROW, part: new Float32Array() }, { value: new THREE.Vector3() });
      // Dust and moss go on every model, and have to keep the names apart.
      addDusting(material);
      return material.customProgramCacheKey();
    });
    expect(new Set(keys).size).toBe(3);
  });
});
