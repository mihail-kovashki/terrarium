import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, between, ease, GOLDEN, lathe, lerp, subtract, tube, unit } from "../shapes/kit";
import { bloom, pad, stalk } from "../shapes/pond";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Lotus",
  group: "water",
  foot: 0.1,
  rustle: { brushes: 5, spread: 0.28, frequency: 1700, fade: 0.06, level: 0.11 },
  grow: lotus,
} satisfies Species;

const MUD = linear("#64603f");
const STALK = linear("#80965c");
const DEEP = linear("#4d7359");
const LEAF = linear("#7b9f74");
const VEIN = linear("#a9bf97");
const HEART = linear("#cdd3a0");
const FRESH = linear("#a4b873");
const ROSE = linear("#d9718f");
const PINK = linear("#eaa3b5");
const PALE = linear("#f6dcd8");
const CREAM = linear("#f0e2b0");
const GOLD = linear("#dfb04c");
const POD = linear("#9aa75c");
const POD_RIPE = linear("#8f8156");
const SEED = linear("#4f4027");

const stalkColor = (t: number) => mix(MUD, STALK, t * 2.2);

function lotus(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const leaves = 8 + Math.floor(whole() * 3);
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.88, 1.08);
  const tint = between(whole, -0.18, 0.18);
  const rosy = between(whole, 0, 0.5);

  /** Where leaves will stand when mature. */
  const taken: Vec3[] = [];
  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const born = (i / leaves) * 1.15 - 0.6;
    const age = ease(born, born + 0.62, growth);
    const around = turn + i * GOLDEN + between(random, -0.25, 0.25);
    // Later leaves stand higher and closer to the middle, over the first ones.
    const late = i / (leaves - 1);
    const height = tall * lerp(0.2, 0.6, late ** 0.85) * between(random, 0.93, 1.07);
    const far = lerp(0.25, 0.09, late) * between(random, 0.85, 1.12);
    const radius = lerp(0.112, 0.135, Math.sin(late * Math.PI)) * between(random, 0.9, 1.1);
    const lean: Vec3 = [between(random, -0.16, 0.16), 0, between(random, -0.16, 0.16)];
    const heading = random() * Math.PI * 2;
    const shade = tint + between(random, -0.2, 0.2);
    const wave = between(random, 0.035, 0.065);
    const direction: Vec3 = [Math.cos(around), 0, Math.sin(around)];
    taken.push(along([0, height, 0], direction, far));
    if (age <= 0) continue;
    const foot: Vec3 = [direction[0] * 0.05, -0.02, direction[2] * 0.05];
    const open = ease(0.25, 0.85, age);
    const top = along([0, height * lerp(0.1, 1, age), 0], direction, lerp(0.05, far, age));
    shape.leaf(foot, () => {
      tube(shape, stalk(foot, top), { radius: (t) => lerp(0.0066, 0.0046, t) * lerp(0.4, 1, age), color: stalkColor });
      pad(shape, top, {
        radius: radius * lerp(0.15, 1, age),
        up: add(along([0, 1, 0], direction, 0.22 * open), lean),
        heading,
        notch: 0,
        // A new leaf comes up rolled, and opens into a shallow bowl.
        cup: lerp(1.3, 0.3, open),
        wave: wave * open,
        veins: 11,
        color: (r, vein) => {
          const green = mix(mix(DEEP, LEAF, 0.4 + shade + r * 0.4), FRESH, (1 - open) * 0.8);
          const lined = mix(green, VEIN, vein ? 0.55 * (1 - r * 0.7) : 0);
          return mix(lined, HEART, (1 - ease(0.05, 0.4, r)) * 0.75 + ease(0.9, 1, r) * 0.18);
        },
      });
    });
  }

  // Their stalks come up through the widest gaps, and not through a leaf.
  const room = (angle: number, far: number) =>
    Math.min(...taken.map((at) => Math.hypot(at[0] - Math.cos(angle) * far, at[2] - Math.sin(angle) * far)));
  const gaps = Array.from({ length: 16 }, (_, i) => turn + (i / 16) * Math.PI * 2).sort((a, b) => room(b, 0.13) - room(a, 0.13));
  const first = gaps[0]!;
  const second = gaps.find((angle) => Math.cos(angle - first) < 0.3)!;
  addFlower(shape, createRandom(deriveSeed(seed, 100)), first, tall, rosy, growth);
  addPod(shape, createRandom(deriveSeed(seed, 101)), second, tall, growth);
  return shape.build();
}

function addFlower(shape: ShapeBuilder, random: Random, around: number, tall: number, rosy: number, growth: number): void {
  const swell = ease(0.55, 0.95, growth);
  if (swell <= 0) return;
  const foot: Vec3 = [Math.cos(around) * 0.03, -0.02, Math.sin(around) * 0.03];
  const far = between(random, 0.1, 0.15);
  const top: Vec3 = [Math.cos(around) * far, tall * between(random, 0.7, 0.76) * lerp(0.2, 1, ease(0.5, 0.82, growth)), Math.sin(around) * far];
  const size = between(random, 0.118, 0.134) * lerp(0.08, 1, swell);
  shape.leaf(foot, () => {
    tube(shape, stalk(foot, top), { radius: () => 0.0055 * lerp(0.4, 1, swell), color: stalkColor });
    bloom(shape, random, top, {
      size,
      open: ease(0.3, 1, swell) * 0.95,
      rings: [7, 6, 5],
      width: 0.34,
      stands: [0.55, 1.2],
      base: CREAM,
      middle: mix(PALE, PINK, 0.4 + rosy),
      tip: mix(PINK, ROSE, 0.35 + rosy),
    });
    // The young pod in the middle, with its collar of stamens.
    lathe(shape, top, [[0.07, 0], [0.2, 0.1], [0.24, 0.24], [0.13, 0.2], [0.16, 0.34], [0, 0.35]].map(([r, h]) => [r! * size, h! * size] as const), {
      sides: 12,
      shape: (angle, t) => 1 + (t > 0.3 && t < 0.5 ? 0.18 * Math.cos(angle * 6) : 0),
      color: (t) => (t < 0.5 ? GOLD : mix(GOLD, POD, t)),
    });
  });
}

/** What is left of an earlier flower: a flat-topped cone with a seed in each hole. */
function addPod(shape: ShapeBuilder, random: Random, around: number, tall: number, growth: number): void {
  const swell = ease(0.62, 1, growth);
  if (swell <= 0) return;
  const foot: Vec3 = [Math.cos(around) * 0.035, -0.02, Math.sin(around) * 0.035];
  const far = between(random, 0.11, 0.16);
  const top: Vec3 = [Math.cos(around) * far, tall * between(random, 0.58, 0.66) * lerp(0.2, 1, ease(0.55, 0.88, growth)), Math.sin(around) * far];
  const size = 0.047 * between(random, 0.92, 1.1) * swell;
  const path = stalk(foot, top);
  const up = unit(add(unit(subtract(top, path.at(-2)!)), [Math.cos(around) * 0.25, 0, Math.sin(around) * 0.25]));
  const skin = mix(POD, POD_RIPE, swell * between(random, 0.5, 1));
  shape.leaf(foot, () => {
    tube(shape, path, { radius: () => 0.0052 * lerp(0.4, 1, swell), color: stalkColor });
    lathe(shape, top, [[0.12, -0.05], [0.3, 0.22], [0.62, 0.7], [0.95, 1.12], [1, 1.24], [0.92, 1.3], [0.5, 1.31], [0, 1.31]].map(([r, h]) => [r! * size, h! * size] as const), {
      sides: 14,
      up,
      shape: (angle, t) => 1 + 0.04 * Math.cos(angle * 7) * t,
      color: (t) => mix(mix(STALK, skin, t * 2), HEART, t > 0.6 ? 0.3 : 0),
    });
    const right = unit([up[1], -up[0], 0]);
    const front = unit(subtract([0, 0, 1], along([0, 0, 0], up, up[2])));
    for (let i = 0; i < 10; i++) {
      const out = Math.sqrt((i + 0.3) / 10) * 0.74 * size;
      const at = along(along(along(top, up, 1.3 * size), right, Math.cos(i * GOLDEN) * out), front, Math.sin(i * GOLDEN) * out);
      lathe(shape, at, [[0.115 * size, 0], [0.085 * size, 0.06 * size], [0, 0.08 * size]], { sides: 6, up, color: () => SEED });
    }
  });
}
