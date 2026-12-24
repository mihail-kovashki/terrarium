import type { Turning } from "../species";
import { lerp, smooth } from "../math";

/**
 * A shape as plain numbers, ready for any renderer. It stands at
 * the origin, y is up, and its base is at y = 0.
 */
export interface Shape {
  positions: Float32Array;
  normals: Float32Array;
  /** Linear RGB, one colour for each vertex. */
  colors: Float32Array;
  indices: Uint32Array;
  /** Where each vertex is on its model's pictures, for shapes made in Blender. */
  uvs?: Float32Array;
  /** How easily it moves in the wind, from 0 to 1. Left out for stiff things. */
  sways?: number;
  /** How far each vertex hangs below what it is pegged to. Left out when nothing in it is cloth. */
  hangs?: Float32Array;
  /** 1 for each vertex of a part that turns by itself, such as a mill's sails. Left out when nothing does. */
  turning?: Float32Array;
  /** What things rest on in its place, and how it rests itself. For a model whose looks were improved after jars with it were saved. */
  lying?: Shape;
  /** What its leaves turn to in autumn. Left out for what never changes. */
  turns?: Exclude<Turning, "never">;
  /** How much of its own colour each vertex gives off as light, from 0. Left out when nothing glows. */
  glow?: Float32Array;
  /**
   * For each vertex of a leaf, the point where the leaf is attached, and
   * otherwise NaN. A leaf tilts as a whole on uneven ground, and never stretches.
   */
  anchors?: Float32Array;
  /**
   * What hangs on each anchor is a cushion that lies on the ground. It stands
   * out from a slope and follows what is under it, and never stretches. An
   * anchor above the ground is where a stalk starts, which grows straight up.
   */
  drapes?: boolean;
  /** How many of the vertices, from the first, are the plant itself. The others are seedlings beside it. Left out when it has none. */
  own?: number;
}

export type Vec3 = readonly [x: number, y: number, z: number];

const LOOSE: Vec3 = [NaN, NaN, NaN];

/** Collects vertices and triangles, then packs them. */
export class ShapeBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly anchors: number[] = [];
  private anchor: Vec3 = LOOSE;
  private anchored = false;
  private readonly glows: number[] = [];
  private glowing = false;

  /** Everything added by `add` belongs to one leaf, attached at this point. */
  leaf(anchor: Vec3, add: () => void): void {
    this.anchor = anchor;
    this.anchored = true;
    add();
    this.anchor = LOOSE;
  }

  /** How many vertices there are so far. */
  get size(): number {
    return this.positions.length / 3;
  }

  /** Adds a vertex and returns its index. The normal does not need unit length. */
  vertex(position: Vec3, normal: Vec3, color: Vec3, glow = 0): number {
    const length = Math.hypot(...normal) || 1;
    this.positions.push(...position);
    this.normals.push(normal[0] / length, normal[1] / length, normal[2] / length);
    this.colors.push(...color);
    this.anchors.push(...this.anchor);
    this.glows.push(glow);
    if (glow > 0) this.glowing = true;
    return this.positions.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /** Joins vertices added row by row into a sheet of triangles. */
  grid(vertices: readonly number[], columns: number): void {
    for (let i = 0; i + columns < vertices.length; i++) {
      if ((i + 1) % columns === 0) continue;
      const [a, b] = [vertices[i]!, vertices[i + 1]!];
      const [c, d] = [vertices[i + columns]!, vertices[i + columns + 1]!];
      this.triangle(a, b, c);
      this.triangle(b, d, c);
    }
  }

  build(): Shape {
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      colors: new Float32Array(this.colors),
      indices: new Uint32Array(this.indices),
      ...(this.glowing && { glow: new Float32Array(this.glows) }),
      ...(this.anchored && { anchors: new Float32Array(this.anchors) }),
    };
  }
}

/** An sRGB colour such as "#7fa35a", as linear RGB. */
export function linear(hex: string): Vec3 {
  const channel = (at: number) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
}

export function mix(a: Vec3, b: Vec3, amount: number): Vec3 {
  const t = Math.min(Math.max(amount, 0), 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Smooth, repeatable noise from 0 to 1. */
export function noise(seed: number, x: number, y: number, z: number): number {
  const corner = (cx: number, cy: number, cz: number) => {
    let h = Math.imul(cx, 0x27d4eb2d) ^ Math.imul(cy, 0x165667b1) ^ Math.imul(cz, 0x9e3779b1) ^ seed;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [smooth(x - ix), smooth(y - iy), smooth(z - iz)];
  const slice = (cz: number) =>
    lerp(
      lerp(corner(ix, iy, cz), corner(ix + 1, iy, cz), u),
      lerp(corner(ix, iy + 1, cz), corner(ix + 1, iy + 1, cz), u),
      v,
    );
  return lerp(slice(iz), slice(iz + 1), w);
}
