import type { ItemKind } from "../items";
import { createRandom } from "../random";
import { between, cross, ease, lerp, subtract } from "./kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** Only beside these is it a clam of the reef. Everywhere else under water it is a mussel. */
const REEF: ReadonlySet<ItemKind> = new Set(["anemone", "brain-coral", "coral", "sea-fan"]);
export const inReef = (on: ItemKind | undefined): boolean => on !== undefined && REEF.has(on);

/** What a clam shows when it opens. */
const MANTLES = [["#1746b8", "#35c6e8"], ["#0f7f8c", "#7df0cf"], ["#5a35b0", "#4fb4f2"]] as const;
const [ROWS, COLUMNS] = [10, 49];

/**
 * A shell with two halves that stands on its hinge in the sand, as they do.
 * `open` goes from 0, when there is only a chink, to 1. A clam then spreads its
 * bright lips over the edges, and a mussel only shows a pale one. It leans
 * towards z, so that whoever looks from there sees into it.
 */
export function clam(seed: number, on: ItemKind | undefined, open: number): Shape {
  const random = createRandom(seed);
  const shape = new ShapeBuilder();
  const reef = inReef(on);
  const [deep, bright] = (reef ? MANTLES[Math.floor(random() * MANTLES.length)]! : ["#a9707c", "#f3c9c4"]).map(linear) as [Vec3, Vec3];
  const [low, high] = (reef ? ["#a99a86", "#f1eadb"] : ["#1f2430", "#5d6072"]).map(linear) as [Vec3, Vec3];
  const inside = linear(reef ? "#f7f1e6" : "#cfd3e2");
  const size = between(random, 0.092, 0.108);
  const wide = size * (reef ? 0.92 : 0.62);
  const lean = lerp(0.07, reef ? 0.62 : 0.4, open);
  const bulge = size * (reef ? 0.36 : 0.26);
  /** How far the edge swings to and fro. Both halves do it together, so they fit when they are closed. */
  const wave = (side: number) => (reef ? size * 0.13 * Math.sin(side * 7.6) * (1 - side ** 4 * 0.5) : 0);

  /** A place on one half: `t` from the hinge to the edge, `side` from -1 to 1 along it. */
  const place = (half: 1 | -1, t: number, side: number): Vec3 => {
    const angle = side * (reef ? 1.25 : 1.32);
    const rib = reef ? Math.cos(side * 7.6 * 2 + 0.6) * 0.012 * size * t * 8 : 0;
    const up = Math.cos(angle) * size * t * (reef ? 1 : 1.12);
    const out = bulge * Math.sin(Math.PI * Math.min(t * 0.86 + 0.1, 1)) * Math.cos(angle * 0.9) + rib;
    // It turns about its hinge.
    const [y, z] = [up * Math.cos(lean) - out * Math.sin(lean), up * Math.sin(lean) + out * Math.cos(lean)];
    return [Math.sin(angle) * wide * t ** 0.8, y - size * 0.1, half * z + wave(side) * t ** 3];
  };

  const leaning = reef ? 0.62 : 0.72;
  const tip = ([x, y, z]: Vec3): Vec3 => [x, y * Math.cos(leaning) - z * Math.sin(leaning) + bulge * 0.35, z * Math.cos(leaning) + y * Math.sin(leaning) - size * 0.3];

  /** A sheet through `upright`, with its normals to the side that `half` says. */
  const sheet = (rows: number, half: 1 | -1, upright: (t: number, side: number) => Vec3, color: (t: number, side: number) => Vec3) => {
    const at = (t: number, side: number) => tip(upright(t, side));
    const vertices: number[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const [t, side] = [row / (rows - 1), ((column / (COLUMNS - 1)) * 2 - 1) * half];
        const step = 0.02;
        const along = subtract(at(t, Math.min(side + step, 1)), at(t, Math.max(side - step, -1)));
        const up = subtract(at(Math.min(t + step, 1), side), at(Math.max(t - step, 0), side));
        const normal = cross(along, up);
        const flat = Math.hypot(...normal) < 1e-12;
        vertices.push(shape.vertex(at(t, side), flat ? [0, 0, half] : [normal[0] * half, normal[1] * half, normal[2] * half], color(t, side)));
      }
    }
    shape.grid(vertices, COLUMNS);
  };

  for (const half of [1, -1] as const) {
    sheet(ROWS, half, (t, side) => place(half, t, side), (t, side) => {
      const ring = 0.5 + 0.5 * Math.sin(t * (reef ? 34 : 46) + side * 1.5);
      return mix(mix(low, high, ease(0, 1, t) * 0.75 + 0.25 * ring), inside, ease(0.93, 1, t) * 0.7);
    });
    // The lip lies on the edge, and reaches in to the slit in the middle.
    const reach = lerp(0.25, 1, open);
    sheet(7, half, (t, side) => {
      const edge = place(half, 0.985, side);
      const ruffle = reef ? Math.sin(side * 26 + half) * size * 0.028 * Math.sin(Math.PI * Math.min(t + 0.25, 1)) * reach : 0;
      const middle = wave(side) * 0.9 - half * size * 0.004;
      const over = reef ? size * 0.05 * reach * Math.sin(Math.PI * t * 0.8) : 0;
      return [edge[0] * (1 - 0.08 * t), edge[1] * (1 - 0.1 * t) - size * (reef ? 0.12 : 0.3) * t ** 1.6 * reach + over + ruffle, lerp(edge[2], middle, t)];
    }, (t, side) => {
      const spots = reef ? Math.max(Math.sin(side * 31 + t * 5 + seed) * Math.sin(t * 13 + side * 9), 0) ** 2 : 0;
      return mix(mix(deep, bright, Math.min(ease(0.55, 0, t) + spots * 0.8, 1)), linear("#10131f"), ease(0.8, 1, t) * 0.8);
    });
  }
  return shape.build();
}
