import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jarsIn, packAll, treesIn, unpackBesideTree } from "../src/app/beside";
import { sayTrees } from "../src/app/jarMenu";
import { nameOfJar, renameJar } from "../src/app/names";
import { allTrees, keptTree, putInTray, receiveTrees, saveTree, treeInTray, treeTexts } from "../src/app/trees";
import { firstBonsai } from "../src/sim/bonsai/first";
import { newBonsai, writeBonsai, type Bonsai } from "../src/sim/bonsai/keep";
import { DAY_MS } from "../src/sim/growth";
import { serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";

let items = new Map<string, string>();
/** Another browser, which takes at most so many letters in one place. */
const browser = (room = Infinity) => {
  items = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem(key: string, value: string) {
        if (value.length > room) throw new Error("full");
        items.set(key, value);
      },
      removeItem: (key: string) => void items.delete(key),
    },
  });
};
const tended = (seed: number, now = 0): Bonsai => {
  const bonsai = newBonsai(seed, now);
  return { ...bonsai, deeds: [{ do: "cut", at: bonsai.age, limb: "0", from: 0.8 }] };
};
const ids = (now = 0) => allTrees(now).map(({ id }) => id);

beforeEach(() => browser());
afterEach(() => void vi.unstubAllGlobals());

describe("the trees a player keeps", () => {
  it("make room for each other, and grow on the shelf", () => {
    for (const seed of [1, 2, 3]) expect(putInTray(tended(seed), 0)).toBe(true);
    expect(ids()).toEqual([3, 2, 1]);
    expect(putInTray(allTrees(DAY_MS).find(({ id }) => id === 1)!, DAY_MS)).toBe(true);
    expect(ids()).toEqual([1, 3, 2]);
    for (const { age, since } of allTrees(DAY_MS)) expect(age - since).toBe(DAY_MS);
  });

  it("come from the shelf as they were left, so that the player sees what grew", () => {
    putInTray(tended(1), 0);
    putInTray(tended(2), 0);
    const { age } = keptTree(1)!;
    expect(age).toBe(tended(1).age);
    putInTray(keptTree(1)!, 9 * DAY_MS);
    expect(treeInTray()).toMatchObject({ id: 1, age, lastSeen: 0 });
  });

  it("say whether they were kept", () => {
    browser(writeBonsai(tended(1)).length + 10);
    expect(saveTree(tended(1))).toBe(true);
    const { deeds, ...rest } = tended(1);
    expect(saveTree({ ...rest, deeds: [...deeds, ...deeds, ...deeds] })).toBe(false);
    expect(treeInTray()?.deeds).toHaveLength(1);
    expect(saveTree(tended(1))).toBe(true);
  });

  it("leave no trace when they were never touched and came today", () => {
    putInTray(newBonsai(1, 0), 0);
    putInTray(newBonsai(2, 0), DAY_MS / 2);
    expect(ids()).toEqual([2]);
    putInTray(newBonsai(3, 0), 3 * DAY_MS);
    expect(ids()).toEqual([3, 2]);
  });

  it("are never written over by another window", () => {
    putInTray(tended(1), 0);
    putInTray(tended(2), 0);
    // The first window still tends the tree that is on the shelf now.
    const { deeds, ...rest } = tended(1);
    saveTree({ ...rest, deeds: [...deeds, { do: "cut", at: rest.age, limb: "0", from: 0.6 }] });
    expect(treeInTray()!.id).toBe(2);
    expect(allTrees(0).map(({ id, deeds }) => [id, deeds.length])).toEqual([[2, 1], [1, 2]]);
  });

  it("are kept even when this version can't read them", () => {
    items.set("terrarium.bonsai", "from the future");
    putInTray(tended(1), 0);
    putInTray(tended(2), 0);
    expect(ids()).toEqual([2, 1]);
    expect(JSON.parse(items.get("terrarium.bonsai.shelf")!)).toContain("from the future");
  });

  it("stay as they are when there is no room", () => {
    browser(writeBonsai(tended(1)).length + 40);
    putInTray(tended(1), 0);
    putInTray(tended(2), 0);
    const before = new Map(items);
    expect(putInTray(tended(3), 0)).toBe(false);
    expect(items).toEqual(before);
  });

  it("were known by their seed before they had a number", () => {
    const { id: _, ...old } = JSON.parse(writeBonsai(tended(7))) as Record<string, unknown>;
    items.set("terrarium.bonsai", JSON.stringify(old));
    expect(ids()).toEqual([7]);
  });
});

describe("trees in a file with all jars", () => {
  it("come back once, with their names, and beside another first tree", () => {
    const first = firstBonsai(0, 50);
    putInTray({ ...first, deeds: [...first.deeds, { do: "cut", at: first.age, limb: "0", from: 0.6 }] }, 0);
    putInTray(tended(2), 0);
    renameJar(50, "Old friend");
    const file = packAll([serialize(createJar(1, 0))], treeTexts(0));
    expect(jarsIn(file)).toHaveLength(1);

    browser();
    putInTray(firstBonsai(0, 50), 0);
    const received = receiveTrees(treesIn(file), () => 99)!;
    received.came.forEach(({ text, id }) => unpackBesideTree(text, id));
    expect(ids()).toEqual([50, 2, 99]);
    expect(nameOfJar(99)).toBe("Old friend");
    expect(receiveTrees(treesIn(file), () => 100)).toEqual({ came: [], known: 2 });
    expect(sayTrees(2, 1)).toBe("2 trees came with them. 1 tree was here already.");
  });

  it("are not looked for in the file of an earlier game", () => {
    expect(treesIn(packAll([serialize(createJar(1, 0))]))).toEqual([]);
    expect(treesIn("not a file")).toEqual([]);
  });
});
