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

/** The numbers of all cells of one tile, worked out once instead of for every point. */
const ownOf = (across: number, down: number, kind: number): Float64Array =>
  Float64Array.from({ length: across * down }, (_, i) => own(i % across, Math.floor(i / across), kind));

/** Soft noise with so many cells across the tile, which goes on where the tile begins again. */
function noise(cells: number, kind: number): (u: number, v: number) => number {
  const at = ownOf(cells, cells, kind);
  return (u, v) => {
    const [x, y] = [u * cells, v * cells];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [s, t] = [x - i, y - j];
    const [f, g] = [s * s * (3 - 2 * s), t * t * (3 - 2 * t)];
    const [left, right] = [i % cells, (i + 1) % cells];
    const [here, next] = [(j % cells) * cells, ((j + 1) % cells) * cells];
    return (at[here + left]! * (1 - f) + at[here + right]! * f) * (1 - g) + (at[next + left]! * (1 - f) + at[next + right]! * f) * g;
  };
}

/** The nearest of the middles that lie scattered in cells: how far it is, in cells, and a number of its own. */
function nearest(across: number, down: number, kind: number): (u: number, v: number) => { away: number; own: number } {
  const [right, below, owns] = [0, 1, 2].map((part) => ownOf(across, down, kind + part)) as [Float64Array, Float64Array, Float64Array];
  return (u, v) => {
    const [x, y] = [u * across, v * down];
    const [column, row] = [Math.floor(x), Math.floor(y)];
    let [least, found] = [81, 0];
    for (let j = row - 1; j <= row + 1; j++) {
      for (let i = column - 1; i <= column + 1; i++) {
        const cell = ((j + down) % down) * across + ((i + across) % across);
        const [dx, dy] = [x - i - 0.12 - 0.76 * right[cell]!, y - j - 0.12 - 0.76 * below[cell]!];
        const away = dx * dx + dy * dy;
        if (away < least) [least, found] = [away, cell];
      }
    }
    return { away: Math.sqrt(least), own: owns[found]! };
  };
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
  const { look, lean } = troddenPictures();
  const texture = (data: Uint8Array<ArrayBuffer>) => {
    const made = new THREE.DataTexture(data, SIDE, SIDE, THREE.RGBAFormat, THREE.UnsignedByteType);
    made.wrapS = made.wrapT = THREE.RepeatWrapping;
    made.magFilter = made.minFilter = THREE.LinearFilter;
    made.needsUpdate = true;
    return made;
  };
  return { look: texture(look), lean: texture(lean) };
}

let pictures: ReturnType<typeof draw> | undefined;
/** The same for every jar, so they are drawn once. That takes a few frames, and whoever is about to need them can ask before. */
export const troddenPictures = () => (pictures ??= draw());

function draw() {
  const count = SIDE * SIDE;
  const look = new Uint8Array(count * 4);
  const lean = new Uint8Array(count * 4);
  const [earth, dents] = [new Float32Array(count), new Float32Array(count)];
  const [clumps, tufts, blades] = [noise(7, 0), noise(22, 1), noise(90, 2)];
  const [aside, along] = [noise(24, 3), noise(24, 4)];
  const [uneven, crumbs] = [noise(12, 5), noise(33, 6)];
  const [stones, feet] = [nearest(27, 27, 10), nearest(15, 18, 20)];
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const at = j * SIDE + i;
      const [u, v] = [(i + 0.5) / SIDE, (j + 0.5) / SIDE];
      // Whole clumps hold out longer than others, and in them single blades.
      const holds = (clumps(u, v) - 0.5) * 0.55 + (tufts(u, v) - 0.5) * 0.46 + (blades(u, v) - 0.5) * 0.34;
      const stone = stones(u, v);
      const there = stone.own < 0.13 ? smooth(0.34, 0.2, stone.away * (1 + stone.own * 7)) : 0;
      // Pushed about a little, so that no two are alike.
      const foot = feet(u + (aside(u, v) - 0.5) * 0.035, v + (along(u, v) - 0.5) * 0.035);
      const dent = smooth(0.38, 0.06, foot.away * (0.8 + 1.1 * foot.own));
      look[at * 4] = Math.round((holds / HOLDS + 0.5) * 255);
      look[at * 4 + 1] = Math.round(uneven(u, v) * 255);
      look[at * 4 + 2] = Math.round(there * 255);
      look[at * 4 + 3] = Math.round(dent * 255);
      earth[at] = there * 0.55 + crumbs(u, v) * 0.45;
      dents[at] = -dent;
    }
  }
  const leaning = (slope: number) => Math.round(Math.min(Math.max(slope + 0.5, 0), 1) * 255);
  for (let j = 0; j < SIDE; j++) {
    const [here, up, down] = [j * SIDE, ((j + SIDE - 1) % SIDE) * SIDE, ((j + 1) % SIDE) * SIDE];
    for (let i = 0; i < SIDE; i++) {
      const [left, right] = [here + ((i + SIDE - 1) % SIDE), here + ((i + 1) % SIDE)];
      const at = (here + i) * 4;
      lean[at] = leaning(earth[left]! - earth[right]!);
      lean[at + 1] = leaning(earth[up + i]! - earth[down + i]!);
      lean[at + 2] = leaning(dents[left]! - dents[right]!);
      lean[at + 3] = leaning(dents[up + i]! - dents[down + i]!);
    }
  }
  return { look, lean };
}
