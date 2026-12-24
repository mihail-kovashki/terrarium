import { hasOwn, readBonsai, writeBonsai, type Bonsai } from "../sim/bonsai/keep";
import { DAY_MS } from "../sim/growth";
import { keep, readKept, readKeptJson } from "./kept";

/** The tree that was tended last. */
export const TRAY_KEY = "terrarium.bonsai";
/** All others, each as its own save. */
export const SHELF_KEY = "terrarium.bonsai.shelf";

/** Also what this version can't read, so that it is never lost. */
const readShelf = (): string[] => {
  const kept = readKeptJson(SHELF_KEY);
  return Array.isArray(kept) ? kept.filter((one) => typeof one === "string") : [];
};
/** Returns whether the browser really kept it. */
const write = (key: string, text: string): boolean => {
  keep(key, text);
  return readKept(key) === text;
};
const writeShelf = (trees: readonly string[]): boolean => write(SHELF_KEY, JSON.stringify(trees));
const isTree = (id: number) => (text: string) => readBonsai(text)?.id === id;
/** A tree goes on growing on the shelf. A clock that was set back adds nothing. */
export const grownTo = (bonsai: Bonsai, now: number): Bonsai => ({ ...bonsai, age: bonsai.age + Math.max(now - bonsai.lastSeen, 0), lastSeen: now });
/** One that nobody touched and that just came is not worth keeping, as with a jar. */
const worth = (text: string, now: number): boolean => {
  const bonsai = readBonsai(text);
  if (!bonsai) return true;
  const { age, since } = grownTo(bonsai, now);
  return hasOwn(bonsai) || age - since > DAY_MS;
};

export function treeInTray(): Bonsai | undefined {
  return readBonsai(readKept(TRAY_KEY) ?? "");
}

/** One of them as it was when it was last tended, so that the player can see what grew since. */
export const keptTree = (id: number): Bonsai | undefined => readBonsai(texts().find(isTree(id)) ?? "");

const texts = (): string[] => [readKept(TRAY_KEY) ?? [], readShelf()].flat();

/** All of the player's trees as they are now, the one that was tended last first. */
export const allTrees = (now: number): Bonsai[] => texts().flatMap((text) => readBonsai(text) ?? []).map((bonsai) => grownTo(bonsai, now));

/** Those worth keeping, as they are written, for a file. */
export const treeTexts = (now: number): string[] => texts().filter((text) => readBonsai(text) !== undefined && worth(text, now));

/**
 * Puts a tree in the tray, and the one that was there on the shelf. Returns false when the browser has no room, and
 * then nothing has changed.
 */
export function putInTray(bonsai: Bonsai, now: number): boolean {
  const there = readKept(TRAY_KEY);
  const others = readShelf();
  const left = others.filter((text) => !isTree(bonsai.id)(text));
  const leaves = there !== null && !isTree(bonsai.id)(there) && worth(there, now);
  // The shelf is written first, so that a tree can be there twice for a moment but never be gone.
  if (leaves && !writeShelf([there, ...others])) return false;
  if (!write(TRAY_KEY, writeBonsai(bonsai))) {
    writeShelf(others);
    return false;
  }
  if (left.length < others.length) writeShelf(leaves ? [there, ...left] : left);
  return true;
}

/** Keeps a tree where it is, and says whether the browser really did. In another window, another one may have been put in the tray meanwhile. */
export function saveTree(bonsai: Bonsai): boolean {
  const there = readKept(TRAY_KEY);
  const text = writeBonsai(bonsai);
  if (there === null || isTree(bonsai.id)(there)) return write(TRAY_KEY, text);
  const others = readShelf();
  const at = others.findIndex(isTree(bonsai.id));
  if (at >= 0) others[at] = text;
  else if (worth(text, bonsai.lastSeen)) others.unshift(text);
  else return true;
  return writeShelf(others);
}

/**
 * Puts trees from a file on the shelf, beside whatever is there. Of a tree that was tended here and there in other
 * ways, both are kept. Nothing comes back when there is no room, and then nothing has changed.
 */
export function receiveTrees(coming: readonly string[], newId: () => number): { came: { text: string; id: number }[]; known: number } | undefined {
  const { added, came, known } = newAmong(coming, texts(), newId);
  if (came.length > 0 && !writeShelf([...readShelf(), ...added])) return undefined;
  return { came, known };
}

/** Which of these trees are not among those that are here, as they are to be written and as they came. */
export function newAmong(coming: readonly string[], there: readonly string[], newId: () => number): { added: string[]; came: { text: string; id: number }[]; known: number } {
  const here = there.flatMap((text) => readBonsai(text) ?? []);
  const same = (one: Bonsai, other: Bonsai) => one.seed === other.seed && one.kind === other.kind && JSON.stringify(one.deeds) === JSON.stringify(other.deeds);
  const added: string[] = [];
  const came: { text: string; id: number }[] = [];
  let known = 0;
  for (const text of coming) {
    const bonsai = readBonsai(text);
    if (!bonsai) continue;
    if (here.some((one) => same(one, bonsai))) {
      known += 1;
      continue;
    }
    const id = here.some((one) => one.id === bonsai.id) ? newId() : bonsai.id;
    here.push({ ...bonsai, id });
    added.push(writeBonsai({ ...bonsai, id }));
    came.push({ text, id });
  }
  return { added, came, known };
}
