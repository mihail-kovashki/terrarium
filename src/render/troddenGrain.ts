import * as THREE from "three";

/** How much of the ground one tile covers. */
export const TILE = 1.28;
const SIDE = 256;
/** From the tufts that give way first to those that hold out longest. */
export const HOLDS = 1.35;

/** A number from 0 to 1 that always belongs to the same place. */
function own(x: number, y: number, kind: number): number {
  let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(kind + 1, 2147483647 - 58);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

/** Soft noise with so many cells across the tile, which goes on where the tile begins again. */
function noise(u: number, v: number, cells: number, kind: number): number {
  const [x, y] = [u * cells, v * cells];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const soft = (f: number) => f * f * (3 - 2 * f);
  const [f, g] = [soft(x - i), soft(y - j)];
  const at = (a: number, b: number) => own((a + cells) % cells, (b + cells) % cells, kind);
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}

/** The nearest of the middles that lie scattered in cells: how far it is, in cells, and a number of its own. */
function nearest(u: number, v: number, across: number, down: number, kind: number): { away: number; own: number } {
  const [x, y] = [u * across, v * down];
  let found = { away: 9, own: 0 };
  for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
    for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
      const [a, b] = [(i + across) % across, (j + down) % down];
      const away = Math.hypot(x - i - 0.12 - 0.76 * own(a, b, kind), y - j - 0.12 - 0.76 * own(a, b, kind + 1));
      if (away < found.away) found = { away, own: own(a, b, kind + 2) };
    }
  }
  return found;
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * What a path looks like close up, worked out once and only for a jar that has
 * one. In the ground's shader it would make every first visit longer.
 *
 * The first picture holds how long each tuft holds out, how uneven the earth
 * is, the small stones in it, and the dents of feet. The second one holds how
 * the earth leans in x and z, and how the dents do.
 */
export function createTroddenGrain(): { look: THREE.DataTexture; lean: THREE.DataTexture } {
  const count = SIDE * SIDE;
  const look = new Uint8Array(count * 4);
  const lean = new Uint8Array(count * 4);
  const [earth, dents] = [new Float32Array(count), new Float32Array(count)];
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const at = j * SIDE + i;
      const [u, v] = [(i + 0.5) / SIDE, (j + 0.5) / SIDE];
      // Whole clumps hold out longer than others, and in them single blades.
      const holds = (noise(u, v, 7, 0) - 0.5) * 0.55 + (noise(u, v, 22, 1) - 0.5) * 0.46 + (noise(u, v, 90, 2) - 0.5) * 0.34;
      const stone = nearest(u, v, 27, 27, 10);
      const there = stone.own < 0.13 ? smooth(0.34, 0.2, stone.away * (1 + stone.own * 7)) : 0;
      // Pushed about a little, so that no two are alike.
      const foot = nearest(u + (noise(u, v, 24, 3) - 0.5) * 0.035, v + (noise(u, v, 24, 4) - 0.5) * 0.035, 15, 18, 20);
      const dent = smooth(0.38, 0.06, foot.away * (0.8 + 1.1 * foot.own));
      look.set([holds / HOLDS + 0.5, noise(u, v, 12, 5), there, dent].map((value) => Math.round(value * 255)), at * 4);
      earth[at] = there * 0.55 + noise(u, v, 33, 6) * 0.45;
      dents[at] = -dent;
    }
  }
  const slope = (heights: Float32Array, i: number, j: number, di: number, dj: number) =>
    heights[((j + dj + SIDE) % SIDE) * SIDE + ((i + di + SIDE) % SIDE)]! - heights[((j - dj + SIDE) % SIDE) * SIDE + ((i - di + SIDE) % SIDE)]!;
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const leans = [-slope(earth, i, j, 1, 0), -slope(earth, i, j, 0, 1), -slope(dents, i, j, 1, 0), -slope(dents, i, j, 0, 1)];
      lean.set(leans.map((value) => Math.round(Math.min(Math.max(value + 0.5, 0), 1) * 255)), (j * SIDE + i) * 4);
    }
  }
  const texture = (data: Uint8Array<ArrayBuffer>) => {
    const made = new THREE.DataTexture(data, SIDE, SIDE, THREE.RGBAFormat, THREE.UnsignedByteType);
    made.wrapS = made.wrapT = THREE.RepeatWrapping;
    made.magFilter = made.minFilter = THREE.LinearFilter;
    made.needsUpdate = true;
    return made;
  };
  return { look: texture(look), lean: texture(lean) };
}
