import { createRandom, deriveSeed } from "../random";
import { along, between, clamp, cross, ease, GOLDEN, lathe, lerp, sideOf, subtract, unit } from "../shapes/kit";
import { finger } from "../shapes/finger";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Branching coral",
  group: "water",
  foot: 0.1,
  sways: 0,
  rustle: { brushes: 3, spread: 0.12, frequency: 2100, fade: 0.03, level: 0.1 },
  grow: coral,
} satisfies Species;

const APRICOT = linear("#dfa07a");
const PINK = linear("#d99393");
const PALE = linear("#f6e3cf");
const SHADE = linear("#99665a");

interface Branch {
  from: Vec3;
  towards: Vec3;
  length: number;
  radius: number;
  depth: number;
  /** When it sets out, and how long it takes to reach its full length. */
  born: number;
  takes: number;
}

/** Staghorn coral: antlers from one crust, round and blunt, that fork at wide angles and turn upwards. */
function coral(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const trunks = 6 + Math.floor(whole() * 2);
  const flesh = mix(APRICOT, PINK, whole());
  const upright = between(whole, 0.45, 0.85);
  let part = 1;

  const grow = ({ from, towards, length, radius, depth, born, takes }: Branch) => {
    const random = createRandom(deriveSeed(seed, part++));
    const age = clamp((growth - born) / takes);
    // Its full path is fixed. It is only drawn as far as it has grown.
    const steps = depth === 2 ? 2 : 5;
    const reached = age ** 0.8 * length;
    const thick = radius * lerp(0.6, 1, ease(0, 1, age)) * lerp(0.8, 1, growth);
    const curve = [between(random, -0.25, 0.25), between(random, -0.25, 0.25)] as const;
    const at = (distance: number): Vec3 => {
      const t = distance / length;
      const bent: Vec3 = [curve[0] * t * t, upright * t * t * 0.55, curve[1] * t * t];
      return along(along(from, towards, distance), bent, length);
    };
    if (reached > 0.002) {
      const path = Array.from({ length: steps + 1 }, (_, i) => at((i / steps) * reached));
      const end = lerp(0.62, 0.72, random());
      finger(shape, path, {
        sides: depth === 2 ? 5 : 6,
        // Small knobs all over, where its polyps sit.
        radius: (t, i) => thick * Math.min(1, reached / thick) * lerp(1, end, t) * (i % 2 ? 1.07 : 0.95),
        color: (t, i) => {
          const point = path[i]!;
          const tip = ease(0.05, 0, reached * (1 - t));
          const body = mix(SHADE, flesh, 0.35 + ease(0, 0.2, point[1]) * 0.6 + (noise(seed, point[0] * 30, point[1] * 30, point[2] * 30) - 0.5) * 0.35);
          return mix(body, PALE, tip * 0.9 + depth * 0.05);
        },
      });
    }
    if (depth === 2) return;
    const forks = depth === 0 ? 4 : 2;
    const spin = random() * Math.PI * 2;
    for (let i = 0; i < forks; i++) {
      const t = lerp(0.32, 0.8, (i + between(random, 0.1, 0.9)) / forks);
      const start = at(t * length);
      const forward = unit(subtract(at(t * length + 0.01), start));
      const side = sideOf(forward);
      const around = spin + i * GOLDEN;
      const out = along(along([0, 0, 0], side, Math.cos(around)), cross(side, forward), Math.sin(around));
      const angle = between(random, 0.75, 1.05);
      const direction = along(along([0, 0, 0], forward, Math.cos(angle)), out, Math.sin(angle));
      grow({
        from: start,
        // Never downwards for long: they reach for the light.
        towards: unit([direction[0], Math.max(direction[1], 0) * 0.8 + 0.3, direction[2]]),
        length: length * between(random, 0.42, 0.62),
        radius: radius * 0.8,
        depth: depth + 1,
        born: born + takes * t ** 1.25,
        takes: takes * between(random, 0.6, 0.85),
      });
    }
  };

  shape.leaf([0, 0, 0], () => {
    const crust = lerp(0.6, 1, growth);
    lathe(shape, [0, 0, 0], [[0.1, -0.03], [0.095, 0], [0.07, 0.014], [0.03, 0.022], [0, 0.023]].map(([r, h]) => [r! * crust, h! * crust] as const), {
      sides: 14,
      shape: (angle, t) => 1 + (noise(seed, Math.cos(angle) * 2 + 5, Math.sin(angle) * 2 + 5, 1) - 0.6) * 0.5 * (1 - t),
      color: (t, angle) => mix(SHADE, flesh, 0.25 + t * 0.3 + 0.1 * Math.sin(angle * 3)),
    });
    for (let i = 0; i < trunks; i++) {
      const out = Math.sqrt((i + 0.3) / trunks);
      const around = turn + i * GOLDEN + between(whole, -0.2, 0.2);
      const lean = out * between(whole, 0.75, 1.05);
      grow({
        from: [Math.cos(around) * out * 0.06, 0.005, Math.sin(around) * out * 0.06],
        towards: [Math.cos(around) * Math.sin(lean), Math.cos(lean), Math.sin(around) * Math.sin(lean)],
        length: between(whole, 0.24, 0.31),
        radius: between(whole, 0.0165, 0.02),
        depth: 0,
        born: between(whole, -0.45, -0.3),
        takes: between(whole, 0.95, 1.1),
      });
    }
  });
  return shape.build();
}
