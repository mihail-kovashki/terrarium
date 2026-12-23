import { createRandom, deriveSeed, type Random } from "../random";
import { along, between, clamp, ease, lathe, lerp, subtract, tube } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Sea fan",
  group: "water",
  foot: 0.07,
  sways: 0.35,
  rustle: { brushes: 4, spread: 0.16, frequency: 2500, fade: 0.04, level: 0.08 },
  grow: seaFan,
} satisfies Species;

const DARK = linear("#6a4a76");
const PURPLE = linear("#9a70ae");
const LILAC = linear("#c4a3d2");

interface Fan {
  seed: number;
  size: number;
  /** Which way it lies, as an angle around the plant. */
  turn: number;
  /** How far it reaches to each side, in radians from straight up. */
  sweep: number;
  /** Between two twigs. */
  gap: number;
  /** How far of its full size it has grown. */
  grown: number;
  tint: number;
}

/** A gorgonian: one flat fan that forks again and again, with twigs so close that they join into lace. */
function seaFan(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tint = between(whole, -0.2, 0.25);
  const size = between(whole, 0.54, 0.62);
  shape.leaf([0, 0, 0], () => {
    lathe(shape, [0, 0, 0], [[0.05, -0.02], [0.036, 0.004], [0.016, 0.014], [0.009, 0.035]].map(([r, h]) => [r! * lerp(0.6, 1, growth), h!] as const), {
      sides: 9,
      shape: (angle) => 1 + 0.15 * Math.sin(angle * 3 + turn),
      color: () => DARK,
    });
    const reach = lerp(0.36, 1, ease(-0.35, 1, growth));
    addFan(shape, whole, { seed, size, turn, sweep: between(whole, 0.78, 0.95), gap: 0.02, grown: reach, tint });
    // A small one across it, so that it is never only a line from the side.
    addFan(shape, whole, {
      seed: seed + 1,
      size: size * between(whole, 0.45, 0.58),
      turn: turn + between(whole, 0.8, 1.3),
      sweep: 0.7,
      gap: 0.02,
      grown: reach,
      tint: tint + 0.1,
    });
  });
  return shape.build();
}

/** A twig between two distances from the foot, in the plane of its fan. */
interface Twig {
  from: number;
  to: number;
  /** Its angle where it starts and where it ends up. */
  bends: readonly [number, number];
  /** How many ends it carries. */
  ends: number;
  /** The points it is drawn through, evenly spaced. Empty until it has grown. */
  path: Vec3[];
}

function addFan(shape: ShapeBuilder, random: Random, { seed, size, turn, sweep, gap, grown, tint }: Fan): void {
  const edge = (angle: number) => size * (0.86 + 0.2 * noise(seed, angle * 2.6 + 20, 3, 7)) * (1 - 0.22 * (angle / sweep) ** 4);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [bow, wave] = [between(random, 0.05, 0.14), random() * 6];
  const place = (angle: number, distance: number): Vec3 => {
    const wander = (noise(seed, angle * 24 + 40, distance * 34, 2) - 0.5) * 0.024;
    const x = Math.sin(angle) * distance + Math.cos(angle) * wander;
    const y = Math.cos(angle) * distance - Math.sin(angle) * wander;
    const z = bow * ((x / size) ** 2 * 1.6 - (y / size) ** 2 * 0.5) + 0.016 * Math.sin(x * 11 + y * 6 + wave) * (distance / size);
    return [x * cos - z * sin, y - 0.02, x * sin + z * cos];
  };

  const twigs: Twig[] = [];
  /** Splits the stretch of rim between two angles among twigs. Returns how many ends it came to. */
  const fork = (from: number, start: number, low: number, high: number): number => {
    const middle = (low + high) / 2;
    const rim = edge(middle);
    // It forks where the space it has to fill has become two twigs wide.
    const splits = Math.max(from + 0.035 * size, (between(random, 1.5, 2.1) * gap) / (high - low));
    if (splits > rim - 0.03 * size) {
      twigs.push({ from, to: rim, bends: [start, middle], ends: 1, path: [] });
      return 1;
    }
    const twig: Twig = { from, to: splits, bends: [start, middle], ends: 1, path: [] };
    twigs.push(twig);
    const share = lerp(low, high, between(random, 0.36, 0.64));
    twig.ends = fork(splits, middle, low, share) + fork(splits, middle, share, high);
    return twig.ends;
  };
  fork(0, 0, -sweep, sweep);

  const angleAt = ({ from, to, bends }: Twig, distance: number) => lerp(bends[0], bends[1], ease(from, lerp(from, to, 0.7), distance));
  const thickness = (ends: number, distance: number, front: number) =>
    0.0022 * ends ** 0.4 * lerp(0.35, 1, ease(0, 0.25 * size, front - distance)) + 0.0005;
  const color = (distance: number, front: number, light: number) =>
    mix(mix(DARK, PURPLE, clamp(0.25 + (distance / size) * 1.5 + tint)), LILAC, ease(0.5, 1, distance / front) * 0.55 + light);

  for (const twig of twigs) {
    const front = edge(twig.bends[1]) * grown;
    const to = Math.min(twig.to, front);
    if (to - twig.from < 0.001) continue;
    const steps = Math.max(1, Math.round((to - twig.from) / 0.036));
    const distances = Array.from({ length: steps + 1 }, (_, i) => lerp(twig.from, to, i / steps));
    const light = between(random, -0.08, 0.12);
    twig.path = distances.map((distance) => place(angleAt(twig, distance), distance));
    tube(shape, twig.path, {
      sides: twig.ends > 6 ? 5 : 3,
      radius: (_, i) => thickness(twig.ends, distances[i]!, front),
      color: (_, i) => color(distances[i]!, front, light),
    });
  }

  // Short bridges from a twig to the next one, which make the lace.
  const thin = twigs.filter(({ ends, path }) => ends < 5 && path.length);
  const on = ({ from, to, bends, path }: Twig, distance: number): Vec3 => {
    const reached = Math.min(to, edge(bends[1]) * grown);
    const at = clamp((distance - from) / (reached - from)) * (path.length - 1);
    const low = Math.min(Math.floor(at), path.length - 2);
    return along(path[low]!, subtract(path[low + 1]!, path[low]!), at - low);
  };
  for (const twig of thin) {
    for (let from = twig.from + gap; from < twig.to - gap * 0.5; from += gap * between(random, 0.9, 1.7)) {
      const angle = angleAt(twig, from);
      const to = from + gap * between(random, 0.2, 1.1) * (random() < 0.5 ? 1 : -1);
      let next: Twig | undefined;
      let apart = (gap * 2.2) / from;
      for (const other of thin) {
        const away = other !== twig && other.from < to && other.to > to ? angleAt(other, to) - angle : 0;
        if (away > 0 && away < apart) [next, apart] = [other, away];
      }
      const front = edge(twig.bends[1]) * grown;
      const joined = ease(0.03, 0.09, front - Math.max(from, to));
      if (!next || joined <= 0) continue;
      const start = on(twig, from);
      const end = along(start, subtract(on(next, to), start), joined);
      tube(shape, [start, end], { sides: 3, radius: () => 0.0016, color: () => color(from, front, 0) });
    }
  }
}
