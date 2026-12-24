import { describe, expect, it } from "vitest";
import { LANDSCAPES, newJar } from "../src/landscape";
import { count, createReader, createWriter, seed, text, whole } from "../src/sim/coder";
import { DAY_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { MOST_LETTERS, pack, unpack, type Gift } from "../src/sim/parcel";
import { createRandom } from "../src/sim/random";
import { deserialize, serialize } from "../src/sim/save";
import { VESSELS } from "../src/sim/vessels";

const NOW = 1000 * DAY_MS;

/** A jar with a bit of everything, as somebody might send it. */
function giftFrom(landscape = "raked-garden", vesselName = "jar", chance = 1, things = 12): Gift {
  const random = createRandom(chance);
  const vessel = VESSELS.get(vesselName)!;
  const state = newJar(landscape, Math.floor(random() * 2 ** 32), 0, vessel, true);
  const kinds = ["fern", "moss", "rock", "wood", "pine", "clover"];
  for (let i = 0; i < things; i++) {
    const item = nextItem(state, kinds[i % kinds.length]!, { x: random() - 0.5, z: random() - 0.5 });
    placeItem(state, { ...item, age: random() * 90 * DAY_MS, moss: item.kind === "rock" ? 0.5 : 0, group: i < 3 ? 77 : null, cut: item.kind === "pine" ? { form: "dome", size: 0.6 } : null, trim: item.kind === "clover" ? 5 * DAY_MS : null, tilt: item.kind === "wood" ? [0.4, -0.2] : null });
  }
  const { columns, rows } = vessel.grid;
  state.layers = [...state.layers, { material: "sand-red", thickness: Array.from({ length: columns * rows }, (_, i) => Math.max(0, 0.1 * Math.sin(i % columns / 9) * Math.sin(Math.floor(i / columns) / 9))) }];
  state.lines = [...state.lines, [0.1, 0.3, 0.32, 0.11, 0.25, 0.32, 0.11, 0.2, 0.31]];
  state.furrows = [...state.furrows, Array.from({ length: 40 }, (_, i) => (i % 2 ? 0.02 * i : 0.3))];
  state.scatter = Array.from({ length: 30 }, () => ({ what: random() < 0.5 ? "pebbles" : "leaves", x: random() - 0.5, z: random() - 0.5, seed: Math.floor(random() * 2 ** 32) }));
  state.age = 90 * DAY_MS;
  state.water = 0.42;
  state.words = "only for me";
  state.hands = [{ mark: 11, name: "Ana", words: "Hello" }, { mark: 4_000_000_000, name: "MiKo 🌱", words: "For your windowsill." }];
  return { state, name: "Под старата стена", sent: 999 * DAY_MS };
}
const received = (letters: string | undefined) => {
  const result = unpack(letters!, NOW);
  if (!result.ok) throw new Error(result.why);
  return result.gift;
};

describe("the coder", () => {
  it("gives back every number and every word", () => {
    const numbers = [0, 1, -1, 5, -300, 70_000, 0, 0, 0, 2 ** 31, -(2 ** 35)];
    const words = ["", "a", "Мъх и камък", "石と苔 🪴", "x".repeat(40)];
    const writer = createWriter();
    for (const value of numbers) whole(writer, "n", value);
    for (const value of words) text(writer, 40, value);
    seed(writer, 0xfedcba98);
    count(writer, "end", 7);
    const reader = createReader(writer.done());
    expect(numbers.map(() => whole(reader, "n"))).toEqual(numbers);
    expect(words.map(() => text(reader, 40))).toEqual(words);
    expect(seed(reader)).toBe(0xfedcba98);
    expect(count(reader, "end")).toBe(7);
  });
});

describe("a jar in a link", () => {
  it("arrives as it was sent, as far as anybody can see", () => {
    const gift = giftFrom();
    const { state, name, sent } = received(pack(gift));
    expect([name, sent, state.hands]).toEqual([gift.name, gift.sent, gift.state.hands]);
    expect([state.seed, state.landscape, state.soil.vessel.name]).toEqual([gift.state.seed, gift.state.landscape, "jar"]);
    expect(state.water).toBeCloseTo(0.42, 3);
    expect(state.items).toHaveLength(12);
    state.items.forEach((item, i) => {
      const sent = gift.state.items[i]!;
      expect([item.kind, item.model, item.seed, item.cut, item.trim, item.moss]).toEqual([sent.kind, sent.model, sent.seed, sent.cut, sent.trim, sent.moss]);
      expect(Math.hypot(item.x - sent.x, item.z - sent.z)).toBeLessThan(0.002);
      expect(Math.abs(item.scale - sent.scale)).toBeLessThan(0.01);
      expect(Math.abs(item.age - sent.age)).toBeLessThanOrEqual(DAY_MS / 48);
    });
    expect(state.items.slice(0, 4).map(({ group }) => group !== null)).toEqual([true, true, true, false]);
    // In the middle of the jar, where everybody looks.
    const middle = (24 * 49 + 24) as number;
    expect(state.soil.heights[middle]).toBeCloseTo(gift.state.soil.heights[middle]!, 2);
    expect(state.layers.map(({ material }) => material)).toEqual(gift.state.layers.map(({ material }) => material));
    expect([state.lines.length, state.furrows.length, state.scatter.length]).toEqual([gift.state.lines.length, gift.state.furrows.length, 30]);
  });

  it("goes on growing from the moment it is opened, and brings nothing private", () => {
    const { state } = received(pack(giftFrom()));
    expect(state.lastSeen).toBe(NOW);
    expect(state.age).toBe(90 * DAY_MS);
    expect([state.words, state.pages, state.finds]).toEqual(["", [], []]);
    const saved = deserialize(serialize(state), NOW);
    expect(saved.ok).toBe(true);
  });

  it("works for every landscape and every vessel, and always fits", () => {
    let chance = 1;
    for (const landscape of LANDSCAPES.keys()) {
      const vessels = [...VESSELS.keys()];
      const letters = pack(giftFrom(landscape, vessels[chance % vessels.length], chance++));
      expect(letters!.length).toBeLessThanOrEqual(MOST_LETTERS);
      expect(letters).toMatch(/^[\w-]+$/);
      expect(received(letters).state.landscape).toBe(landscape);
    }
  });

  it("says so when the jar is too full", () => {
    const gift = giftFrom();
    const random = createRandom(3);
    const rough = () => ({ material: "sand-red", thickness: gift.state.soil.heights.map(() => random()) });
    gift.state.layers = [rough(), rough(), rough()];
    expect(pack(gift)).toBeUndefined();
  });
});

describe("a link from anywhere", () => {
  const letters = pack(giftFrom())!;

  it("is known to be cut when any of it is missing or changed", () => {
    for (let length = 0; length < letters.length; length += 7) expect(unpack(letters.slice(0, length), NOW)).toEqual({ ok: false, why: "cut" });
    for (let at = 1; at < letters.length; at += 5) {
      const other = letters[at] === "A" ? "B" : "A";
      expect(unpack(letters.slice(0, at) + other + letters.slice(at + 1), NOW).ok).toBe(false);
    }
    for (const nonsense of ["", "a", "%%%", "a".repeat(100_000), "A".repeat(50), "a=="]) expect(unpack(nonsense, NOW)).toEqual({ ok: false, why: "cut" });
  });

  it("may come from a newer version", () => {
    expect(unpack(`e${letters.slice(1)}`, NOW)).toEqual({ ok: false, why: "newer" });
  });
});
