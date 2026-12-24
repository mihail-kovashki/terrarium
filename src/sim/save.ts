import { FINDS, TRACES, type Find } from "./finds";
import { isItemKind, type Item } from "./items";
import { MOST_HANDS, MOST_LINE, MOST_NAME, plain, type Hand } from "./hands";
import { guessPages } from "./pages";
import { readPages, writePages, type Parts } from "./savePages";
import type { Layer } from "./layers";
import { LINE_PRECISION, type Line } from "./lines";
import { TRAIL_PRECISION, type Trail } from "./path";
import { FURROW_PRECISION, type Furrow } from "./rake";
import { PLACE_PRECISION, type Piece } from "./scatter";
import { createSoil, SOIL_PRECISION, type Soil } from "./soil";
import { CUT_FORMS } from "./shapes/cut";
import { MOST_SNIPS, type Snip } from "./shapes/snip";
import type { JarState, View } from "./state";
import { VESSELS } from "./vessels";

/**
 * The save format. Raise the version whenever the stored shape changes, and
 * add a step to `migrations` so that older saves still open.
 */
export const SAVE_VERSION = 25;

type Json = Record<string, unknown>;

/** `migrations[n]` turns a version n save into a version n + 1 save. */
const migrations: Record<number, (save: Json, now: number) => Json> = {
  1: (save) => ({
    ...save,
    soil: writeSoil(createSoil(number(save.seed, "seed"))),
  }),
  2: (save) => ({ ...save, items: [], nextId: 1 }),
  3: (save) => ({
    ...save,
    items: list(save.items, "items").map((item) => ({ ...object(item, "item"), age: 0 })),
  }),
  4: (save, now) => ({ ...save, lastSeen: now }),
  5: (save) => ({
    ...save,
    items: list(save.items, "items").map((item) => ({ ...object(item, "item"), trim: null })),
  }),
  6: (save) => ({
    ...save,
    items: list(save.items, "items").map((item) => ({ ...object(item, "item"), model: null })),
  }),
  7: (save) => ({ ...save, landscape: "forest" }),
  8: (save) => ({ ...save, view: { ...object(save.view, "view"), at: { x: 0, y: 1.15, z: 0 } } }),
  9: (save) => ({
    ...save,
    items: list(save.items, "items").map((item) => ({ ...object(item, "item"), group: null, tilt: null, lift: 0 })),
  }),
  10: (save) => ({ ...save, water: null }),
  11: (save) => ({ ...save, layers: [] }),
  12: (save) => ({ ...save, scatter: { kinds: [], pieces: [] } }),
  13: (save) => ({
    ...save,
    items: list(save.items, "items").map((item) => ({ ...object(item, "item"), cut: null })),
  }),
  14: (save) => ({ ...save, vessel: "jar" }),
  15: (save) => ({
    ...save,
    items: list(save.items, "items").map((item) => ({ ...object(item, "item"), moss: 0 })),
  }),
  16: (save) => ({ ...save, lines: [] }),
  // As old as its oldest plant, which is what it said of itself until then.
  17: (save) => ({ ...save, age: Math.max(0, ...list(save.items, "items").map((item) => number(object(item, "item").age, "item.age"))) }),
  18: (save) => ({ ...save, furrows: [] }),
  19: (save) => ({ ...save, finds: [], livedTo: 0 }),
  // Without pages, they are guessed once the rest has been read.
  20: (save) => ({ ...save, pages: null, words: "" }),
  21: (save) => ({ ...save, hands: [], aside: false }),
  22: (save) => onItems(save, { put: null }),
  23: (save) => ({ ...save, trails: [] }),
  24: (save) => onItems(save, { snips: [] }),
};

/** Gives something new to all items, also to those on the pages. There, a number stands for an item that hasn't changed. */
function onItems(save: Json, more: Json): Json {
  const each = (items: unknown): unknown => (Array.isArray(items) ? items.map((item) => (typeof item === "object" ? { ...item, ...more } : item)) : items);
  return { ...save, items: each(save.items), pages: Array.isArray(save.pages) ? save.pages.map((page) => ({ ...page, items: each(page?.items) })) : save.pages };
}

export type LoadResult =
  | { ok: true; state: JarState }
  /** It is `newer` when it is from a later version of the game, or has something in it that this one doesn't know. */
  | { ok: false; reason: string; newer: boolean };

/** Something that this version of the game has never heard of. */
class Unknown extends Error {}

export function serialize(state: JarState): string {
  const { seed, landscape, soil, layers, scatter, lines, furrows, trails, water, items, nextId, age, finds, livedTo, words, hands, aside, lastSeen, view } = state;
  return JSON.stringify({
    version: SAVE_VERSION,
    seed,
    landscape,
    vessel: soil.vessel.name,
    soil: writeSoil(soil),
    layers: PARTS.write.layers(layers),
    scatter: writeScatter(scatter),
    lines: PARTS.write.lines(lines),
    furrows: PARTS.write.furrows(furrows),
    trails: PARTS.write.trails(trails),
    water,
    items,
    nextId,
    age,
    finds,
    livedTo,
    pages: writePages(state, PARTS),
    words,
    hands,
    aside,
    lastSeen,
    view,
  });
}

export function deserialize(json: string, now: number): LoadResult {
  try {
    let save = object(JSON.parse(json), "save");
    let version = number(save.version, "version");
    if (version > SAVE_VERSION) {
      throw new Unknown(`version ${version} is newer than this game`);
    }
    while (version < SAVE_VERSION) {
      const migrate = migrations[version];
      if (!migrate) throw new Error(`version ${version} is unknown`);
      save = migrate(save, now);
      version += 1;
    }
    const soil = readSoil(save.soil, text(save.vessel, "vessel"));
    const state: JarState = {
      seed: number(save.seed, "seed"),
      landscape: text(save.landscape, "landscape"),
      soil,
      layers: list(save.layers, "layers").map((layer) => readLayer(layer, soil.heights.length)),
      scatter: readScatter(save.scatter),
      lines: list(save.lines, "lines").map(readLine),
      furrows: list(save.furrows, "furrows").map(readFurrow),
      trails: list(save.trails, "trails").map(readTrail),
      water: save.water === null ? null : number(save.water, "water"),
      items: list(save.items, "items").map(readItem),
      nextId: number(save.nextId, "nextId"),
      age: number(save.age, "age"),
      finds: list(save.finds, "finds").flatMap(readFind),
      livedTo: number(save.livedTo, "livedTo"),
      pages: [],
      words: text(save.words, "words"),
      hands: list(save.hands, "hands").map(readHand).slice(-MOST_HANDS),
      aside: save.aside === true,
      lastSeen: number(save.lastSeen, "lastSeen"),
      view: readView(save.view) ?? { ...soil.vessel.view },
    };
    state.pages = save.pages === null ? guessPages(state) : pagesOf(save.pages, state);
    return { ok: true, state };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : String(error),
      newer: error instanceof Unknown,
    };
  }
}

const PARTS: Parts = {
  write: {
    layers: (layers) => layers.map(({ material, thickness }) => ({ material, thickness: writeThickness(thickness) })),
    scatter: writeScatter,
    lines: (lines) => lines.map((line) => line.map((value) => Math.round(value * LINE_PRECISION))),
    furrows: (furrows) => furrows.map((furrow) => furrow.map((value) => Math.round(value * FURROW_PRECISION))),
    trails: (trails) => trails.map(({ at, places }) => ({ at, places: places.map((value) => Math.round(value * TRAIL_PRECISION)) })),
  },
  read: {
    layers: (value, points) => list(value, "layers").map((layer) => readLayer(layer, points)),
    scatter: readScatter,
    lines: (value) => list(value, "lines").map(readLine),
    furrows: (value) => list(value, "furrows").map(readFurrow),
    trails: (value) => list(value, "trails").map(readTrail),
    item: readItem,
  },
};

/** A jar without its past is better than no jar, so broken pages are left out. */
function pagesOf(value: unknown, state: JarState): JarState["pages"] {
  try {
    return readPages(value, state, PARTS);
  } catch {
    return [];
  }
}

/** Whole numbers, because they are shorter to store than decimals. */
function writeSoil(soil: Soil): number[] {
  return soil.heights.map((height) => Math.round(height * SOIL_PRECISION));
}

function readSoil(value: unknown, name: string): Soil {
  const vessel = VESSELS.get(name);
  if (!vessel) throw new Unknown(`vessel ${name} is unknown`);
  const heights = list(value, "soil");
  if (heights.length !== vessel.grid.columns * vessel.grid.rows) {
    throw new Error("soil has the wrong size");
  }
  return { vessel, heights: heights.map((height) => number(height, "soil height") / SOIL_PRECISION) };
}

/** Most of a layer is empty, so each run of nothing is stored as how long it is, below zero. */
function writeThickness(thickness: readonly number[]): number[] {
  const stored: number[] = [];
  for (const value of thickness) {
    const whole = Math.round(value * SOIL_PRECISION);
    if (whole !== 0) stored.push(whole);
    else if (stored.at(-1)! < 0) stored[stored.length - 1]! -= 1;
    else stored.push(-1);
  }
  return stored;
}

function readLayer(value: unknown, points: number): Layer {
  const layer = object(value, "layer");
  const thickness: number[] = [];
  for (const entry of list(layer.thickness, "layer.thickness")) {
    const stored = number(entry, "layer.thickness");
    if (stored >= 0) thickness.push(stored / SOIL_PRECISION);
    // A broken file must not ask for more than a jar can hold.
    else for (let i = 0; i > stored && thickness.length <= points; i--) thickness.push(0);
  }
  if (thickness.length !== points) throw new Error("layer has the wrong size");
  return { material: text(layer.material, "layer.material"), thickness };
}

function readLine(value: unknown): Line {
  const line = list(value, "line").map((entry) => number(entry, "line") / LINE_PRECISION);
  return line.slice(0, line.length - (line.length % 3));
}

function readFurrow(value: unknown): Furrow {
  const furrow = list(value, "furrow").map((entry) => number(entry, "furrow") / FURROW_PRECISION);
  return furrow.slice(0, furrow.length - (furrow.length % 2));
}

function readTrail(value: unknown): Trail {
  const trail = object(value, "trail");
  const places = list(trail.places, "trail.places").map((entry) => number(entry, "trail.places") / TRAIL_PRECISION);
  return { at: number(trail.at, "trail.at"), places: places.slice(0, places.length - (places.length % 2)) };
}

/** Four numbers for each piece: which kind it is, where it lies, and its seed. */
function writeScatter(scatter: readonly Piece[]): { kinds: string[]; pieces: number[] } {
  const kinds = [...new Set(scatter.map(({ what }) => what))];
  const whole = (place: number) => Math.round(place * PLACE_PRECISION);
  return { kinds, pieces: scatter.flatMap(({ what, x, z, seed }) => [kinds.indexOf(what), whole(x), whole(z), seed]) };
}

function readScatter(value: unknown): Piece[] {
  const scatter = object(value, "scatter");
  const kinds = list(scatter.kinds, "scatter.kinds").map((kind) => text(kind, "scatter.kinds"));
  const numbers = list(scatter.pieces, "scatter.pieces").map((entry) => number(entry, "scatter.pieces"));
  return Array.from({ length: Math.floor(numbers.length / 4) }, (_, i) => {
    const [kind, x, z, seed] = numbers.slice(i * 4, i * 4 + 4) as [number, number, number, number];
    return { what: text(kinds[kind], "scatter.kinds"), x: x / PLACE_PRECISION, z: z / PLACE_PRECISION, seed };
  });
}

function readItem(value: unknown): Item {
  const item = object(value, "item");
  const kind = text(item.kind, "item.kind");
  if (!isItemKind(kind)) throw new Unknown(`item kind ${kind} is unknown`);
  return {
    id: number(item.id, "item.id"),
    kind,
    seed: number(item.seed, "item.seed"),
    age: number(item.age, "item.age"),
    trim: item.trim === null ? null : number(item.trim, "item.trim"),
    put: item.put === null ? null : number(item.put, "item.put"),
    cut: readCut(item.cut),
    snips: list(item.snips, "item.snips").slice(-MOST_SNIPS).map(readSnip),
    moss: number(item.moss, "item.moss"),
    model: item.model === null ? null : text(item.model, "item.model"),
    group: item.group === null ? null : number(item.group, "item.group"),
    x: number(item.x, "item.x"),
    z: number(item.z, "item.z"),
    turn: number(item.turn, "item.turn"),
    scale: number(item.scale, "item.scale"),
    tilt: readTilt(item.tilt),
    lift: number(item.lift, "item.lift"),
  };
}

/** A file can come from anybody, so the words are made plain. */
function readHand(value: unknown): Hand {
  const hand = object(value, "hand");
  return { mark: number(hand.mark, "hand.mark"), name: plain(text(hand.name, "hand.name"), MOST_NAME), words: plain(text(hand.words, "hand.words"), MOST_LINE) };
}

/** One that this version doesn't know, from a newer one, is left out. It came by itself, so nothing of the player's is lost. */
function readFind(value: unknown): Find[] {
  const find = object(value, "find");
  const what = [...FINDS, ...TRACES].find((known) => known === find.what);
  if (!what || (find.plant !== null && !isItemKind(find.plant))) return [];
  return [{
    what,
    by: number(find.by, "find.by"),
    plant: find.plant,
    x: number(find.x, "find.x"),
    z: number(find.z, "find.z"),
    seed: number(find.seed, "find.seed"),
    born: number(find.born, "find.born"),
  }];
}

function readCut(value: unknown): Item["cut"] {
  if (value === null) return null;
  const cut = object(value, "item.cut");
  const form = CUT_FORMS.find((known) => known === cut.form);
  // A form from a newer version is left out, and the plant grows as it likes.
  return form ? { form, size: number(cut.size, "item.cut.size") } : null;
}

function readSnip(value: unknown): Snip {
  const snip = object(value, "item.snip");
  const [x, y, z] = list(snip.at, "item.snip.at").map((part) => number(part, "item.snip.at"));
  return { at: [number(x, "item.snip.at"), number(y, "item.snip.at"), number(z, "item.snip.at")], wide: number(snip.wide, "item.snip.wide"), age: number(snip.age, "item.snip.age") };
}

function readTilt(value: unknown): Item["tilt"] {
  if (value === null) return null;
  const tilt = list(value, "item.tilt");
  return [number(tilt[0], "item.tilt"), number(tilt[1], "item.tilt")];
}

/** Where the jar was looked at from. A jar can be opened without it, so a broken one is nothing to lose a jar for. */
function readView(value: unknown): View | undefined {
  try {
    const view = object(value, "view");
    const at = object(view.at, "view.at");
    return {
      azimuth: number(view.azimuth, "view.azimuth"),
      polar: number(view.polar, "view.polar"),
      distance: number(view.distance, "view.distance"),
      at: { x: number(at.x, "view.at.x"), y: number(at.y, "view.at.y"), z: number(at.z, "view.at.z") },
    };
  } catch {
    return undefined;
  }
}

function object(value: unknown, name: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${name} is not an object`);
  }
  return value as Json;
}

function list(value: unknown, name: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${name} is not a list`);
  return value;
}

function number(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${name} is not a number`);
  }
  return value;
}

function text(value: unknown, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} is not text`);
  return value;
}
