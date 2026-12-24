import { createWrapping } from "../render/wrapping";
import type { Hand } from "../sim/hands";
import { pack, unpack, type Gift } from "../sim/parcel";
import { serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import { whatChanged } from "../sim/whatChanged";
import { GIFT, type Accepted, type Arrival } from "./arrival";
import { carryOver, howItComes, isAsSent, letIn, sentHere } from "./comingBack";
import { nameOfJar, renameJar } from "./names";
import { isWhole } from "./release";
import { readBefore, SAVE_KEY, type Store } from "./storage";
import { layOnTable } from "./unwrapping";
import { growingIsKnown } from "./welcome";

/** Unwraps what a link carries, as far as the table. Nothing is kept yet. Says why when it can't be opened. */
export function openGift(letters: string, { kept }: { kept(): void }, getStore: () => Store = () => window.localStorage): Arrival | "cut" | "newer" | "older" {
  const now = Date.now();
  const result = unpack(letters, now);
  if (!result.ok) return result.why;
  const { gift } = result;
  const coming = comingTo(getStore, gift.state, now);
  if (coming.how === "older") return "older";
  // A gift is opened as it was wrapped. One that comes back went on growing meanwhile, like everything here.
  if (coming.how === "takes" || coming.how === "beside") gift.state.lastSeen = gift.sent;
  if (coming.how === "takes") carryOver(coming.mine, gift.state);
  // When both were changed, nobody knows any more which of them did what.
  const changes = coming.how === "takes" ? whatChanged(coming.mine, gift.state) : undefined;

  let text = serialize(gift.state);
  let accepted = false;
  /** This browser had no room for it. */
  let lost = false;
  let keeps: { state: JarState; text: string } | undefined;
  const store: Store = {
    getItem(key) {
      if (key !== SAVE_KEY) return getStore().getItem(key);
      if (!accepted) return text;
      // The page would take the jar that is there for another window's, and call its own saved.
      if (lost) throw new Error("there was no room for this jar");
      const there = getStore().getItem(key);
      // The page wrote this jar itself, only without what was added on the way in. It would take that for another window's.
      return there !== null && there === keeps?.text ? text : there;
    },
    setItem(key, value) {
      if (accepted) getStore().setItem(key, value);
      else if (key === SAVE_KEY) text = value;
    },
  };
  const arrival: Arrival = {
    gift,
    how: coming.how,
    by: coming.how === "takes" ? whoSince(coming.mine.hands, gift.state.hands) : "",
    ...(changes && { changes }),
    store,
    createWrapping,
    lay: (table) => layOnTable(arrival, table),
    get kept() {
      return keeps?.state;
    },
    accept(): Accepted {
      let how: Accepted;
      try {
        // Asked again now, because another window may have changed something since.
        const came = letIn(getStore(), text, Date.now(), coming.how === "takes");
        keeps = came.kept;
        how = came.how;
      } catch (error) {
        console.warn("This browser can't keep the jar.", error);
        // From here on, nothing of this page may be saved over what is there.
        accepted = lost = true;
        return "not kept";
      }
      // One's own link, or a jar that has gone on in another window: this one was only looked at.
      if (how === "own" || how === "again" || how === "older") return how;
      accepted = true;
      if (gift.name && !nameOfJar(gift.state.seed)) renameJar(gift.state.seed, gift.name);
      kept();
      // The note beside it says that the jar goes on growing here.
      growingIsKnown();
      if (how !== "new") return how;
      return readBefore(getStore()).length > 0 ? "new, with others" : "new";
    },
  };
  return arrival;
}

/** The name of the one person who had a jar since, nothing for one without a name, and "They" for several. */
function whoSince(before: readonly Hand[], after: readonly Hand[]): string {
  const since = after.slice(after.findIndex(({ mark }) => mark === before.at(-1)?.mark) + 1).map(({ name }) => name);
  return new Set(since).size === 1 ? since[0]! : "They";
}

function comingTo(getStore: () => Store, state: JarState, now: number): ReturnType<typeof howItComes> {
  try {
    return howItComes(getStore(), state, now);
  } catch {
    // Without storage, no jar can be here.
    return { how: "new" };
  }
}

/**
 * The hands of a jar that is about to be sent. As long as nothing was changed
 * since the last time, it is the same sending once more, perhaps with another
 * line, and not a new one.
 */
export function handsToSend(store: Store, state: JarState, by: Pick<Hand, "name" | "words">, mark: number): Hand[] {
  const last = state.hands.at(-1);
  const again = last !== undefined && sentHere(store).includes(last.mark) && isAsSent(store, state);
  return again ? [...state.hands.slice(0, -1), { mark: last.mark, ...by }] : [...state.hands, { mark, ...by }];
}

/**
 * A link that gives this jar to whoever opens it, or nothing when the jar is
 * too full for one. A jar from the `whole` game opens there, because it would
 * be a stranger in the other. Nothing else of the sender's address goes along.
 */
export function linkFor(gift: Gift, whole: boolean, page = pageFor(whole)): string | undefined {
  const letters = pack(gift);
  return letters && page + GIFT + letters;
}

const pageFor = (whole: boolean): string => window.location.origin + window.location.pathname + (whole && !isWhole("") ? "?game=whole" : "");
