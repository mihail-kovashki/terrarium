import { createRandom } from "../random";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

const DARK = linear("#5d4a39");
const LIGHT = linear("#9c8468");
const CUT = linear("#b59d7c");
const SIDES = 18;

/** A piece of driftwood lying along the x axis, with the stump of a branch. */
export function wood(seed: number): Shape {
  const random = createRandom(seed);
  const sway = (random() - 0.5) * 0.1;
  const twist = random() * 6;
  const arch = 0.02 + random() * 0.05;
  const thick = 0.085 + random() * 0.02;
  const knot = 0.25 + random() * 0.5;

  const shape = new ShapeBuilder();
  const trunk = (t: number): Vec3 => [
    (t - 0.5) * 1.04,
    thick * 0.75 + arch * Math.sin(t * Math.PI),
    sway * Math.sin(t * Math.PI * 1.6 + twist) * Math.sin(t * Math.PI),
  ];
  limb(shape, seed, trunk, 30, (t) =>
    thick * (1.08 - 0.42 * t + 0.16 * Math.exp(-(((t - knot) / 0.09) ** 2))),
  );

  const from = trunk(knot);
  const lean = random() < 0.5 ? -1 : 1;
  const reach = 0.13 + random() * 0.09;
  limb(
    shape,
    seed + 1,
    (t) => [
      from[0] + reach * 0.7 * t,
      from[1] + reach * (0.95 * t + 0.25 * t * t),
      from[2] + lean * reach * 0.35 * t,
    ],
    8,
    (t) => thick * (0.5 - 0.16 * t),
  );
  return shape.build();
}

/** A rounded, slightly ridged tube along a path from t = 0 to 1, closed at both ends. */
function limb(
  shape: ShapeBuilder,
  seed: number,
  path: (t: number) => Vec3,
  steps: number,
  thickness: (t: number) => number,
): void {
  // Two extra rings at each end close the tube with a soft edge and a flat cut.
  const rings = [
    { t: 0, size: 0, cut: true },
    { t: 0, size: 0.8, cut: true },
    ...Array.from({ length: steps + 1 }, (_, i) => ({
      t: 0.012 + (i / steps) * 0.976,
      size: 1,
      cut: false,
    })),
    { t: 1, size: 0.8, cut: true },
    { t: 1, size: 0, cut: true },
  ];
  const vertices: number[] = [];
  for (const [index, { t, size, cut }] of rings.entries()) {
    const centre = path(t);
    const ahead = path(Math.min(t + 0.02, 1));
    const behind = path(Math.max(t - 0.02, 0));
    const forward = [ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]] as const;
    const length = Math.hypot(...forward);
    const [fx, fy, fz] = forward.map((value) => value / length) as [number, number, number];
    // Any direction across the path will do, because limbs never run along z.
    const flat = Math.hypot(fx, fy);
    const up: Vec3 = [-fy / flat, fx / flat, 0];
    const side: Vec3 = [fy * up[2] - fz * up[1], fz * up[0] - fx * up[2], fx * up[1] - fy * up[0]];
    for (let i = 0; i <= SIDES; i++) {
      const angle = (i / SIDES) * Math.PI * 2;
      const a = Math.cos(angle);
      const b = Math.sin(angle);
      const ridge = noise(seed, a * 2.2, b * 2.2, t * 3.5);
      const radius = thickness(t) * size * (0.86 + 0.28 * ridge);
      const out: Vec3 = [up[0] * a + side[0] * b, up[1] * a + side[1] * b, up[2] * a + side[2] * b];
      const facing = index < 2 ? -1 : 1;
      const streak = noise(seed, a * 5, b * 5, t * 5) * 0.65 + noise(seed, a * 14, b * 14, t * 9) * 0.35;
      vertices.push(
        shape.vertex(
          [centre[0] + out[0] * radius, centre[1] + out[1] * radius, centre[2] + out[2] * radius],
          cut ? [fx * facing, fy * facing, fz * facing] : out,
          cut ? mix(CUT, LIGHT, noise(seed, size * 9, a, b) * 0.6) : mix(DARK, LIGHT, streak * 1.5 - 0.3),
        ),
      );
    }
  }
  shape.grid(vertices, SIDES + 1);
}
