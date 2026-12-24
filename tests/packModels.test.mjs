import { readdirSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { expect, it } from "vitest";
import { pack } from "../scripts/pack-models.mjs";
import { modelLoader, unpacked } from "../src/render/packed";
import { axisOf } from "../src/render/turning";

const shapeOf = async (file) => {
  const { scene } = await modelLoader.parseAsync(new Uint8Array(file).buffer, "");
  const shape = unpacked(scene.getObjectByProperty("type", "Mesh"));
  shape.computeBoundingBox();
  const place = shape.getAttribute("position");
  const index = shape.index;
  let area = 0;
  const triangle = new THREE.Triangle();
  for (let i = 0; i < index.count; i += 3) {
    triangle.setFromAttributeAndIndices(place, index.getX(i), index.getX(i + 1), index.getX(i + 2));
    area += triangle.getArea();
  }
  return { triangles: index.count / 3, area, box: shape.boundingBox };
};

it("packs a model into a third, and it comes out as it was", async () => {
  const file = readFileSync("public/models/jar.glb");
  const packed = await pack(file);
  expect(packed.length).toBeLessThan(file.length / 3);
  const [before, after] = [await shapeOf(file), await shapeOf(packed)];
  expect(after.triangles).toBe(before.triangles);
  expect(after.area).toBeCloseTo(before.area, 3);
  expect(after.box.min.distanceTo(before.box.min)).toBeLessThan(1e-4);
  expect(after.box.max.distanceTo(before.box.max)).toBeLessThan(1e-4);
});

it("leaves what turns by itself its hub and its shaft", async () => {
  // Read from what the file says about its parts, because the pictures in it need a browser.
  const axis = (file) => {
    const { nodes } = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + file.readUInt32LE(12))));
    const { translation, rotation = [0, 0, 0, 1], extras } = nodes.find(({ name }) => name === "turning");
    const part = new THREE.Object3D();
    part.position.set(...translation);
    part.quaternion.set(...rotation);
    return axisOf(Object.assign(part, { userData: extras ?? {} }));
  };
  let turning = 0;
  for (const name of readdirSync("public/models").filter((name) => /^ornament-(windmill|swing|weathercock)-/.test(name))) {
    const file = readFileSync(`public/models/${name}`);
    const [before, after] = [axis(file), axis(Buffer.from(await pack(file)))];
    expect(after.hub.distanceTo(before.hub), name).toBeLessThan(1e-6);
    expect(after.shaft.distanceTo(before.shaft), name).toBeLessThan(1e-5);
    turning++;
  }
  expect(turning).toBeGreaterThan(1);
});
