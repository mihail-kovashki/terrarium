import { ease, lerp } from "../math";
import { createRandom, deriveSeed } from "../random";
import type { Shape, Vec3 } from "./shape";
import { GOLDEN } from "./kit";

/** More would crowd a jar and be slow to draw. */
const MOST = 2;
/** How old the plant is when each of them comes up, from 0 to 1. */
const bornAt = (i: number): number => i * 0.16;
/** From here on one is large enough to be noticed. */
const SEEN = 0.06;

/** How many small ones can be seen beside a plant this old. */
export const countSeedlings = (elder: number): number => Array.from({ length: MOST }, (_, i) => bornAt(i)).filter((born) => elder > born + SEEN).length;

/**
 * Lets a plant seed itself as it grows old: small ones of the same colour come up beside it in its first months, and
 * flower in their turn. They belong to the plant that dropped them, and nothing about them is saved.
 */
export function seeding(grow: (seed: number, growth: number) => Shape, foot: number) {
  return (seed: number, growth: number, elder: number): Shape => {
    const own = grow(seed, growth);
    if (elder === 0) return own;
    const random = createRandom(deriveSeed(seed, 900));
    const turn = random() * Math.PI * 2;
    const parts = [own];
    for (let i = 0; i < MOST; i++) {
      const born = bornAt(i);
      const heading = turn + i * GOLDEN + lerp(-0.4, 0.4, random());
      const far = foot * lerp(2, 3, random());
      const [full, spin] = [lerp(0.55, 0.78, random()), random() * Math.PI * 2];
      if (elder <= born) continue;
      // From the same seed, because that is where a plant's colour comes from. Turned and smaller, it looks like another.
      const young = grow(seed, ease(born, born + 0.5, elder));
      parts.push(moved(young, [Math.cos(heading) * far, 0, Math.sin(heading) * far], spin, full * ease(born, born + 0.12, elder)));
    }
    return parts.length === 1 ? own : { ...joined(parts), own: own.positions.length / 3 };
  };
}

function moved({ positions, normals, anchors, ...rest }: Shape, [x, y, z]: Vec3, turn: number, scale: number): Shape {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const all = (points: Float32Array, size: number, [toX, toY, toZ]: Vec3) => {
    const to = new Float32Array(points.length);
    for (let i = 0; i < points.length; i += 3) {
      const [px, py, pz] = [points[i]!, points[i + 1]!, points[i + 2]!];
      to[i] = toX + (px * cos + pz * sin) * size;
      to[i + 1] = toY + py * size;
      to[i + 2] = toZ + (pz * cos - px * sin) * size;
    }
    return to;
  };
  return { ...rest, positions: all(positions, scale, [x, y, z]), normals: all(normals, 1, [0, 0, 0]), ...(anchors && { anchors: all(anchors, scale, [x, y, z]) }) };
}

/** Several plants as one. All of them have to come from the same `grow`. */
function joined(parts: readonly Shape[]): Shape {
  const size = parts.reduce((sum, { positions }) => sum + positions.length / 3, 0);
  /** Every list of the parts one after the other. A part without it has `empty` in its place. */
  const list = (of: (part: Shape) => Float32Array | undefined, width: number, empty: number) => {
    if (!parts.some(of)) return undefined;
    const all = new Float32Array(size * width).fill(empty);
    let at = 0;
    for (const part of parts) {
      const own = of(part);
      if (own) all.set(own, at);
      at += (part.positions.length / 3) * width;
    }
    return all;
  };
  const indices = new Uint32Array(parts.reduce((sum, part) => sum + part.indices.length, 0));
  let [at, first] = [0, 0];
  for (const part of parts) {
    for (const index of part.indices) indices[at++] = first + index;
    first += part.positions.length / 3;
  }
  const glow = list((part) => part.glow, 1, 0);
  const anchors = list((part) => part.anchors, 3, NaN);
  return {
    positions: list((part) => part.positions, 3, 0)!,
    normals: list((part) => part.normals, 3, 0)!,
    colors: list((part) => part.colors, 3, 0)!,
    indices,
    ...(glow && { glow }),
    ...(anchors && { anchors }),
  };
}
