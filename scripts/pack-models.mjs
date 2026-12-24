/**
 * Packs the shape of a model to less than half its size, with meshopt, which
 * Three.js can read. `npm run build` does it to every model in dist, so the
 * files in public/models stay as Blender wrote them and nobody has to think
 * of it.
 *
 * Every triangle stays, and names and pictures are left as they are. Places
 * keep 16 bits, because things in a jar rest on these triangles. Normals keep
 * more than the usual 8, which would show as bands in the reflections of glass.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** @param {Uint8Array} file a GLB */
export async function pack(file) {
  // Only fetched here, so that playing from a clone that was just brought up to date works before the next `npm install`.
  const { Logger, NodeIO } = await import("@gltf-transform/core");
  const { ALL_EXTENSIONS, EXTMeshoptCompression } = await import("@gltf-transform/extensions");
  const { quantize, reorder } = await import("@gltf-transform/functions");
  const { MeshoptDecoder, MeshoptEncoder } = await import("meshoptimizer");
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.WARN))
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
  const model = await io.readBinary(file);
  model.setLogger(new Logger(Logger.Verbosity.WARN));
  // Packing moves the origin of every part to its middle. For a part that turns, the origin is its hub, so it is written down.
  for (const part of model.getRoot().listNodes()) if (part.getName() === "turning") part.setExtras({ ...part.getExtras(), hub: part.getTranslation() });
  await model.transform(
    reorder({ encoder: MeshoptEncoder, target: "size" }),
    quantize({ quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 14 }),
  );
  model
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  return io.writeBinary(model);
}

/** For Vite: packs the models of a finished build. */
export function packModels() {
  let folder = "";
  return {
    name: "pack-models",
    apply: "build",
    configResolved({ root, build }) {
      folder = join(root, build.outDir, "models");
    },
    async closeBundle() {
      let [before, after] = [0, 0];
      for (const name of await readdir(folder)) {
        if (!name.endsWith(".glb")) continue;
        const file = await readFile(join(folder, name));
        const packed = await pack(file);
        await writeFile(join(folder, name), packed);
        before += file.length;
        after += packed.length;
      }
      console.log(`packed the models from ${Math.round(before / 1e6)} to ${Math.round(after / 1e6)} MB`);
    },
  };
}
