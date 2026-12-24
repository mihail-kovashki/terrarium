import { packAll } from "../app/beside";
import { download } from "../app/download";
import { readKept, readKeptJson } from "../app/kept";
import { treeTexts } from "../app/trees";

/** Saves every jar and tree in one file, like the one from the Jar menu, which opens it at the new address. */
export function saveAll(): void {
  const shelf = readKeptJson("terrarium.before");
  // The open one first and then the shelf, latest first, as the Jar menu writes them.
  const jars = [readKept("terrarium.save") ?? [], Array.isArray(shelf) ? shelf.reverse() : []].flat() as string[];
  download("terrarium-all-jars.json", new Blob([packAll(jars, treeTexts(Date.now()))], { type: "application/json" }));
}
