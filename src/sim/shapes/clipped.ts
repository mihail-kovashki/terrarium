import type { Random } from "../random";
import { add, along, between, cross, GOLDEN, lerp, scale, subtract, unit } from "./kit";
import type { ShapeBuilder, Vec3 } from "./shape";

/** A solid mass of leaves around an upright axis, such as a clipped shrub or a cypress. */
export interface Body {
  /** Where its axis is, from the bottom at 0 to the top at 1. */
  axis(t: number): Vec3;
  /** How far it reaches from there. */
  radius(t: number, angle: number): number;
  /** How finely its dark heart is made. */
  rings: number;
  sides: number;
}

/** A place on the outside of the mass. */
export interface Place {
  at: Vec3;
  /** Straight out of the mass. */
  out: Vec3;
  /** Up along its surface. */
  up: Vec3;
  t: number;
  angle: number;
}

function place(body: Body, t: number, angle: number): Place {
  const point = (s: number, a: number) => along(body.axis(s), [Math.cos(a), 0, Math.sin(a)], body.radius(s, a));
  const rise = subtract(point(Math.min(t + 0.015, 1), angle), point(Math.max(t - 0.015, 0), angle));
  const round = subtract(point(t, angle + 0.05), point(t, angle - 0.05));
  const out = cross(rise, round);
  // At a pole there is no way round, so it faces along the axis.
  const pole: Vec3 = [0, t > 0.5 ? 1 : -1, 0];
  return { at: point(t, angle), out: Math.hypot(...out) > 1e-9 ? unit(out) : pole, up: unit(rise), t, angle };
}

/** The dark inside, which fills the gaps between the leaves. It lies a little below them. */
export function heart(shape: ShapeBuilder, body: Body, inset: number, color: (place: Place) => Vec3): void {
  const inner: Body = { ...body, radius: (t, angle) => body.radius(t, angle) * inset };
  let below: number[] = [];
  for (let ring = 0; ring <= body.rings; ring++) {
    const row = Array.from({ length: body.sides }, (_, s) => {
      const spot = place(inner, ring / body.rings, (s / body.sides) * Math.PI * 2);
      return shape.vertex(spot.at, along(spot.out, [0, 1, 0], 0.3), color(spot));
    });
    for (let s = 0; s < below.length; s++) {
      const next = (s + 1) % body.sides;
      shape.triangle(below[s]!, row[s]!, below[next]!);
      shape.triangle(below[next]!, row[s]!, row[next]!);
    }
    below = row;
  }
}

/** Heights and directions that the outside is measured at. */
const [SLICES, AROUND] = [48, 24];

/** Spreads leaves evenly over the outside, however its shape swells and narrows. */
export function cover(body: Body, count: number, random: Random, draw: (place: Place, index: number) => void): void {
  // Measured once and then read off between those points, because working out a radius can be slow.
  const radii = Array.from({ length: SLICES + 1 }, (_, i) => Array.from({ length: AROUND }, (_unused, a) => body.radius(i / SLICES, (a / AROUND) * Math.PI * 2)));
  const measured: Body = {
    ...body,
    radius(t, angle) {
      const [y, x] = [Math.min(t * SLICES, SLICES - 1e-6), ((angle / (Math.PI * 2)) % 1 + 1) % 1 * AROUND];
      const [i, a] = [Math.floor(y), Math.floor(x) % AROUND];
      const beside = (a + 1) % AROUND;
      return lerp(lerp(radii[i]![a]!, radii[i]![beside]!, x % 1), lerp(radii[i + 1]![a]!, radii[i + 1]![beside]!, x % 1), y % 1);
    },
  };
  // How much of the surface lies below each height.
  const wide = radii.map((ring) => ring.reduce((sum, r) => sum + r, 0) / AROUND);
  const areas = [0];
  for (let i = 0; i < SLICES; i++) {
    const rise = body.axis((i + 1) / SLICES)[1] - body.axis(i / SLICES)[1];
    areas.push(areas[i]! + (wide[i]! + wide[i + 1]!) * Math.hypot(wide[i + 1]! - wide[i]!, rise));
  }
  const turn = random() * Math.PI * 2;
  let slice = 0;
  for (let i = 0; i < count; i++) {
    const wanted = ((i + random()) / count) * areas[SLICES]!;
    while (slice < SLICES - 1 && areas[slice + 1]! < wanted) slice++;
    const part = (wanted - areas[slice]!) / (areas[slice + 1]! - areas[slice]! || 1);
    draw(place(measured, Math.min((slice + part) / SLICES, 1), turn + i * GOLDEN + between(random, -0.3, 0.3)), i);
  }
}

/** A direction along the surface, turned from straight up by an angle, and lifted off it. */
export function lifted({ out, up }: Place, angle: number, lift: number): Vec3 {
  const flat = add(scale(up, Math.cos(angle)), scale(cross(out, up), Math.sin(angle)));
  return unit(along(flat, out, lift));
}
