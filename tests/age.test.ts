import { describe, expect, it } from "vitest";
import { ageOf } from "../src/app/age";
import { arrivalAge } from "../src/sim/arrival";
import { DAY_MS, grow, MATURE_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { createJar } from "../src/sim/state";

describe("what a jar says of its age", () => {
  const planted = (age: number) => {
    const jar = createJar(1, 0);
    placeItem(jar, Object.assign(nextItem(jar, "fern", { x: 0, z: 0 }), { age }));
    return jar;
  };

  it("was planted today, even with plants that came half grown", () => {
    const jar = planted(MATURE_MS * 0.75);
    expect(ageOf(jar)).toBe("planted today");
    grow(jar, DAY_MS);
    expect(ageOf(jar)).toBe("one day old");
    grow(jar, 4 * DAY_MS);
    expect(ageOf(jar)).toBe("5 days old");
  });

  it("counts from the first plant, not from the empty jar", () => {
    const jar = createJar(1, 0);
    grow(jar, 9 * DAY_MS);
    placeItem(jar, nextItem(jar, "fern", { x: 0, z: 0 }));
    expect(ageOf(jar)).toBe("planted today");
  });

  it("counts from the first plant when that came as a young one, too", () => {
    const jar = createJar(1, 0);
    grow(jar, 9 * DAY_MS);
    placeItem(jar, { ...nextItem(jar, "fern", { x: 0, z: 0 }), age: arrivalAge("fern") });
    expect(ageOf(jar)).toBe("planted today");
    grow(jar, 2 * DAY_MS);
    expect(ageOf(jar)).toBe("2 days old");
  });

  it("knows poured layers from an empty jar", () => {
    const jar = createJar(1, 0);
    expect(ageOf(jar)).toBe("still empty");
    const layers = [{ material: "sand", thickness: jar.soil.heights.map(() => 0.1) }];
    expect(ageOf({ ...jar, layers })).toBe("only ground so far");
  });
});

it("doesn't call a jar empty while its plants are on their way", () => {
  expect(ageOf({ age: 0, items: [], layers: [] })).toBe("still empty");
  expect(ageOf({ age: 0, items: [], layers: [] }, true)).toBe("being planted");
});
