import { createRandom, deriveSeed } from "../random";
import { between, clamp, ease, lathe, lerp, tube } from "./kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/**
 * The small visitors, in parts that move against each other. They look along x,
 * stand at y = 0 and are drawn at their real size.
 */

interface Station {
  x: number;
  /** Height of the underside. */
  y: number;
  /** Half the width. */
  wide: number;
  high: number;
}

/** A soft body, flat below and round above, through these stations from back to front. */
function body(shape: ShapeBuilder, stations: readonly Station[], color: (t: number, up: number, at: Vec3) => Vec3): void {
  const across = 11;
  const vertices = stations.flatMap(({ x, y, wide, high }, i) =>
    Array.from({ length: across }, (_, k) => {
      const angle = Math.PI * (k / (across - 1));
      const [side, up] = [Math.cos(angle), Math.sin(angle) ** 0.8];
      const at: Vec3 = [x, y + up * high, side * wide];
      const [before, after] = [stations[Math.max(i - 1, 0)]!, stations[Math.min(i + 1, stations.length - 1)]!];
      const slope = (after.y + after.high - before.y - before.high) / (after.x - before.x || 1);
      return shape.vertex(at, [-slope * up, up + 0.05, side * (high / wide)], color(i / (stations.length - 1), up, at));
    }),
  );
  shape.grid(vertices, across);
}

const dot3 = (shape: ShapeBuilder, at: Vec3, radius: number, color: Vec3) =>
  lathe(shape, at, [[0, -radius], [radius * 0.8, -radius * 0.6], [radius, 0], [radius * 0.8, radius * 0.6], [0, radius]], {
    color: () => color,
    sides: 7,
  });

/** A glow-worm: a flat, dark body in rings, whose last three glow in the dark. The light itself is drawn over it. */
export function glowWorm(seed: number): Shape {
  const shape = new ShapeBuilder();
  const [back, pale] = [linear("#4a3a2c"), linear("#c9cf8e")];
  const rings = 11;
  const stations = Array.from({ length: rings * 3 + 1 }, (_, i): Station => {
    const t = i / (rings * 3);
    const full = Math.sin(Math.PI * (0.12 + t * 0.8)) ** 0.6;
    const notch = i % 3 === 0 ? 0.82 : 1;
    return { x: (t - 0.5) * 0.15, y: 0.004, wide: 0.015 * full * notch, high: 0.012 * full * notch };
  });
  body(shape, stations, (t, up, [x, y, z]) => mix(t < 3 / rings ? pale : back, linear("#241b14"), (0.2 + 0.3 * noise(seed, x * 300, y * 300, z * 300)) * up * (t < 3 / rings ? 0.3 : 1)));
  return shape.build();
}

const SHELLS = [
  ["#c9a673", "#6d4a30"],
  ["#d9c68e", "#8a5a35"],
  ["#b98b62", "#54382a"],
] as const;

/** `feelers` stand on the head, at `head`, so that they can be drawn in. */
export function snail(seed: number): { body: Shape; feelers: Shape; head: Vec3 } {
  const random = createRandom(deriveSeed(seed, 1));
  const [light, dark] = SHELLS[Math.floor(random() * SHELLS.length)]!.map(linear) as [Vec3, Vec3];
  const [skin, sole] = [linear("#8d7a63"), linear("#b7a488")];
  const shape = new ShapeBuilder();

  body(
    shape,
    [
      { x: -0.06, y: 0, wide: 0.0015, high: 0.001 },
      { x: -0.05, y: 0, wide: 0.006, high: 0.004 },
      { x: -0.034, y: 0, wide: 0.0105, high: 0.008 },
      { x: -0.014, y: 0, wide: 0.0135, high: 0.013 },
      { x: 0.008, y: 0, wide: 0.0135, high: 0.0155 },
      { x: 0.026, y: 0.001, wide: 0.0115, high: 0.0165 },
      { x: 0.04, y: 0.004, wide: 0.0098, high: 0.0165 },
      { x: 0.051, y: 0.0075, wide: 0.0082, high: 0.0142 },
      { x: 0.058, y: 0.011, wide: 0.0052, high: 0.0085 },
      { x: 0.0605, y: 0.0145, wide: 0.001, high: 0.002 },
    ],
    (_, up, [x, y, z]) => mix(mix(sole, skin, up * 1.3), linear("#5f5040"), noise(seed, x * 330, y * 330, z * 330) * 0.55 * up),
  );

  // A coil that turns outwards, ending in the mouth of the shell just above the foot.
  const turns = 2.9;
  const steps = 64;
  const coil = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const size = 0.42 ** ((1 - t) * turns);
    const angle = -1.15 - (1 - t) * turns * Math.PI * 2;
    return { size, angle, t };
  });
  const middle: Vec3 = [-0.012, 0.0385, 0];
  const path = coil.map(({ size, angle, t }): Vec3 => [
    middle[0] + Math.cos(angle) * 0.0205 * size,
    middle[1] + Math.sin(angle) * 0.0205 * size,
    middle[2] + (1 - size) * 0.0105 - 0.002 * t,
  ]);
  const grain = random() * 10;
  tube(shape, path, {
    sides: 14,
    radius: (t, i) => 0.0172 * coil[i]!.size * (1 + 0.02 * Math.sin(t * 190)),
    color: (t, i, angle) => {
      // Fine growth lines across, and a dark band that follows the coil on both sides.
      const lines = 0.3 * (i % 2) * noise(seed, i * 0.7, grain, 0) + 0.25 * noise(seed, i * 0.35, angle * 2, 9);
      const band = Math.max(...[0.75, Math.PI * 2 - 0.75].map((at) => ease(0.34, 0.12, Math.abs(angle - at))));
      return mix(mix(light, dark, lines), dark, Math.max(band * 0.85, ease(0.6, 0, t) * 0.45));
    },
  });
  // The dark inside of its mouth.
  const end = path.at(-1)!;
  const back = path.at(-2)!;
  const ahead: Vec3 = [end[0] - back[0], end[1] - back[1], end[2] - back[2]];
  lathe(shape, end, [[0.0172, 0], [0.012, -0.001], [0, -0.004]], { color: () => mix(dark, [0, 0, 0], 0.4), sides: 14, up: ahead });

  const feelers = new ShapeBuilder();
  for (const side of [-1, 1]) {
    const tip: Vec3 = [0.013, 0.021, side * 0.0085];
    tube(feelers, [[-0.002, -0.003, side * 0.0035], [0.006, 0.01, side * 0.0055], tip], {
      sides: 6,
      radius: (t) => lerp(0.0019, 0.0011, t),
      color: () => skin,
    });
    dot3(feelers, tip, 0.0019, linear("#2f2821"));
    tube(feelers, [[0.006, -0.006, side * 0.003], [0.0125, -0.0075, side * 0.005]], {
      sides: 5,
      radius: (t) => lerp(0.0014, 0.0009, t),
      color: () => skin,
    });
  }
  return { body: shape.build(), feelers: feelers.build(), head: [0.05, 0.0205, 0] };
}

const WINGCASES = ["#2f4a3c", "#4a3426", "#27384a", "#5a2f24"] as const;

/** Two sets of three `legs`, which swing against each other. */
export function beetle(seed: number): { body: Shape; legs: readonly [Shape, Shape] } {
  const random = createRandom(deriveSeed(seed, 1));
  random();
  const cases = linear(WINGCASES[Math.floor(random() * WINGCASES.length)]!);
  const black = linear("#1d1a18");
  const shape = new ShapeBuilder();
  /** An egg lying along x, a little flat, with its top at a quarter turn. */
  const egg = (from: number, length: number, wide: number, high: number, y: number, blunt: number, color: (angle: number, t: number) => Vec3) =>
    lathe(
      shape,
      [from, y, 0],
      Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        return [wide * Math.max(1 - Math.abs(2 * t - 1) ** blunt, 0) ** 0.5, t * length] as const;
      }),
      {
        up: [1, 0, 0],
        sides: 20,
        shape: (angle) => {
          const flat = Math.sin(angle) > 0 ? high / wide : 0.35;
          return 1 / Math.hypot(Math.cos(angle), Math.sin(angle) / flat);
        },
        color: (t, angle) => color(angle, t),
      },
    );
  egg(-0.04, 0.053, 0.0195, 0.0195, 0.0105, 2.4, (angle, t) => {
    const up = Math.sin(angle);
    if (up < -0.05) return black;
    // The line where the wing cases meet, and fine grooves beside it.
    const seam = Math.abs(angle - Math.PI / 2) < 0.12 ? 0.75 : 0;
    const groove = 0.22 * (0.5 + 0.5 * Math.cos(angle * 20));
    return mix(mix(cases, [1, 1, 0.9], 0.1 * up), black, Math.max(seam, groove, ease(0.9, 1, t) * 0.6));
  });
  egg(0.009, 0.018, 0.0145, 0.0145, 0.0105, 2.6, (angle) => mix(mix(cases, black, 0.45), [1, 1, 0.9], 0.05 * clamp(Math.sin(angle))));
  egg(0.023, 0.014, 0.0085, 0.0085, 0.0095, 2.2, () => black);
  for (const side of [-1, 1]) {
    dot3(shape, [0.031, 0.0125, side * 0.0068], 0.0022, linear("#0c0b0a"));
    tube(shape, [[0.034, 0.012, side * 0.0045], [0.043, 0.0175, side * 0.0105], [0.051, 0.0165, side * 0.018]], {
      sides: 5,
      radius: (t) => lerp(0.001, 0.0007, t),
      color: () => linear("#3a2c22"),
    });
  }

  const legs = ([0, 1] as const).map((set) => {
    const some = new ShapeBuilder();
    // Front and back on one side go with the middle one on the other.
    for (const [i, x] of [0.02, 0.003, -0.013].entries()) {
      const side = (i % 2 === 0) === (set === 0) ? 1 : -1;
      const reach = [0.012, 0.001, -0.014][i]!;
      tube(some, [[x, 0.009, side * 0.011], [x + reach * 0.5, 0.0165, side * 0.0235], [x + reach * 0.9, 0.002, side * 0.0315], [x + reach * 1.2, 0, side * 0.0375]], {
        sides: 5,
        radius: (t) => lerp(0.0021, 0.0009, t),
        color: () => black,
      });
    }
    return some.build();
  }) as [Shape, Shape];
  return { body: shape.build(), legs };
}

/** A round beetle with spots. Its `legs` work like those of the bigger one. */
export function ladybird(seed: number): { body: Shape; legs: readonly [Shape, Shape] } {
  const random = createRandom(deriveSeed(seed, 1));
  random();
  const red = linear(["#b8392a", "#c4552b", "#c98a2e"][Math.floor(random() * 3)]!);
  const black = linear("#191615");
  const shape = new ShapeBuilder();
  const [long, wide, high] = [0.026, 0.021, 0.0225];
  // Three spots on each side and one shared at the front, as on the seven-spot.
  const spots = [[0.019, 0], [0.006, 0.0125], [-0.006, 0.0065], [-0.014, 0.0125]] as const;
  const [rings, around] = [18, 40];
  const vertices: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const down = (i / rings) * (Math.PI / 2);
    for (let k = 0; k <= around; k++) {
      const angle = (k / around) * Math.PI * 2;
      const at: Vec3 = [Math.cos(angle) * Math.sin(down) * long - 0.003, 0.0045 + Math.cos(down) * high, Math.sin(angle) * Math.sin(down) * wide];
      const near = Math.min(...spots.map(([x, z]) => Math.hypot(at[0] - x, Math.abs(at[2]) - z)));
      const dark = Math.max(ease(0.0044, 0.0032, near), ease(0.0011, 0.0005, Math.abs(at[2])) * 0.8, ease(0.97, 1, i / rings));
      vertices.push(shape.vertex(at, [Math.cos(angle) * Math.sin(down) / long, Math.cos(down) / high, Math.sin(angle) * Math.sin(down) / wide], mix(red, black, dark)));
    }
  }
  shape.grid(vertices, around + 1);
  lathe(shape, [0.018, 0.0085, 0], [[0, 0], [0.0125, 0.001], [0.0115, 0.006], [0.0075, 0.0105], [0, 0.013]], {
    up: [1, 0, 0],
    sides: 16,
    // White cheeks on a black neck.
    color: (t, angle) => mix(black, linear("#e8e0cc"), t < 0.6 && Math.sin(angle) > 0.05 && Math.abs(Math.cos(angle)) > 0.6 ? 0.9 : 0),
  });
  for (const side of [-1, 1]) {
    tube(shape, [[0.029, 0.009, side * 0.003], [0.034, 0.0105, side * 0.0075]], { sides: 4, radius: () => 0.0008, color: () => black });
  }
  const legs = ([0, 1] as const).map((set) => {
    const some = new ShapeBuilder();
    for (const [i, x] of [0.013, 0, -0.012].entries()) {
      const side = (i % 2 === 0) === (set === 0) ? 1 : -1;
      const reach = [0.006, 0, -0.006][i]!;
      tube(some, [[x, 0.006, side * 0.014], [x + reach * 0.6, 0.007, side * 0.0235], [x + reach, 0, side * 0.0275]], {
        sides: 5,
        radius: (t) => lerp(0.0014, 0.0008, t),
        color: () => black,
      });
    }
    return some.build();
  }) as [Shape, Shape];
  return { body: shape.build(), legs };
}

/** A long thin body and clear wings, which it holds together along its back. */
export function damselfly(seed: number): { body: Shape; wings: Shape } {
  const random = createRandom(deriveSeed(seed, 1));
  random();
  const bright = linear(["#3f8fc0", "#3e9a86", "#b0503c"][Math.floor(random() * 3)]!);
  const black = linear("#1c1f22");
  const shape = new ShapeBuilder();
  const tail = Array.from({ length: 33 }, (_, i): Vec3 => {
    const t = i / 32;
    return [0.03 - t * 0.2, 0.017 + 0.012 * Math.sin(t * 1.8), 0];
  });
  tube(shape, tail, {
    sides: 7,
    radius: (t) => (t < 0.16 ? 0.0048 * Math.sin(Math.PI * clamp(t / 0.16, 0.12, 0.72)) + 0.0014 : t > 0.99 ? 0.0003 : 0.0021),
    color: (t) => mix(bright, black, t < 0.16 ? 0.25 : ease(0.62, 0.82, (t * 8) % 1) * 0.9),
  });
  dot3(shape, [0.034, 0.0165, 0], 0.0042, mix(bright, black, 0.4));
  for (const side of [-1, 1]) {
    dot3(shape, [0.0355, 0.0178, side * 0.0052], 0.0034, mix(bright, black, 0.15));
    for (const x of [0.022, 0.016, 0.01]) {
      tube(shape, [[x, 0.014, side * 0.003], [x + 0.006, 0.0085, side * 0.0105], [x + 0.009, 0, side * 0.008]], { sides: 4, radius: () => 0.0008, color: () => black });
    }
  }
  const wings = new ShapeBuilder();
  const glassy = linear("#cfdcd8");
  const vein = linear("#6c7c7c");
  for (const [root, sweep] of [[0.014, 0.05], [0.007, 0.036]] as const) {
    const [along, across] = [16, 5];
    const vertices: number[] = [];
    for (let i = 0; i <= along; i++) {
      const s = i / along;
      const width = 0.0115 * Math.sin(Math.PI * clamp(s * 0.94 + 0.04)) ** 0.6 * lerp(0.35, 1, ease(0, 0.6, s));
      for (let k = 0; k < across; k++) {
        const c = k / (across - 1) - 0.4;
        const mark = s > 0.84 && s < 0.92 && k < 2 ? 0.9 : 0;
        vertices.push(wings.vertex([root - s * 0.1 - c * width * 0.8, 0.0025 + 0.0015 * (root > 0.01 ? 1 : 0), 0.002 + s * sweep - c * width * 1.6], [0, 1, 0], mix(mix(glassy, vein, k % 2 ? 0.05 : 0.35), black, mark)));
      }
    }
    wings.grid(vertices, across);
  }
  return { body: shape.build(), wings: wings.build() };
}

const WINGS = [
  { pale: "#d8ccb0", band: "#8b7355", edge: "#5f4c3a" },
  { pale: "#c9cdb8", band: "#7c8469", edge: "#4f5743" },
  { pale: "#dcc3ab", band: "#a06f55", edge: "#64432f" },
] as const;

const SUNNY = [
  { pale: "#93a3bd", band: "#7487a6", edge: "#3a4358" },
  { pale: "#c99a68", band: "#a97248", edge: "#4a372c" },
  { pale: "#e0d6a6", band: "#c9b77c", edge: "#6a5b45" },
] as const;

/** One pair of wings on the +z side, hinged on the x axis. The other pair is its mirror image. */
export const moth = (seed: number) => winged(seed, WINGS);
/** The same with brighter wings. */
export const butterfly = (seed: number) => winged(seed, SUNNY);

function winged(seed: number, looks: typeof WINGS | typeof SUNNY): { body: Shape; wings: Shape } {
  const random = createRandom(deriveSeed(seed, 1));
  const look = looks[Math.floor(random() * looks.length)]!;
  const [pale, band, edge] = [linear(look.pale), linear(look.band), linear(look.edge)];
  const shift = between(random, -0.05, 0.05);

  const shape = new ShapeBuilder();
  lathe(shape, [-0.03, 0.007, 0], [[0, 0], [0.0025, 0.002], [0.0045, 0.012], [0.0055, 0.022], [0.0072, 0.03], [0.0075, 0.037], [0.0055, 0.043], [0.0052, 0.047], [0.003, 0.051], [0, 0.052]], {
    up: [1, 0, 0],
    sides: 10,
    color: (t, angle) => mix(mix(band, pale, 0.35 + 0.4 * Math.sin(t * 60) ** 2 * (t < 0.55 ? 1 : 0.3)), edge, 0.35 * noise(seed, t * 30, angle * 3, 0)),
  });
  for (const side of [-1, 1]) {
    dot3(shape, [0.0185, 0.0085, side * 0.0035], 0.0021, linear("#1c1714"));
    tube(shape, [[0.02, 0.0095, side * 0.002], [0.029, 0.014, side * 0.008], [0.034, 0.0135, side * 0.0165]], {
      sides: 4,
      radius: (t) => lerp(0.0011, 0.0006, t),
      color: () => edge,
    });
  }

  const wings = new ShapeBuilder();
  /** A wing between a front and a back edge, each given as x along the span. */
  const wing = (span: number, front: (s: number) => number, back: (s: number) => number, y: number, eye: number) => {
    // A butterfly is looked at from close by, and shows its veins.
    const [along, across] = looks === SUNNY ? [28, 21] : [12, 9];
    const vertices: number[] = [];
    for (let i = 0; i <= along; i++) {
      // Closer together towards the tip, where it is round.
      const s = Math.sin((i / along) * (Math.PI / 2));
      for (let k = 0; k < across; k++) {
        const c = k / (across - 1);
        const [x, z] = [lerp(front(s), back(s), c), s * span];
        const out = clamp(s * 0.75 + c * 0.42 * s + shift);
        const wave = out + 0.025 * Math.sin(c * 11 + seed);
        const line = (at: number, wide: number) => ease(wide, 0, Math.abs(wave - at));
        let color = mix(pale, band, 0.25 * noise(seed, x * 260, z * 260, y) + 0.8 * Math.max(line(0.36, 0.05), line(0.68, 0.07)));
        color = mix(color, edge, Math.max(ease(0.84, 0.98, wave) * 0.75, ease(0.12, 0, c) * 0.4));
        const spot = Math.hypot(s - 0.55, (c - 0.42) * 0.6);
        color = mix(color, edge, eye * ease(0.13, 0.07, spot));
        color = mix(color, pale, eye * ease(0.05, 0.02, spot));
        if (looks === SUNNY) {
          // The veins spread from the root, and pale spots stand in the dark hem between them.
          const vein = Math.abs(((c * 6 + 0.5) % 1) - 0.5);
          color = mix(color, edge, 0.45 * ease(0.13, 0.03, vein) * ease(0.1, 0.3, s));
          color = mix(color, pale, 0.8 * ease(0.2, 0.34, vein) * ease(0.05, 0.02, Math.abs(wave - 0.93)));
        }
        vertices.push(wings.vertex([x, y + 0.004 * Math.sin(s * 2.6) - 0.002 * c, z], [0, 1, 0.12], color));
      }
    }
    wings.grid(vertices, across);
  };
  const tip = (s: number) => Math.max(1 - s ** 3.2, 0) ** 0.5;
  wing(0.048, (s) => -0.002 - 0.012 * s - 0.003 * (1 - tip(s)), (s) => -0.016 - 0.027 * Math.sin(Math.min(s * 1.25, 1.35)) * tip(s) - 0.004 * s, 0.0085, 0.7);
  wing(0.069, (s) => 0.011 + 0.014 * Math.sin(s * 1.9) - 0.006 * (1 - tip(s)), (s) => -0.005 - 0.014 * Math.sin(s * 2.4) * tip(s) + 0.021 * s * s * (1 - tip(s) * 0.4), 0.0098, 1);
  return { body: shape.build(), wings: wings.build() };
}
