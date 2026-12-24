/**
 * One time that a jar was sent to somebody. A jar keeps them all, and so do the
 * copies that went out. That is how a jar is known again when it comes back.
 */
export interface Hand {
  /** A number by chance, different for every sending. */
  mark: number;
  /** Who sent it, as they typed it, or nothing. */
  name: string;
  /** Their line for whoever opens it, or nothing. */
  words: string;
}

export const MOST_NAME = 40;
export const MOST_LINE = 120;
/** The oldest are forgotten. They are only needed to know a jar again, and the latest say that best. */
export const MOST_HANDS = 40;

/**
 * Somebody else's words as plain text on one line. Signs that can't be seen are
 * taken out, because some of them turn the words around them. The two that
 * join and part letters and emoji stay.
 */
export function plain(text: string, most: number): string {
  const line = text.replace(/\s+/gu, " ").replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu, (sign) => (/[\u200c\u200d]/.test(sign) ? sign : ""));
  return Array.from(line.trim()).slice(0, most).join("").trim();
}

/** How a jar that arrives stands to one that is here. */
export type Kinship =
  /** They have nothing to do with each other. */
  | "strangers"
  /** Nothing was sent since. */
  | "same"
  /** The one here has been sent on since. */
  | "older"
  /** It was made out of the one here as that was last sent or received. */
  | "comes back"
  /** Both were sent on from the same jar. */
  | "apart";

export function kinship(here: readonly Hand[], arrives: readonly Hand[]): Kinship {
  const [mine, theirs] = [here.at(-1)?.mark, arrives.at(-1)?.mark];
  if (mine === undefined || theirs === undefined) return "strangers";
  if (mine === theirs) return "same";
  const has = (hands: readonly Hand[], mark: number) => hands.some((hand) => hand.mark === mark);
  if (has(here, theirs)) return "older";
  if (has(arrives, mine)) return "comes back";
  return here.some(({ mark }) => has(arrives, mark)) ? "apart" : "strangers";
}
