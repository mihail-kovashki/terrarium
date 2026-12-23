import type { Random } from "../random";
import { along, bend, between, cross, ease, lerp, scale, sideOf, unit } from "./kit";
import { sheet } from "./sheet";
import { mix, type ShapeBuilder, type Vec3 } from "./shape";

/** The round leaves and many-petalled flowers that water lilies and lotuses share. */

interface PadOptions {
  radius: number;
  /** Where its middle points. */
  up: Vec3;
  /** Which way its notch or its first fold lies. */
  heading: number;
  /** Half the angle that is cut out, or 0 for a whole round leaf. */
  notch: number;
  /** How steeply it rises from the middle, in radians. Close to upright, it is still rolled up. */
  cup: number;
  /** How far its rim waves up and down, as a share of the radius. */
  wave: number;
  /** Pairs of columns, each with one vein. */
  veins: number;
  /** From the middle (0) to the rim (1), on a vein or between two. */
  color(out: number, vein: boolean): Vec3;
}

const RINGS = [0.004, 0.3, 0.62, 0.9, 1];

export function pad(shape: ShapeBuilder, at: Vec3, options: PadOptions): void {
  const { radius, up, heading, notch, cup, wave, veins, color } = options;
  const axis = unit(up);
  const right = sideOf(axis);
  const front = cross(right, axis);
  const columns = veins * 2;
  const rows = RINGS.map((out) =>
    Array.from({ length: columns + 1 }, (_, j): Vec3 => {
      const t = j / columns;
      const angle = heading + lerp(notch, Math.PI * 2 - notch, t);
      // The corners beside the notch are round.
      const corner = notch ? 1 - 0.12 * (1 - ease(0, 0.07, Math.min(t, 1 - t))) * out : 1;
      const rises = cup * lerp(1.15, 0.8, out);
      const reach = radius * out * corner;
      const ripple = wave * radius * out ** 3 * (Math.sin(angle * 3 + heading * 5) + 0.6 * Math.sin(angle * 5 - heading * 3));
      const level = along(scale(right, Math.cos(angle)), front, Math.sin(angle));
      return along(along(at, level, reach * Math.cos(rises)), axis, reach * Math.sin(rises) + ripple);
    }),
  );
  sheet(shape, rows, {
    closed: notch === 0,
    soften: [0, 0.5, 0],
    color: (i, j) => color(RINGS[i]!, j % 2 === 1),
  });
}

/** A stalk that comes up straight and leans out to where it ends. */
export const stalk = (foot: Vec3, top: Vec3): Vec3[] =>
  [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [lerp(foot[0], top[0], t ** 1.7), lerp(foot[1], top[1], t), lerp(foot[2], top[2], t ** 1.7)]);

interface BloomOptions {
  /** From its middle to the tip of an open petal. */
  size: number;
  /** 0 is a closed bud, 1 is wide open. */
  open: number;
  /** Petals in each ring, from the outermost inwards. */
  rings: readonly number[];
  /** Half the width of a petal, as a share of its length. */
  width: number;
  /** How far the outermost and the innermost petals stand up when open, in radians. */
  stands: readonly [number, number];
  base: Vec3;
  middle: Vec3;
  tip: Vec3;
}

const PETAL_STEPS = 7;

export function bloom(shape: ShapeBuilder, random: Random, at: Vec3, options: BloomOptions): void {
  const { size, open, rings, width, stands, base, middle, tip } = options;
  const turn = random() * Math.PI * 2;
  rings.forEach((petals, ring) => {
    const inwards = rings.length > 1 ? ring / (rings.length - 1) : 0;
    for (let i = 0; i < petals; i++) {
      const heading = turn + ((i + (ring % 2) / 2) / petals) * Math.PI * 2 + between(random, -0.07, 0.07);
      const pitch = lerp(1.42, lerp(stands[0], stands[1], inwards) + between(random, -0.09, 0.09), open);
      const length = size * lerp(1, 0.68, inwards) * between(random, 0.93, 1.05);
      const start = along(at, [Math.cos(heading), 0, Math.sin(heading)], size * lerp(0.1, 0.05, inwards));
      // Cupped: it leaves flatter than it ends, and a closed one leans in over the middle.
      const path = bend(start, PETAL_STEPS, length, () => heading, (t) => pitch + (t - 0.35) * lerp(0.9, 0.55, open));
      const across: Vec3 = [-Math.sin(heading), 0, Math.cos(heading)];
      const light = between(random, -0.12, 0.12);
      const rows = path.map((point, step) => {
        const t = step / PETAL_STEPS;
        const half = length * width * Math.max(0.03, Math.sin(Math.PI * Math.min(1, 0.13 + t * 0.87) ** 1.15) ** 0.75);
        const inside: Vec3 = [-Math.cos(heading) * Math.sin(pitch), Math.cos(pitch), -Math.sin(heading) * Math.sin(pitch)];
        return [-1, 0, 1].map((edge) => along(along(point, across, edge * half), inside, Math.abs(edge) * half * 0.38));
      });
      sheet(shape, rows, {
        // Not on standing petals, whose backs would face the ground.
        soften: [0, 0.4 * Math.cos(pitch) ** 2, 0],
        // Light comes through petals, which keeps the ones in shade from going grey.
        glow: 0.24,
        color: (step) => {
          const t = step / PETAL_STEPS + light;
          return t < 0.5 ? mix(base, middle, t * 2) : mix(middle, tip, t * 2 - 1);
        },
      });
    }
  });
}
