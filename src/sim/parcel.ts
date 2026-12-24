import { count, createReader, createWriter, seed, text, whole, type Coder } from "./coder";
import { DAY_MS } from "./growth";
import { MOST_HANDS, MOST_LINE, MOST_NAME, plain, type Hand } from "./hands";
import { fitPlacement, isItemKind, LIFT, type Item } from "./items";
import type { Layer } from "./layers";
import type { Trail } from "./path";
import { createRandom, deriveSeed } from "./random";
import { MOST_PIECES, type Piece } from "./scatter";
import { CUT_FORMS } from "./shapes/cut";
import { BITE, MOST_SNIPS, type Snip } from "./shapes/snip";
import type { JarState } from "./state";
import { fromCore, type Vessel } from "./vessel";
import { VESSELS } from "./vessels";

/** A jar on its way to somebody. */
export interface Gift {
  state: JarState;
  /** The jar's name, or nothing. */
  name: string;
  /** When it was sent, in milliseconds since 1970. */
  sent: number;
}

/** Who sent it, and their line. */
export const senderOf = ({ state }: Gift): Hand => state.hands.at(-1) ?? { mark: 0, name: "", words: "" };

/** Messengers cut or refuse longer messages. Telegram, the strictest of those most people use, takes 4096 letters. */
export const MOST_LETTERS = 3900;
/** Nothing longer than this is even looked at. */
const TOO_LONG = 20_000;
/**
 * The first letter of a parcel says how it is packed. A new way of packing gets
 * a new letter, and the ones before stay readable for good. The first one knew
 * only one sender, the first two no trodden paths, and the first three nothing
 * of what scissors did.
 */
const PACKINGS = ["a", "b", "c", "d"] as const;
type Packing = (typeof PACKINGS)[number];
const PACKING: Packing = "d";

/** How exactly heights are kept, in units of 10 cm. The first is 0.2 mm, which nobody can see. The others are for jars that are too full. */
const STEPS = [0.002, 0.003, 0.005, 0.008, 0.012, 0.02] as const;

const MOST_ITEMS = 400;
const MOST_LAYERS = 60;
const MOST_STROKES = 400;
const MOST_POINTS = 4000;
const HIGHEST = 5;
const OLDEST = 200 * 365 * DAY_MS;
const HOUR = DAY_MS / 24;
const PLACE = 500;
/** Strokes are kept to half a millimetre, and what is strewn to a whole one. */
const STROKE = 200;
const STREWN = 100;
/** Where scissors cut, in parts of the plant. */
const SNIPPED = 250;

/**
 * The part of a link that carries the jar, or nothing when it is too full for
 * one. The latest line always goes along. When there is little room, older ones
 * stay behind before the ground gets coarser than anybody can see, because
 * whoever got them has them.
 */
export function pack(gift: Gift): string | undefined {
  const { hands } = gift.state;
  const fewest = Math.min(hands.length, 1);
  const tries = [
    ...[0, 1].map((step) => ({ step, lines: hands.length })),
    ...Array.from({ length: Math.max(hands.length - fewest, 0) }, (_, i) => ({ step: 1, lines: hands.length - 1 - i })),
    ...STEPS.slice(2).map((_, i) => ({ step: i + 2, lines: fewest })),
  ];
  for (const { step, lines } of tries) {
    const writer = createWriter();
    const kept = hands.map((hand, i) => (i >= hands.length - lines ? hand : { ...hand, words: "" }));
    walk(writer, PACKING, step, { ...gift, state: { ...gift.state, hands: kept.slice(-MOST_HANDS) } }, 0);
    const letters = PACKING + toLetters(withSum(writer.done()));
    if (letters.length <= MOST_LETTERS) return letters;
  }
  return undefined;
}

/** What came of a parcel. It is `cut` when part of it is missing or was changed on the way. */
export type Unpacked = { ok: true; gift: Gift } | { ok: false; why: "cut" | "newer" };

/** Reads a parcel from anywhere. Nothing in it is trusted. */
export function unpack(letters: string, now: number): Unpacked {
  if (letters.length > TOO_LONG) return { ok: false, why: "cut" };
  const packing = PACKINGS.find((known) => known === letters[0]);
  if (!packing) return { ok: false, why: /^[a-z]/.test(letters) ? "newer" : "cut" };
  const bytes = fromLetters(letters.slice(1));
  const whole = bytes && withoutSum(bytes);
  if (!whole) return { ok: false, why: "cut" };
  try {
    return { ok: true, gift: walk(createReader(whole), packing, 0, undefined, now) };
  } catch {
    // It arrived just as it was sent, so this version of the game doesn't know something in it.
    return { ok: false, why: "newer" };
  }
}

/** Goes through a parcel from beginning to end, writing the gift that is given or reading one. */
function walk(coder: Coder, packing: Packing, step: number, gift: Gift | undefined, now: number): Gift {
  const from = gift?.state;
  const name = text(coder, MOST_NAME, gift?.name);
  const [hands, sent] = packing === "a" ? [oneHand(coder), now] : [handsOn(coder, from?.hands), Math.min(count(coder, "sent", Math.floor((gift?.sent ?? 0) / HOUR)) * HOUR, now || Infinity)];
  const vessel = VESSELS.get(text(coder, 40, from?.soil.vessel.name));
  if (!vessel) throw new Error("the vessel is unknown");
  const landscape = text(coder, 60, from?.landscape);
  const jarSeed = seed(coder, from?.seed);
  const age = Math.min(count(coder, "age", Math.round((from?.age ?? 0) / HOUR)) * HOUR, OLDEST);
  const water = coder.bit("water", from && from.water !== null ? 1 : 0) ? limit(whole(coder, "level", Math.round((from?.water ?? 0) * PLACE)) / PLACE, 0, HIGHEST) : null;

  const exact = STEPS[count(coder, "step", step)];
  if (!exact) throw new Error("the heights are unknown");
  const heights = grid(coder, "soil", vessel, exact, from?.soil.heights);
  const layers = listOf(coder, "layers", MOST_LAYERS, from?.layers, (layer): Layer => ({
    material: text(coder, 40, layer?.material),
    thickness: grid(coder, "layer", vessel, exact, layer?.thickness).map((value) => Math.max(value, 0)),
  }));
  const items = things(coder, packing, vessel, from?.items);
  const strokes = (place: string, each: number, all: readonly (readonly number[])[] | undefined) =>
    listOf(coder, place, MOST_STROKES, all, (stroke) => points(coder, place, each, stroke));
  const lines = strokes("line", 3, from?.lines);
  const furrows = strokes("furrow", 2, from?.furrows);
  const scatter = strewn(coder, from?.scatter);
  const trails = ["a", "b"].includes(packing)
    ? []
    : listOf(coder, "trail", MOST_STROKES, from?.trails, (trail): Trail => ({
        at: Math.min(count(coder, "trodden", Math.round((trail?.at ?? 0) / HOUR)) * HOUR, OLDEST),
        places: points(coder, "path", 2, trail?.places),
      }));

  return {
    name: plain(name, MOST_NAME),
    sent,
    state: {
      seed: jarSeed,
      landscape,
      soil: { vessel, heights },
      layers,
      scatter,
      lines,
      furrows,
      trails,
      water,
      items,
      nextId: items.length + 1,
      age,
      // What came by itself stays behind, and so does what the jar remembers, which may be private.
      finds: [],
      livedTo: age,
      pages: [],
      words: "",
      hands,
      aside: false,
      lastSeen: now,
      view: { ...vessel.view },
    },
  };
}

/** Everybody who sent it, each name written only once. */
function handsOn(coder: Coder, hands?: readonly Hand[]): Hand[] {
  const names = listOf(coder, "name", MOST_HANDS, hands && [...new Set(hands.map(({ name }) => name))], (name) => text(coder, MOST_NAME, name));
  return listOf(coder, "hand", MOST_HANDS, hands, (hand): Hand => {
    const name = names[count(coder, "who", hand && names.indexOf(hand.name))];
    if (name === undefined) throw new Error("a name is missing");
    const mark = seed(coder, hand?.mark);
    const words = coder.bit("says", hand?.words ? 1 : 0) ? text(coder, MOST_LINE, hand?.words) : "";
    return { mark, name: plain(name, MOST_NAME), words: plain(words, MOST_LINE) };
  });
}

/** The first packing only had a name and a line. Its mark is worked out from them, so that it is the same each time. */
function oneHand(coder: Coder): Hand[] {
  const [name, words] = [text(coder, MOST_NAME), text(coder, MOST_LINE)];
  const mark = Array.from(name + words).reduce((sum, letter) => deriveSeed(sum, letter.codePointAt(0)!), 1);
  return [{ mark, name: plain(name, MOST_NAME), words: plain(words, MOST_LINE) }];
}

function listOf<T>(coder: Coder, place: string, most: number, all: readonly T[] | undefined, one: (value: T | undefined) => T): T[] {
  const length = count(coder, `${place}s`, all?.length);
  if (length > most) throw new Error(`there are too many of ${place}`);
  return Array.from({ length }, (_, i) => one(all?.[i]));
}

/**
 * Heights on the soil's grid. Ground is smooth, so each point is guessed from
 * its neighbours, and only how far off that was is kept. How rough it was just
 * before says how far off the next one may be.
 */
function grid(coder: Coder, place: string, vessel: Vessel, exact: number, values?: readonly number[]): number[] {
  const { columns, rows } = vessel.grid;
  if (count(coder, "columns", columns) !== columns || count(coder, "rows", rows) !== rows) throw new Error("the vessel has another size");
  const got: number[] = [];
  const off: number[] = [];
  const at = (list: number[], x: number, y: number) => (x < 0 || y < 0 || x >= columns ? 0 : list[y * columns + x]!);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const i = got.length;
      const above = at(got, x, y - 1);
      const left = x > 0 ? at(got, x - 1, y) : above;
      const guess = y === 0 ? left : x === 0 ? above : left + above - at(got, x - 1, y - 1);
      const rough = 2 * (Math.abs(at(off, x - 1, y)) + Math.abs(at(off, x, y - 1))) + Math.abs(at(off, x + 1, y - 1)) + Math.abs(at(off, x - 1, y - 1));
      const level = rough === 0 ? 0 : Math.min(32 - Math.clz32(rough), 8);
      const bare = left === 0 && above === 0 && at(got, x + 1, y - 1) === 0;
      let wanted = values ? Math.round(values[i]! / exact) - guess : 0;
      // Nobody sees the corners of the grid outside the glass, so the guess will do there unless it runs away.
      if (values && isOutside(vessel, x, y) && Math.abs(wanted) * exact < 0.3) wanted = 0;
      const missed = whole(coder, `${place}${bare ? "bare" : level}`, wanted);
      const value = guess + missed;
      if (Math.abs(value) * exact > HIGHEST) throw new Error("the ground is too high");
      got.push(value);
      off.push(missed);
    }
  }
  return got.map((value) => value * exact);
}

/** Whether a point of the grid is so far outside the glass that no point inside is drawn with its height. */
function isOutside(vessel: Vessel, column: number, row: number): boolean {
  const { columns, rows } = vessel.grid;
  const x = (column / (columns - 1) - 0.5) * 2 * vessel.half.x;
  const z = (row / (rows - 1) - 0.5) * 2 * vessel.half.z;
  const cell = (2 * vessel.half.x) / (columns - 1);
  return fromCore(vessel, x, z) > vessel.innerRadius + 3 * cell;
}

/** Everything placed in the jar. */
function things(coder: Coder, packing: Packing, vessel: Vessel, items?: readonly Item[]): Item[] {
  const sortOf = ({ kind, model }: Item) => `${kind}/${model ?? ""}`;
  const sorts = listOf(coder, "sort", MOST_ITEMS, items && [...new Set(items.map(sortOf))], (sort) => text(coder, 100, sort));
  const groups = items && [...new Set(items.map(({ group }) => group))].filter((group) => group !== null);
  let id = 0;
  let before = 0;
  return listOf(coder, "item", MOST_ITEMS, items, (item): Item => {
    const near = (place: string, value: number | undefined, per: number) => whole(coder, place, Math.round((value ?? 0) * per)) / per;
    const [kind, model] = (sorts[count(coder, "which", item && sorts.indexOf(sortOf(item)))] ?? "").split("/");
    if (!isItemKind(kind) || model === undefined) throw new Error("a thing is unknown");
    const wanted = {
      x: near("x", item?.x, PLACE),
      z: near("z", item?.z, PLACE),
      turn: near("turn", item && item.turn % (2 * Math.PI), 50),
      scale: near("scale", item?.scale, 100),
      lift: limit(near("lift", item?.lift, PLACE), LIFT.lowest, LIFT.highest),
      tilt: coder.bit("tilted", item?.tilt ? 1 : 0) ? ([near("tilt", item?.tilt?.[0], 100), near("tilt", item?.tilt?.[1], 100)] as const) : null,
    };
    // Things put in together are about as old as each other.
    const hours = before + whole(coder, "hours", item ? Math.round(item.age / HOUR) - before : 0);
    before = hours;
    const trim = coder.bit("trimmed", item && item.trim !== null ? 1 : 0) ? count(coder, "trim", Math.round((item?.trim ?? 0) / HOUR)) * HOUR : null;
    const cut = coder.bit("cut", item?.cut ? 1 : 0)
      ? { form: CUT_FORMS[count(coder, "form", item?.cut ? CUT_FORMS.indexOf(item.cut.form) : 0)], size: near("size", item?.cut?.size, 100) }
      : null;
    const snips = !["a", "b", "c"].includes(packing) && coder.bit("snipped", item && item.snips.length > 0 ? 1 : 0)
      ? listOf(coder, "snips", MOST_SNIPS, item?.snips, (snip): Snip => {
          const part = (value: number | undefined) => limit(near("snip", value, SNIPPED), -2, 2);
          return {
            at: [part(snip?.at[0]), part(snip?.at[1]), part(snip?.at[2])],
            wide: limit(count(coder, "wide", Math.round((snip?.wide ?? 0) * SNIPPED)) / SNIPPED, 0, BITE.most),
            age: Math.min(count(coder, "snipped at", Math.round((snip?.age ?? 0) / HOUR)) * HOUR, OLDEST),
          };
        })
      : [];
    const group = count(coder, "group", item && item.group !== null ? groups!.indexOf(item.group) + 1 : 0);
    const fitted = fitPlacement(vessel, kind, wanted, model || null);
    // Nobody can put it outside the glass, whatever the parcel says. Inside, it stays where it was.
    const inside = fromCore(vessel, wanted.x, wanted.z) <= vessel.innerRadius;
    return {
      ...fitted,
      ...(inside ? { x: wanted.x, z: wanted.z } : {}),
      id: ++id,
      kind,
      model: model || null,
      seed: seed(coder, item?.seed),
      age: limit(hours * HOUR, 0, OLDEST),
      // The parcel doesn't say it, so what was just put in looks a few days older to whoever gets it.
      put: null,
      trim,
      // A form from a newer version is left out, and the plant grows as it likes.
      cut: cut?.form ? { form: cut.form, size: limit(cut.size, 0.05, HIGHEST) } : null,
      snips,
      moss: limit(near("moss", item?.moss, 20), 0, 1),
      group: group > 0 ? group : null,
    };
  });
}

/** One stroke of a tool, which goes on much as it went before. */
function points(coder: Coder, place: string, each: number, stroke?: readonly number[]): number[] {
  const length = count(coder, `${place}points`, stroke && Math.floor(stroke.length / each)) * each;
  if (length > MOST_POINTS) throw new Error("a stroke is too long");
  const got: number[] = [];
  for (let i = 0; i < length; i++) {
    const guess = i < each ? 0 : i < 2 * each ? got[i - each]! : 2 * got[i - each]! - got[i - 2 * each]!;
    const value = guess + whole(coder, `${place}${i < each ? "first" : i % each}`, stroke ? Math.round(stroke[i]! * STROKE) - guess : 0);
    if (Math.abs(value) > 50 * STROKE) throw new Error("a stroke leaves the jar");
    got.push(value);
  }
  return got.map((value) => value / STROKE);
}

/** Small things on the ground. There can be more than a thousand, so they go in order, and what each looks like follows from its place. */
function strewn(coder: Coder, scatter?: readonly Piece[]): Piece[] {
  const placed = scatter?.map(({ what, x, z }) => ({ what, x: Math.round(x * STREWN), z: Math.round(z * STREWN), seed: 0 }));
  placed?.sort((a, b) => a.z - b.z || a.x - b.x);
  const kinds = listOf(coder, "strewn", 60, placed && [...new Set(placed.map(({ what }) => what))], (kind) => text(coder, 40, kind));
  let [x, z] = [0, 0];
  return listOf(coder, "piece", MOST_PIECES, placed, (piece): Piece => {
    const down = whole(coder, "down", piece ? piece.z - z : 0);
    if (down !== 0) x = 0;
    z += down;
    x += whole(coder, down === 0 ? "along" : "start", piece ? piece.x - x : 0);
    if (Math.abs(x) > HIGHEST * STREWN || Math.abs(z) > HIGHEST * STREWN) throw new Error("a piece lies outside");
    const what = kinds[count(coder, "kind", piece && kinds.indexOf(piece.what))];
    if (what === undefined) throw new Error("a piece is unknown");
    const own = deriveSeed(x + 10_000, z + 10_000);
    const random = createRandom(own);
    return { what, x: (x + random() - 0.5) / STREWN, z: (z + random() - 0.5) / STREWN, seed: own };
  });
}

const limit = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most);

/** Three bytes in front that fit no other content, so that a link that was cut off is noticed. */
function sumOf(bytes: readonly number[]): number[] {
  let sum = 5381;
  for (const byte of bytes) sum = (Math.imul(sum, 33) ^ byte) >>> 0;
  sum = (sum ^ (sum >>> 24) ^ bytes.length) >>> 0;
  return [sum & 255, (sum >>> 8) & 255, (sum >>> 16) & 255];
}
const withSum = (bytes: number[]): number[] => [...sumOf(bytes), ...bytes];
function withoutSum(bytes: number[]): number[] | undefined {
  const rest = bytes.slice(3);
  return bytes.length > 3 && sumOf(rest).every((byte, i) => byte === bytes[i]) ? rest : undefined;
}

/** Letters that no messenger changes in a link. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function toLetters(bytes: readonly number[]): string {
  let result = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const three = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const used = Math.min(bytes.length - i, 3) + 1;
    for (let k = 0; k < used; k++) result += LETTERS[(three >> (18 - 6 * k)) & 63];
  }
  return result;
}

function fromLetters(letters: string): number[] | undefined {
  const bytes: number[] = [];
  for (let i = 0; i < letters.length; i += 4) {
    const four = Array.from(letters.slice(i, i + 4), (letter) => LETTERS.indexOf(letter));
    if (four.includes(-1) || four.length === 1) return undefined;
    const three = four.reduce((sum, value, k) => sum | (value << (18 - 6 * k)), 0);
    for (let k = 0; k < four.length - 1; k++) bytes.push((three >> (16 - 8 * k)) & 255);
  }
  // Written any other way, something was changed on the way.
  return toLetters(bytes) === letters ? bytes : undefined;
}
