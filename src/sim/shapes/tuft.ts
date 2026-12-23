import { createRandom, deriveSeed } from "../random";
import { bend, between, blade, clamp, ease, GOLDEN, lathe, lerp, subtract } from "./kit";
import { linear, mix, ShapeBuilder, type Shape } from "./shape";

export interface Tuft {
  blades: number;
  /** The shortest and longest blade when mature. */
  height: readonly [number, number];
  /** How far from the middle blades come up. */
  spread: number;
  /** How far over they bend, from the innermost to the outermost, in radians. */
  arch: readonly [number, number];
  width: number;
  root: string;
  middle: string;
  tip: string;
  /** The share of blades that have dried. */
  dead: number;
  /** Some of the inner blades carry seeds once the plant has grown. */
  seedHeads?: { share: number; color: string };
}

/** A clump of narrow blades. Blades come up one after another, so a young clump is thin and short. */
export function growTuft(seed: number, growth: number, tuft: Tuft): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const lean = { towards: whole() * Math.PI * 2, by: whole() * 0.22 };
  const tint = between(whole, -0.12, 0.12);
  const [root, middle, tip, straw] = [tuft.root, tuft.middle, tuft.tip, "#cdb67c"].map(linear) as [Rgb, Rgb, Rgb, Rgb];
  const seedColor = tuft.seedHeads && linear(tuft.seedHeads.color);

  for (let i = 0; i < tuft.blades; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    // The outermost blades are the oldest.
    const out = Math.sqrt((i + 0.5) / tuft.blades);
    const born = (1 - out) * 0.62 + random() * 0.08 - 0.32;
    const age = ease(born, born + 0.55, growth);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.4, 0.4);
    const from = out * tuft.spread * lerp(0.55, 1, growth);
    const full = between(random, ...tuft.height) * lerp(1, 0.8, out);
    const length = full * lerp(0.25, 1, age);
    const arch = lerp(tuft.arch[0], tuft.arch[1], out * between(random, 0.7, 1.15)) * lerp(0.5, 1, age);
    const heading = around + between(random, -0.5, 0.5);
    const sway = between(random, -0.5, 0.5);
    const start = 1.5 - out * 0.35 - lean.by * Math.cos(heading - lean.towards) * 0.5;
    const path = bend(
      [Math.cos(around) * from, -0.012, Math.sin(around) * from],
      5,
      length,
      (t) => heading + sway * t,
      (t) => start - arch * t ** 1.4,
    );
    const dried = random() < tuft.dead;
    const shade = clamp(random() * 0.5 + tint + 0.25);
    const width = tuft.width * between(random, 0.75, 1.2) * lerp(0.6, 1, age);
    // Turned a little each way, so that some blades catch the light and others don't.
    const roll = around + Math.PI / 2 + between(random, -0.9, 0.9);
    shape.leaf(path[0]!, () =>
      blade(shape, path, {
        side: [Math.cos(roll), 0, Math.sin(roll)],
        width: (t) => width * Math.min(1, 0.7 + t) * (1 - t ** 2.4),
        fold: 0.45,
        soften: [0, 0.9, 0],
        color: (t) => {
          const color = t < 0.45 ? mix(root, middle, t / 0.45) : mix(middle, tip, (t - 0.45) / 0.55 * lerp(0.5, 1.1, shade));
          return dried ? mix(color, straw, 0.75) : mix(color, middle, 0.25 * (1 - shade));
        },
      }),
    );

    const heads = tuft.seedHeads;
    if (!heads || !seedColor || out > 0.8 || random() > heads.share / 0.64) continue;
    const ripe = ease(0.6, 0.95, growth) * age;
    if (ripe <= 0) continue;
    const top = path.at(-1)!;
    const size = ripe * between(random, 0.8, 1.2);
    shape.leaf(path[0]!, () =>
      lathe(shape, path.at(-2)!, [[0, 0], [0.0075, 0.022], [0.006, 0.05], [0, 0.082]].map(([r, h]) => [r! * size, h! * size] as const), {
        sides: 5,
        up: subtract(top, path.at(-2)!),
        color: (t) => mix(seedColor, tip, t * 0.6),
      }),
    );
  }
  return shape.build();
}

type Rgb = ReturnType<typeof linear>;
