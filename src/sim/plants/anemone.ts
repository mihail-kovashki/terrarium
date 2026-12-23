import { createRandom, deriveSeed } from "../random";
import { bend, between, clamp, ease, GOLDEN, lathe, lerp } from "../shapes/kit";
import { finger } from "../shapes/finger";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Anemone",
  group: "water",
  foot: 0.1,
  rustle: { brushes: 4, spread: 0.2, frequency: 800, fade: 0.08, level: 0.1 },
  grow: anemone,
} satisfies Species;

const COLUMNS = ["#a8604f", "#8c5a6b", "#a37a55"].map(linear);
const TENTACLES = ["#a99a68", "#b98d7c", "#8fa07a"].map(linear);
const TIPS = ["#ecc7cf", "#f3dfc4", "#dccbe6"].map(linear);
const DARK = linear("#5b4638");

function anemone(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const pick = (colors: readonly Vec3[]) => {
    const at = whole() * (colors.length - 1);
    return mix(colors[Math.floor(at)]!, colors[Math.floor(at) + 1]!, at % 1);
  };
  const [column, tentacle, tip] = [pick(COLUMNS), pick(TENTACLES), pick(TIPS)];
  const size = lerp(0.55, 1, growth ** 0.85) * between(whole, 0.92, 1.08);
  const count = 50 + Math.floor(whole() * 9);
  const turn = whole() * Math.PI * 2;
  // The water combs all of them a little to one side.
  const [current, flow] = [whole() * Math.PI * 2, between(whole, 0.15, 0.45)];
  const tall = between(whole, 0.075, 0.105) * size;

  shape.leaf([0, 0, 0], () => {
    const profile = [[0.084, -0.02], [0.082, 0.02], [0.071, 0.3], [0.068, 0.6], [0.084, 0.9], [0.094, 1], [0.08, 1.03], [0, 0.94]] as const;
    lathe(shape, [0, 0, 0], profile.map(([r, h], i) => [r * size, i ? h * tall : h] as const), {
      sides: 16,
      shape: (angle, t) => 1 + 0.03 * Math.cos(angle * 8) * (1 - t),
      color: (t, angle) => (t > 0.8 ? mix(column, DARK, 0.5) : mix(mix(DARK, column, 0.35 + t), tip, 0.1 + 0.08 * Math.cos(angle * 8))),
    });
  });

  for (let i = 0; i < count; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 1.5) / (count + 1));
    // New ones come up between the others.
    const born = random() * 0.75 - 0.5;
    const age = ease(born, born + 0.5, growth);
    if (age <= 0.01) continue;
    const around = turn + i * GOLDEN + between(random, -0.15, 0.15);
    const from = out * 0.084 * size;
    const root: Vec3 = [Math.cos(around) * from, tall * lerp(0.93, 0.97, out), Math.sin(around) * from];
    const length = between(random, 0.17, 0.23) * lerp(0.85, 1.12, out) * size * lerp(0.1, 1, age);
    const thick = between(random, 0.0145, 0.0175) * size * lerp(0.4, 1, age);
    const heading = around + between(random, -0.3, 0.3);
    const starts = lerp(1.45, 0.3, out ** 1.6) + between(random, -0.15, 0.15);
    const [wave, curl] = [random() * Math.PI * 2, between(random, -0.2, 0.75) * out];
    const swing = flow * Math.sin(current - heading);
    const path = bend(root, 7, length, (t) => heading + (swing + 0.55 * Math.sin(t * 4 + wave)) * t * 1.6, (t) =>
      starts + curl * t + 0.75 * Math.sin(t * 5 + wave) * t - flow * 0.5 * Math.cos(current - heading) * t,
    );
    const shade = between(random, -0.12, 0.12);
    shape.leaf(root, () =>
      finger(shape, path, {
        sides: 5,
        // Slimmer towards the end, and then a small round bulb.
        radius: (t) => thick * (lerp(1, 0.46, t) + 0.2 * ease(0.75, 0.97, t)),
        color: (t) => mix(mix(DARK, tentacle, clamp(0.4 + t * 1.6 + shade)), tip, ease(0.6, 0.97, t) * 0.95),
      }),
    );
  }
  return shape.build();
}
