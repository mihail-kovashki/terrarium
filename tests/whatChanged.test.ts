import { describe, expect, it } from "vitest";
import { sayChanges } from "../src/app/changeWords";
import { LANDSCAPES, newJar } from "../src/landscape";
import { DAY_MS, grow } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { paint } from "../src/sim/layers";
import { pack, unpack } from "../src/sim/parcel";
import { createRandom } from "../src/sim/random";
import type { JarState } from "../src/sim/state";
import { whatChanged } from "../src/sim/whatChanged";
import { VESSELS } from "../src/sim/vessels";

const NOW = 1000 * DAY_MS;
const jar = (landscape = "forest", vessel = "jar", chance = 3): JarState => {
  const random = createRandom(chance);
  const state = newJar(landscape, chance, NOW, VESSELS.get(vessel), true);
  for (const kind of ["fern", "moss", "rock", "wood", "pine", "fern"]) {
    const models = { rock: ["rock-river-tall"], wood: ["wood-forest-short"] }[kind] ?? [];
    placeItem(state, nextItem(state, kind, { x: random() - 0.5, z: random() - 0.5, tilt: kind === "wood" ? [0.3, -0.2] : null }, models));
  }
  state.items[4]!.cut = { form: "dome", size: 0.61 };
  state.items[5]!.trim = 3.3 * DAY_MS;
  state.water = 0.31;
  return state;
};
/** As it arrives at somebody. */
const sent = (state: JarState): JarState => {
  const result = unpack(pack({ state, name: "", sent: NOW })!, NOW);
  if (!result.ok) throw new Error(result.why);
  return result.gift.state;
};
const says = (before: JarState, after: JarState, name = "Ana") => sayChanges(whatChanged(before, after), name);

describe("what somebody did to a jar", () => {
  it("is nothing when it only travelled and grew, in every landscape and vessel", () => {
    let chance = 1;
    for (const landscape of LANDSCAPES.keys()) {
      const vessels = [...VESSELS.keys()];
      const before = jar(landscape, vessels[chance % vessels.length], chance++);
      const after = sent(sent(before));
      grow(after, 30 * DAY_MS);
      expect(says(before, sent(after)), landscape).toBe("Ana left everything as it was.");
    }
  });

  it("is told in one sentence", () => {
    const before = jar();
    const after = sent(before);
    placeItem(after, nextItem(after, "fern", { x: 0.4, z: 0.4 }));
    expect(says(before, sent(after))).toBe("Ana added a fern.");
    placeItem(after, nextItem(after, "fern", { x: -0.4, z: 0.4 }));
    placeItem(after, nextItem(after, "ornament", { x: 0.1, z: 0.5 }, ["ornament-mouse-reading"]));
    expect(says(before, sent(after))).toBe("Ana added two ferns and a mouse.");
    after.items[2]!.x += 0.05;
    after.items = after.items.filter(({ kind }) => kind !== "wood");
    expect(says(before, sent(after), "")).toBe("Somebody added two ferns and a mouse, took out a piece of wood, and moved one thing.");
  });

  it("knows one copy from another by where they stand", () => {
    const before = jar();
    const fern = before.items[0]!;
    before.items.push({ ...fern, id: before.nextId++, x: fern.x + 0.3 });
    const after = sent(before);
    after.items.push({ ...after.items[0]!, id: after.nextId++, x: fern.x - 0.3 });
    const { added, moved, gone } = whatChanged(before, sent(after));
    expect([added.length, moved.length, gone.length]).toEqual([1, 0, 0]);
    expect(added[0]!.x).toBeCloseTo(fern.x - 0.3, 2);
  });

  it("finds a turned thing, another pose, shears, water, the ground and the landscape", () => {
    const change = (does: (state: JarState) => void) => {
      const before = jar();
      const after = sent(before);
      does(after);
      return says(before, sent(after));
    };
    expect(change((state) => void (state.items[0]!.turn += 0.3))).toBe("Ana moved one thing.");
    expect(change((state) => void (state.items[2]!.model = "rock-river-flat"))).toBe("Ana moved one thing.");
    expect(change((state) => void (state.items[1]!.trim = DAY_MS))).toBe("Ana cut something into shape.");
    expect(change((state) => void (state.water = 0.5))).toBe("Ana changed the water.");
    expect(change((state) => void (state.landscape = "raked-garden"))).toBe("Ana took it to another landscape.");
    expect(change((state) => void Object.assign(state, paint(state, "white-sand", { x: 0, z: 0, reach: 0.3, strength: 1, seconds: 1, level: 0 })))).toBe("Ana worked on the ground.");
    expect(change((state) => void (state.furrows = [...state.furrows, [0, 0, 0.1, 0.1, 0.2, 0.1]]))).toBe("Ana worked on the ground.");
  });

  it("doesn't turn into a list when it was a lot", () => {
    const before = jar();
    const after = sent(before);
    for (const kind of ["tulip", "agave", "clover", "rock", "monstera", "poppy", "poppy"]) placeItem(after, nextItem(after, kind, {}, kind === "rock" ? ["rock-river-tall"] : []));
    expect(says(before, sent(after))).toBe("Ana added some tulips, an agave and five more things.");
  });
});
