import { along, bend, cross, lathe, lerp, sideOf, subtract, tube, unit } from "./kit";
import type { ShapeBuilder, Vec3 } from "./shape";

export interface Mushroom {
  /** Where the middle of its stem meets the ground. */
  foot: Vec3;
  /** Which way it leans, how far from upright it starts, and how far from upright it ends, in radians. */
  heading: number;
  lean: readonly [number, number];
  height: number;
  stem: {
    radius(t: number): number;
    color(t: number): Vec3;
    sides?: number;
    steps?: number;
    glow?: number;
  };
  cap: Cap;
  /** What is left of the veil: a skirt around the stem. */
  ring?: { at: number; reach: number; drop: number; color(t: number): Vec3 };
}

interface Cap {
  radius: number;
  height: number;
  /**
   * How far the skin wraps around, in radians. Above a right angle the rim
   * is tucked in as on a button, and below it the cap is open.
   */
  roll: number;
  /** Above 1 the cap is pointed like a bell. */
  point?: number;
  /** How far the rim turns outwards, as a share of the radius. */
  flare?: number;
  /** Raises the middle into a knob, or sinks it when negative, as a share of the height. */
  knob?: number;
  sides?: number;
  rows?: number;
  /** Changes the radius around the cap, so that it is never a perfect circle. */
  wave?(angle: number): number;
  /** From 0 at the top to 1 at the rim. */
  color(q: number, angle: number): Vec3;
  gills: { count: number; edge: Vec3; gap: Vec3 };
  glow?: { top(q: number): number; under: number };
}

/** A place on the skin of a cap, for what grows on it. */
export interface Spot {
  at: Vec3;
  out: Vec3;
}

/**
 * One mushroom, standing stiffly on its foot. Returns a way to find places on
 * its cap, from 0 at the top to 1 at the rim.
 */
export function addMushroom(shape: ShapeBuilder, { foot, heading, lean, height, stem, cap, ring }: Mushroom): (q: number, angle: number) => Spot {
  const steps = stem.steps ?? 5;
  const path = bend(foot, steps, height, () => heading, (t) => Math.PI / 2 - lerp(lean[0], lean[1], t));
  const top = path.at(-1)!;
  const axis = unit(subtract(top, path.at(-2)!));
  const { color, gills, rows = 5, sides = 14, wave = () => 1, glow, point = 1, flare = 0, knob = 0 } = cap;

  const widest = cap.roll < Math.PI / 2 ? Math.sin(cap.roll) ** point : 1;
  const skin = (q: number): readonly [number, number] => {
    const around = q * cap.roll;
    return [
      cap.radius * (Math.sin(around) ** point / widest + flare * q ** 5),
      cap.height * (Math.cos(around) + knob * Math.exp(-((q / 0.3) ** 2))),
    ];
  };
  const [rim, low] = skin(1);
  // The gills reach up into the cap at the stem.
  const high = lerp(low, cap.height, 0.3);
  const middle = along(top, axis, -high);
  const neck = stem.radius(1);

  shape.leaf(foot, () => {
    // Its end is hidden inside the cap.
    tube(shape, [...path, along(top, axis, (cap.height - high) * 0.3)], {
      sides: stem.sides ?? 6,
      radius: (_, i) => stem.radius(Math.min(i / steps, 1)),
      color: (_, i) => stem.color(Math.min(i / steps, 1)),
      glow: stem.glow ?? 0,
    });
    // Each gill is a pale edge between two dark gaps.
    const count = gills.count * 2;
    lathe(
      shape,
      middle,
      [
        [neck * 0.8, high],
        [lerp(neck, rim, 0.55), lerp(high, low, 0.75)],
        [rim * 0.985, low + cap.height * 0.015],
      ],
      {
        sides: count,
        up: axis,
        shape: (angle, t) => lerp(1, wave(angle), t),
        color: (_, angle) => (Math.round((angle / Math.PI / 2) * count) % 2 ? gills.gap : gills.edge),
        glow: () => glow?.under ?? 0,
      },
    );
    lathe(shape, middle, Array.from({ length: rows + 1 }, (_, i) => skin(1 - i / rows)), {
      sides,
      up: axis,
      shape: (angle, t) => lerp(wave(angle), 1, t),
      color: (t, angle) => color(1 - t, angle),
      glow: (t) => glow?.top(1 - t) ?? 0,
    });
    if (ring) {
      const step = Math.round(ring.at * steps);
      const around = stem.radius(step / steps);
      const skirt = [[ring.reach, -ring.drop], [ring.reach * 0.72, -ring.drop * 0.45], [0, 0]] as const;
      lathe(shape, path[step]!, skirt.map(([r, h]) => [around * 0.95 + r, h] as const), {
        sides: (stem.sides ?? 6) * 2,
        up: unit(subtract(path[step]!, path[step - 1]!)),
        shape: (angle, t) => 1 + 0.07 * (1 - t) * Math.sin(angle * 6),
        color: ring.color,
      });
    }
  });

  const right = sideOf(axis);
  const front = cross(right, axis);
  const locate = (q: number, angle: number): Vec3 => {
    const [r, h] = skin(q);
    const round = r * lerp(1, wave(angle), q);
    return along(along(along(middle, right, Math.cos(angle) * round), front, Math.sin(angle) * round), axis, h);
  };
  return (q, angle) => {
    const around = subtract(locate(q, angle + 0.02), locate(q, angle - 0.02));
    const inwards = subtract(locate(q - 0.02, angle), locate(q + 0.02, angle));
    return { at: locate(q, angle), out: unit(cross(inwards, around)) };
  };
}
