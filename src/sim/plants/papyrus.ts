import { createRandom, deriveSeed, type Random } from "../random";
import { bend, between, blade, ease, GOLDEN, lerp, sideOf, subtract, tube } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { strand } from "../shapes/strand";
import type { Species } from "../species";

export default {
  label: "Papyrus",
  group: "water",
  turns: "gold",
  foot: 0.1,
  rustle: { brushes: 6, spread: 0.34, frequency: 3100, fade: 0.06, level: 0.08 },
  grow: papyrus,
} satisfies Species;

const SHEATH = linear("#7d6840");
const DEEP = linear("#4f6b3a");
const STEM = linear("#7f9f58");
const RAY = linear("#7fa352");
const FRESH = linear("#b5c878");
const FLOWER = linear("#c4a866");

const RAYS = 42;

/** Bare stems, each with a mop of threads. A new one comes up as a closed brush, and bursts open on its way. */
function papyrus(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const stems = 8 + Math.floor(whole() * 4);
  const turn = whole() * Math.PI * 2;
  // All of it stretches a little to the end, also after its last stem has come up.
  const size = between(whole, 0.88, 1.06) * lerp(0.93, 1, growth);
  const tint = between(whole, -0.15, 0.15);

  for (let i = 0; i < stems; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    // The first stems are the shortest and end up on the outside.
    const late = i / (stems - 1);
    const born = lerp(-0.46, 0.38, late) + between(random, -0.04, 0.04);
    const age = ease(born, born + 0.62, growth);
    if (age <= 0) continue;
    const out = Math.sqrt(1 - late * 0.9);
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const foot: Vec3 = [Math.cos(around) * out * 0.075, -0.02, Math.sin(around) * out * 0.075];
    const tall = size * lerp(0.3, 0.68, late ** 0.7) * between(random, 0.92, 1.08) * lerp(0.12, 1, age);
    const tilt = out * between(random, 0.12, 0.3);
    const path = bend(foot, 6, tall, () => around, (t) => Math.PI / 2 - tilt * (0.4 + t));
    const shade = tint + between(random, -0.15, 0.15);
    shape.leaf(foot, () => {
      tube(shape, path, {
        sides: 4,
        radius: (t) => lerp(0.0068, 0.0038, t) * lerp(0.45, 1, age),
        color: (t) => mix(mix(SHEATH, DEEP, t * 7), STEM, t * 1.2 + shade),
      });
      for (let s = 0; s < 2; s++) {
        const side = around + Math.PI * s + 0.8;
        const sheath = bend(foot, 3, 0.1 * lerp(0.4, 1, age), () => side, (t) => 1.5 - t * 0.35);
        blade(shape, sheath, { width: (t) => 0.011 * lerp(0.5, 1, age) * (1 - t * t), fold: 0.5, color: (t) => mix(SHEATH, STEM, t * 0.6) });
      }
      addMop(shape, random, path.at(-1)!, subtract(path.at(-1)!, path.at(-2)!), size, age, ease(born + 0.5, born + 0.75, growth), shade);
    });
  }
  return shape.build();
}

function addMop(shape: ShapeBuilder, random: Random, at: Vec3, up: Vec3, size: number, age: number, ripe: number, shade: number): void {
  const open = ease(0.2, 0.85, age);
  const long = size * between(random, 0.15, 0.2) * lerp(0.3, 1, age);
  const turn = random() * Math.PI * 2;
  const leans = Math.atan2(up[2], up[0]);
  const off = Math.hypot(up[0], up[2]) / Math.hypot(...up);
  for (let r = 0; r < RAYS; r++) {
    const rank = (r + 0.5) / RAYS;
    const heading = turn + r * GOLDEN + between(random, -0.2, 0.2);
    // Spread evenly over the ball, from straight up to a little below level.
    const spread = Math.acos(1 - rank * 1.15) * lerp(0.16, 1, open);
    const pitch = Math.PI / 2 - spread + off * Math.cos(heading - leans);
    const droop = lerp(0.1, between(random, 0.5, 1), open) * Math.sin(Math.min(spread, 1.57));
    const ray = bend(at, 3, long * between(random, 0.82, 1.1), () => heading, (t) => pitch - droop * t * t * 1.6);
    const light = shade + between(random, -0.2, 0.2);
    strand(shape, ray, {
      side: sideOf(subtract(ray[1]!, at), [Math.cos(heading), 0, Math.sin(heading)]),
      width: (t) => lerp(0.0024, 0.0017, t) * lerp(0.6, 1, age),
      soften: [0, 1.3, 0],
      glow: 0.14,
      color: (t) => mix(mix(mix(DEEP, RAY, 0.3 + t * 1.3 + light), FRESH, t * 0.75 + (1 - open) * 0.4), FLOWER, ripe * ease(0.6, 1, t) * 0.55),
    });
  }
}
