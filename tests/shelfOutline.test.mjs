import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";
import { expect, it } from "vitest";
import { wideOf } from "../src/app/shelfOutline";
import { SIDE } from "../src/render/portrait";
import { VESSELS } from "../src/sim/vessels";

it("keeps as much room on the shelf as the picture of a jar will take, or its neighbours would move when it comes", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  let measured = 0;
  for (const vessel of VESSELS.values()) {
    if (!vessel.glass) continue;
    const model = await io.readBinary(new Uint8Array(readFileSync(`public/models/${vessel.glass}.glb`)));
    await model.transform(dequantize());
    let reach = 0;
    for (const node of model.getRoot().listNodes()) {
      const world = node.getWorldMatrix();
      for (const part of node.getMesh()?.listPrimitives() ?? []) {
        const places = part.getAttribute("POSITION");
        for (let i = 0; i < places.getCount(); i++) {
          const [x, y, z] = places.getElement(i, []);
          reach = Math.max(reach, Math.abs(world[0] * x + world[4] * y + world[8] * z + world[12]));
        }
      }
    }
    // A picture is as wide as the glass with its foot, and some room beside it.
    expect(Math.abs(wideOf(vessel) - 2 * (reach + SIDE)), vessel.name).toBeLessThan(0.05);
    measured++;
  }
  expect(measured).toBeGreaterThan(3);
});
