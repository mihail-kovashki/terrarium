import * as THREE from "three";
import type { GroundSound, Landscape } from "../landscape";
import { createRandom, deriveSeed } from "../sim/random";
import { bend, between, blade, lerp } from "../sim/shapes/kit";
import { linear, mix, ShapeBuilder, type Vec3 } from "../sim/shapes/shape";
import { soilHeight, type Soil } from "../sim/soil";
import type { Sprig } from "../sim/spread";
import { MATERIALS, shapeGeometry } from "./shape";

/** Two colours for each kind of place, so that not every plant has the same around it. */
const COLORS: Partial<Record<NonNullable<Landscape["seasons"]>, readonly [string, string]>> = {
  woodland: ["#f7f3e8", "#9a8fd6"],
  meadow: ["#6f8fd8", "#efc84a"],
  heights: ["#5a6fc4", "#f3dfe8"],
  mild: ["#f6f0e2", "#e79ab0"],
  tropics: ["#f8f2e6", "#e8825f"],
};
/** Where the ground is bare sand, stone or snow, nothing spreads over it. */
const GROWS_ON: ReadonlySet<GroundSound> = new Set<GroundSound>(["soil", "leaves"]);
export const spreadsIn = ({ seasons, ground }: Landscape): boolean => seasons !== undefined && COLORS[seasons] !== undefined && GROWS_ON.has(ground.sound ?? "soil");

const [HEART, LEAF, FRESH] = [linear("#e6b93c"), linear("#55753a"), linear("#8fae5a")];

/** Draws the small flowers around grown plants, all of them as one thing. */
export function createSpreadView(state: { seed: number }) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), MATERIALS.plain);
  mesh.receiveShadow = true;
  mesh.visible = false;
  return {
    mesh,
    show(sprigs: readonly Sprig[], soil: Soil, look: Landscape) {
      mesh.geometry.dispose();
      mesh.visible = sprigs.length > 0;
      if (!mesh.visible) return void (mesh.geometry = new THREE.BufferGeometry());
      const colors = (COLORS[look.seasons!] ?? COLORS.woodland!).map(linear);
      const shape = new ShapeBuilder();
      for (const sprig of sprigs) addSprig(shape, sprig, soilHeight(soil, sprig.x, sprig.z), colors[deriveSeed(state.seed, sprig.by) % 2]!);
      mesh.geometry = shapeGeometry(shape.build());
    },
  };
}

/** A star of petals on a short stalk over three small leaves. */
function addSprig(shape: ShapeBuilder, { x, z, seed, open }: Sprig, y: number, petals: Vec3): void {
  const random = createRandom(seed);
  const size = between(random, 1.05, 1.6) * lerp(0.35, 1, open);
  const turn = random() * Math.PI * 2;
  for (let i = 0; i < 3; i++) {
    const heading = turn + i * 2.1 + random() * 0.5;
    blade(shape, bend([x, y - 0.002, z], 3, 0.03 * size, () => heading, (t) => 0.7 - 0.9 * t), { width: (t) => 0.009 * size * Math.sin(Math.PI * Math.min(t * 0.8 + 0.18, 1)), color: (t) => mix(LEAF, FRESH, t) });
  }
  // The leaves come first.
  const flower = Math.min(Math.max((open - 0.4) / 0.6, 0), 1);
  if (flower === 0) return;
  const top: Vec3 = [x + Math.cos(turn) * 0.006, y + 0.032 * size, z + Math.sin(turn) * 0.006];
  blade(shape, [[x, y, z], top], { width: () => 0.0018, color: () => FRESH });
  const count = 6;
  const heart = mix(petals, HEART, 0.85);
  for (let i = 0; i < count; i++) {
    const heading = turn + (i / count) * Math.PI * 2;
    // Closed at first, and then nearly flat.
    blade(shape, bend(top, 3, 0.0165 * size, () => heading, (t) => lerp(1.4, 0.35, flower) - 0.3 * t), {
      width: (t) => 0.0062 * size * Math.sin(Math.PI * Math.min(t * 0.72 + 0.2, 1)),
      color: (t) => mix(heart, petals, Math.min(t * 2.6, 1)),
      glow: 0.12,
    });
  }
}
