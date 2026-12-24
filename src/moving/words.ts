/** What two pages at two addresses say to each other while the jars move. `docs/HOSTING.md` has the steps for the day. */

/** Everything the browser keeps for the game at one address, letter for letter. */
export type Kept = Readonly<Record<string, string>>;

/** What came of it at the new address. */
export interface Arrived {
  jars: number;
  trees: number;
  /** How many of them were there already. */
  known: number;
}

/**
 * The new page says "ready" as soon as it listens, and once more after a reload. Only then does the old one send
 * everything, and only "arrived" lets it say goodbye.
 */
export type Word =
  | { terrarium: "ready" }
  | { terrarium: "jars"; kept: Kept; gift: string }
  | ({ terrarium: "arrived" } & Arrived)
  | { terrarium: "no room" };

const PREFIX = "terrarium.";
/** The old address remembers that everything arrived. That stays there. */
export const MOVED_KEY = "terrarium.moved";

export const isWord = (data: unknown): data is Word => typeof (data as Word | null)?.terrarium === "string";

/** All that is kept in this browser, whatever version of the game wrote it. */
export function everything(store: Pick<Storage, "getItem" | "key" | "length">): Kept {
  const names = Array.from({ length: store.length }, (_, i) => store.key(i) ?? "").filter((name) => name.startsWith(PREFIX) && name !== MOVED_KEY);
  return Object.fromEntries(names.map((name) => [name, store.getItem(name) ?? ""]));
}

/** "3 jars and 1 tree" */
export function count({ jars, trees }: Pick<Arrived, "jars" | "trees">): string {
  const some = (many: number, what: string) => (many > 0 ? [`${many} ${what}${many === 1 ? "" : "s"}`] : []);
  return [...some(jars, "jar"), ...some(trees, "tree")].join(" and ");
}
