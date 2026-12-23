import { createRandom, deriveSeed, type Random } from "../random";
import { along, between, ease, lerp, scale, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Brain coral",
  group: "water",
  foot: 0.28,
  sways: 0,
  rustle: { brushes: 2, spread: 0.1, frequency: 900, fade: 0.05, level: 0.12 },
  grow: brainCoral,
} satisfies Species;

const GROOVE = linear("#5f7a4c");
const WALL = linear("#97945a");
const RIDGE = linear("#cdb983");
const EARTH = linear("#5d5636");

const RINGS = 30;
/** How far down it goes from the top, in radians. A little past the widest part, into the ground. */
const DOWN = 1.7;
/** How far ridges stand out, as a share of the radius. */
const RELIEF = 0.05;

/** The maze is worked out on a square of this many cells. */
const CELLS = 58;
/** How many cells lie from the middle of one groove to the next, and how far a cell feels its neighbours. */
const PERIOD = 5.4;
const FEELS = 4;

/**
 * A maze of ridges (1) and grooves (-1) that are all about as wide. It starts as
 * noise. Again and again each cell follows those close by and opposes those half
 * a period away, which is also how such patterns come about in nature.
 */
function maze(random: Random): (x: number, y: number) => readonly [height: number, slopeX: number, slopeY: number] {
  const near: { step: number; weight: number }[] = [];
  for (let y = -FEELS; y <= FEELS; y++) {
    for (let x = -FEELS; x <= FEELS; x++) {
      const distance = Math.hypot(x, y);
      if (distance > FEELS) continue;
      const fade = Math.cos((distance / (FEELS + 0.5)) * (Math.PI / 2)) ** 2;
      near.push({ step: y * CELLS + x, weight: Math.cos((distance / PERIOD) * Math.PI * 2) * fade });
    }
  }
  // Without an average of its own, the maze has as many ridges as grooves.
  const total = near.reduce((sum, { weight }) => sum + weight, 0);
  const strong = near.reduce((sum, { weight }) => sum + Math.abs(weight), 0);
  const steps = Int32Array.from(near, ({ step }) => step);
  const weights = Float64Array.from(near, ({ weight }) => ((weight - total / near.length) / strong) * 5);

  let cells = Float64Array.from({ length: CELLS * CELLS }, () => random() - 0.5);
  for (let round = 0; round < 9; round++) {
    const next = new Float64Array(cells.length);
    for (let y = FEELS; y < CELLS - FEELS; y++) {
      for (let x = FEELS; x < CELLS - FEELS; x++) {
        // The corners are never seen.
        if (Math.hypot(x - CELLS / 2, y - CELLS / 2) > CELLS / 2 - FEELS + 1) continue;
        const at = y * CELLS + x;
        let sum = 0;
        for (let i = 0; i < steps.length; i++) sum += cells[at + steps[i]!]! * weights[i]!;
        next[at] = Math.tanh(sum);
      }
    }
    cells = next;
  }

  /** How much the cell before, the nearest one and the cell after count, and how that changes along the way. */
  const spline = (t: number) => [[0.5 * (0.5 - t) ** 2, 0.75 - t * t, 0.5 * (0.5 + t) ** 2], [t - 0.5, -2 * t, t + 0.5]] as const;
  return (x, y) => {
    const [cx, cy] = [Math.round(x), Math.round(y)];
    const [acrossX, changeX] = spline(x - cx);
    const [acrossY, changeY] = spline(y - cy);
    let [height, slopeX, slopeY] = [0, 0, 0];
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        const cell = cells[(cy + j - 1) * CELLS + cx + i - 1]!;
        height += cell * acrossX[i]! * acrossY[j]!;
        slopeX += cell * changeX[i]! * acrossY[j]!;
        slopeY += cell * acrossX[i]! * changeY[j]!;
      }
    }
    return [height, slopeX, slopeY];
  };
}

/** A dome covered in winding grooves. It swells as it grows, and keeps its maze. */
function brainCoral(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const pattern = maze(random);
  /** Cells for each radian down from the top, so that the maze just covers the dome. */
  const spread = (CELLS / 2 - FEELS - 1) / DOWN;
  const radius = between(random, 0.24, 0.28) * lerp(0.42, 1, growth ** 0.8);
  const height = between(random, 0.68, 0.86);
  const tint = between(random, -0.2, 0.2);
  const [longer, turn] = [between(random, 1, 1.14), random() * Math.PI];

  /** The dome in one direction: a ball, squashed and a little uneven. */
  const place = (way: Vec3, rise: number): Vec3 => {
    const lump = 0.9 + 0.2 * noise(seed, way[0] * 1.7 + 9, way[1] * 1.7 + 9, way[2] * 1.7 + 9);
    const stretch = 1 + (longer - 1) * Math.cos(Math.atan2(way[2], way[0]) - turn) ** 2;
    const size = radius * lump * (1 + rise * RELIEF);
    return [way[0] * size * stretch, way[1] * size * height, way[2] * size * stretch];
  };

  /** The vertex this far down from the top, at this angle around. */
  const vertex = (down: number, around: number): number => {
    const [cos, sin] = [Math.cos(around), Math.sin(around)];
    const way: Vec3 = [Math.sin(down) * cos, Math.cos(down), Math.sin(down) * sin];
    // The maze is drawn on a flat sheet that is laid over the dome.
    const [ridge, slopeX, slopeZ] = pattern(CELLS / 2 + down * cos * spread, CELLS / 2 + down * sin * spread);
    const outwards = slopeX * cos + slopeZ * sin;
    const sideways = slopeZ * cos - slopeX * sin;
    const slope = along(scale([Math.cos(down) * cos, -Math.sin(down), Math.cos(down) * sin], outwards), [-sin, 0, cos], sideways);
    // Squeezed towards flat ridges and flat grooves, with steep walls between.
    const rise = Math.tanh(ridge * 1.9);
    const steep = (1 - rise * rise) * 1.9 * spread * RELIEF;
    const facing = unit([way[0], way[1] / height, way[2]]);
    const low = ease(-0.1, 0.3, way[1]);
    const color = rise < 0 ? mix(WALL, GROOVE, -rise) : mix(WALL, RIDGE, rise * (0.85 + tint));
    return shape.vertex(place(way, rise), along(facing, slope, -steep), mix(EARTH, color, 0.3 + low * 0.7));
  };

  shape.leaf([0, 0, 0], () => {
    // Rings with six more points each keep all triangles about the same size.
    let inner = [vertex(0, 0)];
    for (let ring = 1; ring <= RINGS; ring++) {
      const down = (ring / RINGS) * DOWN;
      const count = ring * 6;
      const outer = Array.from({ length: count }, (_, i) => vertex(down, (i / count) * Math.PI * 2));
      for (let i = 0; i < count; i++) {
        const [side, step] = [Math.floor(i / ring), i % ring];
        const at = (side * (ring - 1) + step) % inner.length;
        const next = outer[(i + 1) % count]!;
        shape.triangle(inner[at]!, next, outer[i]!);
        if (step < ring - 1) shape.triangle(inner[at]!, inner[(at + 1) % inner.length]!, next);
      }
      inner = outer;
    }
  });
  return shape.build();
}
