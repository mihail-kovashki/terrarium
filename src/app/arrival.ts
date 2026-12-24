import type { Wrapping } from "../render/wrapping";
import type { Vessel } from "../sim/vessel";
import type { Gift } from "../sim/parcel";
import { keep, readKeptJson } from "./kept";
import type { Extra } from "./extras/extra";
import type { Store } from "./storage";
import type { Table } from "./unwrapping";

/** What a link with a jar in it has after the address. Browsers don't send this part to anybody. */
export const GIFT = "#jar=";
/** Which gifts were opened in this browser, latest last. */
const OPENED = "terrarium.opened";
const MOST_OPENED = 200;

/** A jar that came with the link and is still wrapped. */
export interface Arrival {
  gift: Gift;
  /** Stands in for the browser's storage, so that nothing is kept or replaced while the jar is wrapped. */
  store: Store;
  createWrapping(vessel: Vessel, seed: number): Wrapping;
  /** Lays it on the table, wrapped. */
  lay(table: Table): Extra;
  /** Puts the jar in this browser and the one that was there on the shelf. Returns whether it is kept. */
  accept(): "kept" | "kept beside others" | "not kept";
}

let arrival: Arrival | undefined;
let trouble: string | undefined;

/** The gift on the table, if the page was opened with one. */
export const arrived = (): Arrival | undefined => arrival;

/** What went wrong with a gift, to be said once. */
export function arrivalTrouble(): string | undefined {
  const line = trouble;
  trouble = undefined;
  return line;
}

const TROUBLES = {
  cut: "Somebody sent you a jar, but the link was cut off on its way. Ask them for the jar as a file.",
  newer: "Somebody sent you a jar from a newer version of the game. Load the page again, and it may open.",
} as const;

/**
 * Looks at the address for a jar. A gift that was opened here before is not
 * wrapped again: whoever comes back with the same link finds their own jar.
 */
export async function receive(): Promise<Arrival | undefined> {
  const { hash } = window.location;
  // Pasted into a page that is already open.
  window.addEventListener("hashchange", () => void (window.location.hash.startsWith(GIFT) && window.location.reload()));
  if (!hash.startsWith(GIFT)) return undefined;
  const letters = hash.slice(GIFT.length);
  const mark = markOf(letters);
  if (opened().includes(mark)) {
    forgetAddress();
    return undefined;
  }
  const { openGift } = await import("./gift");
  const result = openGift(letters, {
    kept: () => {
      keep(OPENED, JSON.stringify([...opened(), mark].slice(-MOST_OPENED)));
      forgetAddress();
    },
  });
  if (typeof result === "string") {
    trouble = TROUBLES[result];
    // One from a newer version stays in the address, and may open once the page has been loaded anew.
    if (result === "cut") forgetAddress();
  } else arrival = result;
  return arrival;
}

function opened(): string[] {
  const list = readKeptJson(OPENED);
  return Array.isArray(list) ? list.filter((one) => typeof one === "string") : [];
}

/** The jar is out of the address, so that loading the page again shows it as it has grown. */
const forgetAddress = () => window.history.replaceState(null, "", window.location.pathname + window.location.search);

/** Short, and the same for the same link. */
function markOf(letters: string): string {
  let [a, b] = [5381, 52711];
  for (let i = 0; i < letters.length; i++) {
    a = (Math.imul(a, 33) ^ letters.charCodeAt(i)) >>> 0;
    b = (Math.imul(b, 31) + letters.charCodeAt(i)) >>> 0;
  }
  return a.toString(36) + b.toString(36);
}
