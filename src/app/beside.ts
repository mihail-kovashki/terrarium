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

/** Several jars in one file, each as it would be in a file of its own. */
export function packAll(saves: readonly string[]): string {
  const jars = saves.flatMap((save) => {
    try {
      return [JSON.parse(pack(save, (JSON.parse(save) as { seed: number }).seed)) as unknown];
    } catch {
      // Nothing can be made of it here or anywhere else.
      return [];
    }
  });
  return JSON.stringify({ jars });
}

/** The jars in a file that holds several, or nothing when it is another kind of file. */
export function jarsIn(file: string): string[] | undefined {
  try {
    const { jars } = JSON.parse(file) as { jars?: unknown };
    return Array.isArray(jars) ? jars.map((jar) => JSON.stringify(jar)) : undefined;
  } catch {
    return undefined;
  }
}

/** Puts back what came along in a file, once its jar is open. Whatever this browser knows about the jar itself stays. */
export function unpackBeside(file: string): void {
  try {
    const { seed, beside } = JSON.parse(file) as { seed: number; beside?: Record<string, unknown> };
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
