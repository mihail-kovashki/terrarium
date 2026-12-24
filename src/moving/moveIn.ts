import { markOf } from "../app/comingBack";
import { OLDER_KEY } from "../app/olderCopies";
import { ASIDE_PREFIX, BEFORE_KEY, isUntouched, SAVE_KEY, workIn, writeTo } from "../app/storage";
import { newAmong, SHELF_KEY, TRAY_KEY } from "../app/trees";
import { LAST_LOOK } from "../app/waiting";
import { readBonsai } from "../sim/bonsai/keep";
import { deserialize } from "../sim/save";
import { everything, type Arrived, type Kept } from "./words";

/** The marks of all jars and trees that ever came to this address, so that a second try brings none of them twice, even if it has changed here since. */
const CAME_KEY = "terrarium.movedIn";
/** These are copies, or only for show. Without room for them the move is still whole. */
const SPARE = [OLDER_KEY, LAST_LOOK, "terrarium.clipboard"];

/** What is kept at the new address once everything has moved in. It changes nothing by itself, and nothing that is there is given up. */
export function movedIn(here: Kept, coming: Kept, now: number, newId: () => number): { after: Kept; arrived: Arrived } {
  const after: Record<string, string> = { ...here };
  const arrived: Arrived = { jars: 0, trees: 0, known: 0 };
  const cameBefore = new Set(listIn(here[CAME_KEY]) ?? []);
  const marks = new Set(cameBefore);
  /** Whether this one is to be brought. Notes it down. */
  const isFirst = (text: string): boolean => {
    const mark = markOf(text);
    const first = !marks.has(mark);
    marks.add(mark);
    if (!first) arrived.known += 1;
    return first;
  };
  const putAside = (text: string, since = now): void => {
    while (after[ASIDE_PREFIX + since] !== undefined && after[ASIDE_PREFIX + since] !== text) since += 1;
    after[ASIDE_PREFIX + since] = text;
  };
  /** The jars on a shelf. If not even the list can be read, it is put aside as a whole. */
  const shelfIn = (text: string | undefined): string[] => {
    const shelf = listIn(text);
    if (!shelf) putAside(text!);
    return shelf ?? [];
  };

  // Jars. The one that was open is open here too, unless there is one that somebody has begun.
  const shelf = shelfIn(here[BEFORE_KEY]);
  const wasEmpty = shelf.length === 0;
  const open = here[SAVE_KEY];
  const isBare = (text: string): boolean => {
    const read = deserialize(text, now);
    return read.ok && isUntouched(read.state);
  };
  const free = open === undefined || isBare(open);
  const work = (text: string): string => {
    const read = deserialize(text, now);
    return read.ok ? workIn(read.state) : text;
  };
  const there = new Set([...shelf, ...(open === undefined || free ? [] : [open])].map(work));
  const bring = (text: string): boolean => {
    if (!isFirst(text)) return false;
    if (there.has(work(text))) {
      arrived.known += 1;
      return false;
    }
    there.add(work(text));
    arrived.jars += 1;
    return true;
  };
  const wasOpen = coming[SAVE_KEY];
  // The latest is last on a shelf.
  shelf.push(...shelfIn(coming[BEFORE_KEY]).filter(bring));
  let opens = false;
  if (wasOpen !== undefined && (free || !isBare(wasOpen)) && bring(wasOpen)) {
    if (free) {
      after[SAVE_KEY] = wasOpen;
      opens = true;
    } else shelf.push(wasOpen);
  }
  if (shelf.length > 0) after[BEFORE_KEY] = JSON.stringify(shelf);

  // Trees, in the same way.
  const tray = here[TRAY_KEY];
  const trees = listIn(here[SHELF_KEY]) ?? [];
  const isNew = trees.length === 0 && tray === undefined && wasEmpty && opens;
  const wasInTray = coming[TRAY_KEY];
  const comingTrees = [...(wasInTray === undefined ? [] : [wasInTray]), ...(listIn(coming[SHELF_KEY]) ?? [])].filter(isFirst);
  // Neither a jar nor a tree is left behind because this version can't read it.
  const unread = comingTrees.filter((text) => !readBonsai(text) && !trees.includes(text));
  const { added, came, known } = newAmong(comingTrees, tray === undefined ? trees : [tray, ...trees], newId);
  // Letter for letter as it was, unless it needed another number.
  came.forEach(({ text, id }, i) => {
    if (readBonsai(text)?.id === id) added[i] = text;
  });
  arrived.trees = came.length;
  arrived.known += known;
  if (tray === undefined && came[0] && came[0].text === wasInTray) after[TRAY_KEY] = added.shift()!;
  added.push(...unread);
  if (added.length > 0) after[SHELF_KEY] = JSON.stringify([...trees, ...added]);

  // Everything else. Where nobody has been before, it is as it was there. Otherwise what was chosen here stays.
  for (const [key, text] of Object.entries(coming)) {
    if ([SAVE_KEY, BEFORE_KEY, TRAY_KEY, SHELF_KEY].includes(key)) continue;
    const mine = here[key];
    if (key.startsWith(ASIDE_PREFIX)) {
      if (isFirst(text)) putAside(text, Number(key.slice(ASIDE_PREFIX.length)) || now);
    } else if (key === LAST_LOOK) {
      // A picture of the jar that is open.
      if (opens) after[key] = text;
    } else after[key] = mine === undefined ? text : both(mine, text, isNew);
  }
  for (const { text, id } of came) keepUnder(after, coming, readBonsai(text)?.id, id);
  after[CAME_KEY] = JSON.stringify([...marks]);
  return { after, arrived };
}

/** Writes all of it, or nothing and returns nothing. */
export function moveIn(store: Storage, coming: Kept, now: number, newId: () => number): Arrived | undefined {
  const here = everything(store);
  const { after, arrived } = movedIn(here, coming, now, newId);
  // The marks come last. Whatever cuts this short, a jar may be brought twice but is never thought to be here when it is not.
  const changed = Object.keys(after).filter((key) => after[key] !== here[key]).sort((a, b) => Number(a === CAME_KEY) - Number(b === CAME_KEY));
  try {
    for (const key of changed.filter((key) => !SPARE.includes(key))) {
      writeTo(store, key, after[key]!);
      if (store.getItem(key) !== after[key]) throw new Error(`${key} was not kept`);
    }
  } catch (error) {
    console.warn("There is no room for what is moving in, so nothing has.", error);
    for (const key of Object.keys(everything(store))) if (here[key] === undefined) store.removeItem(key);
    for (const [key, text] of Object.entries(here)) if (store.getItem(key) !== text) store.setItem(key, text);
    return undefined;
  }
  for (const key of changed.filter((key) => SPARE.includes(key))) {
    try {
      store.setItem(key, after[key]!);
    } catch {
      // It is still at the old address.
    }
  }
  return arrived;
}

/** A list of texts, an empty one if there is none, or nothing if it can't be read. */
function listIn(text: string | undefined): string[] | undefined {
  if (text === undefined) return [];
  const list = parsed(text);
  return Array.isArray(list) && list.every((one) => typeof one === "string") ? list : undefined;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Something kept for each jar or tree, known by its number. */
const isPerJar = (kept: unknown): kept is Record<string, unknown> => typeof kept === "object" && kept !== null && !Array.isArray(kept) && Object.keys(kept).every((key) => /^\d+$/.test(key));

/** One thing that is kept at both addresses. What is known about single jars comes together. Of the rest, one stays. */
function both(here: string, coming: string, comingWins: boolean): string {
  const [mine, theirs] = [parsed(here), parsed(coming)];
  if (isPerJar(mine) && isPerJar(theirs)) return JSON.stringify(comingWins ? { ...mine, ...theirs } : { ...theirs, ...mine });
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    // Some lists have pairs, of which the first is the jar.
    const name = (one: unknown) => JSON.stringify(Array.isArray(one) ? one[0] : one);
    const [first, second] = comingWins ? [theirs, mine] : [mine, theirs];
    const known = new Set(first.map(name));
    const others = second.filter((one) => !known.has(name(one)));
    return JSON.stringify(comingWins ? [...others, ...first] : [...first, ...others]);
  }
  return comingWins ? coming : here;
}

/** A tree that got another number, because there is one with its own, finds its name under the new one. */
function keepUnder(after: Record<string, string>, coming: Kept, was: number | undefined, id: number): void {
  if (was === undefined || was === id) return;
  for (const [key, text] of Object.entries(coming)) {
    const theirs = parsed(text);
    const now = parsed(after[key] ?? "");
    if (isPerJar(theirs) && theirs[was] !== undefined && isPerJar(now)) after[key] = JSON.stringify({ ...now, [id]: theirs[was] });
  }
}
