import { describe, expect, it } from "vitest";
import { ItemsView } from "../src/render/items";
import { withFreshLeaves } from "../src/render/freshLeaves";
import { arrivalAge, FOLDED, freshAt, settledAt, SETTLES_S, turnedAt } from "../src/sim/arrival";
import { whatGrew } from "../src/sim/grown";
import { DAY_MS, grow, growthAt } from "../src/sim/growth";
import { nextItem, placeItem, type Item } from "../src/sim/items";
import { itemShape } from "../src/sim/shapes";
import { SPECIES } from "../src/sim/species";
import { createJar } from "../src/sim/state";

const tall = (positions: ArrayLike<number>) => {
  let top = 0;
  for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i]!);
  return top;
};

describe("a plant that is put in by hand", () => {
  it("comes big enough to know, with growing left to do", () => {
    for (const kind of SPECIES.keys()) {
      const growth = growthAt(arrivalAge(kind));
      expect(growth, kind).toBeGreaterThan(0.4);
      expect(growth, kind).toBeLessThan(0.8);
    }
    expect(arrivalAge("rock")).toBe(0);
  });

  it("brings a tree with a trunk, older than a fern", () => {
    for (const kind of ["maple", "acacia", "pine", "tree-fern"]) {
      const height = (age: number) => tall(itemShape(kind, 7, age).positions);
      expect(arrivalAge(kind)).toBeGreaterThan(arrivalAge("fern"));
      expect(height(arrivalAge(kind)) / height(14 * DAY_MS), kind).toBeGreaterThan(0.75);
    }
  });

  it("has something to show after two days, whatever it is", () => {
    for (const kind of SPECIES.keys()) {
      const jar = createJar(4, 0);
      placeItem(jar, { ...nextItem(jar, kind), age: arrivalAge(kind) });
      grow(jar, 2 * DAY_MS);
      const telling = whatGrew(jar.items, 2 * DAY_MS, 0);
      let next = telling.next();
      while (!next.done) next = telling.next();
      if (SPECIES.get(kind)!.group === "flowers") expect(next.value.change?.did, kind).toBe("flowered");
      expect(growthAt(jar.items[0]!.age) - growthAt(arrivalAge(kind)), kind).toBeGreaterThan(0.1);
    }
  });

  const seen = (view: ItemsView): number => {
    const mesh = view.group.children.at(-1) as unknown as { geometry: { getAttribute(name: string): { array: ArrayLike<number> } } };
    return tall(mesh.geometry.getAttribute("position").array);
  };
  const jarWith = (arriving: boolean) => {
    const jar = createJar(3, 0);
    const view = new ItemsView(jar);
    const item: Item = { ...nextItem(jar, "maple", { x: 0, z: 0, scale: 1 }), age: arrivalAge("maple") };
    if (arriving) view.arrive(item);
    return { jar, view, item };
  };
  const wait = (view: ItemsView, soil: Parameters<ItemsView["step"]>[0], seconds: number) => {
    for (let i = 0; i < seconds * 4; i++) view.step(soil, 0.25);
  };

  it("stays folded in the hand, and opens to its real age once it stands", () => {
    const { jar, view, item } = jarWith(true);
    view.attention = { held: item.id };
    view.sync(jar, item);
    wait(view, jar.soil, 60);
    const folded = seen(view);
    expect(folded).toBeCloseTo(tall(itemShape("maple", item.seed, item.age * FOLDED).positions), 1);
    placeItem(jar, item);
    view.attention = {};
    view.sync(jar);
    wait(view, jar.soil, 10);
    const soon = seen(view);
    expect(soon).toBeGreaterThan(folded * 1.03);
    wait(view, jar.soil, SETTLES_S);
    expect(seen(view)).toBeGreaterThan(soon);
    expect(seen(view)).toBeCloseTo(seen(settled(item)), 2);
    // Then the jar can rest.
    expect(view.step(jar.soil, 0.25)).toBe(false);
    expect(item.age).toBe(arrivalAge("maple"));
  });

  /** The same plant in a jar that is opened anew. */
  const settled = (item: Item): ItemsView => {
    const jar = createJar(3, 0);
    placeItem(jar, { ...item });
    const view = new ItemsView(jar);
    view.step(jar.soil, 0.25);
    return view;
  };

  it("is there at once for somebody who wants less movement", () => {
    const { jar, view, item } = jarWith(false);
    placeItem(jar, item);
    view.sync(jar);
    wait(view, jar.soil, 1);
    expect(seen(view)).toBeCloseTo(seen(settled(item)), 2);
  });

  it("opens quickest at first", () => {
    expect(settledAt(0)).toBe(0);
    expect(settledAt(20)).toBeGreaterThan(0.4);
    expect(settledAt(SETTLES_S)).toBe(1);
  });

  it("opens in few steps, one plant at a time, and glides between them", () => {
    const jar = createJar(3, 0);
    const view = new ItemsView(jar);
    const kinds = ["fern", "tulip", "moss", "maple", "vine", "fern", "lavender", "clover"];
    for (const [i, kind] of kinds.entries()) {
      const place = { x: Math.cos(i * 2.4) * 0.5, z: Math.sin(i * 2.4) * 0.5, scale: 1 };
      const item: Item = { ...nextItem(jar, kind, place), age: arrivalAge(kind) };
      view.arrive(item);
      placeItem(jar, item);
      view.sync(jar);
    }
    type Drawn = { geometry: { getAttribute(name: string): { array: ArrayLike<number> } }; scale: { y: number } };
    const plants = view.group.children as unknown as Drawn[];
    // Only shaping a plant anew writes its normals.
    const drawnAs = () => plants.map(({ geometry }) => Float32Array.from(geometry.getAttribute("normal").array).reduce((sum, n, i) => sum + n * ((i % 97) + 1), 0));
    const tops = () => plants.map(({ geometry, scale }) => tall(geometry.getAttribute("position").array) * scale.y);
    for (let i = 0; i < 90; i++) view.step(jar.soil, 1 / 30);
    let [shapes, heights, steps, furthest] = [drawnAs(), tops(), 0, 0];
    for (let i = 0; i < (SETTLES_S + 5) * 30; i++) {
      view.step(jar.soil, 1 / 30);
      const [now, high] = [drawnAs(), tops()];
      const changed = now.filter((one, k) => one !== shapes[k]).length;
      expect(changed).toBeLessThanOrEqual(1);
      steps += changed;
      furthest = Math.max(furthest, ...high.map((top, k) => Math.abs(top - heights[k]!)));
      [shapes, heights] = [now, high];
    }
    expect(steps / kinds.length).toBeLessThan(25);
    expect(furthest).toBeLessThan(0.012);
  });
});

describe("how fresh a new plant looks", () => {
  const plant = (kind: string, days: number) => ({ kind, put: arrivalAge(kind), age: arrivalAge(kind) + days * DAY_MS, lift: 0 });

  it("shows in what was just put in by hand, and fades", () => {
    expect(freshAt(plant("fern", 0))).toBe(1);
    expect(freshAt(plant("fern", 2))).toBe(0);
    expect(turnedAt(plant("fern", 0))).toBe(1);
    expect(turnedAt(plant("fern", 1))).toBe(0);
    expect(turnedAt(plant("water-lily", 0))).toBe(0);
  });

  it("lets moss still stand out for whoever comes back after two days", () => {
    expect(freshAt(plant("moss", 0))).toBeLessThan(0.7);
    expect(freshAt(plant("moss", 2))).toBeGreaterThan(0.4);
    expect(freshAt(plant("moss", 6))).toBe(0);
  });

  it("never shows in what came with the jar or was there before", () => {
    for (const kind of SPECIES.keys()) {
      for (const age of [0, 1, 3, 5, 14]) {
        expect(freshAt({ kind, age: age * DAY_MS, put: null })).toBe(0);
        expect(turnedAt({ kind, age: age * DAY_MS, put: null, lift: 0 })).toBe(0);
      }
    }
    expect(nextItem(createJar(1, 0), "fern").put).toBe(null);
  });

  it("lightens leaves and leaves everything else alone", () => {
    const fern = itemShape("fern", 7, arrivalAge("fern"));
    expect(withFreshLeaves(fern, 0)).toBe(fern);
    const before = Float32Array.from(fern.colors);
    const fresh = withFreshLeaves(fern, 1);
    expect(Float32Array.from(fern.colors)).toEqual(before);
    const light = (colors: ArrayLike<number>) => Array.from(colors).reduce((sum, one) => sum + one, 0);
    expect(light(fresh.colors)).toBeGreaterThan(light(fern.colors) * 1.2);
    expect(fresh.positions).toBe(fern.positions);
    const petal = { ...fern, colors: new Float32Array([0.8, 0.2, 0.3, 0.3, 0.2, 0.1]) };
    expect(Array.from(withFreshLeaves(petal, 1).colors)).toEqual(Array.from(petal.colors));
  });
});
