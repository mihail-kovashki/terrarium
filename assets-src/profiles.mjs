// Prints the shape of every vessel with glass of its own from src/sim/vessels.ts, for vessel.py to follow.
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL("../src/sim/vessels.ts", import.meta.url))],
  bundle: true,
  format: "esm",
  write: false,
});
const { VESSELS } = await import(`data:text/javascript,${encodeURIComponent(outputFiles[0].text)}`);
const shapes = [...VESSELS.values()].filter(({ glass }) => glass?.startsWith("vessel-"));
console.log(JSON.stringify(Object.fromEntries(shapes.map(({ name, outer, inner, base = 0 }) => [name, { outer, inner, table: -base }]))));
