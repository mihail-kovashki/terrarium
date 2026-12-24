import { deriveSeed, createRandom, type Random } from "../../sim/random";
import type { Point } from "./trace";

export interface Stroke {
  /** In pixels. */
  width: number;
  /** How hard it is pressed, from 0 to 1. */
  press: number;
  /** How far the hand strays, in pixels. */
  stray?: number;
  /** Whether it starts and ends with full pressure. A quick line runs out instead. */
  firm?: boolean;
}

/** A smooth curve through random heights, from -1 to 1. */
function wander(random: Random): (at: number) => number {
  const offset = random() * 1000;
  const seed = Math.floor(random() * 2 ** 31);
  const height = (i: number) => createRandom(deriveSeed(seed, i))() * 2 - 1;
  const known = new Map<number, number>();
  const at = (i: number) => known.get(i) ?? (known.set(i, height(i)), known.get(i)!);
  return (x) => {
    const i = Math.floor(x + offset);
    const t = x + offset - i;
    return at(i) + (at(i + 1) - at(i)) * t * t * (3 - 2 * t);
  };
}

/** Points along a line at even distances, with how far along each is. */
export function evenly(points: readonly Point[], step: number): Point[] {
  const even: Point[] = [points[0]!];
  let left = step;
  for (let i = 1; i < points.length; i++) {
    let [x, y] = points[i - 1]!;
    const [tx, ty] = points[i]!;
    let way = Math.hypot(tx - x, ty - y);
    while (way >= left) {
      x += ((tx - x) * left) / way;
      y += ((ty - y) * left) / way;
      even.push([x, y]);
      way -= left;
      left = step;
    }
    left -= way;
  }
  if (points.length > 1) even.push(points.at(-1)!);
  return even;
}

/** A curve through a few points. */
export function curve(points: readonly Point[], steps = 8): Point[] {
  if (points.length < 3) return [...points];
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(i - 1, 0)]!, points[i]!, points[i + 1]!, points[Math.min(i + 2, points.length - 1)]!];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const mix = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push([mix(0), mix(1)]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

/** Draws lines as a soft pencil held by a hand: never quite where they should be, and never pressed evenly. The paper's grain is put in later. */
export function createPencil(ink: CanvasRenderingContext2D, seed: number) {
  let count = 0;
  // Round ends would lie over each other and show as a row of dots.
  ink.lineCap = "butt";
  ink.lineJoin = "round";
  return {
    line(points: readonly Point[], { width, press, stray = width * 0.7, firm = false }: Stroke): void {
      if (points.length < 2) return;
      const random = createRandom(deriveSeed(seed, count++));
      const [sideways, along, force] = [wander(random), wander(random), wander(random)];
      const step = Math.max(width * 0.9, 2);
      const way = evenly(points, step);
      const length = way.length * step;
      const taper = Math.min(length * 0.35, 46);
      let [x0, y0] = [0, 0];
      way.forEach(([x, y], i) => {
        const at = i * step;
        const px = x + sideways(at / 70) * stray + sideways(at / 17 + 50) * stray * 0.22;
        const py = y + along(at / 70) * stray + along(at / 17 + 50) * stray * 0.22;
        if (i > 0) {
          const end = firm ? 1 : Math.min(at / taper, (length - at) / taper, 1);
          const now = Math.max((0.42 + 0.58 * Math.max(end, 0)) * (0.84 + (firm ? 0.18 : 0.34) * force(at / 90) + 0.1 * force(at / 13 + 9)), 0.1);
          ink.strokeStyle = `rgba(0, 0, 0, ${Math.min(press * now, 1).toFixed(3)})`;
          ink.lineWidth = width * (0.55 + 0.45 * now);
          ink.beginPath();
          const far = Math.hypot(px - x0, py - y0) || 1;
          ink.moveTo(x0, y0);
          ink.lineTo(px + ((px - x0) / far) * 0.4, py + ((py - y0) / far) * 0.4);
          ink.stroke();
        }
        [x0, y0] = [px, py];
      });
    },
    random: () => createRandom(deriveSeed(seed, 1_000_000 + count++)),
  };
}
export type Pencil = ReturnType<typeof createPencil>;
