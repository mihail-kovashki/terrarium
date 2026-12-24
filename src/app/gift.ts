import { createWrapping } from "../render/wrapping";
import { MOST_WORDS } from "../sim/pages";
import { pack, unpack, type Gift } from "../sim/parcel";
import { serialize } from "../sim/save";
import { GIFT, type Arrival } from "./arrival";
import { nameOfJar, renameJar } from "./names";
import { isWhole } from "./release";
import { openJar, SAVE_KEY, type Store } from "./storage";
import { layOnTable } from "./unwrapping";
import { growingIsKnown } from "./welcome";

/** Unwraps what a link carries, as far as the table. Nothing is kept yet. Says why when it can't be opened. */
export function openGift(letters: string, { kept }: { kept(): void }, getStore: () => Store = () => window.localStorage): Arrival | "cut" | "newer" {
  const result = unpack(letters, Date.now());
  if (!result.ok) return result.why;
  const { gift } = result;
  // The line stays with the jar, on the page it is on when it gets there.
  gift.state.words = lineOf(gift).slice(0, MOST_WORDS);

  let text = serialize(gift.state);
  let accepted = false;
  const store: Store = {
    getItem: (key) => (!accepted && key === SAVE_KEY ? text : getStore().getItem(key)),
    setItem(key, value) {
      if (accepted) getStore().setItem(key, value);
      else if (key === SAVE_KEY) text = value;
    },
  };
  const arrival: Arrival = {
    gift,
    store,
    createWrapping,
    lay: (table) => layOnTable(arrival, table),
    accept() {
      const now = Date.now();
      const here = openJar(getStore, now, 0);
      // As with a jar from a file, the one that was here goes on the shelf.
      const swap = here.open(text, here.state, now);
      accepted = true;
      if (swap !== "opened") return "not kept";
      try {
        // Exactly what the page knows, or it would take this for the work of another window.
        getStore().setItem(SAVE_KEY, text);
      } catch {
        return "not kept";
      }
      if (gift.name && !nameOfJar(gift.state.seed)) renameJar(gift.state.seed, gift.name);
      kept();
      // The note beside it says that the jar goes on growing here.
      growingIsKnown();
      return here.hasBefore() ? "kept beside others" : "kept";
    },
  };
  return arrival;
}

/** The sender's line with their name. */
export const lineOf = ({ from, words }: Pick<Gift, "from" | "words">): string =>
  words ? (from ? `${words} — ${from}` : words) : from ? `From ${from}` : "";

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
