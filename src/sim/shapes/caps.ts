import { along, bend, between, blade, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, skin, unit } from "./kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "./shape";

const [MOSS, FRESH, SOIL, CRUMB] = [linear("#3d4f1d"), linear("#7f9440"), linear("#33261b"), linear("#6d5238")];
/** Skin of the cap from its rim to its top, and what shows of the stem. */
const BROWN = { rim: linear("#c08d55"), top: linear("#6e4426"), stem: linear("#e2d2b2"), marks: linear("#a98b62") };
const RED = { rim: linear("#d5542f"), top: linear("#a81f16"), stem: linear("#f3ead8"), marks: linear("#cdbd9c") };
const WARTS = [linear("#cfc09c"), linear("#fbf5e6")] as const;

interface Cap {
  x: number;
  z: number;
  /** Half its width. */
  wide: number;
  /** How far the lower edge of the cap is above the ground. */
  up: number;
  axis: Vec3;
  seed: number;
}

/**
 * Three young mushrooms that push up the ground: brown ones with round, dull
 * caps, or red ones still in their white eggs. `part` goes from 0, when the
 * ground has only just parted, to 1, when they stand in it.
 */
export function youngCaps(shape: ShapeBuilder, random: () => number, red: boolean, part: number): void {
  const turn = random() * Math.PI * 2;
  const caps = [0.044, 0.032, 0.023].map((size, i): Cap => {
    const angle = turn + i * 2.2 + between(random, -0.3, 0.3);
    const out = i === 0 ? 0 : 0.058 + 0.008 * i;
    const wide = size * lerp(0.8, 1, part);
    // The smallest is the last to come.
    return { x: Math.cos(angle) * out, z: Math.sin(angle) * out, wide, up: wide * lerp(-0.5, 0.42 - 0.3 * i, part), axis: unit([Math.cos(angle) * 0.1 * (i + 1), 1, Math.sin(angle) * 0.1 * (i + 1)]), seed: random() * 60 };
  });
  ground(shape, random, caps, part);
  for (const [i, cap] of caps.entries()) {
    one(shape, cap, red, part);
    if (red) warts(shape, cap, part);
    if (i < 2) carried(shape, random, cap, red);
  }
}

/** The outline of a cap from its rolled-in rim to its top, for half a width of 1. */
const outline = (t: number, red: boolean): readonly [radius: number, height: number] => {
  const angle = lerp(-0.62, Math.PI / 2, t);
  return [Math.cos(angle) ** (red ? 0.95 : 0.85), Math.sin(angle) * (angle < 0 ? 0.42 : red ? 1 : 0.78)];
};

function one(shape: ShapeBuilder, { x, z, wide, up, axis, seed }: Cap, red: boolean, part: number): void {
  const look = red ? RED : BROWN;
  // A stem as fat as a barrel, whose skin is marked all the way up.
  const thick = red ? 0.62 : 0.66;
  const foot = up + wide * 0.75;
  lathe(shape, along([x, 0, z], axis, -wide * 0.35), [[thick * 1.12, 0], [thick * 1.14, 0.35], [thick, 0.75], [thick * 0.86, 1]].map(([radius, high]) => [radius! * wide, high! * foot] as const), {
    sides: 22,
    up: axis,
    shape: (angle, t) => 1 + 0.03 * Math.sin(angle * 5 + t * 6 + seed),
    color: (t, angle) => mix(mix(look.stem, look.marks, 0.55 * noise(1, angle * 5 + seed, t * 9, 0)), SOIL, ease(0.45, 0.1, t) * 0.7),
  });
  const rows = 13;
  lathe(shape, along([x, 0, z], axis, up + wide * 0.26), Array.from({ length: rows }, (_, i) => outline(i / (rows - 1), red).map((value) => value * wide) as [number, number]), {
    sides: 32,
    up: axis,
    // Never quite round, and a little dented like all that grew in haste.
    shape: (angle, t) => 1 + (0.035 * Math.sin(angle * 2 + seed) + 0.02 * Math.sin(angle * 3 + seed * 2) + 0.025 * (noise(2, Math.cos(angle) * 2 + seed, t * 3, Math.sin(angle) * 2) - 0.5)) * (1 - t ** 3),
    color: (t, angle) => {
      const [a, b] = [Math.cos(angle) * (1 - t), Math.sin(angle) * (1 - t)];
      const cloud = noise(3, a * 4 + seed, b * 4, t * 2);
      const fine = noise(4, a * 26 + seed, b * 26, 0);
      const skinned = mix(mix(look.rim, look.top, ease(0.2, 0.95, t + (cloud - 0.5) * 0.5)), CRUMB, red ? 0 : 0.22 * fine);
      // Under the rim it is pale, where the skin turns in.
      const under = mix(skinned, look.stem, ease(0.24, 0.1, t));
      return red ? mix(under, WARTS[0], lerp(0.55, 0.06, part)) : mix(under, linear("#4a2c18"), 0.35 * ease(0.55, 0.9, fine));
    },
  });
}

/** What is left of the egg: small pointed flakes, side by side at first, and apart as the skin below them grows. */
function warts(shape: ShapeBuilder, { x, z, wide, up, axis, seed }: Cap, part: number): void {
  const side = sideOf(axis);
  const front = cross(side, axis);
  const middle = along([x, 0, z], axis, up + wide * 0.26);
  const count = Math.round(lerp(20, 42, ease(0.018, 0.044, wide)));
  for (let i = 0; i < count; i++) {
    const own = noise(5, i * 3.7 + seed, 0, 0);
    // Evenly over the dome, from the top down to the rim.
    const high = 1 - ((i + 0.5) / count) * 1.02;
    const angle = i * GOLDEN + (own - 0.5) * 0.45;
    const level = Math.sqrt(Math.max(1 - high * high, 0));
    const out = unit(along(along(scale(side, Math.cos(angle) * level), front, Math.sin(angle) * level), axis, high));
    const size = wide * lerp(0.2, 0.125, part) * lerp(0.65, 1.3, own) * lerp(0.75, 1, Math.max(high, 0));
    lathe(shape, along(middle, out, wide * 0.985), [[1.05, -0.12], [0.98, 0.14], [0.5, 0.5], [0, 0.66]].map(([radius, rise]) => [radius! * size, rise! * size] as const), {
      sides: 6,
      up: out,
      shape: (around) => 1 + 0.22 * Math.sin(around * 2 + own * 20) + 0.14 * Math.sin(around * 3 + own * 40),
      color: (t) => mix(WARTS[0], WARTS[1], 0.25 + 0.75 * t),
    });
  }
}

/** The ground around them, torn open and pushed up, with moss on what was its top. */
function ground(shape: ShapeBuilder, random: () => number, caps: readonly Cap[], part: number): void {
  const seed = random() * 50;
  const lifted = lerp(0.36, 0.46, part);
  const [mx, mz] = [caps.reduce((sum, { x }) => sum + x / 3, 0), caps.reduce((sum, { z }) => sum + z / 3, 0)];
  /** How high it is, and how far on the broken side of the rim. */
  const at = (x: number, z: number): readonly [high: number, torn: number] => {
    let [high, torn] = [-0.012, 0];
    for (const { x: cx, z: cz, wide, seed: own } of caps) {
      const angle = Math.atan2(z - cz, x - cx);
      const jagged = 0.1 * Math.sin(angle * 5 + own) + 0.07 * Math.sin(angle * 11 + own * 3);
      const far = Math.hypot(x - cx, z - cz) / wide - jagged;
      // Pushed up more on one side, and split in a few places.
      const split = 1 - 0.75 * ease(0.75, 1, Math.sin(angle * 3.5 + own * 2));
      const rise = wide * lifted * (0.7 + 0.45 * Math.sin(angle + own)) * split;
      const bump = far < 1.12 ? lerp(-wide * 0.5, rise, ease(0.92, 1.12, far)) : lerp(rise, -0.012, ease(1.12, 1.85, far));
      if (bump > high || far < 1) [high, torn] = [bump, Math.max(torn, ease(1.32, 1.1, far))];
    }
    return [high + 0.004 * (noise(6, x * 120 + seed, 0, z * 120) - 0.5), torn];
  };
  const [rows, columns] = [27, 69];
  const place = (row: number, column: number): Vec3 => {
    const angle = ((column % (columns - 1)) / (columns - 1)) * Math.PI * 2;
    const far = 0.001 + 0.15 * (row / (rows - 1));
    const [x, z] = [mx + Math.cos(angle) * far, mz + Math.sin(angle) * far];
    return [x, at(x, z)[0], z];
  };
  const mossy = (x: number, z: number) => ease(0.36, 0.5, noise(7, x * 34 + seed, 0, z * 34));
  skin(shape, rows, columns, place, (_row, _column, [x, , z]) => {
    const fine = noise(8, x * 170, 0, z * 170);
    const soil = mix(SOIL, CRUMB, fine * 0.8);
    const green = mix(MOSS, FRESH, noise(9, x * 110, 0, z * 110) * 0.7);
    return mix(soil, green, mossy(x, z) * (1 - at(x, z)[1]));
  });
  // Moss stands up along the edge, and crumbs have rolled down.
  for (let i = 0; i < 210; i++) {
    const { x: cx, z: cz, wide } = caps[i % 3]!;
    const angle = i * GOLDEN + random();
    const far = wide * between(random, 1.22, 1.85);
    const [x, z] = [cx + Math.cos(angle) * far, cz + Math.sin(angle) * far];
    if (caps.some((cap) => Math.hypot(x - cap.x, z - cap.z) < cap.wide * 1.15)) continue;
    const from: Vec3 = [x, at(x, z)[0] - 0.002, z];
    if (from[1] < -0.006) continue;
    if (mossy(x, z) > 0.4) {
      const [long, heading, bright] = [between(random, 0.007, 0.014), random() * 7, between(random, 0.3, 1)];
      blade(shape, bend(from, 3, long, () => heading, (t) => 1.4 - 0.7 * t), { width: (t) => 0.0019 * (1 - t * 0.6), soften: [0, 1.4, 0], color: (t) => mix(MOSS, FRESH, bright * t) });
    } else if (i % 4 === 0) {
      const size = between(random, 0.0022, 0.0052);
      lathe(shape, from, [[size * 0.7, -size * 0.4], [size, size * 0.4], [size * 0.55, size], [0, size * 1.15]], { sides: 6, up: [random() - 0.5, 1, random() - 0.5], shape: (around) => 1 + 0.25 * Math.sin(around * 2 + i), color: (t) => mix(SOIL, CRUMB, 0.3 + 0.6 * t) });
    }
  }
}

/** What a cap took with it on its way up: a scrap of moss, and a dry needle or two. */
function carried(shape: ShapeBuilder, random: () => number, { x, z, wide, up, axis }: Cap, red: boolean): void {
  const heading = random() * Math.PI * 2;
  const middle = along([x, 0, z], axis, up + wide * 0.26);
  const round = red ? 1.06 : 0.8;
  const on = (away: number, around: number, lift = 0): Vec3 => {
    const [a, b] = [Math.cos(around) * away, Math.sin(around) * away];
    return along(middle, [a, Math.sqrt(Math.max(1 - away * away, 0)) * round + lift, b], wide);
  };
  const [cx, cz] = [Math.cos(heading) * 0.34, Math.sin(heading) * 0.34];
  const near = (a: number, b: number): readonly [number, number] => [Math.hypot(cx + a, cz + b), Math.atan2(cz + b, cx + a)];
  for (let i = 0; i < 34; i++) {
    const [far, angle] = [Math.sqrt((i + 0.5) / 34) * 0.3, i * GOLDEN];
    const turned = between(random, -1.8, 1.8);
    const from = on(...near(Math.cos(angle) * far, Math.sin(angle) * far * 0.5), -0.03);
    blade(shape, bend(from, 3, wide * between(random, 0.12, 0.24), () => angle + turned, (t) => 1.45 - 0.9 * t - far), { width: (t) => wide * 0.05 * (1 - t * 0.6), soften: [0, 1.4, 0], color: (t) => mix(mix(SOIL, MOSS, 0.7), FRESH, t * 0.8) });
  }
  for (let i = 0; i < 2; i++) {
    const [a, b] = [heading + 2 + i * 1.3, heading + 3.6 + i * 1.9];
    const path = Array.from({ length: 6 }, (_, k): Vec3 => {
      const t = k / 5;
      const [px, pz] = [lerp(Math.cos(a) * 0.62, Math.cos(b) * 0.5, t), lerp(Math.sin(a) * 0.62, Math.sin(b) * 0.5, t)];
      return on(Math.hypot(px, pz), Math.atan2(pz, px), 0.035);
    });
    blade(shape, path, { width: (t) => wide * 0.022 * (1 - 0.5 * t), soften: [0, 0.4, 0], color: () => linear("#9a6a34") });
  }
}
