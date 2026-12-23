import { JAR } from "./jar";
import { ROUND_VESSELS } from "./roundVessels";
import { TANK } from "./tank";
import type { Vessel } from "./vessel";

/** Everything a terrarium can be kept in. To add one, describe it in a file of its own and list it here. */
export const VESSELS: ReadonlyMap<string, Vessel> = new Map([JAR, ...ROUND_VESSELS, TANK].map((vessel) => [vessel.name, vessel]));
