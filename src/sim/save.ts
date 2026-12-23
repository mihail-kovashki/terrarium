import { createSoil, SOIL, SOIL_PRECISION, type Soil } from "./soil";
import type { JarState, View } from "./state";

/**
 * The save format. Raise the version whenever the stored shape changes, and
 * add a step to `migrations` so that older saves still open.
 */
export const SAVE_VERSION = 2;

type Json = Record<string, unknown>;

/** `migrations[n]` turns a version n save into a version n + 1 save. */
const migrations: Record<number, (save: Json) => Json> = {
  1: (save) => ({
    ...save,
    soil: writeSoil(createSoil(number(save.seed, "seed"))),
  }),
};

export type LoadResult =
  | { ok: true; state: JarState }
  | { ok: false; reason: string };

export function serialize(state: JarState): string {
  const { seed, soil, view } = state;
  return JSON.stringify({
    version: SAVE_VERSION,
    seed,
    soil: writeSoil(soil),
    view,
  });
}

export function deserialize(text: string): LoadResult {
  try {
    let save = object(JSON.parse(text), "save");
    let version = number(save.version, "version");
    if (version > SAVE_VERSION) {
      throw new Error(`version ${version} is newer than this game`);
    }
    while (version < SAVE_VERSION) {
      const migrate = migrations[version];
      if (!migrate) throw new Error(`version ${version} is unknown`);
      save = migrate(save);
      version += 1;
    }
    return {
      ok: true,
      state: {
        seed: number(save.seed, "seed"),
        soil: readSoil(save.soil),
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
  return soil.map((height) => Math.round(height * SOIL_PRECISION));
}

function readSoil(value: unknown): Soil {
  if (!Array.isArray(value) || value.length !== SOIL.size ** 2) {
    throw new Error("soil has the wrong size");
  }
  return value.map((height) => number(height, "soil height") / SOIL_PRECISION);
}

function readView(value: unknown): View {
  const view = object(value, "view");
  return {
    azimuth: number(view.azimuth, "view.azimuth"),
    polar: number(view.polar, "view.polar"),
    distance: number(view.distance, "view.distance"),
  };
}

function object(value: unknown, name: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${name} is not an object`);
  }
  return value as Json;
}

function number(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${name} is not a number`);
  }
  return value;
}
