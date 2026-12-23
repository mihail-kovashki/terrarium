import { JAR } from "./jar";
import { TANK } from "./tank";
import type { Vessel } from "./vessel";

/** Everything a terrarium can be kept in. To add one, describe it in a file of its own and list it here. */
export const VESSELS: ReadonlyMap<string, Vessel> = new Map([JAR, TANK].map((vessel) => [vessel.name, vessel]));
