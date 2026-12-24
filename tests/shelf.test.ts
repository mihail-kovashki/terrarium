import { describe, expect, it } from "vitest";
import { isSameButOlder, keyOf } from "../src/app/shelf";
import { newJar } from "../src/landscape";
import { DAY_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";

describe("the pictures on the shelf", () => {
  const jar = () => {
    const state = newJar("forest", 7, 0);
    placeItem(state, nextItem(state, "fern", { x: 0.2, z: 0.1, scale: 1 }));
    return state;
  };

  it("are old after a day of growing, and wrong once something is changed by hand", () => {
    const before = keyOf(jar());
    const grown = jar();
    grown.items[0]!.age += 2 * DAY_MS;
    expect(keyOf(grown)).not.toBe(before);
    expect(isSameButOlder(keyOf(grown), before)).toBe(true);
    const planted = jar();
    placeItem(planted, nextItem(planted, "moss", { x: -0.2, z: 0.1, scale: 1 }));
    expect(isSameButOlder(keyOf(planted), before)).toBe(false);
    const moved = jar();
    moved.items[0]!.x += 0.01;
    expect(isSameButOlder(keyOf(moved), before)).toBe(false);
  });
});
