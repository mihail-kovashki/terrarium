import { createRandom, deriveSeed } from "../random";
import { around, petal } from "../shapes/corolla";
import { add, along, between, blade, clamp, cross, ease, lathe, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Climbing rose",
  group: "flowers",
  foot: 0.1,
  clings: "rooted",
  rustle: { brushes: 6, spread: 0.36, frequency: 2000, fade: 0.046, level: 0.11 },
  grow: rose,
} satisfies Species;

const DEEP = linear("#3b5638");
const LEAF = linear("#64864f");
const FRESH = linear("#a0b574");
const RED = linear("#9b6a50");
const WOOD = linear("#6f5c43");
const CANE = linear("#7f9156");

/** The heart of a rose, its petals, and their rims. */
const COLORS: readonly (readonly [heart: Vec3, petal: Vec3, rim: Vec3])[] = [
  ["#c4657c", "#dc97a5", "#efc4c8"],
  ["#d9a86c", "#ecd9b4", "#f5ecd8"],
].map((row) => row.map(linear) as [Vec3, Vec3, Vec3]);

/** Points on a full-grown cane, evenly spaced. */
const POINTS = 16;

interface Cane {
  path: readonly Vec3[];
  reach: number;
  /** How much of it there is by now. */
  length: number;
}

/** Arching canes that creep outwards along paths fixed by their seed. Only the tip of a cane moves, and leaves and flowers open behind it. */
function rose(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tint = between(whole, -0.15, 0.15);
  const colors = COLORS[Math.floor(whole() * COLORS.length)]!;
  const canes = 7 + Math.floor(whole() * 2);

  for (let i = 0; i < canes; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    // Neighbours in age should not be neighbours on the ground.
    const slot = (i * 3) % canes;
    const heading = turn + (slot / canes) * Math.PI * 2 + between(random, -0.3, 0.3);
    // The last ones stay short and fill the middle.
    const short = i > 4;
    const reach = short ? between(random, 0.18, 0.26) : between(random, 0.31, 0.44);
    const start = i < 4 ? 0 : (i - 3) * 0.09;
    const planted = i < 4 ? between(random, 0.38, 0.5) : 0;
    const age = clamp((growth - start) / (1 - start));
    // Quicker at first, so a young plant fills out early.
    const length = reach * lerp(planted, 1, age * (1.6 - 0.6 * age));
    if (length <= 0) continue;
    const cane = { path: layPath(random, heading, reach, short ? between(random, 0.12, 0.18) : between(random, 0.05, 0.14)), reach, length };
    addCane(shape, cane, between(random, 0.0055, 0.0075));
    addLeaves(shape, deriveSeed(seed, 100 + i), cane, growth, tint);
    addClusters(shape, deriveSeed(seed, 200 + i), cane, growth, colors);
  }
  return shape.build();
}

/** Up in an arch, and down again further out. */
function layPath(random: () => number, heading: number, reach: number, arch: number): Vec3[] {
  const winding = between(random, -0.9, 0.9);
  const wave = between(random, 7, 11);
  const phase = random() * 6;
  const path: Vec3[] = [];
  let [x, z] = [Math.cos(heading) * 0.02, Math.sin(heading) * 0.02];
  for (let i = 0; i < POINTS; i++) {
    const t = i / (POINTS - 1);
    path.push([x, -0.012 * (1 - t) + arch * Math.sin(Math.PI * t ** 0.62) + 0.035 * t, z]);
    const way = heading + winding * t + 0.45 * Math.sin(wave * t + phase);
    // It leaves the ground steeply.
    const step = (reach / (POINTS - 1)) * lerp(0.5, 1.1, ease(0, 0.4, t));
    x += Math.cos(way) * step;
    z += Math.sin(way) * step;
  }
  return path;
}

function pointOn({ path, reach }: Cane, distance: number): Vec3 {
  const place = clamp(distance / reach) * (POINTS - 1);
  const i = Math.min(Math.floor(place), POINTS - 2);
  return mix(path[i]!, path[i + 1]!, place - i);
}

const forwardOn = (cane: Cane, distance: number): Vec3 =>
  unit(subtract(pointOn(cane, distance + 0.02), pointOn(cane, distance - 0.02)));

function addCane(shape: ShapeBuilder, cane: Cane, thickness: number): void {
  const rings = Math.ceil(cane.reach * 24);
  const points = Array.from({ length: rings + 1 }, (_, i) => pointOn(cane, (i / rings) * cane.length));
  tube(shape, points, {
    sides: 3,
    // As thick as it has had time to become since the tip came by.
    radius: (t) => {
      const behind = (1 - t) * cane.length;
      return (thickness * behind) / (behind + 0.08) + 0.0008;
    },
    color: (t) => mix(mix(RED, CANE, clamp(((1 - t) * cane.length) / 0.12)), WOOD, clamp(((1 - t) * cane.length - 0.15) / 0.3)),
  });
}

function addLeaves(shape: ShapeBuilder, seed: number, cane: Cane, growth: number, tint: number): void {
  let hand = 1;
  let node = 0.035;
  for (let i = 0; node < cane.reach; i++) {
    const random = createRandom(deriveSeed(seed, i));
    const open = clamp((cane.length - node) / lerp(0.16, 0.03, growth));
    if (open > 0) addLeaf(shape, random, pointOn(cane, node), forwardOn(cane, node), hand, open * (2 - open), clamp(0.5 + tint + between(random, -0.3, 0.3)));
    hand = -hand;
    node += between(random, 0.036, 0.049);
  }
}

/** Five leaflets along a thin stalk. */
function addLeaf(shape: ShapeBuilder, random: () => number, at: Vec3, forward: Vec3, hand: number, open: number, shade: number): void {
  const level = sideOf(forward);
  const length = between(random, 0.1, 0.135) * open;
  const heading = between(random, 0.75, 1.5) * hand;
  const flat = unit([forward[0], 0, forward[2]]);
  const out = add(scale(flat, Math.cos(heading)), scale(level, Math.sin(heading)));
  const rise = lerp(1.1, between(random, 0.05, 0.75), open);
  const stalk = unit(add(scale(out, Math.cos(rise)), [0, Math.sin(rise), 0]));
  const across = sideOf(stalk);
  const up = cross(across, stalk);
  // New leaves of roses are reddish.
  const green = mix(DEEP, LEAF, 0.25 + shade * 0.8);
  const own = mix(RED, green, ease(0.2, 0.85, open));
  const leaflet = (from: Vec3, towards: Vec3, size: number) => {
    const way = unit(towards);
    blade(shape, [from, along(from, way, size * 0.45), along(along(from, way, size), up, -size * 0.12)], {
      side: unit(cross(way, up)),
      width: (t) => size * (t < 0.2 ? 0.1 : t < 0.8 ? 0.27 : 0),
      fold: 0.3,
      soften: [0, 0.6, 0],
      glow: 0.05,
      color: (t, edge) => mix(mix(own, DEEP, 0.45 * (1 - t)), FRESH, clamp((edge === 0 ? 0.25 : 0.05) + t * 0.15 + shade * 0.35 - 0.15)),
    });
  };
  shape.leaf(at, () => {
    blade(shape, [at, along(at, stalk, length * 0.75)], { side: across, width: () => 0.0022, color: () => own });
    leaflet(along(at, stalk, length * 0.68), stalk, length * 0.42);
    for (const [place, size] of [[0.62, 0.38], [0.3, 0.32]] as const) {
      for (const side of [-1, 1]) {
        leaflet(along(at, stalk, length * place), add(scale(across, side), scale(stalk, 0.45)), length * size * between(random, 0.9, 1.1));
      }
    }
  });
}

/** A few clusters along each cane, held up on short stalks. */
function addClusters(shape: ShapeBuilder, seed: number, cane: Cane, growth: number, colors: (typeof COLORS)[number]): void {
  const whole = createRandom(seed);
  for (const share of cane.reach < 0.3 ? [0.75] : [0.45, 0.85]) {
    const node = cane.reach * (share + between(whole, -0.07, 0.07));
    const count = 1 + Math.floor(whole() * 2);
    const late = between(whole, 0, 0.12);
    const spin = whole() * 6;
    const at = pointOn(cane, node);
    const forward = forwardOn(cane, node);
    const bud = ease(0.42 + late, 0.68 + late, growth) * clamp((cane.length - node) / 0.05);
    if (bud <= 0) continue;
    const way = around([0, 1, 0]);
    shape.leaf(at, () => {
      for (let f = 0; f < count; f++) {
        const random = createRandom(deriveSeed(seed, f + 1));
        const out = way(spin + (f / count) * Math.PI * 2 + between(random, -0.3, 0.3));
        const reach = between(random, 0.045, 0.075) * bud;
        const lean = count === 1 ? 0.3 : between(random, 0.55, 0.85);
        const up = unit(add(add([0, 1, 0], scale(out, lean)), scale(forward, 0.2)));
        const top = along(at, up, reach);
        tube(shape, [at, along(along(at, up, reach * 0.5), [0, 1, 0], reach * 0.08), top], { sides: 3, radius: () => 0.0024 * bud, color: (t) => mix(CANE, LEAF, t) });
        const open = ease(0.6 + late, 0.86 + late, growth - f * 0.02);
        addRose(shape, random, top, up, between(random, 0.038, 0.05) * bud * lerp(0.6, 1, open), open, colors);
      }
    });
  }
}

/** A full, soft flower: two rings of petals that open around a heart that stays rolled up. */
function addRose(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, open: number, [heart, body, rim]: (typeof COLORS)[number]): void {
  const way = around(up);
  const spin = random() * 6;
  const pale = random() * 0.35;
  lathe(shape, along(at, up, -size * 0.16), [[0.05, 0], [0.2, 0.12], [0.24, 0.3]].map(([r, h]) => [r! * size, h! * size] as const), { sides: 4, up, color: (t) => mix(LEAF, FRESH, t * 0.5) });
  const rings = [
    { count: 5, length: 1, lean: 1.3, width: 0.54 },
    { count: 4, length: 0.82, lean: 0.95, width: 0.52 },
  ];
  rings.forEach(({ count, length, lean, width }, ring) => {
    for (let p = 0; p < count; p++) {
      const own = size * length * between(random, 0.92, 1.08);
      const tilt = between(random, -0.1, 0.1);
      petal(shape, along(at, up, size * 0.06 * ring), up, way(spin + ((p + ring * 0.5) / count) * Math.PI * 2), {
        length: own,
        from: size * 0.05,
        steps: 2,
        columns: 3,
        width: (t) => size * width * lerp(0.6, 1, open) * [0.35, 1, 0.85][Math.round(t * 2)]!,
        // The rims roll back a little.
        lean: (t) => lerp(0.35 - 0.8 * t, lean * (0.85 + 0.3 * t), open) + tilt,
        cup: 0.3,
        color: (t, edge) => mix(mix(heart, body, clamp(t * 1.5 - 0.1 + (1 - ring) * 0.25)), rim, clamp(ease(0.4, 1, t) * 0.7 + Math.abs(edge) * 0.2 + pale - ring * 0.15)),
        round: 0.4,
        glow: 0.3,
      });
    }
  });
  // The innermost petals are too tightly rolled to be told apart, so they are one body with a swirl on it.
  const roll = lerp(0.8, 1, open);
  lathe(shape, along(at, up, size * 0.06), [[0.14, 0], [0.33, 0.26], [0.27, 0.5], [0.1, 0.46], [0, 0.34]].map(([r, h]) => [r! * size * roll, h! * size] as const), {
    sides: 7,
    up,
    shape: (angle) => 1 + 0.09 * Math.sin(angle * 2 + spin),
    color: (t, angle) => mix(mix(body, rim, 0.3 + 0.3 * Math.sin(angle * 2 + t * 5 + spin)), heart, t > 0.6 ? 1 : 0.35 * (1 - t)),
    glow: () => 0.22,
  });
}
