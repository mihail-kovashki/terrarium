import { describe, expect, it } from "vitest";
import { asksFirst, isNewcomer, looksNew } from "../src/app/beginning";
import { BEFORE_KEY, openJar, SAVE_KEY } from "../src/app/storage";
import { readTryouts } from "../src/app/tryouts";
import { FIRST_LANDSCAPE, newJar } from "../src/landscape";
import { serialize } from "../src/sim/save";

const files = import.meta.glob<string>("../src/**/*.ts", { query: "?raw", import: "default", eager: true });
const nobody = { others: false, begun: false };

function browserWith(kept: Record<string, string> = {}) {
  const all = new Map(Object.entries(kept));
  return { getItem: (key: string) => all.get(key) ?? null, setItem: (key: string, value: string) => void all.set(key, value), removeItem: (key: string) => void all.delete(key), key: (at: number) => [...all.keys()][at] ?? null, get length() { return all.size; } };
}

describe("the first question", () => {
  it("is only for somebody who has not begun", () => {
    expect(isNewcomer({ items: [], landscape: FIRST_LANDSCAPE }, nobody)).toBe(true);
    expect(isNewcomer({ items: [{}], landscape: FIRST_LANDSCAPE }, nobody)).toBe(false);
    expect(isNewcomer({ items: [], landscape: "red-canyon" }, nobody)).toBe(false);
    expect(isNewcomer({ items: [], landscape: FIRST_LANDSCAPE }, { ...nobody, others: true })).toBe(false);
    expect(isNewcomer({ items: [], landscape: FIRST_LANDSCAPE }, { ...nobody, begun: true })).toBe(false);
  });

  it("is told from what the browser keeps, as the game itself writes it", () => {
    expect(looksNew(() => browserWith())).toBe(true);
    // Somebody who looked once and did nothing is asked again.
    const looked = browserWith();
    const opened = openJar(() => looked, 0, 7);
    opened.save(opened.state);
    expect(looked.getItem(SAVE_KEY)).not.toBeNull();
    expect(looksNew(() => looked)).toBe(true);
    expect(looksNew(() => browserWith({ [SAVE_KEY]: serialize(newJar("red-canyon", 7, 0)) }))).toBe(false);
    expect(looksNew(() => browserWith({ [BEFORE_KEY]: JSON.stringify([serialize(newJar("red-canyon", 7, 0))]) }))).toBe(false);
    expect(looksNew(() => browserWith({ "terrarium.begun": "yes" }))).toBe(false);
  });

  it("is not asked beside a jar that can't be read", () => {
    expect(looksNew(() => browserWith({ [SAVE_KEY]: "{" }))).toBe(false);
  });

  it.each(["", "?try=", "?try=welcome", "?try=together", "?try=water,day", "?try=water,welcome"])("is switched on just as the game would say, with %s", (search) => {
    for (const whole of [true, false]) {
      for (const kept of ["", "welcome", "day,together", "day"]) {
        const store = () => browserWith({ "terrarium.try": kept });
        expect(asksFirst(search, whole, store)).toBe(readTryouts(store, search, whole).on("welcome"));
      }
    }
  });

  it("is there before anything large", () => {
    const seen = new Set<string>();
    const follow = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const text = files[`../${file}`]!;
      expect(text).not.toContain("import.meta.glob");
      for (const [, from] of text.matchAll(/^(?:import|export)(?! type)[^;]*? from "(\.[^"]+)";/gms)) follow(new URL(`${from}.ts`, `file:///${file}`).pathname.slice(1));
    };
    follow("src/start.ts");
    expect([...seen].sort()).toEqual(["src/app/beginning.ts", "src/app/kept.ts", "src/app/release.ts", "src/app/trouble.ts", "src/app/waiting.ts", "src/firstLandscape.ts", "src/start.ts"]);
  });
});
