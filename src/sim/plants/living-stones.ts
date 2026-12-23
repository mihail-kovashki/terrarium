import { createRandom, deriveSeed } from "../random";
import { skin } from "../shapes/flesh";
import { along, between, blade, clamp, ease, GOLDEN, lathe, lerp } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Living stones",
  group: "dry",
  foot: 0.17,
  rustle: { brushes: 2, spread: 0.07, frequency: 1100, fade: 0.025, level: 0.09 },
  grow: lithops,
} satisfies Species;

/** The sides, the pale islands and rim on top, and the dark windows between them. */
const COLORS = [
  ["#a19a86", "#c3b698", "#6f6a52"],
  ["#a29181", "#c4ae99", "#84675a"],
  ["#8f9a86", "#b5bda0", "#5f6a57"],
  ["#a3969a", "#c9b3ae", "#7a5a5e"],
].map((set) => set.map(linear) as [Vec3, Vec3, Vec3]);
const SOIL = linear("#6d5b48");
const FLESH = linear("#c8b59a");
const PETALS = [["#efe9d8", "#fbf8ee"], ["#dfc067", "#efdc98"]].map((set) => set.map(linear) as [Vec3, Vec3]);
const POLLEN = linear("#dba93c");

/** From the soil up over the shoulder to the middle of the top: how wide, and how high. */
const PROFILE = [[0.86, -0.3], [0.97, 0.3], [1, 0.68], [0.95, 0.87], [0.83, 0.96], [0.66, 1], [0.46, 1.03], [0.24, 1.05], [0, 1.05]] as const;

function lithops(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const colors = COLORS[Math.floor(random() * COLORS.length)]!;
  const petals = PETALS[random() < 0.6 ? 0 : 1]!;
  const pairs = 5 + Math.floor(random() * 3);
  const turn = random() * Math.PI * 2;
  const flowering = Math.floor(random() * 3);
  // The whole cluster spreads as its first three pairs swell.
  const core = ease(-0.9, 0.95, growth);

  for (let i = 0; i < pairs; i++) {
    const own = createRandom(deriveSeed(seed, i + 1));
    const ring = Math.floor(i / 3);
    // Three are there from the start, and later ones come up in the gaps around them.
    const born = 0.02 + (i - 3) * 0.09;
    const age = ring === 0 ? core : ease(born, born + 0.7, growth);
    const size = between(own, 0.88, 1.08) * [0.1, 0.088, 0.07][ring]! * age;
    // Pushed out from under its elders as it swells.
    const out = [0.112, 0.208, 0.272][ring]! * core * (ring === 0 ? 1 : lerp(0.7, 1, age));
    const around = turn + i * 2.094 + (ring % 2) * 1.047 + between(own, -0.12, 0.12);
    const heading = own() * Math.PI;
    const tint = between(own, -0.18, 0.18);
    const at: Vec3 = [Math.cos(around) * out, 0, Math.sin(around) * out];
    if (age <= 0) continue;
    // Each pair is stiff, and tilts as one with the ground under it.
    shape.leaf(at, () => {
      addPair(shape, deriveSeed(seed, i + 20), at, heading, size, ring === 0 ? 22 : 18, tint, colors);
      if (i === flowering) addFlower(shape, deriveSeed(seed, i + 40), along(at, [0, 1, 0], size * 0.45), size, ease(0.62, 0.98, growth), petals);
    });
  }
  return shape.build();
}

/** Two thick leaves grown together, with a split between them. */
function addPair(shape: ShapeBuilder, seed: number, at: Vec3, heading: number, size: number, sides: number, tint: number, [side, island, window]: readonly [Vec3, Vec3, Vec3]): void {
  const random = createRandom(seed);
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const tall = between(random, 0.5, 0.68);
  const long = between(random, 0.78, 0.94);
  for (const hand of [-1, 1]) {
    const big = between(random, 0.93, 1.05);
    const high = tall * between(random, 0.94, 1.06);
    const rings = PROFILE.map(([wide, up], ring) => {
      if (wide === 0) return [turned(at, c, s, size * hand * 0.47 * big, size * high * up, 0)];
      return Array.from({ length: sides }, (_, k) => {
        const angle = (k / sides) * Math.PI * 2;
        // Rounded outside, and pressed flat where the two leaves meet.
        const across = Math.cos(angle);
        const flat = across < 0 ? 0.45 * Math.abs(across) ** 0.32 : 0.5 * across ** 0.95;
        const x = 0.47 + (across < 0 ? -flat * wide ** 0.3 : flat * wide * big);
        const z = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.9 * long * wide * big;
        const lump = ring < 3 ? 1 : 1 + (noise(seed + hand, x * 3 + 9, 0, z * 3 + 9) - 0.5) * 0.1;
        return turned(at, c, s, size * hand * x, size * high * up * lump, size * z * hand);
      });
    });
    skin(
      shape,
      rings,
      (ring, k) => {
        const [wide, up] = PROFILE[ring]!;
        const angle = (k / sides) * Math.PI * 2;
        const [x, z] = [Math.cos(angle) * wide, Math.sin(angle) * wide];
        const facing = Math.cos(angle) < -0.5 && ring < 4 ? 0.35 : 0;
        const wall = mix(mix(SOIL, side, ease(-0.1, 0.75, up)), FLESH, facing * ease(0.3, 0.9, up));
        if (ring < 3) return wall;
        // Dark windows branch between pale islands, and the rim stays pale.
        const spots = noise(seed + 7 * hand, x * 3.7 + 20, 5, z * 3.7 + 20);
        const pattern = mix(window, island, 0.12 + ease(0.32, 0.68, spots) * 0.6 + ease(0.78, 0.97, wide) * 0.6);
        const top = mix(wall, pattern, ease(0.86, 0.96, up));
        return mix(top, tint > 0 ? island : window, Math.abs(tint));
      },
      [0, 0.15, 0],
    );
  }
}

/** A point beside this one, turned around the way up. */
const turned = (at: Vec3, c: number, s: number, x: number, y: number, z: number): Vec3 => [at[0] + c * x - s * z, at[1] + y, at[2] + s * x + c * z];

/** One daisy that opens out of the split and covers its stone. */
function addFlower(shape: ShapeBuilder, seed: number, at: Vec3, size: number, age: number, [inner, outer]: readonly [Vec3, Vec3]): void {
  if (age <= 0) return;
  const random = createRandom(seed);
  const open = ease(0.35, 1, age);
  const count = 34;
  const top = along(at, [0, 1, 0], size * 0.42 * age);
  for (let i = 0; i < count; i++) {
    const angle = i * GOLDEN + between(random, -0.08, 0.08);
    const low = i / count;
    const long = size * between(random, 0.98, 1.14) * age * lerp(0.86, 1, low);
    const rise = lerp(1.45, lerp(0.62, 0.2, low), open) + between(random, -0.06, 0.06);
    const away: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const path = [0, 0.35, 0.75, 1].map((t) => {
      const bow = rise - 0.35 * t * open;
      return along(along(top, away, long * (0.1 + t * Math.cos(bow))), [0, 1, 0], long * t * Math.sin(bow));
    });
    blade(shape, path, {
      side: [-away[2], 0, away[0]],
      width: (t) => long * 0.075 * clamp(0.5 + t * 1.4, 0, 1),
      fold: 0.15,
      soften: [0, 1, 0],
      color: (t) => mix(inner, outer, t * 1.4),
    });
  }
  lathe(shape, along(at, [0, 1, 0], size * 0.1 * age), [[0.08, 0], [0.1, 0.34], [0.2, 0.42], [0.16, 0.52], [0, 0.55]].map(([r, h]) => [r! * size * age, h! * size * age] as const), {
    sides: 8,
    color: (t) => mix(inner, POLLEN, t * 2),
  });
}
