import type { Glow } from "../render/portrait";
import type { Glows } from "./evening";

/** A jar or a tree with its name, as it stands on the shelf. */
export interface Standing extends Glows {
  name: string;
  age: string;
  day: HTMLImageElement | undefined;
  night: HTMLImageElement | undefined;
}
export interface ShelfLight {
  /** From 0 by day to 1 at night. */
  dark: number;
  lowSun: number;
}

/** The shelf as it is on the page, in its pixels: how far apart the boards are, where things stand on them and how wide a name is. */
const ROW = 340;
const FOOT = 288;
const BOARD = { top: 278, edge: 285, bottom: 306, shade: 330 };
const TAG = { wide: 156, top: 284, tall: 42 };
/** Room between two things, beside them all, and over the first and under the last. */
const GAP = 24;
const SIDE = 36;
const ENDS = 60;
/** From picture pixels to those of the page, and how much larger than it is a picture may be drawn. */
const TO_PAGE = 80 / 190;
const LARGEST = 1.25 / TO_PAGE;
/** One more row has to make everything larger by this much, or fewer look better. */
const WORTH_A_ROW = 1.12;
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

/** Puts widths into rows that are no wider than this. Something wider than that has a row of its own. */
export function rowsOf(widths: readonly number[], room: number): number[][] {
  const rows: number[][] = [];
  let used = Infinity;
  widths.forEach((wide, i) => {
    if (used + GAP + wide > room) {
      rows.push([]);
      used = -GAP;
    }
    rows.at(-1)!.push(i);
    used += GAP + wide;
  });
  return rows;
}

/** The largest scale at which everything fits into a picture of this size, and the rows it stands in then. */
export function fitShelf(widths: readonly number[], wide: number, tall: number): { scale: number; rows: number[][] } {
  let best = { scale: 0, rows: [] as number[][] };
  for (let count = 1; count <= Math.max(widths.length, 1); count++) {
    const byHeight = Math.min(tall / (count * ROW + 2 * ENDS), LARGEST);
    // With this many rows, things may still have to be smaller to fit beside each other.
    for (let scale = byHeight; scale > best.scale * WORTH_A_ROW; scale *= 0.97) {
      const rows = rowsOf(widths, wide / scale - 2 * SIDE);
      if (rows.length > count || Math.max(...widths, 0) > wide / scale - 2 * SIDE) continue;
      best = { scale, rows: evened(widths, rows.length, wide / scale - 2 * SIDE) };
      break;
    }
  }
  return best;
}

/** As many rows, but as alike in width as they can be, so that nobody stands alone in the last one. */
function evened(widths: readonly number[], count: number, room: number): number[][] {
  let rows = rowsOf(widths, room);
  const widest = Math.max(...widths);
  for (let narrower = room * 0.98; narrower > widest; narrower *= 0.98) {
    const next = rowsOf(widths, narrower);
    if (next.length > count) break;
    rows = next;
  }
  return rows;
}

type Stop = readonly [at: number, color: string];

/** The whole shelf as one picture, without anything that can be pressed. */
export function drawShelf(things: readonly Standing[], { dark, lowSun }: ShelfLight, width: number, height: number): HTMLCanvasElement {
  const sheet = Object.assign(document.createElement("canvas"), { width, height });
  const ink = sheet.getContext("2d")!;
  const sizes = things.map(({ day, night }) => {
    const { naturalWidth, naturalHeight } = (day ?? night)!;
    return { wide: naturalWidth * TO_PAGE, tall: naturalHeight * TO_PAGE };
  });
  const widths = sizes.map(({ wide }) => Math.max(wide, TAG.wide));
  const { scale, rows } = fitShelf(widths, width, height);
  const [wide, tall] = [width / scale, height / scale];
  ink.scale(scale, scale);
  ink.imageSmoothingQuality = "high";

  const across = (stops: readonly Stop[], top = 0, bottom = tall) => {
    const paint = ink.createLinearGradient(0, top, 0, bottom);
    for (const [at, color] of stops) paint.addColorStop(at, color);
    return paint;
  };
  /** Fills everything with this, `alpha` as strong. */
  const wash = (paint: string | CanvasGradient, alpha = 1) => {
    ink.globalAlpha = alpha;
    ink.fillStyle = paint;
    ink.fillRect(0, 0, wide, tall);
    ink.globalAlpha = 1;
  };
  /** A soft oval. */
  const oval = (x: number, y: number, [w, h]: readonly [number, number], stops: readonly Stop[], alpha = 1) => {
    ink.save();
    ink.translate(x, y);
    ink.scale(w / 2, h / 2);
    const paint = ink.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, color] of stops) paint.addColorStop(at, color);
    ink.globalAlpha = alpha;
    ink.fillStyle = paint;
    ink.fillRect(-1, -1, 2, 2);
    ink.restore();
  };
  const clear = (color: string, alpha: number) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

  // The wall, in the same layers as on the page.
  wash(across([[0, "#e6e1d3"], [1, "#d5cfbf"]]));
  oval(wide * 0.72, tall * 0.18, [wide * 1.2, tall * 1.4], [[0, "#fdf6e4"], [1, "#fdf6e400"]]);
  wash(across([[0, "#ffbe7c"], [1, "#d59a80"]]), lowSun * 0.45);
  wash(across([[0, "#232c47"], [1, "#171d31"]]), dark);
  oval(wide * 0.74, tall * 0.12, [wide * 1.1, tall * 1.2], [[0, "#46557f"], [1, "#46557f00"]], dark);
  wash(across([[0, "#5d6796"], [0.6, "#a97f97"], [1, "#cf9488"]]), 2.6 * dark * (1 - dark));

  const top = (tall - rows.length * ROW) / 2;
  const board = (row: number, colors: readonly [string, string, string, string], shade: string, alpha: number) => {
    const y = top + row * ROW;
    ink.globalAlpha = alpha;
    ink.fillStyle = across([[0, colors[0]], [1, colors[1]]], y + BOARD.top, y + BOARD.edge);
    ink.fillRect(0, y + BOARD.top, wide, BOARD.edge - BOARD.top);
    ink.fillStyle = across([[0, colors[2]], [1, colors[3]]], y + BOARD.edge, y + BOARD.bottom);
    ink.fillRect(0, y + BOARD.edge, wide, BOARD.bottom - BOARD.edge);
    ink.fillStyle = across([[0, shade], [1, `${shade.slice(0, 7)}00`]], y + BOARD.bottom, y + BOARD.shade);
    ink.fillRect(0, y + BOARD.bottom, wide, BOARD.shade - BOARD.bottom);
    ink.globalAlpha = 1;
  };
  rows.forEach((_, row) => {
    board(row, ["#a98b67", "#b99a74", "#9b7d5a", "#8b6f4f"], "#4a3a2826", 1);
    board(row, ["#5b4a45", "#4e3f3d", "#3a2f31", "#2c2429"], "#05070f80", dark);
  });

  const placed = rows.flatMap((row, at) => {
    let x = (wide - row.reduce((sum, i) => sum + widths[i]! + GAP, -GAP)) / 2;
    return row.map((i) => {
      const middle = x + widths[i]! / 2;
      x += widths[i]! + GAP;
      const { wide: w, tall: h } = sizes[i]!;
      return { thing: things[i]!, middle, left: middle - w / 2, foot: top + at * ROW + FOOT, w, h };
    });
  });
  const strength = (lamp: Glow) => dark * Math.min(0.45 + lamp.strength, 1);
  for (const { thing, left, foot, w, h } of placed) {
    for (const lamp of thing.lamps) {
      const { color } = lamp;
      oval(left + lamp.x * w, foot - (1 - lamp.y) * h, POOL, [[0, clear(color, 0.5)], [0.45, clear(color, 0.18)], [1, clear(color, 0)]], strength(lamp));
      oval(left + lamp.x * w, foot, CAST, [[0, clear(color, 0.6)], [0.5, clear(color, 0.22)], [1, clear(color, 0)]], strength(lamp));
    }
  }
  const mixed = document.createElement("canvas");
  for (const { thing, left, foot, w, h } of placed) {
    oval(left + w / 2, foot - 13, [w * 0.84, 26], [[0, "#3a2c1a80"], [1, "#3a2c1a00"]]);
    Object.assign(mixed, { width: Math.ceil(w * scale), height: Math.ceil(h * scale) });
    const mix = mixed.getContext("2d")!;
    mix.imageSmoothingQuality = "high";
    // Added up, two pictures of one thing stay as solid as it is.
    mix.globalCompositeOperation = "lighter";
    for (const [image, alpha] of [[thing.day, thing.night ? 1 - dark : 1], [thing.night, thing.day ? dark : 1]] as const) {
      if (!image) continue;
      mix.globalAlpha = alpha;
      mix.drawImage(image, 0, 0, mixed.width, mixed.height);
    }
    ink.drawImage(mixed, left, foot - h, w, h);
    for (const lamp of thing.lamps) oval(left + lamp.x * w, foot - (1 - lamp.y) * h, HALO, [[0, clear(lamp.color, 0.55)], [0.45, clear(lamp.color, 0.16)], [1, clear(lamp.color, 0)]], strength(lamp));
    // Some fly and some rest just now, always the same ones.
    thing.flies.slice(0, 4).forEach((fly, i) => oval(left + fly.x * w, foot - (1 - fly.y) * h, [26, 26], FIREFLY, dark * (i % 2 ? 0.55 : 1)));
  }

  ink.textAlign = "center";
  for (const { thing, middle, foot } of placed) {
    const y = foot - FOOT + TAG.top;
    ink.save();
    Object.assign(ink, { shadowColor: "#4a403040", shadowBlur: 6 * scale, shadowOffsetY: 2 * scale });
    ink.fillStyle = dark > 0.45 ? "#c3bba9" : "#fbfaf4";
    ink.beginPath();
    ink.roundRect(middle - TAG.wide / 2, y, TAG.wide, TAG.tall, 4);
    ink.fill();
    ink.restore();
    ink.fillStyle = dark > 0.45 ? "#26251f" : "#4b4a3f";
    ink.font = `600 13px ${FONT}`;
    ink.fillText(shortened(ink, thing.name, TAG.wide - 16), middle, y + 18);
    ink.globalAlpha = 0.8;
    ink.font = `400 11px ${FONT}`;
    ink.fillText(thing.age, middle, y + 33);
    ink.globalAlpha = 1;
  }
  return sheet;
}

/** As in the style sheet, "What a lamp throws". */
const POOL = [300, 250] as const;
const CAST = [250, 44] as const;
const HALO = [110, 110] as const;
const FIREFLY: readonly Stop[] = [[0, "#fff6c0"], [0.1, "#ffe07acc"], [0.3, "#ffd86a3d"], [1, "#ffd86a00"]];

function shortened(ink: CanvasRenderingContext2D, text: string, room: number): string {
  if (ink.measureText(text).width <= room) return text;
  const letters = [...text];
  while (letters.length > 1 && ink.measureText(`${letters.join("")}…`).width > room) letters.pop();
  return `${letters.join("").trimEnd()}…`;
}

/** As large as the player's own screen, so that it can lie behind everything else there, and never small. */
export function wallpaperSize({ width, height }: { width: number; height: number }, ratio: number): [width: number, height: number] {
  const long = Math.max(width, height) * ratio;
  const scale = (ratio * Math.min(Math.max(long, 2560), 3840)) / long;
  return [Math.round(width * scale), Math.round(height * scale)];
}
