import { createRandom, deriveSeed } from "../random";
import { around } from "../shapes/corolla";
import { swell } from "../shapes/flower";
import { along, bend, between, blade, clamp, cross, ease, GOLDEN, lathe, lerp, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { seeding } from "../shapes/seedlings";
import type { Species } from "../species";

export default {
  label: "Daisies",
  group: "flowers",
  foot: 0.1,
  rustle: { brushes: 5, spread: 0.24, frequency: 2700, fade: 0.036, level: 0.09 },
  grow: seeding(daisies, 0.1),
} satisfies Species;

const DEEP = linear("#3f5733");
const LEAF = linear("#6a8a4a");
const FRESH = linear("#a3b973");
const STALK = linear("#83995c");
const WHITE = linear("#f0efe8");
const SHADE = linear("#bcc3b4");
const DISC = linear("#dba32c");
const DISC_EDGE = linear("#e6bb45");
const DISC_HEART = linear("#a9782a");

/** Ox-eye daisies: tall stems from a low rosette, each with one flower that looks its own way. */
function daisies(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.85, 1.12);
  const tint = between(whole, -0.15, 0.15);
  const leaves = Math.round(between(whole, 27, 34));
  const stems = Math.round(between(whole, 6.6, 10.4));

  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.5) / leaves);
    const born = lerp(0.05, -0.7, out);
    const age = ease(born, born + 0.8, growth);
    if (age <= 0) continue;
    const heading = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const from: Vec3 = [Math.cos(heading) * out * 0.026, -0.012, Math.sin(heading) * out * 0.026];
    const length = between(random, 0.13, 0.19) * swell(age, 0.4);
    const pitch = lerp(1.35, 0.6, out) + between(random, -0.22, 0.22);
    addLeaf(shape, from, bend(from, 8, length, () => heading, (t) => pitch - 1.1 * t ** 1.4), {
      width: length * between(random, 0.115, 0.15),
      spoon: 1,
      shade: clamp(0.5 + tint + between(random, -0.4, 0.4)),
    });
  }

  for (let i = 0; i < stems; i++) {
    const random = createRandom(deriveSeed(seed, i + 101));
    const born = -0.35 + (i / stems) * 0.6 + between(random, 0, 0.05);
    const age = ease(born, born + 0.75, growth);
    if (age <= 0) continue;
    const out = Math.sqrt((i + 0.3) / stems);
    const heading = turn + 0.9 + i * GOLDEN + between(random, -0.35, 0.35);
    const from: Vec3 = [Math.cos(heading) * out * 0.045, -0.012, Math.sin(heading) * out * 0.045];
    const length = between(random, 0.42, 0.68) * tall * lerp(1.05, 0.82, out) * swell(age, 0.12) * lerp(0.75, 1, growth);
    const pitch = 1.52 - out * between(random, 0.16, 0.42);
    const open = ease(0.5, 0.88, growth - (i / stems) * 0.1);
    // The stem turns below the flower, so that no two look the same way.
    const looks = between(random, -1.3, 1.3);
    const nod = between(random, 0.25, 0.95) * lerp(0.3, 1, open);
    const path = bend(from, 7, length, (t) => heading + looks * t * t, (t) => pitch - nod * ease(0.55, 1, t));
    shape.leaf(from, () => {
      tube(shape, path, {
        sides: 3,
        radius: (t) => lerp(0.0058, 0.004, t) * lerp(0.5, 1, age),
        color: (t) => mix(DEEP, STALK, 0.2 + t),
      });
      for (let l = 0; l < 4; l++) {
        const step = l + 1;
        const angle = l * GOLDEN + heading;
        const size = lerp(0.13, 0.055, l / 3) * between(random, 0.85, 1.15) * age;
        const leaf = bend(path[step]!, 4, size, () => angle, (t) => 1.05 - 1.2 * t);
        addLeaf(shape, undefined, leaf, { width: size * 0.14, spoon: 0, shade: clamp(0.6 + tint) });
      }
      const up = unit(subtract(path[7]!, path[6]!));
      addFlower(shape, random, path[7]!, up, between(random, 0.074, 0.094) * swell(age, 0.35), open);
    });
  }
  return shape.build();
}

interface LeafOptions {
  width: number;
  /** 1 is broad near its end on a narrow stalk, and 0 is even all the way. */
  spoon: number;
  shade: number;
}

/** A leaf with a toothed edge. Without an anchor it belongs to whatever is being built. */
function addLeaf(shape: ShapeBuilder, anchor: Vec3 | undefined, path: readonly Vec3[], { width, spoon, shade }: LeafOptions): void {
  const steps = path.length - 1;
  const build = () =>
    blade(shape, path, {
      width: (t) => {
        const tooth = Math.round(t * steps) % 2 ? 1 : 0.74;
        return width * tooth * lerp(1.1 - 0.4 * t, lerp(0.22, 1.15, ease(0.1, 0.7, t)), spoon) * (1 - 0.65 * t ** 5);
      },
      fold: 0.4,
      soften: [0, 0.6, 0],
      color: (t, edge) => mix(mix(DEEP, LEAF, clamp(t * 1.1 + shade - 0.2)), FRESH, clamp(t * 0.4 + (edge === 0 ? 0.3 : 0) + shade * 0.5 - 0.35)),
    });
  if (anchor) shape.leaf(anchor, build);
  else build();
}

/** White rays around a domed yellow disc, on a green cup. */
function addFlower(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, open: number): void {
  const out = around(up);
  const spin = random() * 6;
  const disc = size * 0.31 * lerp(0.8, 1, open);
  lathe(shape, along(at, up, -disc * 0.35), [[disc * 0.2, 0], [disc * 0.9, disc * 0.3], [disc * 0.98, disc * 0.62]], {
    sides: 7,
    up,
    color: (t) => mix(DEEP, STALK, t),
  });
  lathe(shape, at, [[disc * 0.98, disc * 0.2], [disc * 0.9, disc * 0.52], [disc * 0.5, disc * 0.72], [0, disc * 0.66]], {
    sides: 9,
    up,
    // Still green while it is a bud.
    color: (t) => mix(STALK, t > 0.9 ? DISC_HEART : t > 0.5 ? DISC : DISC_EDGE, lerp(0.2, 1, ease(0, 0.5, open))),
    glow: () => 0.08,
  });
  const rays = 16 + Math.floor(random() * 5);
  const droop = between(random, 0, 0.3);
  const base = along(at, up, disc * 0.3);
  for (let r = 0; r < rays; r++) {
    const way = out(spin + ((r + between(random, -0.18, 0.18)) / rays) * Math.PI * 2);
    const length = size * between(random, 0.64, 0.76) * lerp(0.3, 1, open);
    // They stand up around the bud, and fold down to lie flat.
    const lift = lerp(1.65, between(random, -0.02, 0.2), open);
    const point = (from: Vec3, reach: number, pitch: number) => along(along(from, way, Math.cos(pitch) * reach), up, Math.sin(pitch) * reach);
    const start = along(base, way, disc * 0.85);
    const first = point(start, length * 0.4, lift);
    const second = point(first, length * 0.48, lift - droop * open);
    blade(shape, [start, first, second, point(second, length * 0.12, lift - droop * open * 1.6)], {
      side: cross(way, up),
      width: (t) => size * 0.092 * lerp(0.6, 1, open) * [0.6, 1, 0.88, 0][Math.round(t * 3)]!,
      fold: 0.25,
      soften: [0, 0.35, 0],
      color: (t) => mix(mix(SHADE, STALK, 0.5 * (1 - open)), WHITE, ease(-0.2, 0.55, t) * lerp(0.5, 1, open)),
      glow: 0.28,
    });
  }
}
