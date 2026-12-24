import type { Find } from "../finds";
import type { ItemKind } from "../items";
import { createRandom } from "../random";
import { SPECIES } from "../species";
import { hatched } from "./chrysalis";
import { clam } from "./clam";
import { along, bend, between, blade, cross, ease, GOLDEN, lathe, lerp, subtract, tube } from "./kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** What something that came by itself looks like, standing on y = 0. `part` goes from 0 when it comes to 1 when it is all there. `left` says that the butterfly is gone from its chrysalis. */
export function findShape({ what, plant, seed }: Find, on: ItemKind | undefined, part: number, left = false): Shape {
  const species = plant === null ? undefined : SPECIES.get(plant);
  if (species) return species.grow(seed, what === "shoot" ? lerp(0.03, 0.14, part) : what === "flower" ? lerp(0.5, 0.95, part) : lerp(0.2, 0.7, part), 0);
  if (what === "bloom") return bloom(seed, part);
  if (what === "boat" || what === "bed") return new ShapeBuilder().build();
  if (what === "clam") return clam(seed, on, part);
  if (what === "chrysalis") return hatched(seed, part, left);
  if (what === "acorn") return acorn();
  if (what === "snail") return snail(seed);
  if (what === "shell") return shell(seed);
  if (what === "cone") return cone(seed);
  if (what === "feather") return feather(seed);
  return leaves(seed, on);
}

/** A cactus flower: many narrow petals in two rows around yellow stamens. */
function bloom(seed: number, open: number): Shape {
  const random = createRandom(seed);
  const shape = new ShapeBuilder();
  const [deep, light] = ([["#c9447e", "#f3a9c6"], ["#e0a02c", "#f8e08a"], ["#d9d2c0", "#fbf8ee"], ["#c4482f", "#f39a70"]] as const)[Math.floor(random() * 4)]!.map(linear) as [Vec3, Vec3];
  const size = between(random, 0.085, 0.105);
  const cup = 0.03;
  lathe(shape, [0, -0.012, 0], [[0.012, 0], [0.018, cup * 0.6], [0.022, cup]], { sides: 8, color: (t) => mix(linear("#6d8748"), deep, t * 0.6) });
  for (const [row, count] of [[0, 11], [1, 9], [2, 7]] as const) {
    for (let i = 0; i < count; i++) {
      const heading = ((i + row * 0.5) / count) * Math.PI * 2 + between(random, -0.08, 0.08);
      const rise = lerp(1.45, 0.25 + row * 0.38, open);
      const long = size * (1 - row * 0.14) * lerp(0.55, 1, open);
      const from: Vec3 = [Math.cos(heading) * 0.014, cup * 0.5, Math.sin(heading) * 0.014];
      const path = bend(from, 5, long, () => heading, (t) => rise - 0.35 * t * open);
      blade(shape, path, {
        width: (t) => size * 0.15 * Math.sin(Math.PI * Math.min(t * 0.78 + 0.16, 1)) ** 0.8,
        fold: 0.35,
        soften: [0, 0.4, 0],
        color: (t) => mix(deep, light, ease(-0.1, 0.75, t)),
        glow: 0.2,
      });
    }
  }
  for (let i = 0; i < 22; i++) {
    const heading = i * GOLDEN;
    const out = Math.sqrt(i / 22) * 0.02;
    const at: Vec3 = [Math.cos(heading) * out, cup * 0.4, Math.sin(heading) * out];
    blade(shape, [at, along(at, [Math.cos(heading) * 0.35, 1, Math.sin(heading) * 0.35], size * 0.36)], {
      width: (t) => 0.0016 + 0.0022 * t,
      color: (t) => mix(linear("#d9b24a"), linear("#f7e27c"), t),
      soften: [0, 0.5, 0],
    });
  }
  return shape.build();
}

function acorn(): Shape {
  const shape = new ShapeBuilder();
  // It lies on its side.
  const axis: Vec3 = [1, 0.18, 0.2];
  const at: Vec3 = [-0.03, 0.02, 0];
  lathe(shape, at, [[0, 0], [0.004, 0.003], [0.016, 0.016], [0.0205, 0.034], [0.02, 0.046]], { sides: 12, up: axis, color: (t) => mix(linear("#6f4a24"), linear("#a87a40"), t) });
  lathe(shape, at, [[0.0225, 0.04], [0.0245, 0.046], [0.02, 0.057], [0.006, 0.063], [0.003, 0.064], [0.0025, 0.074], [0, 0.074]], {
    sides: 12,
    up: axis,
    shape: (angle, t) => 1 + 0.05 * Math.sin(angle * 9 + t * 20),
    color: (t) => mix(linear("#54412c"), linear("#7d6545"), t),
  });
  return shape.build();
}

/** An empty snail shell: a tube that winds outwards and grows wider. */
function snail(seed: number): Shape {
  const random = createRandom(seed);
  const shape = new ShapeBuilder();
  const [ground, band] = ([["#c9ab7c", "#6b4a30"], ["#e3cf9a", "#7d5a3a"], ["#d9b9a0", "#8d5f4b"]] as const)[Math.floor(random() * 3)]!.map(linear) as [Vec3, Vec3];
  const [turns, steps] = [3.2, 64];
  // Each time round it is twice as wide, so that the windings lie side by side.
  const out = (t: number) => 0.043 * 2 ** (turns * (t - 1));
  // It lies nearly flat, so that the winding shows from every side.
  const lean = 1.3;
  const path = Array.from({ length: steps + 1 }, (_, i): Vec3 => {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2 + 2.2;
    const [across, along] = [Math.cos(angle) * out(t), Math.sin(angle) * out(t)];
    const rise = 0.02 * (1 - out(t) / 0.043);
    return [across, 0.026 + along * Math.cos(lean) + rise * Math.sin(lean), rise * Math.cos(lean) - along * Math.sin(lean)];
  });
  tube(shape, path, {
    sides: 10,
    radius: (t) => 0.41 * out(t) * (t > 0.99 ? 1.12 : 1),
    color: (t, i, angle) => mix(mix(ground, band, Math.max(Math.cos(angle + 0.6), 0) ** 6 * 0.9), linear("#fff6e2"), 0.12 * (Math.sin(i * 2.1) * 0.5 + 0.5) + (t > 0.97 ? 0.35 : 0)),
  });
  return shape.build();
}

const SHED: Partial<Record<ItemKind, readonly string[]>> = {
  cherry: ["#f3d3d8", "#e9b4c0", "#f7e9e6"],
  apple: ["#f7eee9", "#f0d5d6"],
  maple: ["#a93c26", "#c4552b", "#8f2f22"],
  willow: ["#b3a64c", "#9d9440"],
  olive: ["#8f9a72", "#a3a57c"],
};
const DRY = ["#c39a4a", "#b9803a", "#a8842f"];

/** A few leaves that a tree let go. They lie flat, close to each other. */
function leaves(seed: number, on: ItemKind | undefined): Shape {
  const random = createRandom(seed);
  const shape = new ShapeBuilder();
  const colors = SHED[on ?? ""] ?? DRY;
  const petals = on === "cherry" || on === "apple";
  const count = petals ? 12 : 6;
  for (let i = 0; i < count; i++) {
    const away = Math.sqrt((i + 0.3) / count) * 0.12;
    const at: Vec3 = [Math.cos(i * GOLDEN) * away, 0.004 + random() * 0.004, Math.sin(i * GOLDEN) * away];
    const heading = random() * Math.PI * 2;
    const long = (petals ? 0.026 : on === "willow" || on === "olive" ? 0.07 : 0.06) * between(random, 0.8, 1.2);
    const narrow = on === "willow" || on === "olive" ? 0.12 : petals ? 0.4 : 0.3;
    const color = mix(linear(colors[Math.floor(random() * colors.length)]!), linear("#4c3520"), random() * 0.2);
    const curl = between(random, 0.1, 0.5);
    // Each tilts by itself, so that all of them lie on uneven ground.
    shape.leaf(at, () =>
      blade(shape, bend(at, 6, long, (t) => heading + 0.3 * t, (t) => curl * (t - 0.35) * 2), {
        width: (t) => long * narrow * Math.sin(Math.PI * Math.min(t * 0.92 + 0.06, 1)),
        fold: 0.25,
        color: (t, edge) => mix(color, linear("#3c2a18"), edge === 0 ? 0.3 : 0.1 * t),
      }));
  }
  return shape.build();
}

/** Half of a scallop, lying with its ribs up. */
function shell(seed: number): Shape {
  const random = createRandom(seed);
  const shape = new ShapeBuilder();
  const [light, dark] = ([["#f6e6d4", "#d98f78"], ["#f8efe2", "#c9a27a"], ["#f3dbe0", "#b9788c"]] as const)[Math.floor(random() * 3)]!.map(linear) as [Vec3, Vec3];
  const [rows, columns, size] = [12, 53, between(random, 0.058, 0.072)];
  const place = (row: number, column: number): Vec3 => {
    const t = row / (rows - 1);
    const side = (column / (columns - 1)) * 2 - 1;
    const rib = Math.cos(side * Math.PI * 9);
    const far = size * t * (1 - 0.16 * side * side + 0.02 * rib * t);
    const high = size * (0.4 * Math.sin(Math.PI * Math.min(0.1 + t * 0.9, 1)) * (1 - side * side * 0.75) + 0.045 * t * rib) + 0.004;
    return [Math.sin(side * 1.15) * far, Math.max(high, 0), Math.cos(side * 1.15) * far - size * 0.5];
  };
  const vertices: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const at = place(row, column);
      const [a, b] = [place(row, Math.min(column + 1, columns - 1)), place(row, Math.max(column - 1, 0))];
      const [c, d] = [place(Math.min(row + 1, rows - 1), column), place(Math.max(row - 1, 0), column)];
      const [u, v] = [subtract(a, b), subtract(c, d)];
      const normal = cross(v, u);
      const t = row / (rows - 1);
      const band = 0.5 + 0.5 * Math.sin(t * 19 + seed);
      const groove = 0.5 - 0.5 * Math.cos((column / (columns - 1)) * 2 * Math.PI * 9);
      vertices.push(shape.vertex(at, Math.hypot(...normal) > 1e-12 ? normal : [0, 1, 0], mix(light, dark, 0.15 + 0.4 * band * t + 0.25 * groove)));
    }
  }
  shape.grid(vertices, columns);
  return shape.build();
}

/** A pine cone on its side, with its scales open. */
function cone(seed: number): Shape {
  const random = createRandom(seed);
  const shape = new ShapeBuilder();
  const long = between(random, 0.075, 0.092);
  const wide = long * 0.24;
  const thick = (t: number) => wide * Math.sin(Math.PI * Math.min(0.16 + t * 0.8, 1)) ** 0.7;
  // It lies along x, a little higher at its tip.
  const axis: Vec3 = [1, 0.12, 0];
  lathe(shape, [-long / 2, wide * 1.35, 0], [0, 0.2, 0.5, 0.8, 1].map((t) => [thick(t) * 0.72, long * t] as const), { sides: 9, up: axis, color: () => linear("#3f2b1c") });
  const scales = 64;
  for (let i = 0; i < scales; i++) {
    const t = (i + 0.5) / scales;
    const angle = i * GOLDEN;
    const out: Vec3 = [0, Math.cos(angle), Math.sin(angle)];
    const from: Vec3 = [long * (t - 0.5), wide * 1.35 + long * t * 0.12 + out[1] * thick(t) * 0.5, out[2] * thick(t) * 0.5];
    const reach = thick(t) * lerp(1.05, 0.7, t);
    const path = [0, 0.5, 1].map((part) => along(along(from, out, reach * part), [1, 0, 0], reach * (0.25 + 0.5 * part) * part));
    blade(shape, path, {
      width: (part) => wide * 0.44 * (1 - 0.55 * t) * (part < 0.6 ? 0.75 + part * 0.5 : 1),
      side: [0, -out[2], out[1]],
      soften: [0, 0.2, 0],
      color: (part, edge) => mix(linear("#5a3c26"), linear("#b08a5e"), part * (edge === 0 ? 0.9 : 0.6)),
    });
  }
  return shape.build();
}

/** A small feather, curled up at its tip. */
function feather(seed: number): Shape {
  const random = createRandom(seed);
  const shape = new ShapeBuilder();
  const [down, tip] = ([["#f4f1ea", "#8f979f"], ["#efe7da", "#8a6f55"], ["#e9eef4", "#5f7f9f"]] as const)[Math.floor(random() * 3)]!.map(linear) as [Vec3, Vec3];
  const long = between(random, 0.12, 0.145);
  const path = bend([-long / 2, 0.006, 0], 13, long, (t) => 0.35 * t, (t) => -0.05 + 0.95 * t * t);
  blade(shape, path, {
    width: (t) => (t < 0.16 ? 0.0012 : long * 0.12 * Math.sin(Math.PI * Math.min((t - 0.12) * 0.98 + 0.14, 1)) ** 0.55),
    fold: 0.28,
    soften: [0, 0.4, 0],
    color: (t, edge) => (edge === 0 ? linear("#d8cdb8") : mix(down, tip, ease(0.45, 0.95, t) * 0.9)),
  });
  return shape.build();
}
