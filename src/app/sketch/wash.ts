import type { Point } from "./trace";
import { createRandom, deriveSeed } from "../../sim/random";

/** Smooth random heights from 0 to 1 over the page. `size` is that of one hill, in pixels. */
export function createCloud(seed: number, size: number): (x: number, y: number) => number {
  const SIDE = 256;
  const heights = new Float32Array(SIDE * SIDE);
  const random = createRandom(deriveSeed(seed, 77));
  for (let i = 0; i < heights.length; i++) heights[i] = random();
  const at = (x: number, y: number) => heights[(y & (SIDE - 1)) * SIDE + (x & (SIDE - 1))]!;
  return (px, py) => {
    const [x, y] = [px / size, py / size];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [u, v] = [x - i, y - j];
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (low - top) * v;
  };
}

/** How much paint lies on the paper: for red, green and blue, how much of each it takes away. */
export interface Paint {
  width: number;
  height: number;
  amount: Float32Array;
}

export const createPaint = (width: number, height: number): Paint => ({ width, height, amount: new Float32Array(width * height * 3) });

/** Blurs one or more layers of numbers that lie beside each other, twice, so that it looks round. */
function blur(values: Float32Array, width: number, height: number, layers: number, reach: number): Float32Array {
  let from = values;
  for (let pass = 0; pass < 4; pass++) {
    const to = new Float32Array(from.length);
    const [along, lines, step, next] = pass % 2 === 0 ? [width, height, layers, width * layers] : [height, width, width * layers, layers];
    for (let line = 0; line < lines; line++) {
      for (let layer = 0; layer < layers; layer++) {
        const start = line * next + layer;
        let sum = 0;
        const at = (i: number) => from[start + Math.min(Math.max(i, 0), along - 1) * step]!;
        for (let i = -reach; i <= reach; i++) sum += at(i);
        for (let i = 0; i < along; i++) {
          to[start + i * step] = sum / (2 * reach + 1);
          sum += at(i + reach + 1) - at(i - reach);
        }
      }
    }
    from = to;
  }
  return from;
}

/** Runs patches together as wet paint does, and keeps the borders between them (Kuwahara, 1976). */
function pool(values: Float32Array, width: number, height: number, layers: number, reach: number): Float32Array {
  const out = new Float32Array(values.length);
  const side = reach + 1;
  // Sums over everything above and to the left make each square cost the same.
  const wide = width + 1;
  const sums = new Float64Array(wide * (height + 1) * (layers + 1));
  const many = layers + 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * layers;
      let bright = 0;
      for (let k = 0; k < many; k++) {
        const value = k < layers ? values[from + k]! : bright * bright;
        if (k < layers) bright += value;
        const at = ((y + 1) * wide + x + 1) * many + k;
        sums[at] = value + sums[at - many]! + sums[at - wide * many]! - sums[at - wide * many - many]!;
      }
    }
  }
  const mean = new Float64Array(many);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let least = Infinity;
      for (const [dx, dy] of [[-reach, -reach], [0, -reach], [-reach, 0], [0, 0]] as const) {
        const [x0, y0] = [Math.max(x + dx, 0), Math.max(y + dy, 0)];
        const [x1, y1] = [Math.min(x + dx + side, width), Math.min(y + dy + side, height)];
        const area = (x1 - x0) * (y1 - y0);
        let bright = 0;
        for (let k = 0; k < many; k++) {
          mean[k] = (sums[(y1 * wide + x1) * many + k]! - sums[(y0 * wide + x1) * many + k]! - sums[(y1 * wide + x0) * many + k]! + sums[(y0 * wide + x0) * many + k]!) / area;
          if (k < layers) bright += mean[k]!;
        }
        const spread = mean[layers]! - bright * bright;
        if (spread >= least) continue;
        least = spread;
        for (let k = 0; k < layers; k++) out[(y * width + x) * layers + k] = mean[k]!;
      }
    }
  }
  return out;
}

/** The wash is worked out this many times smaller than the page. */
const SMALLER = 3;
/** Red, green, blue, and how much of each place is covered at all. */
const LAYERS = 4;
/** Paint this thick is as dark as a light wash gets. */
const DARKEST = 0.74;
const STEP = 0.13;

const between = (from: number, to: number, x: number) => {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Lays a light wash over the paper from how something really looks: a few
 * flat tones that pool at their edges, stray over the lines here and there and
 * leave the light places white.
 */
export function layWash(paint: Paint, picture: ImageData, left: number, top: number, seed: number): void {
  const [width, height] = [Math.ceil(picture.width / SMALLER), Math.ceil(picture.height / SMALLER)];
  const wet = new Float32Array(width * height * LAYERS);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let [r, g, b, all] = [0, 0, 0, 0];
      for (let j = 0; j < SMALLER; j++) {
        for (let i = 0; i < SMALLER; i++) {
          const at = (Math.min(y * SMALLER + j, picture.height - 1) * picture.width + Math.min(x * SMALLER + i, picture.width - 1)) * 4;
          const cover = picture.data[at + 3]! / 255;
          r += picture.data[at]! * cover;
          g += picture.data[at + 1]! * cover;
          b += picture.data[at + 2]! * cover;
          all += cover;
        }
      }
      if (all === 0) continue;
      const cover = all / SMALLER ** 2;
      const to = (y * width + x) * LAYERS;
      [r, g, b].forEach((value, k) => (wet[to + k] = -Math.log(Math.max(value / all / 255, 0.06)) * cover));
      wet[to + 3] = cover;
    }
  }
  const pooled = blur(pool(pool(wet, width, height, LAYERS, 3), width, height, LAYERS, 2), width, height, LAYERS, 1);
  // Light places stay paper, and dark ones never get as dark as they are. Between them there are few steps.
  for (let i = 0; i < pooled.length; i += LAYERS) {
    const cover = pooled[i + 3]!;
    if (cover < 0.02) continue;
    const [r, g, b] = [pooled[i]! / cover, pooled[i + 1]! / cover, pooled[i + 2]! / cover];
    const much = Math.max((r + g + b) / 3, 1e-3);
    const level = (DARKEST * (1 - Math.exp(-Math.max(much - 0.22, 0) * 0.62))) / STEP;
    const stepped = (Math.floor(level) + Math.min(Math.max((level - Math.floor(level) - 0.5) * 5 + 0.5, 0), 1)) * STEP;
    // Thin paint is purer than what it was mixed from.
    [r, g, b].forEach((value, k) => (pooled[i + k] = Math.max(much + (value - much) * 1.2, 0) * (stepped / much) * cover));
  }
  const wide = blur(pooled, width, height, LAYERS, 5);
  const [drift, slip, thick, dry] = [createCloud(seed, 90), createCloud(seed + 1, 90), createCloud(seed + 2, 210), createCloud(seed + 3, 46)];
  const [here, near] = [new Float32Array(LAYERS), new Float32Array(LAYERS)];
  for (let y = 0; y < picture.height; y++) {
    const py = y + top;
    if (py < 0 || py >= paint.height) continue;
    for (let x = 0; x < picture.width; x++) {
      const px = x + left;
      if (px < 0 || px >= paint.width) continue;
      const fx = Math.min(Math.max((x + (drift(px, py) - 0.5) * 18 + 4) / SMALLER, 0), width - 1.01);
      const fy = Math.min(Math.max((y + (slip(px, py) - 0.5) * 18 + 3) / SMALLER, 0), height - 1.01);
      const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
      const [u, v] = [fx - ix, fy - iy];
      const from = (iy * width + ix) * LAYERS;
      const under = from + width * LAYERS;
      if (!pooled[from + 3] && !pooled[from + 3 + LAYERS] && !pooled[under + 3] && !pooled[under + 3 + LAYERS]) continue;
      for (const [values, into] of [[pooled, here], [wide, near]] as const) {
        for (let k = 0; k < LAYERS; k++) {
          const upper = values[from + k]! * (1 - u) + values[from + LAYERS + k]! * u;
          const lower = values[under + k]! * (1 - u) + values[under + LAYERS + k]! * u;
          into[k] = upper * (1 - v) + lower * v;
        }
      }
      const cover = here[3]!;
      // A patch has a clear edge, where the paint gathers, and the brush skips the paper now and then.
      const wetted = between(0.38, 0.62, cover) * (1 - 0.5 * between(0.76, 0.95, dry(px * 0.7 + py * 0.4, py * 0.9 - px * 0.2)));
      if (wetted === 0) continue;
      const rim = 1 + 0.75 * Math.max(0.9 - near[3]!, 0);
      const much = wetted * rim * (0.62 + 0.76 * thick(px, py));
      const to = (py * paint.width + px) * 3;
      for (let k = 0; k < 3; k++) {
        const own = here[k]! / cover;
        paint.amount[to + k]! += Math.max(own + (own - near[k]! / Math.max(near[3]!, 0.05)) * 0.4, 0) * much;
      }
    }
  }
}

/** A loose patch of one color with ragged edges, such as the sky behind something. `shape` says how much belongs there, from 0 to 1. */
export function layPatch(paint: Paint, color: readonly [number, number, number], shape: (x: number, y: number) => number, seed: number, strength: number): void {
  const [ragged, fine, thick] = [createCloud(seed, 130), createCloud(seed + 1, 34), createCloud(seed + 2, 320)];
  const takes = color.map((value) => -Math.log(Math.max(value, 0.05)));
  for (let y = 0; y < paint.height; y++) {
    for (let x = 0; x < paint.width; x++) {
      const inside = shape(x, y);
      if (inside <= 0) continue;
      const edge = inside + (ragged(x, y) - 0.5) * 0.55 + (fine(x, y) - 0.5) * 0.16;
      const wet = Math.min(Math.max((edge - 0.4) * 9, 0), 1);
      if (wet === 0) continue;
      const rim = Math.max(1 - Math.abs(edge - 0.5) * 11, 0);
      const much = strength * wet * (0.35 + 0.9 * thick(x, y) + 0.3 * rim);
      const to = (y * paint.width + x) * 3;
      for (let k = 0; k < 3; k++) paint.amount[to + k]! += takes[k]! * much;
    }
  }
}

/**
 * Water behind glass, in one graded wash: most color just under the surface, where the
 * brush began, and less further down. `body` and `surface` are the outlines of
 * all of it and of its top, which stays nearly white.
 */
export function layWater(paint: Paint, color: readonly [number, number, number], body: readonly Point[], surface: readonly Point[], seed: number, strength = 0.5): void {
  const { width, height } = paint;
  const mask = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true })!;
  const fill = (points: readonly Point[], style: string) => {
    mask.fillStyle = style;
    mask.beginPath();
    for (const [x, y] of points) mask.lineTo(x, y);
    mask.fill();
  };
  fill(body, "#f00");
  fill(surface, "#00f");
  const { data } = mask.getImageData(0, 0, width, height);
  const top = Math.min(...surface.map(([, y]) => y));
  const deep = Math.max(...body.map(([, y]) => y)) - top;
  const [drift, slip, thick, dry, along] = [createCloud(seed, 80), createCloud(seed + 1, 80), createCloud(seed + 2, 190), createCloud(seed + 3, 70), createCloud(seed + 4, 260)];
  const takes = color.map((value) => -Math.log(Math.max(value, 0.05)));
  // Each stroke of the brush runs across and ends in a line of its own.
  const random = createRandom(deriveSeed(seed, 5));
  const strokes = Array.from({ length: 4 }, (_, i) => (i + 0.75 + random() * 0.6) / 5);
  const reach = 9;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = Math.round(x + (drift(x, y) - 0.5) * 26);
      const py = Math.round(y + (slip(x, y) - 0.5) * 26);
      if (px < reach || py < reach || px >= width - reach || py >= height - reach) continue;
      const at = (py * width + px) * 4;
      if (data[at + 3]! < 128) continue;
      const onTop = data[at + 2]! > 128;
      const down = (y - top) / deep + (along(x, y) - 0.5) * 0.1;
      let tone = onTop ? 0.3 : 1.05 - 0.86 * down;
      if (!onTop) {
        for (const stroke of strokes) {
          const past = down - stroke;
          if (past > 0) tone -= 0.05;
          tone += 0.2 * Math.max(1 - Math.abs(past) * 110, 0);
        }
      }
      // Paint gathers at the edge here too.
      const atEdge = [reach, -reach].some((step) => data[at + step * 4 + 3]! < 128 || data[at + step * width * 4 + 3]! < 128);
      const much = strength * Math.max(tone, 0.12) * (0.6 + 0.8 * thick(x, y)) * (1 - 0.8 * between(0.72, 0.9, dry(x * 0.35, y * 1.5))) * (atEdge ? 1.35 : 1);
      for (let k = 0; k < 3; k++) paint.amount[(y * width + x) * 3 + k]! += takes[k]! * much;
    }
  }
}
