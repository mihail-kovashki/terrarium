import { keptPerJar } from "./kept";

const names = keptPerJar("terrarium.names");

/** The name the player gave the jar with this seed, or nothing. It is kept in this browser and not in the save. */
export const nameOfJar = (seed: number): string => (names.read(seed) as string | undefined) ?? "";

export const renameJar = (seed: number, name: string): void => names.keep(seed, name);
