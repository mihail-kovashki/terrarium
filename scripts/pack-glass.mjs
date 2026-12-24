/**
 * Packs the glass of the vessels, so that it takes about a quarter of the
 * download. The jar is the first thing every new player waits for.
 *
 *   npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
 *   node scripts/pack-glass.mjs                    all of them
 *   node scripts/pack-glass.mjs public/models/jar.glb
 *
 * Run it after a script in assets-src/ has made a vessel again. A file that is
 * packed already is left alone. Every triangle stays, places are kept to a
 * tenth of a millimetre or better, and normals finely enough for reflections.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { quantize, reorder } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const MODELS = "public/models";
const named = process.argv.slice(2);
const files = named.length > 0 ? named : readdirSync(MODELS).filter((file) => /^(jar|vessel-.*)\.glb$/.test(file)).map((file) => join(MODELS, file));

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

for (const file of files) {
  const before = readFileSync(file);
  const model = await io.readBinary(before);
  if (model.getRoot().listExtensionsUsed().some(({ extensionName }) => extensionName === EXTMeshoptCompression.EXTENSION_NAME)) {
    console.log(`${file} is packed already`);
    continue;
  }
  // The usual way of packing keeps normals in 8 bits, which would show as bands in the reflections.
  await model.transform(reorder({ encoder: MeshoptEncoder, target: "size" }), quantize({ quantizePosition: 14, quantizeNormal: 14, quantizeTexcoord: 14 }));
  model
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const after = await io.writeBinary(model);
  writeFileSync(file, after);
  console.log(`${file}: ${Math.round(before.length / 1000)} KB, now ${Math.round(after.length / 1000)} KB`);
}
