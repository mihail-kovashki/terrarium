import { isItemKind, type Item } from "./items";
import { createSoil, SOIL_PRECISION, type Soil } from "./soil";
import type { JarState, View } from "./state";
import { VESSELS } from "./vessels";

/**
 * The save format. Raise the version whenever the stored shape changes, and
 * add a step to `migrations` so that older saves still open.
 */
export const SAVE_VERSION = 12;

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
  11: (save) => ({ ...save, vessel: "jar" }),
};

export type LoadResult =
  | { ok: true; state: JarState }
  | { ok: false; reason: string };

export function serialize(state: JarState): string {
  const { seed, landscape, soil, water, items, nextId, lastSeen, view } = state;
  return JSON.stringify({
    version: SAVE_VERSION,
    seed,
    landscape,
    vessel: soil.vessel.name,
    soil: writeSoil(soil),
    water,
    items,
    nextId,
    lastSeen,
    view,
  });
}

export function deserialize(json: string, now: number): LoadResult {
  try {
    let save = object(JSON.parse(json), "save");
    let version = number(save.version, "version");
    if (version > SAVE_VERSION) {
      throw new Error(`version ${version} is newer than this game`);
    }
    while (version < SAVE_VERSION) {
      const migrate = migrations[version];
      if (!migrate) throw new Error(`version ${version} is unknown`);
      save = migrate(save, now);
      version += 1;
    }
    return {
      ok: true,
      state: {
        seed: number(save.seed, "seed"),
        landscape: text(save.landscape, "landscape"),
        soil: readSoil(save.soil, text(save.vessel, "vessel")),
        water: save.water === null ? null : number(save.water, "water"),
        items: list(save.items, "items").map(readItem),
        nextId: number(save.nextId, "nextId"),
        lastSeen: number(save.lastSeen, "lastSeen"),
        view: readView(save.view),
      },
    };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Whole numbers, because they are shorter to store than decimals. */
function writeSoil(soil: Soil): number[] {
  return soil.heights.map((height) => Math.round(height * SOIL_PRECISION));
}

function readSoil(value: unknown, name: string): Soil {
  const vessel = VESSELS.get(name);
  if (!vessel) throw new Error(`vessel ${name} is unknown`);
  const heights = list(value, "soil");
  if (heights.length !== vessel.grid.columns * vessel.grid.rows) {
    throw new Error("soil has the wrong size");
  }
  return { vessel, heights: heights.map((height) => number(height, "soil height") / SOIL_PRECISION) };
}

function readItem(value: unknown): Item {
  const item = object(value, "item");
  if (!isItemKind(item.kind)) {
    throw new Error(`item kind ${String(item.kind)} is unknown`);
  }
  return {
    id: number(item.id, "item.id"),
    kind: item.kind,
    seed: number(item.seed, "item.seed"),
    age: number(item.age, "item.age"),
    trim: item.trim === null ? null : number(item.trim, "item.trim"),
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

function readTilt(value: unknown): Item["tilt"] {
  if (value === null) return null;
  const tilt = list(value, "item.tilt");
  return [number(tilt[0], "item.tilt"), number(tilt[1], "item.tilt")];
}

function readView(value: unknown): View {
  const view = object(value, "view");
  const at = object(view.at, "view.at");
  return {
    azimuth: number(view.azimuth, "view.azimuth"),
    polar: number(view.polar, "view.polar"),
    distance: number(view.distance, "view.distance"),
    at: { x: number(at.x, "view.at.x"), y: number(at.y, "view.at.y"), z: number(at.z, "view.at.z") },
  };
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
