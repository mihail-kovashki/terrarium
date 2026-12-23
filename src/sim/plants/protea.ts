import { createRandom, deriveSeed } from "../random";
import { around, petal } from "../shapes/corolla";
import { flake, overBall, swell } from "../shapes/flower";
import { add, along, bend, between, blade, clamp, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Protea",
  group: "flowers",
  foot: 0.09,
  sways: 0.25,
  rustle: { brushes: 5, spread: 0.26, frequency: 1500, fade: 0.05, level: 0.12 },
  grow: protea,
} satisfies Species;

const DEEP = linear("#47603f");
const LEAF = linear("#7c9668");
const FRESH = linear("#a9b886");
const BLUSH = linear("#a8695c");
const WOOD = linear("#74604c");
const TWIG = linear("#97705a");
const BRACT = { rose: linear("#c25f78"), pale: linear("#d98e98") };
const SILK = linear("#f0d3d0");
const CREAM = linear("#efe2d2");
const HEART = linear("#c98a8f");

/** A sturdy shrub with stiff, leathery leaves up its stems, and a great bowl of pink bracts on the strongest of them. */
function protea(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.86, 1.12);
  const tint = between(whole, -0.15, 0.15);
  const pink = mix(BRACT.rose, BRACT.pale, whole());
  const flowers = 2 + Math.floor(whole() * 3);
  const stems = flowers + (flowers === 2 ? 5 : 4);

  for (let i = 0; i < stems; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const flowering = i < flowers;
    const born = -0.5 + (i / stems) * 0.4;
    const age = ease(born, born + 1.1, growth);
    // Flowering stems keep apart, because their heads need the room.
    const heading = turn + (flowering ? (i / flowers) * Math.PI * 2 : 0.8 + i * GOLDEN) + between(random, -0.25, 0.25);
    const from: Vec3 = [Math.cos(heading) * 0.03, -0.02, Math.sin(heading) * 0.03];
    const length = (flowering ? between(random, 0.38, 0.56) : between(random, 0.26, 0.4)) * tall * swell(age, 0.22);
    const lean = flowering ? between(random, 0.35, 0.55) : between(random, 0.45, 0.85);
    const path = bend(from, 6, length, (t) => heading + between(random, -0.2, 0.2) * t, (t) => 1.5 - lean * (1 - 0.6 * t));
    const tip = unit(subtract(path[6]!, path[5]!));

    const bud = flowering ? ease(0.28, 0.62, growth - i * 0.03) : 0;

    shape.leaf(from, () => {
      tube(shape, path, {
        sides: 5,
        radius: (t) => lerp(0.0125, 0.0085, t) * lerp(0.45, 1, age),
        color: (t) => mix(WOOD, TWIG, t * 1.2),
      });
      const leaves = flowering ? 17 : 14;
      for (let l = 0; l < leaves; l++) {
        const t = lerp(0.1, lerp(1, 0.88, bud), l / (leaves - 1));
        const place = Math.min(t * 6, 5.999);
        const step = Math.floor(place);
        const at = along(path[step]!, subtract(path[step + 1]!, path[step]!), place - step);
        // The ones at the top are still opening for as long as the stem grows, and they make room for a flower.
        const open = lerp(lerp(1, 0.55, t), 1, ease(0.2, 0.9, age));
        addLeaf(shape, random, at, tip, l * GOLDEN + heading, between(random, 0.135, 0.175) * lerp(0.42, 1, age) * open * lerp(1, lerp(0.85, 0.7, bud), t), lerp(1.15, lerp(0.72, 0.95, bud), t), clamp(0.5 + tint + between(random, -0.3, 0.3)));
      }
      if (bud <= 0) return;
      const open = ease(0.56, 0.94, growth - i * 0.03);
      const up = unit(add(tip, [Math.cos(heading) * 0.2, 0.1, Math.sin(heading) * 0.2]));
      addHead(shape, random, along(path[6]!, tip, -0.004), up, between(random, 0.145, 0.175) * bud * lerp(0.55, 1, open), open, pink);
    });
  }
  return shape.build();
}

/** A stiff oval leaf that points up along its stem, with a thin red edge. */
function addLeaf(shape: ShapeBuilder, random: () => number, at: Vec3, stem: Vec3, angle: number, length: number, spread: number, shade: number): void {
  const side = sideOf(stem);
  const out = add(scale(side, Math.cos(angle)), scale(cross(side, stem), Math.sin(angle)));
  const wide = spread + between(random, -0.15, 0.15);
  const path: Vec3[] = [at];
  for (let i = 0; i < 4; i++) {
    const lean = wide * (1.15 - i * 0.14);
    path.push(along(along(path[i]!, out, (Math.sin(lean) * length) / 4), stem, (Math.cos(lean) * length) / 4));
  }
  blade(shape, path, {
    side: cross(out, stem),
    width: (t) => length * 0.21 * [0.3, 0.85, 1, 0.78, 0][Math.round(t * 4)]!,
    fold: 0.25,
    soften: [0, 0.25, 0],
    glow: 0.12,
    color: (t, edge) => {
      const green = mix(mix(DEEP, LEAF, clamp(t * 0.8 + shade * 0.9 - 0.1)), FRESH, edge === 0 ? 0.35 : clamp(shade * 0.5 - 0.15));
      return mix(green, BLUSH, t > 0.9 ? 0.45 : edge === 0 ? 0 : 0.14);
    },
  });
}

/** Rings of pointed bracts around a woolly dome. The inner ones are the longest. */
function addHead(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, open: number, pink: Vec3): void {
  const way = around(up);
  const spin = random() * 6;
  const wide = between(random, 0.85, 1.1);
  const rings = [
    { count: 9, length: 0.5, lean: 1.3, lift: 0 },
    { count: 11, length: 0.8, lean: 0.98, lift: 0.05 },
    { count: 11, length: 1, lean: 0.72, lift: 0.1 },
  ];
  rings.forEach(({ count, length, lean, lift }, ring) => {
    for (let b = 0; b < count; b++) {
      const own = size * length * between(random, 0.93, 1.07);
      const out = way(spin + ((b + ring * 0.5 + between(random, -0.12, 0.12)) / count) * Math.PI * 2);
      const tilt = between(random, -0.06, 0.06);
      const color = mix(pink, SILK, random() * 0.18 + ring * 0.05);
      petal(shape, along(at, up, size * lift), up, out, {
        length: own,
        from: size * 0.07,
        steps: 4,
        columns: 3,
        width: (t) => size * 0.135 * lerp(0.75, 1, open) * [0.7, 0.95, 1, 0.78, 0.1][Math.round(t * 4)]!,
        // Folded over the dome in a bud, and then a bowl.
        lean: (t) => lerp(0.95 - 1.5 * t, (lean + 0.35 - 0.75 * t) * wide, open) + tilt,
        cup: 0.35,
        color: (t, edge) => mix(mix(mix(LEAF, pink, lerp(0.25, 0.75, open)), color, ease(0, 0.4, t)), SILK, clamp(ease(0.55, 1, t) * 0.55 + Math.abs(edge) * 0.3)),
        soften: [0, 0.15, 0],
        glow: 0.28,
      });
    }
  });

  const heart = ease(0.05, 0.6, open);
  if (heart <= 0) return;
  const dome = size * 0.33 * lerp(0.6, 1, heart);
  const middle = along(at, up, size * 0.16);
  lathe(shape, middle, [[0.75, -0.2], [0.95, 0.3], [0.72, 0.85], [0.3, 1.18], [0, 1.28]].map(([r, h]) => [r! * dome, h! * dome] as const), {
    sides: 9,
    up,
    color: (t) => mix(HEART, CREAM, ease(0, 0.6, t)),
  });
  // Woolly flowers stand on it, leaning in to a point at the top.
  overBall(44, up, 0.05, (out, height) => {
    const root = along(along(middle, out, dome * 0.86), up, dome * (0.1 + height * 0.25));
    flake(shape, root, add(out, scale(up, 1.1)), out, {
      length: dome * between(random, 0.42, 0.58) * heart,
      width: dome * 0.1,
      widest: 0.6,
      root: HEART,
      edge: mix(CREAM, pink, 0.15),
      tip: mix(CREAM, pink, height > 0.75 ? 0.55 : 0.12),
      soften: [0, 0.4, 0],
      glow: 0.12,
    });
  });
}
