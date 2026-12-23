import { createRandom } from "../random";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

const DARK = linear("#5c5951");
const LIGHT = linear("#918b7e");
const HALF: Vec3 = [0.3, 0.23, 0.26];
const DETAIL = 14;

/** A stone worn smooth: a ball with flat faces cut from it and the edges rounded off. */
export function rock(seed: number): Shape {
  const random = createRandom(seed);
  const cuts = Array.from({ length: 11 }, () => {
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    const depth = 0.68 + random() * 0.26;
    return [Math.cos(angle) * flat, y, Math.sin(angle) * flat, depth] as const;
  });

  const surface = ([x, y, z]: Vec3): Vec3 => {
    let sum = 1;
    for (const [cx, cy, cz, depth] of cuts) {
      sum += Math.max((x * cx + y * cy + z * cz) / depth, 0) ** 16;
    }
    const radius = sum ** (-1 / 16);
    return [x * radius * HALF[0], y * radius * HALF[1] + HALF[1] * 0.5, z * radius * HALF[2]];
  };

  const shape = new ShapeBuilder();
  for (let face = 0; face < 6; face++) {
    const corner = (u: number, v: number): Vec3 => {
      const side = face % 2 ? 1 : -1;
      const at = [side, u * side, v];
      const axis = face >> 1;
      const p: Vec3 = [at[(3 - axis) % 3]!, at[(4 - axis) % 3]!, at[(5 - axis) % 3]!];
      return unit(p);
    };
    const first: number[] = [];
    for (let row = 0; row <= DETAIL; row++) {
      for (let column = 0; column <= DETAIL; column++) {
        const u = (column / DETAIL) * 2 - 1;
        const v = (row / DETAIL) * 2 - 1;
        const direction = corner(u, v);
        const point = surface(direction);
        const across = subtract(surface(corner(u + 0.06, v)), surface(corner(u - 0.06, v)));
        const along = subtract(surface(corner(u, v + 0.06)), surface(corner(u, v - 0.06)));
        let normal = cross(across, along);
        if (dot(normal, direction) < 0) normal = [-normal[0], -normal[1], -normal[2]];
        const grain = noise(seed, point[0] * 9, point[1] * 9, point[2] * 9) * 0.6 +
          noise(seed, point[0] * 32, point[1] * 32, point[2] * 32) * 0.4;
        const lit = 0.25 + 0.3 * direction[1] + 0.6 * (grain - 0.5) + 0.25;
        first.push(shape.vertex(point, normal, mix(DARK, LIGHT, lit)));
      }
    }
    shape.grid(first, DETAIL + 1);
  }
  return shape.build();
}

function unit([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
