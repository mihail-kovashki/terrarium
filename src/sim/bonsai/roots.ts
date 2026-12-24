import { clamp, ease, lerp } from "../math";
import { createRandom, deriveSeed } from "../random";
import { add, along, cross, dot, scale, sideOf, subtract, unit } from "../shapes/kit";
import { mix, noise, type Vec3 } from "../shapes/shape";
import { HABITS, type TreeKind } from "./kinds";
import { MOSSY, rootsFrom, Sheet } from "./shape";
import type { Limb } from "./tree";

/** Points along a root, and corners around it. */
const POINTS = 18;
const SIDES = 9;
/** The bark of a root is a little paler than that of the trunk, and this much of its thickness lies in the soil. */
const PALER = 0.25;
const SUNK = 0.42;
/** They begin this far from the middle of the trunk, in its thickness. */
const STARTS = 0.9;

export type RootsShape = Pick<Sheet, "positions" | "normals" | "colors" | "grain" | "indices">;

/**
 * The roots that a repotting has bared. They run down over the foot of the trunk and on over the soil, thinner and
 * thinner, fork, and go under. They are nothing that can be cut, so they are no limbs. `heightAt` is the soil, both
 * measured from the foot of the tree, and undefined where the pot ends. `shown` goes from 0 to 1.
 */
export function rootsShape(trunk: Limb, seed: number, now: number, shown: number, heightAt: (x: number, z: number) => number | undefined, tree: TreeKind): RootsShape {
  const sheet = new Sheet(4096);
  const { bark } = HABITS[tree];
  const { thick, all, woodAt } = rootsFrom(trunk, seed, now);

  const draw = (path: readonly Vec3[], wide: (t: number) => number, own: number): void => {
    let below: number[] = [];
    let side: Vec3 | undefined;
    let gone = 0;
    const [vertex, corner] = [sheet.size, sheet.corners];
    path.forEach((at, i) => {
      const t = i / (path.length - 1);
      const forward = unit(subtract(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!));
      side = unit(side ? along(side, forward, -dot(side, forward)) : sideOf(forward));
      const up = cross(side, forward);
      if (i > 0) gone += Math.hypot(...subtract(at, path[i - 1]!));
      const ring = Array.from({ length: SIDES }, (_, k) => {
        const angle = (k / SIDES) * Math.PI * 2;
        const [c, n] = [Math.cos(angle), Math.sin(angle)];
        const out = add(scale(side!, c), scale(up, n));
        const radius = wide(t) * lerp(0.82, 1.18, noise(own, c * 1.3 + 5, gone * 14, n * 1.3 + 5));
        const place = along(at, out, radius);
        const patch = noise(seed + 1, place[0] * 9 + 9, place[1] * 6, place[2] * 9 + 9);
        const wood = mix(mix(bark.dark, bark.pale, clamp(patch + PALER)), MOSSY, 0.75 * ease(0.35, -0.5, out[1]) * ease(0.3, 0.6, noise(own, place[0] * 16, 3, place[2] * 16)));
        const v = sheet.put(place, out, wood);
        sheet.bark(v, c * radius, n * radius, gone, bark.rough * 0.8);
        return v;
      });
      if (below.length > 0) sheet.join(below, ring);
      below = ring;
    });
    sheet.smooth(vertex, corner);
  };

  all.forEach(({ way, strong }, i) => {
    const random = createRandom(deriveSeed(seed, 900 + i));
    const [veers, longer, forksAt, forksTo] = [random(), random(), random(), random()];
    // The weak ones come to light last.
    const out = ease(0, 1, shown * 1.9 - (1 - strong) * 0.9);
    if (out === 0) return;
    /** Where it runs never changes. It only comes to light further out. */
    const run = (from: Vec3 | undefined, heading: number, length: number, wide: number, reaches: number, own: number): { path: Vec3[]; widthAt: (t: number) => number } => {
      const path: Vec3[] = [];
      const bends = (noise(own, 1, 1, 1) - 0.5) * 2.4;
      let heads = heading;
      let [x, z] = from ? [from[0], from[2]] : [Math.sin(heading) * thick * STARTS, Math.cos(heading) * thick * STARTS];
      const widthAt = (t: number) => wide * (1 - t) ** 0.75 + 0.0025;
      const step = length / POINTS;
      const count = Math.max(Math.round(POINTS * reaches), 5);
      for (let k = 0; k <= count; k++) {
        const t = k / count;
        const soil = heightAt(x, z);
        if (soil === undefined) break;
        const winds = (noise(own, (k / POINTS) * 5, 2, 2) - 0.5) * thick * 0.09 * (1 - t);
        // It comes out of the wood, lies on that and then on the soil, and goes under at its end.
        const inside = from ? 0 : wide * 2.4 * ease(0.24, 0, k / POINTS);
        path.push([x, Math.max(soil, woodAt(x, z)) + winds + widthAt(t) * (1 - 2 * SUNK) - inside - 0.022 * ease(0.6, 1, t), z]);
        heads += bends / POINTS + (noise(own, (k / POINTS) * 7, 7, 1) - 0.5) * 0.42;
        x += Math.sin(heads) * step;
        z += Math.cos(heads) * step;
      }
      return { path, widthAt };
    };
    const own = deriveSeed(seed, 950 + i * 2);
    const long = thick * lerp(0.7, 2.2, strong) + (0.1 + 0.34 * strong) * lerp(0.85, 1.15, longer);
    const wide = Math.min(thick * lerp(0.2, 0.36, strong), 0.048) * lerp(0.5, 1, out);
    const { path, widthAt } = run(undefined, Math.atan2(way[0], way[2]) + (veers - 0.5) * 0.7, long, wide, lerp(0.45, 1, out), own);
    if (path.length < 4) return;
    draw(path, widthAt, own);
    const at = Math.round(POINTS * lerp(0.38, 0.55, forksAt));
    if (at > path.length - 4) return;
    const [a, b] = [path[at - 1]!, path[at]!];
    const side = forksTo < 0.5 ? -1 : 1;
    const twin = run(b, Math.atan2(b[0] - a[0], b[2] - a[2]) + side * lerp(0.5, 0.9, forksTo), long * 0.55, widthAt(at / (path.length - 1)) * 0.75, lerp(0.3, 1, out), own + 1);
    if (twin.path.length >= 4) draw(twin.path, twin.widthAt, own + 1);
  });

  const { size, corners } = sheet;
  return {
    positions: sheet.positions.subarray(0, size * 3),
    normals: sheet.normals.subarray(0, size * 3),
    colors: sheet.colors.subarray(0, size * 3),
    grain: sheet.grain.subarray(0, size * 4),
    indices: sheet.indices.subarray(0, corners),
  };
}
