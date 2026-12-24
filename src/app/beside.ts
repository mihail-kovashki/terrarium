import { SEASONS, type SeasonName } from "../render/seasons";
import { keptPerJar } from "./kept";
import { rememberedSeason, rememberSeason } from "./seasonControl";

/** What this browser keeps beside a jar and not in it, under its name in a file. */
const LISTS = { views: keptPerJar("terrarium.views"), plan: keptPerJar("terrarium.plans") };
const names = keptPerJar("terrarium.names");
const LONGEST_NAME = 40;
const browser = () => window.localStorage;

/**
 * A save as it goes into a file, with the jar's name and all else that belongs
 * to it but is kept beside it. An earlier game that opens the file passes over that.
 */
export function pack(save: string, seed: number): string {
  const beside: Record<string, unknown> = { name: names.read(seed), season: rememberedSeason(browser, seed) };
  for (const [key, kept] of Object.entries(LISTS)) beside[key] = kept.read(seed);
  return JSON.stringify({ ...(JSON.parse(save) as object), beside });
}

/** Several jars in one file, each as it would be in a file of its own, and the trees after them. An earlier game passes over those. */
export function packAll(saves: readonly string[], trees: readonly string[] = []): string {
  const jars = packEach(saves, "seed");
  return JSON.stringify(trees.length > 0 ? { jars, trees: packEach(trees, "id") } : { jars });
}

/** `key` is what each of them is known by in this browser. */
function packEach(saves: readonly string[], key: "seed" | "id"): unknown[] {
  return saves.flatMap((save) => {
    try {
      return [JSON.parse(pack(save, knownBy(JSON.parse(save) as Known, key))) as unknown];
    } catch {
      // Nothing can be made of it here or anywhere else.
      return [];
    }
  });
}

type Known = { seed: number; id?: number };
/** The first trees had no `id` yet. */
const knownBy = (one: Known, key: "seed" | "id"): number => (key === "id" ? (one.id ?? one.seed) : one.seed);

/** The jars in a file that holds several, or nothing when it is another kind of file. */
export function jarsIn(file: string): string[] | undefined {
  try {
    const { jars } = JSON.parse(file) as { jars?: unknown };
    return Array.isArray(jars) ? jars.map((jar) => JSON.stringify(jar)) : undefined;
  } catch {
    return undefined;
  }
}

/** The trees in a file with all jars. */
export function treesIn(file: string): string[] {
  try {
    const { trees } = JSON.parse(file) as { trees?: unknown };
    return Array.isArray(trees) ? trees.map((tree) => JSON.stringify(tree)) : [];
  } catch {
    return [];
  }
}

/** Puts back what came along in a file, once its jar is open. Whatever this browser knows about the jar itself stays. */
export const unpackBeside = (file: string): void => putBack(file);

/** The same for a tree, which is known by another number than its seed. */
export const unpackBesideTree = (file: string, id: number): void => putBack(file, id);

function putBack(file: string, id?: number): void {
  try {
    const { seed: own, beside } = JSON.parse(file) as { seed: number; beside?: Record<string, unknown> };
    const seed = id ?? own;
    if (typeof beside !== "object" || beside === null) return;
    const { name, season } = beside;
    if (typeof name === "string" && name && !names.read(seed)) names.keep(seed, name.slice(0, LONGEST_NAME));
    if (SEASONS.includes(season as SeasonName) && rememberedSeason(browser, seed) === "summer") rememberSeason(browser, seed, season as SeasonName);
    // Whoever reads these leaves out what is broken in them.
    for (const [key, kept] of Object.entries(LISTS)) if (Array.isArray(beside[key]) && !kept.read(seed)) kept.keep(seed, beside[key]);
  } catch {
    // The jar is open all the same.
  }
}
