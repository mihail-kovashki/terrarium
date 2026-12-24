import { createRandom, deriveSeed } from "../random";
import { around } from "../shapes/corolla";
import { flake, floret, swell } from "../shapes/flower";
import { add, along, bend, between, blade, clamp, cross, ease, GOLDEN, lathe, lerp, scale, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { seeding } from "../shapes/seedlings";
import type { Species } from "../species";

export default {
  label: "Cornflowers",
  group: "flowers",
  foot: 0.08,
  rustle: { brushes: 5, spread: 0.24, frequency: 3100, fade: 0.034, level: 0.08 },
  grow: seeding(cornflower, 0.08),
} satisfies Species;

const DEEP = linear("#5b7058");
const LEAF = linear("#90a688");
const SILVER = linear("#c3cfb8");
const SCALE = linear("#7d8a62");
const BLUE = { clear: linear("#3d6ad8"), deep: linear("#4350c4") };
const PALE = linear("#8ea8ee");
const VIOLET = linear("#5b3a91");

/** Thin, downy, branching stems, with a ragged blue head or a scaly bud at every end. */
function cornflower(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.86, 1.14);
  const tint = between(whole, -0.15, 0.15);
  const blue = mix(BLUE.clear, BLUE.deep, whole());
  const stems = Math.round(between(whole, 4.6, 7.4));
  const leaves = Math.round(between(whole, 26, 34));

  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const born = lerp(-0.7, 0.1, i / leaves);
    const age = ease(born, born + 0.7, growth);
    if (age <= 0) continue;
    const heading = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const spot = Math.sqrt((i + 0.5) / leaves) * 0.05;
    const from: Vec3 = [Math.cos(heading) * spot, -0.012, Math.sin(heading) * spot];
    addLeaf(shape, random, from, heading, between(random, 0.75, 1.4), between(random, 0.15, 0.27) * swell(age, 0.4), tint, true);
  }

  for (let i = 0; i < stems; i++) {
    const random = createRandom(deriveSeed(seed, i + 101));
    const born = -0.35 + (i / stems) * 0.45;
    const age = ease(born, born + 0.85, growth);
    if (age <= 0) continue;
    const out = Math.sqrt((i + 0.3) / stems);
    const heading = turn + 0.6 + i * GOLDEN + between(random, -0.3, 0.3);
    const from: Vec3 = [Math.cos(heading) * out * 0.035, -0.012, Math.sin(heading) * out * 0.035];
    const length = between(random, 0.52, 0.76) * tall * lerp(1.05, 0.85, out) * swell(age, 0.16) * lerp(0.8, 1, growth);
    const pitch = 1.53 - out * between(random, 0.12, 0.34);
    const wave = between(random, -0.4, 0.4);
    const path = bend(from, 9, length, (t) => heading + wave * t * 2, (t) => pitch + wave * 0.35 * Math.sin(t * 5));
    shape.leaf(from, () => {
      addStem(shape, path, 0.0052 * lerp(0.5, 1, age));
      for (let l = 1; l < 8; l++) {
        const size = between(random, 0.1, 0.14) * lerp(1.1, 0.5, l / 8) * age;
        addLeaf(shape, random, path[l]!, heading + l * GOLDEN, 0.95, size, tint, false);
      }
      const bloom = ease(0.52, 0.9, growth - (i / stems) * 0.1);
      // Every head has chances of its own, so that nothing else changes when it opens.
      addHead(shape, createRandom(deriveSeed(seed, i * 10 + 201)), path, age, bloom, blue);
      const branches = 1 + Math.floor(random() * 2.2);
      for (let b = 0; b < branches; b++) {
        const random = createRandom(deriveSeed(seed, i * 10 + 202 + b));
        const node = [5, 6, 4][b]!;
        const sprouts = 0.28 + b * 0.1;
        const own = ease(sprouts, sprouts + 0.55, growth);
        // The last ones on a stem are still in bud when the plant is mature.
        const flowers = b === 0 && random() < 0.45;
        const angle = heading + node * GOLDEN + between(random, -0.3, 0.3);
        const reach = between(random, 0.16, 0.27) * tall * own;
        if (own <= 0) continue;
        const branch = bend(path[node]!, 5, reach, () => angle, (t) => 0.85 + 0.55 * t);
        addStem(shape, branch, 0.004 * own);
        addLeaf(shape, random, branch[2]!, angle + 2, 0.9, 0.06 * own, tint, false);
        addHead(shape, random, branch, own * (flowers ? 0.92 : 0.8), flowers ? ease(0.66, 0.98, growth) : ease(0.6, 1, growth) * 0.16, blue);
      }
    });
  }
  return shape.build();
}

function addStem(shape: ShapeBuilder, path: readonly Vec3[], radius: number): void {
  tube(shape, path, { sides: 3, radius: (t) => radius * lerp(1, 0.6, t), color: (t) => mix(DEEP, SILVER, 0.25 + t * 0.55) });
}

/** A long narrow leaf, grey with down. */
function addLeaf(shape: ShapeBuilder, random: () => number, from: Vec3, heading: number, pitch: number, length: number, tint: number, low: boolean): void {
  const sway = between(random, -0.5, 0.5);
  const path = bend(from, low ? 5 : 3, length, (t) => heading + sway * t, (t) => pitch - 0.9 * t * t);
  const shade = clamp(0.5 + tint + between(random, -0.25, 0.25));
  const build = () =>
    blade(shape, path, {
      width: (t) => length * (low ? 0.052 : 0.07) * (0.65 + t * 0.7) * (1 - t ** 3),
      fold: 0.35,
      soften: [0, 0.8, 0],
      color: (t) => mix(mix(DEEP, LEAF, clamp(t * 1.2 + shade - 0.2)), SILVER, clamp(t * 0.6 + shade * 0.5 - 0.3)),
    });
  if (low) shape.leaf(from, build);
  else build();
}

/** A scaly egg, with a crown of ragged trumpets once it has opened. */
function addHead(shape: ShapeBuilder, random: () => number, path: readonly Vec3[], age: number, bloom: number, blue: Vec3): void {
  const at = path.at(-1)!;
  const tip = unit(subtract(at, path.at(-2)!));
  const up = unit(add(tip, [between(random, -0.4, 0.4), 0.15, between(random, -0.4, 0.4)]));
  const size = between(random, 0.9, 1.12) * swell(age, 0.3);
  lathe(shape, along(at, up, -0.004 * size), [[0.004, 0], [0.0155, 0.011], [0.017, 0.022], [0.0115, 0.037], [0.007, 0.043]].map(([r, h]) => [r! * size, h! * size] as const), {
    sides: 6,
    up,
    // Overlapping scales, drawn as a dark and a light side.
    color: (t, angle) => mix(mix(SCALE, LEAF, Math.sin(angle * 3 + t * 9) * 0.4 + 0.4), blue, 0.6 * ease(0.8, 1, t)),
  });
  if (bloom <= 0) return;
  const top = along(at, up, 0.032 * size);
  const way = around(up);
  const spin = random() * 6;
  const opened = lerp(0.3, 1, bloom);
  const reach = 0.078 * size * opened * ease(0, 0.12, bloom);

  // Fills the middle between the trumpets.
  floret(shape, top, up, { size: reach * 0.55 * lerp(0.4, 1, bloom), petals: 7, cup: lerp(1, 0.3, bloom), spin, eye: VIOLET, rim: mix(VIOLET, blue, 0.6), soften: [0, 0.4, 0], glow: 0.15 });

  const rays = 7 + Math.floor(random() * 3);
  for (let r = 0; r < rays; r++) {
    const out = way(spin + ((r + between(random, -0.2, 0.2)) / rays) * Math.PI * 2);
    const rise = lerp(1.4, between(random, 0.2, 0.55), bloom);
    const forward = add(scale(out, Math.cos(rise)), scale(up, Math.sin(rise)));
    const side = cross(out, up);
    const face = cross(side, forward);
    const own = reach * between(random, 0.82, 1.18);
    const color = mix(blue, PALE, random() * 0.45);
    const throat = along(top, forward, own * 0.42);
    flake(shape, top, forward, face, { length: own * 0.6, width: own * 0.075, widest: 0.7, root: VIOLET, edge: blue, tip: color, soften: [0, 0.4, 0], glow: 0.22 });
    // Each trumpet splits into pointed teeth, and the outer ones stand up a little.
    for (let tooth = -2; tooth <= 2; tooth++) {
      const spread = tooth * 0.34 * lerp(0.4, 1, bloom) + between(random, -0.08, 0.08);
      const towards = add(add(scale(forward, Math.cos(spread)), scale(side, Math.sin(spread))), scale(face, Math.abs(tooth) * 0.16));
      flake(shape, throat, towards, face, {
        length: own * between(random, 0.5, 0.64) * (1 - Math.abs(tooth) * 0.07),
        width: own * 0.1,
        widest: 0.6,
        ridge: 0.3,
        root: blue,
        edge: color,
        tip: mix(color, PALE, 0.45),
        soften: [0, 0.4, 0],
        glow: 0.22,
      });
    }
  }
  for (let s = 0; s < 14; s++) {
    const out = way(s * GOLDEN);
    const lean = Math.sqrt((s + 0.5) / 14) * 0.8 * bloom;
    flake(shape, along(top, out, 0.004 * size), add(scale(up, Math.cos(lean)), scale(out, Math.sin(lean))), out, {
      length: reach * between(random, 0.36, 0.5),
      width: reach * 0.045,
      widest: 0.7,
      root: VIOLET,
      edge: VIOLET,
      tip: mix(VIOLET, PALE, 0.35),
      soften: [0, 0.4, 0],
      glow: 0.15,
    });
  }
}
