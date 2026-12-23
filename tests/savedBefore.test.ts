import { describe, expect, it } from "vitest";
import { BEFORE_KEY, openJar } from "../src/app/storage";
import { deserialize, SAVE_VERSION, serialize } from "../src/sim/save";
import { createSoil } from "../src/sim/soil";

/** One jar for each save version, written by the game as it was then. Never edit them. */
const SAVES = import.meta.glob<string>("./saves/*.json", { eager: true, query: "?raw", import: "default" });
const OPENED = Date.UTC(2027, 0, 1);

const saved = (version: number) => SAVES[`./saves/v${version}.json`];
/** Written only on the way to version 14, and never by a game that anyone could play. */
const SKIPPED = [13];
const versions = Array.from({ length: SAVE_VERSION }, (_, i) => i + 1);

function open(version: number) {
  const result = deserialize(saved(version)!, OPENED);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

describe("jars saved by earlier versions", () => {
  it("has a jar of every version before this one", () => {
    // When the save format changes, first keep a jar as the version before wrote it.
    expect(versions.slice(0, -1).filter((version) => !saved(version))).toEqual(SKIPPED);
  });

  it.each(versions.filter(saved))("opens version %i with everything as it was", (version) => {
    const { version: written, ...before } = JSON.parse(saved(version)!);
    expect(written).toBe(version);
    expect(JSON.parse(serialize(open(version)))).toMatchObject(before);
  });

  it("fills in what the oldest jars could not say", () => {
    const first = open(1);
    expect(first).toMatchObject({ landscape: "forest", soil: { vessel: { name: "jar" } }, items: [], nextId: 1, layers: [], water: null });
    expect(first.soil.heights.every((height, i) => Math.abs(height - createSoil(1234).heights[i]!) < 1e-4)).toBe(true);
    // Nothing may seem to have grown for years while the jar did not yet know the time.
    expect(open(4).lastSeen).toBe(OPENED);
    expect(open(5).items.map((item) => item.trim)).toEqual([null, null, null, null, null]);
    expect(open(6).items.map((item) => item.model)).toEqual([null, null, null, null, null]);
    expect(open(9).items.map(({ group, tilt, lift }) => [group, tilt, lift])).toEqual(Array(5).fill([null, null, 0]));
  });
});

it("opens every one of them from the shelf, and keeps the others", () => {
  const texts = versions.filter(saved).map((version) => saved(version)!);
  for (let which = 0; which < texts.length; which++) {
    const items = new Map([[BEFORE_KEY, JSON.stringify(texts)]]);
    const store = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
    const jar = openJar(() => store, OPENED, 5);
    jar.save(jar.state);
    const shelved = jar.shelf(OPENED);
    expect(shelved).toHaveLength(texts.length);
    const wanted = shelved[which]!;
    expect(jar.takeFromShelf(wanted.at, jar.state, OPENED)).toBe("opened");
    const next = openJar(() => store, OPENED, 6);
    expect(serialize(next.state)).toBe(serialize(wanted.state));
    // The one that was open was never touched, so it alone may be gone.
    expect(next.shelf(OPENED).length).toBeGreaterThanOrEqual(texts.length - 1);
  }
});
