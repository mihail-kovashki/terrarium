import { OWN_GROUND, type Bed, type Layer } from "./layers";
import { patternLines, type Pattern } from "./patterns";
import { createRandom, deriveSeed } from "./random";
import { shapeSoil, SOIL, SOIL_PRECISION, soilPoint, type Soil } from "./soil";

/** Layers that a new jar can start with, below the landscape's own ground. */
export interface SandArt {
  /** How much higher the ground lies, to make room for them. */
  rise: number;
  /** What they are made of from the bottom up, and how thick each is compared with the others. */
  layers: readonly (readonly [material: string, share: number])[];
  /** Drawn from the top of one of the layers down, before the next was poured. Its depth is a part of the way to the bottom. */
  pattern?: Pick<Pattern, "name" | "count" | "depth"> & { after: number };
}

/** How much of the landscape's own ground lies on top. */
const COVER = 0.05;
/** How uneven they are. */
const UNEVEN = 0.35;

const round = (value: number) => Math.round(value * SOIL_PRECISION) / SOIL_PRECISION;

/** Fills the ground with layers up to just below its surface, which keeps its shape. */
export function layArt(ground: Soil, seed: number, { rise, layers, pattern }: SandArt): Pick<Bed, "soil" | "layers" | "lines"> {
  const soil = shapeSoil(ground, (_x, _z, height) => Math.min(height + rise, SOIL.highest));
  const random = createRandom(deriveSeed(seed, 9300));
  const waves = layers.map(() => ({ x: (random() - 0.5) * 5, z: (random() - 0.5) * 5, phase: random() * Math.PI * 2 }));
  const laid: number[][] = layers.map(() => []);
  const cover: number[] = [];
  soil.heights.forEach((height, at) => {
    const { x, z } = soilPoint(soil.vessel, at);
    const depth = height - SOIL.lowest;
    const top = Math.min(COVER, depth / 3);
    const shares = layers.map(([, share], i) => share * (1 + UNEVEN * Math.sin(waves[i]!.x * x + waves[i]!.z * z + waves[i]!.phase)));
    const whole = shares.reduce((sum, share) => sum + share, 0);
    shares.forEach((share, i) => laid[i]!.push(round(((depth - top) * share) / whole)));
    cover.push(round(top));
  });
  const all: Layer[] = [...layers.map(([material], i) => ({ material, thickness: laid[i]! })), { material: OWN_GROUND, thickness: cover }];
  if (!pattern) return { soil, layers: all, lines: [] };
  // The ground as it was when only the lower layers were in.
  const then = { ...soil, heights: soil.heights.map((_, at) => SOIL.lowest + laid.slice(0, pattern.after).reduce((sum, layer) => sum + layer[at]!, 0)) };
  const deep = then.heights.reduce((sum, height) => sum + height, 0) / then.heights.length - SOIL.lowest;
  return { soil, layers: all, lines: patternLines(then, { ...pattern, depth: deep * pattern.depth }) };
}
