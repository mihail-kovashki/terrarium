import { kinship } from "../sim/hands";
import { deserialize, serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import { keep, readKeptJson } from "./kept";
import { BEFORE_KEY, isUntouched, readBefore, SAVE_KEY, writeTo, type Store } from "./storage";

/** The jar whose place was last taken by one that came back, as it was. */
export const KEPT_KEY = "terrarium.keptBack";
/** For each sending and each arrival, what the jar was like then. That says whether it was changed since. */
const THEN = "terrarium.asSent";
const MOST_THEN = 200;

/** The marks of what was sent from here. */
const SENT = "terrarium.sent";

/** What a jar that arrives will do here. */
export type Coming =
  /** It has never been here. */
  | { how: "new" }
  /** It is here just like that, because it was sent from here. */
  | { how: "own" }
  /** It arrived before, and was sent once more, perhaps with another line. */
  | { how: "again" }
  /** The one here has gone on since. */
  | { how: "older" }
  /** It comes back to one that nobody has changed meanwhile, and takes its place. `at` is where that is on the shelf. */
  | { how: "takes"; mine: JarState; at: number | undefined }
  /** Both were changed, so both stay. */
  | { how: "beside"; mine: JarState; at: number | undefined };

/** Everything the player made in a jar, in a few letters. What time does, and what only they can read, is left out. */
export function workMark(state: JarState): string {
  const items = state.items.map(({ id: _, ...item }) => ({ ...item, age: 0 }));
  const text = JSON.stringify(items) + serialize({ ...state, items: [], nextId: 0, pages: [], words: "", finds: [], hands: [], aside: false, age: 0, livedTo: 0, lastSeen: 0, view: state.soil.vessel.view });
  return markOf(text);
}

/** A few letters that stand for a text, to know it again. */
export function markOf(text: string): string {
  let [a, b] = [5381, 52711];
  for (let i = 0; i < text.length; i++) {
    a = (Math.imul(a, 33) ^ text.charCodeAt(i)) >>> 0;
    b = (Math.imul(b, 31) + text.charCodeAt(i)) >>> 0;
  }
  return a.toString(36) + b.toString(36);
}

const thens = (store: Store): [number, string][] => {
  const list = readKeptJson(THEN, () => store);
  return Array.isArray(list) ? list.filter((one): one is [number, string] => Array.isArray(one) && typeof one[0] === "number" && typeof one[1] === "string") : [];
};

/** Remembers what a jar is like at the moment it is sent or arrives. */
export function noteWork(store: Store, state: JarState): void {
  const mark = state.hands.at(-1)?.mark;
  if (mark === undefined) return;
  keep(THEN, JSON.stringify([...thens(store).filter(([known]) => known !== mark), [mark, workMark(state)]].slice(-MOST_THEN)), () => store);
}

/** Whether a jar is still as it was when it was last sent or arrived. When nothing is known about that, it counts as changed. */
export function isAsSent(store: Store, state: JarState): boolean {
  const mark = state.hands.at(-1)?.mark;
  return mark !== undefined && thens(store).some(([known, work]) => known === mark && work === workMark(state));
}

export function sentHere(store: Store): number[] {
  const list = readKeptJson(SENT, () => store);
  return Array.isArray(list) ? list.filter((one) => typeof one === "number") : [];
}

/** Remembers that this jar has just been sent from here, as it is now. */
export function noteSent(store: Store, state: JarState): void {
  const mark = state.hands.at(-1)?.mark;
  if (mark === undefined) return;
  keep(SENT, JSON.stringify([...sentHere(store).filter((one) => one !== mark), mark].slice(-MOST_THEN)), () => store);
  noteWork(store, state);
}

/** Compares a jar that arrives with every jar that is here, and changes nothing. */
export function howItComes(store: Store, arrives: JarState, now: number): Coming {
  const open = deserialize(store.getItem(SAVE_KEY) ?? "", now);
  const here = [
    ...(open.ok ? [{ state: open.state, at: undefined }] : []),
    ...readBefore(store).flatMap((text, at) => {
      const read = deserialize(text, now);
      return read.ok ? [{ state: read.state, at }] : [];
    }),
  ].map((one) => ({ ...one, kin: one.state.seed === arrives.seed ? kinship(one.state.hands, arrives.hands) : ("strangers" as const) }));

  if (here.some(({ kin }) => kin === "older")) return { how: "older" };
  if (here.some(({ kin }) => kin === "same")) return { how: sentHere(store).includes(arrives.hands.at(-1)!.mark) ? "own" : "again" };
  const family = here.filter(({ kin }) => kin !== "strangers");
  const untouched = family.find(({ kin, state }) => kin === "comes back" && !state.aside && isAsSent(store, state));
  if (untouched) return { how: "takes", mine: untouched.state, at: untouched.at };
  const [changed] = [...family].sort((a, b) => Number(a.state.aside) - Number(b.state.aside));
  return changed ? { how: "beside", mine: changed.state, at: changed.at } : { how: "new" };
}

/**
 * Lets a jar in, as `howItComes` says at this moment, and says what it did.
 * Nothing here is given up before it is safe somewhere else, so being cut short
 * may leave a jar in two places and never in none. When that can't be done, it
 * throws and everything is as it was.
 *
 * What only the owner has goes over to it here, and from the jar that is there
 * at this moment. Another window may have written something since the page was
 * loaded. So it gives back the jar as it is kept, with the text of that.
 * `carried` says that the page has done so once already.
 */
export function letIn(store: Store, text: string, now: number, carried = false): { how: Coming["how"]; kept?: { state: JarState; text: string } } {
  const arrives = deserialize(text, now);
  if (!arrives.ok) throw new Error(arrives.reason);
  const coming = howItComes(store, arrives.state, now);
  if (coming.how === "own" || coming.how === "again" || coming.how === "older") return { how: coming.how };
  if (coming.how === "takes") {
    if (carried) catchUpWords(coming.mine, arrives.state);
    else carryOver(coming.mine, arrives.state);
    text = serialize(arrives.state);
  }

  const [saved, listed, keptBack] = [store.getItem(SAVE_KEY), store.getItem(BEFORE_KEY), store.getItem(KEPT_KEY)];
  const before = readBefore(store);
  const present = deserialize(saved ?? "", now);
  const mine = coming.how === "new" ? undefined : coming;
  /** The jar that was open goes on the shelf, unless it is the one this is about. One that can't be read goes there as well. */
  const leaves = saved === null || (mine && mine.at === undefined) || (present.ok && isUntouched(present.state)) ? [] : [saved];
  try {
    if (coming.how === "takes") {
      writeTo(store, KEPT_KEY, serialize(coming.mine));
      writeTo(store, BEFORE_KEY, JSON.stringify([...before, ...leaves]));
      writeTo(store, SAVE_KEY, text);
      if (coming.at !== undefined) writeTo(store, BEFORE_KEY, JSON.stringify([...before.filter((_, at) => at !== coming.at), ...leaves]));
    } else {
      const aside = mine && serialize({ ...mine.mine, aside: true });
      const shelf = aside === undefined ? before : mine!.at === undefined ? [...before, aside] : before.map((one, at) => (at === mine!.at ? aside : one));
      writeTo(store, BEFORE_KEY, JSON.stringify([...shelf, ...leaves]));
      writeTo(store, SAVE_KEY, text);
    }
  } catch (error) {
    // Smaller than what was written, so there is room for it.
    if (saved !== null) store.setItem(SAVE_KEY, saved);
    store.setItem(BEFORE_KEY, listed ?? "[]");
    store.setItem(KEPT_KEY, keptBack ?? "");
    throw error;
  }
  noteWork(store, arrives.state);
  return { how: coming.how, kept: { state: arrives.state, text } };
}

/** The jar that last gave up its place, if it is still kept. */
export function keptBack(store: Store, now: number): JarState | undefined {
  const read = deserialize(store.getItem(KEPT_KEY) ?? "", now);
  return read.ok ? read.state : undefined;
}

/** Puts that jar on the shelf, beside the one that took its place. Returns whether that worked. */
export function keepMineToo(store: Store, now: number): boolean {
  try {
    const mine = keptBack(store, now);
    if (!mine) return false;
    writeTo(store, BEFORE_KEY, JSON.stringify([...readBefore(store), serialize({ ...mine, aside: true })]));
    store.setItem(KEPT_KEY, "");
    return true;
  } catch (error) {
    console.warn("Your jar could not be put on the shelf, so it stays where it is.", error);
    return false;
  }
}

/** What only the owner of a jar has of it goes on in the one that came back: its past, their own words, and what came by itself. */
export function carryOver(mine: JarState, arrives: JarState): void {
  const now = new Map(arrives.items.map((item) => [`${item.kind} ${item.seed}`, item.id]));
  const then = new Map(mine.items.map((item) => [item.id, now.get(`${item.kind} ${item.seed}`)]));
  arrives.pages = mine.pages;
  arrives.words = mine.words;
  // A full link leaves older lines behind, but nobody has to forget what they have read.
  const lines = new Map(mine.hands.map(({ mark, words }) => [mark, words]));
  arrives.hands = arrives.hands.map((hand) => (hand.words ? hand : { ...hand, words: lines.get(hand.mark) ?? "" }));
  arrives.livedTo = Math.min(mine.livedTo, Math.max(arrives.age, 0));
  arrives.finds = mine.finds.flatMap((find) => {
    const by = then.get(find.by);
    return by === undefined ? [] : [{ ...find, by }];
  });
}

/**
 * The same a little later, for what was written in the meantime. The jar may
 * have reached another page since, which took its words along and stays.
 */
function catchUpWords(mine: JarState, arrives: JarState): void {
  const days = new Set(mine.pages.map(({ day }) => day));
  const reached = arrives.pages.filter(({ day }) => !days.has(day));
  if (reached.length === 0) arrives.words = mine.words;
  else if (mine.words !== "") {
    // The words were for the first page that came after them.
    reached[0] = { ...reached[0]!, words: mine.words };
  }
  arrives.pages = [...mine.pages, ...reached];
}
