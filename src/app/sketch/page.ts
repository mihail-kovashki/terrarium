import * as THREE from "three";
import { landscapeOf, waterLook, type Landscape } from "../../landscape";
import { goAround } from "../../render/around";
import { atHour } from "../../render/daylight";
import { loadGlass } from "../../render/glass";
import type { Measured } from "../../render/measure";
import { createPortraits, SCALE } from "../../render/portrait";
import { loadModels } from "../../render/shape";
import { createRandom, deriveSeed } from "../../sim/random";
import type { JarState } from "../../sim/state";
import { innerRadiusAt, type Vessel } from "../../sim/vessel";
import { chooseModels, labelOf, type Told } from "./models";
import { canWrite, widthOf, write } from "./lettering";
import { createPencil, curve, evenly, type Pencil } from "./pencil";
import { chooseLines, smoothLine, traceLines, type Point } from "./trace";
import { createCloud, createPaint, layPatch, layWash, layWater, type Paint } from "./wash";

export const PAGE = { width: 2000, height: 2600 } as const;
const MARGIN = 130;
/** Where the jar is, and where its plants are drawn one by one, for a tall vessel and for a wide one. */
interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Layout {
  jar: Place;
  plants: Place[];
}
const TALL: Layout = {
  jar: { x: 90, y: 440, width: 1290, height: 1680 },
  plants: [
    { x: 1400, y: 330, width: 480, height: 520 },
    { x: 1420, y: 980, width: 460, height: 480 },
    { x: 1380, y: 1600, width: 500, height: 480 },
  ],
};
const WIDE: Layout = {
  jar: { x: 60, y: 430, width: 1880, height: 1130 },
  plants: [
    { x: 130, y: 1640, width: 520, height: 470 },
    { x: 740, y: 1690, width: 520, height: 470 },
    { x: 1350, y: 1630, width: 520, height: 470 },
  ],
};

interface Seen {
  picture: ImageData;
  measured: Measured;
  camera: THREE.PerspectiveCamera;
  /** How high water stands that covers all the ground. */
  sea: number | undefined;
}

/**
 * Draws a jar as a page of a naturalist's sketchbook: pencil and a light wash
 * from the real scene, with a few of its plants beside it. The same jar seen
 * from the same side always gives the same page. The game has to be dressed
 * again afterwards, as after any portrait.
 */
export async function drawPage(renderer: THREE.WebGLRenderer, state: JarState, azimuth: number, told: Told, wanted: () => boolean): Promise<HTMLCanvasElement | undefined> {
  const plain = landscapeOf(state.landscape);
  // Drawn by day, whatever the hour is.
  const look: Landscape = atHour(plain, 12).look;
  // What is taken out to be drawn has no snow on it.
  const { dusting: _, ...bare } = look;
  const { vessel } = state.soil;
  await Promise.all([loadModels(state.items.flatMap(({ model }) => model ?? [])), loadGlass(vessel)]);
  const portraits = createPortraits(renderer);
  const see = async (jar: JarState, { width, height }: Place, alone = false, from = azimuth): Promise<Seen | undefined> => {
    let [measured, camera, sea]: [Measured?, THREE.PerspectiveCamera?, number?] = [];
    const drawn = await portraits.draw(jar, wanted, SCALE, alone ? bare : look, {
      azimuth: from,
      polar: alone ? 1.38 : 1.3,
      alone,
      // Seldom does a plant fill the room it could take.
      fit: alone ? [width * 1.25, height * 1.25] : [width, height],
      measured: (what, eye, level) => ([measured, camera, sea] = [what, eye, level]),
    });
    if (!drawn || !measured || !camera) return;
    return { picture: drawn.getContext("2d")!.getImageData(0, 0, drawn.width, drawn.height), measured, camera, sea };
  };

  const layout = vessel.half.x > vessel.rim * 0.62 ? WIDE : TALL;
  const ink = Object.assign(document.createElement("canvas"), PAGE).getContext("2d", { willReadFrequently: true })!;
  const pencil = createPencil(ink, state.seed);
  const paint = createPaint(PAGE.width, PAGE.height);
  try {
    const jar = await see(state, layout.jar);
    if (!jar) return;
    const [left, top] = [Math.round(layout.jar.x + (layout.jar.width - jar.picture.width) / 2), Math.round(layout.jar.y + (layout.jar.height - jar.picture.height) / 2)];
    layBackground(paint, look, left, top, jar.picture.width, jar.picture.height, state.seed);
    layWash(paint, jar.picture, left, top, state.seed);
    if (jar.sea !== undefined) drawSea(pencil, paint, look, vessel, jar.sea, projector(jar, left, top), state.seed);
    drawLines(pencil, jar, left, top, 5);
    shade(pencil, jar.picture, left, top);
    drawGlass(pencil, vessel, projector(jar, left, top));

    const models = chooseModels(state.items, layout.plants.length);
    for (const [i, item] of models.entries()) {
      const place = placeFor(layout.plants, i, models.length);
      // Somebody who draws a figure walks around it until they see its face.
      const one = await see({ ...state, items: [item] }, place, true, item.kind === "ornament" ? item.turn + 0.45 : azimuth);
      if (!one) return;
      const { low, middle } = extent(one.measured);
      const [x, y] = [Math.round(place.x + place.width / 2 - middle), Math.round(place.y + place.height - low)];
      layWash(paint, one.picture, x, y, state.seed + 10 + i);
      drawLines(pencil, one, x, y, 5);
      shade(pencil, one.picture, x, y);
      if (item.kind === "ornament") dot(pencil, one.picture, x, y);
      const label = labelOf(item);
      say(ink, pencil, label, place.x + place.width / 2, place.y + place.height + 74, 50, place.width + 60, "center");
    }
  } finally {
    portraits.rest();
  }
  const wide = say(ink, pencil, told.title, MARGIN, 250, 124, PAGE.width * 0.62, "left", 0.95);
  // Drawn under the name in one go, and back again.
  pencil.line(curve([[MARGIN - 14, 296], [MARGIN + wide * 0.5, 287], [MARGIN + wide + 34, 292]]), { width: 4.5, press: 0.6, stray: 5 });
  say(ink, pencil, told.note, MARGIN + 6, 372, 54, PAGE.width * 0.6, "left");
  const lines = wrap(told.line, 66, PAGE.width - MARGIN * 2 - 60);
  lines.forEach((line, i) => say(ink, pencil, line, MARGIN + 10, PAGE.height - 200 + (i - (lines.length - 1) / 2) * 98, 66, PAGE.width - MARGIN * 2, "left", 0.85));
  return develop(ink, paint, state.seed);
}

/** With fewer than there is room for, they stand in the middle of it. */
function placeFor(places: readonly Place[], i: number, count: number): Place {
  const at = i + (places.length - count) / 2;
  const [a, b] = [places[Math.floor(at)]!, places[Math.ceil(at)]!];
  return { ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** The lowest row in which something stands, and the middle of all that does. */
function extent({ width, height, part }: Measured): { low: number; middle: number } {
  let [low, least, most] = [0, width, 0];
  for (let i = 0; i < width * height; i++) {
    if (!part[i]) continue;
    low = Math.floor(i / width);
    least = Math.min(least, i % width);
    most = Math.max(most, i % width);
  }
  return { low, middle: (least + most) / 2 };
}

/** Its outlines in pencil, and as many of the lines inside as the paper can hold. */
function drawLines(pencil: Pencil, { measured, picture }: Seen, left: number, top: number, apart: number): void {
  const random = pencil.random();
  for (const { points, weight } of chooseLines(traceLines(measured, picture.data), measured.width, measured.height, apart)) {
    const way = smoothLine(points, points.length > 40 ? 9 : 5).map(([x, y]): Point => [x + left, y + top]);
    const strong = Math.min(Math.max((weight - 1) / 2, 0), 1);
    pencil.line(way, { width: 2.4 + 1.6 * strong, press: 0.55 + 0.35 * strong, stray: 1.3 });
    // A long outline is seldom right the first time.
    if (strong > 0.6 && points.length > 130 && random() < 0.4) {
      const from = Math.floor(random() * way.length * 0.5);
      const [dx, dy] = [(random() - 0.5) * 7, (random() - 0.5) * 7];
      pencil.line(way.slice(from, from + Math.floor(way.length * (0.25 + random() * 0.25))).map(([x, y]): Point => [x + dx, y + dy]), { width: 2.4, press: 0.35, stray: 3 });
    }
  }
}

/** Small dark spots, such as eyes and a nose, which no outline shows and any wash would lose. */
function dot(pencil: Pencil, { width, height, data }: ImageData, left: number, top: number): void {
  const CELL = 4;
  const columns = Math.floor(width / CELL);
  const rows = Math.floor(height / CELL);
  const light = new Float32Array(columns * rows).fill(-1);
  for (let i = 0; i < light.length; i++) {
    let sum = 0;
    let all = true;
    for (let k = 0; k < CELL * CELL && all; k++) {
      const at = ((Math.floor(i / columns) * CELL + Math.floor(k / CELL)) * width + (i % columns) * CELL + (k % CELL)) * 4;
      all = data[at + 3]! > 200;
      sum += data[at]! * 0.3 + data[at + 1]! * 0.59 + data[at + 2]! * 0.11;
    }
    if (all) light[i] = sum / (CELL * CELL);
  }
  const REACH = 5;
  for (let row = REACH; row < rows - REACH; row++) {
    for (let column = REACH; column < columns - REACH; column++) {
      const own = light[row * columns + column]!;
      if (own < 0 || own > 62) continue;
      // It is a spot when there is something lighter on all four sides.
      const lighter = [[-REACH, 0], [REACH, 0], [0, -REACH], [0, REACH]].every(([dx, dy]) => light[(row + dy!) * columns + column + dx!]! > own + 38);
      if (!lighter) continue;
      const [x, y] = [left + (column + 0.5) * CELL, top + (row + 0.5) * CELL];
      pencil.line([[x - 2, y - 1.5], [x + 2, y + 1.5]], { width: 5, press: 0.9, stray: 0.6, firm: true });
    }
  }
}

/** Strokes from the upper right to the lower left, where it is dark. */
function shade(pencil: Pencil, picture: ImageData, left: number, top: number): void {
  const random = pencil.random();
  const { width, height, data } = picture;
  const CELL = 8;
  const columns = Math.ceil(width / CELL);
  const dark = new Float32Array(columns * Math.ceil(height / CELL));
  for (let i = 0; i < dark.length; i++) {
    const [x0, y0] = [(i % columns) * CELL, Math.floor(i / columns) * CELL];
    let [sum, count] = [0, 0];
    for (let y = y0; y < Math.min(y0 + CELL, height); y += 2) {
      for (let x = x0; x < Math.min(x0 + CELL, width); x += 2) {
        const at = (y * width + x) * 4;
        sum += (data[at + 3]! / 255) * (1 - (data[at]! * 0.3 + data[at + 1]! * 0.59 + data[at + 2]! * 0.11) / 255);
        count++;
      }
    }
    dark[i] = sum / count;
  }
  const darkAt = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : dark[Math.floor(y / CELL) * columns + Math.floor(x / CELL)]!);
  const [dx, dy] = [-0.5, 0.866];
  for (const { from, every, press } of [
    { from: 0.72, every: 10, press: 0.3 },
    { from: 0.84, every: 7, press: 0.42 },
  ]) {
    for (let along = 0; along < width + height * 0.6; along += every * (0.75 + random() * 0.5)) {
      let start = -1;
      let longest = 40 + random() * 50;
      for (let way = 0; way < height / dy; way += 5) {
        const [x, y] = [along + dx * way, dy * way];
        const inside = darkAt(x, y) > from;
        if (inside && start < 0) start = way;
        if (start < 0 || (inside && way - start < longest)) continue;
        if (way - start > 16) {
          const bend = (random() - 0.5) * 6;
          const at = (t: number, off: number): Point => [left + along + dx * (start + (way - start) * t) + off, top + dy * (start + (way - start) * t)];
          pencil.line(curve([at(0, 0), at(0.5, bend), at(1, 0)]), { width: 2.2, press: press * (0.7 + random() * 0.5), stray: 1 });
        }
        start = -1;
        way += 6 + random() * 16;
        longest = 40 + random() * 50;
      }
    }
  }
}

/** Where a point in the jar is on the page. */
type OnPage = (x: number, y: number, z: number) => Point;
function projector({ picture, camera }: Seen, left: number, top: number): OnPage {
  const seen = new THREE.Vector3();
  return (x, y, z) => {
    seen.set(x, y, z).project(camera);
    return [left + ((seen.x + 1) / 2) * picture.width, top + ((1 - seen.y) / 2) * picture.height];
  };
}
/** The way around a vessel at a height, as it is on the page. */
function ringOf(vessel: Vessel, onPage: OnPage) {
  const steps = goAround(vessel, 72);
  return (radius: number, y: number) => steps.map(({ cx, cz, nx, nz }) => onPage(cx + nx * radius, y, cz + nz * radius));
}

/** A sea in glass, as somebody would paint it: one graded wash, the line where it ends, and a few ripples on it. */
function drawSea(pencil: Pencil, paint: Paint, look: Landscape, vessel: Vessel, level: number, onPage: OnPage, seed: number): void {
  const ring = ringOf(vessel, onPage);
  const surface = ring(innerRadiusAt(vessel, level), level);
  const below = vessel.inner.filter(([radius, y]) => y < level && radius > 0.02).flatMap(([radius, y]) => ring(radius, y));
  const { r, g, b } = new THREE.Color(waterLook(look, vessel).shallow).convertLinearToSRGB();
  layWater(paint, [r, g, b], hullOf([...surface, ...below]), surface, seed + 60);
  pencil.line([...surface, surface[0]!], { width: 2.8, press: 0.55, stray: 3 });
  const random = pencil.random();
  const [x0, x1] = [Math.min(...surface.map(([x]) => x)), Math.max(...surface.map(([x]) => x))];
  for (let i = 0; i < 7; i++) {
    const angle = random() * Math.PI * 2;
    const away = 0.25 + random() * 0.5;
    const [x, y] = onPage(Math.sin(angle) * away * vessel.half.x, level, Math.cos(angle) * away * vessel.half.z);
    const long = (x1 - x0) * (0.035 + random() * 0.05);
    pencil.line(curve([[x - long, y], [x - long * 0.5, y - 4], [x, y + 1], [x + long * 0.5, y - 4], [x + long, y]]), { width: 2.4, press: 0.45, stray: 1.5 });
  }
}

/** The outline around some points (Andrew, 1979). */
export function hullOf(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (all: readonly Point[]) => {
    const kept: Point[] = [];
    for (const c of all) {
      for (let [a, b] = [kept.at(-2), kept.at(-1)]; a && b && (b[0] - a[0]) * (c[1] - a[1]) <= (b[1] - a[1]) * (c[0] - a[0]); [a, b] = [kept.at(-2), kept.at(-1)]) kept.pop();
      kept.push(c);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** The glass is only lines: its two sides, its rim and foot, and a little light on it. */
function drawGlass(pencil: Pencil, vessel: Vessel, onPage: OnPage): void {
  const random = pencil.random();
  const ring = ringOf(vessel, onPage);
  const sides: [Point[], Point[]] = [[], []];
  for (const [radius, y] of vessel.outer) {
    if (radius < 0.02) continue;
    const points = ring(radius, y);
    sides[0].push(points.reduce((a, b) => (b[0] < a[0] ? b : a)));
    sides[1].push(points.reduce((a, b) => (b[0] > a[0] ? b : a)));
  }
  const outline = { width: 4.6, press: 0.9, stray: 2.6 };
  const again = (way: Point[], off: number) => {
    const from = Math.floor(random() * way.length * 0.4);
    pencil.line(way.slice(from, from + Math.ceil(way.length * 0.5)).map(([x, y]): Point => [x + off, y]), { width: 2.8, press: 0.4, stray: 4 });
  };
  sides.forEach((side, i) => {
    const way = evenly(side, 14);
    pencil.line(way, outline);
    again(way, i === 0 ? -7 : 6);
    // The thickness of the glass, where the light comes from.
    const middle = (sides[0][0]![0] + sides[1][0]![0]) / 2;
    const inner = way.map(([x, y]): Point => [middle + (x - middle) * 0.965, y]);
    pencil.line(inner.slice(Math.floor(inner.length * 0.3), Math.floor(inner.length * 0.93)), { width: 2.4, press: 0.4, stray: 2 });
  });
  const [rimRadius, rim] = vessel.outer.at(-1)!;
  if (rimRadius > 0.05) {
    const around = ring(rimRadius, rim);
    // It ends a little past where it began.
    pencil.line([...around, ...around.slice(1, 9)], { ...outline, width: 4 });
    pencil.line(ring(Math.max(rimRadius - 0.07, 0.03), rim - 0.01), { width: 2.6, press: 0.5, stray: 2.5 });
  }
  // Only the front of the foot is seen.
  const foot = vessel.outer.find(([radius]) => radius > vessel.innerRadius * 0.4) ?? vessel.outer[1]!;
  const below = ring(foot[0], foot[1]);
  const middle = below.reduce((sum, [, y]) => sum + y, 0) / below.length;
  const first = below.findIndex(([, y], i) => y >= middle && below[(i + below.length - 1) % below.length]![1] < middle);
  const front = [...below.slice(Math.max(first, 0)), ...below.slice(0, Math.max(first, 0))].filter(([, y]) => y >= middle);
  pencil.line(front, outline);
  // Two quick strokes for the light on it.
  for (const [across, from, to, press] of [[0.8, 0.45, 0.86, 0.5], [0.73, 0.6, 0.8, 0.38], [-0.84, 0.62, 0.84, 0.4]] as const) {
    const way = sides[0].map((at, i): Point => [(at[0] + sides[1][i]![0]) / 2 + ((sides[1][i]![0] - at[0]) / 2) * across, at[1]]);
    const low = Math.min(...way.map(([, y]) => y));
    const high = Math.max(...way.map(([, y]) => y));
    const part = evenly(way, 14).filter(([, y]) => (high - y) / (high - low) > from && (high - y) / (high - low) < to);
    if (part.length > 2) pencil.line(part, { width: 3, press, stray: 2 });
  }
}

/** Washes a little of what is behind the jar around it. */
function layBackground(paint: Paint, { backdrop }: Landscape, left: number, top: number, width: number, height: number, seed: number): void {
  const color = new THREE.Color(typeof backdrop === "string" ? backdrop : backdrop.bottom);
  const { h, s, l } = color.getHSL({ h: 0, s: 0, l: 0 });
  color.setHSL(h, Math.min(s, 0.6), Math.max(l, 0.62));
  const [x0, y0] = [left + width / 2, top + height * 0.5];
  const { r, g, b } = color.convertLinearToSRGB();
  layPatch(paint, [r, g, b], (x, y) => 1.02 - Math.hypot((x - x0) / (width * 0.62), (y - y0) / (height * 0.56)) ** 2 * 0.75, seed + 5, 0.42);
}

/** Splits words into lines that are no wider than this. */
export function wrap(text: string, size: number, wide: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && widthOf(longer, size) <= wide) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** Writes by hand where the hand knows the letters. Returns how wide it became. */
function say(ink: CanvasRenderingContext2D, pencil: Pencil, text: string, x: number, y: number, size: number, most: number, align: "left" | "center", press = 0.8): number {
  if (!text) return 0;
  if (canWrite(text)) {
    const fits = Math.min(size, (size * most) / widthOf(text, size));
    const wide = widthOf(text, fits);
    write(pencil, text, align === "center" ? x - wide / 2 : x, y, fits, press);
    return wide;
  }
  ink.save();
  ink.font = `italic ${size}px Georgia, serif`;
  ink.fillStyle = `rgba(0, 0, 0, ${press})`;
  ink.textAlign = align;
  ink.fillText(text, x, y, most);
  const wide = Math.min(ink.measureText(text).width, most);
  ink.restore();
  return wide;
}

/** Puts paint and pencil on the paper. Its grain takes the pencil on its hills, and the paint settles in its valleys. */
function develop(ink: CanvasRenderingContext2D, { amount }: Paint, seed: number): HTMLCanvasElement {
  const { width, height } = PAGE;
  const { canvas } = ink;
  const page = ink.getImageData(0, 0, width, height);
  const { data } = page;
  const random = createRandom(deriveSeed(seed, 31));
  const [coarse, fine, stain] = [createCloud(seed + 40, 7), createCloud(seed + 41, 3.2), createCloud(seed + 42, 700)];
  const PAPER = [248, 243, 231] as const;
  const LEAD = [66, 62, 66] as const;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const grain = coarse(x, y) * 0.5 + fine(x, y) * 0.35 + random() * 0.15;
      const press = data[i * 4 + 3]! / 255;
      const lead = press === 0 ? 0 : Math.min(Math.max((press * 1.6 - grain * 1.15) * 1.7, press * 0.2), 0.82);
      const light = 1 - (stain(x, y) - 0.5) * 0.035 + (grain - 0.5) * 0.035;
      const settled = 0.8 + (1 - grain) * 0.4;
      for (let k = 0; k < 3; k++) {
        const paper = PAPER[k as 0 | 1 | 2] * light * Math.exp(-amount[i * 3 + k]! * settled);
        data[i * 4 + k] = paper + (LEAD[k as 0 | 1 | 2] - paper) * lead;
      }
      data[i * 4 + 3] = 255;
    }
  }
  ink.putImageData(page, 0, 0);
  return canvas;
}
