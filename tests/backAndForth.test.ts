import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Accepted } from "../src/app/arrival";
import { keepMineToo, keptBack, KEPT_KEY, noteSent, workMark } from "../src/app/comingBack";
import { BEFORE_KEY, openJar, readBefore, SAVE_KEY, type Store } from "../src/app/storage";
import { DAY_MS, grow } from "../src/sim/growth";
import { kinship, plain, type Hand } from "../src/sim/hands";
import { nextItem, placeItem } from "../src/sim/items";
import { unpack } from "../src/sim/parcel";
import { createRandom } from "../src/sim/random";
import { deserialize, serialize } from "../src/sim/save";
import { createJar, type JarState } from "../src/sim/state";
import OLD_LINK from "./saves/parcel-a.txt?raw";

vi.mock("../src/render/wrapping", () => ({ createWrapping: () => undefined }));
vi.mock("../src/app/unwrapping", () => ({ layOnTable: () => ({}) }));
const { handsToSend, linkFor, openGift } = await import("../src/app/gift");

const PAGE = "https://example.com/";
const NOW = Date.UTC(2026, 11, 24);
let marks = 100;
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  warn.mockRestore();
});

const read = (text: string | null): JarState | undefined => {
  const result = deserialize(text ?? "", Date.now());
  return result.ok ? result.state : undefined;
};

/** Somebody with a browser of their own. */
class Person {
  readonly items = new Map<string, string>();
  room = Infinity;
  readonly store: Store = {
    getItem: (key) => this.items.get(key) ?? null,
    setItem: (key, value) => {
      const others = [...this.items].reduce((sum, [name, text]) => sum + (name === key ? 0 : text.length), 0);
      if (others + value.length > this.room) throw new Error("full");
      this.items.set(key, value);
    },
  };
  constructor(readonly name: string) {}

  here<T>(does: () => T): T {
    vi.stubGlobal("window", { localStorage: this.store });
    return does();
  }
  get jar(): JarState {
    return read(this.store.getItem(SAVE_KEY))!;
  }
  save(state: JarState) {
    this.store.setItem(SAVE_KEY, serialize(state));
  }
  begin(seed: number) {
    const state = createJar(seed, Date.now());
    placeItem(state, nextItem(state, "fern", { x: 0, z: 0 }));
    this.save(state);
  }
  add(kind = "moss", x = 0.3) {
    const state = this.jar;
    placeItem(state, nextItem(state, kind, { x, z: 0.2 }));
    this.save(state);
  }
  send(words = ""): string {
    return this.here(() => {
      const state = this.jar;
      state.hands = handsToSend(this.store, state, { name: this.name, words }, marks++);
      const link = linkFor({ state, name: "Ours", sent: Date.now() }, false, PAGE)!;
      noteSent(this.store, state);
      this.save(state);
      return link;
    });
  }
  /** Opens a link as far as the table, and unwraps it. */
  open(link: string): Accepted | "cut" | "newer" {
    return this.here(() => {
      const arrival = openGift(link.slice(`${PAGE}#jar=`.length), { kept() {} });
      return typeof arrival === "string" ? arrival : arrival.accept();
    });
  }
  get shelf(): JarState[] {
    return readBefore(this.store).flatMap((text) => read(text) ?? []);
  }
  /** What there is of every jar in this browser. */
  get all(): string[] {
    return [this.jar, ...this.shelf, ...(keptBack(this.store, Date.now()) ? [keptBack(this.store, Date.now())!] : [])].filter(Boolean).map(workMark);
  }
}
const kinds = (state: JarState) => state.items.map(({ kind }) => kind);
const later = (days: number) => vi.advanceTimersByTime(days * DAY_MS);

describe("a jar that comes back", () => {
  it("takes the place of mine when I left it alone, and mine is kept one step back", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    expect(ana.open(miko.send("Your turn"))).toBe("new");
    ana.add("clover");
    later(3);
    expect(miko.open(ana.send("I added clover"))).toBe("takes");
    expect(kinds(miko.jar)).toEqual(["fern", "clover"]);
    expect(miko.jar.hands.map(({ name, words }) => [name, words])).toEqual([["MiKo", "Your turn"], ["Ana", "I added clover"]]);
    expect(miko.shelf).toEqual([]);
    expect(kinds(keptBack(miko.store, NOW)!)).toEqual(["fern"]);
    // One press gets it back, beside the other.
    expect(keepMineToo(miko.store, NOW)).toBe(true);
    expect(miko.shelf.map((state) => [kinds(state), state.aside])).toEqual([[["fern"], true]]);
    expect(kinds(miko.jar)).toEqual(["fern", "clover"]);
    expect(keptBack(miko.store, NOW)).toBeUndefined();
  });

  it("does so for ten rounds, without filling the shelf", () => {
    const two = [new Person("MiKo"), new Person("Ana")] as const;
    two[0].begin(1);
    for (let round = 0; round < 10; round++) {
      const [from, to] = [two[round % 2]!, two[(round + 1) % 2]!];
      expect(to.open(from.send(`Round ${round}`))).toBe(round === 0 ? "new" : "takes");
      to.add("moss", (round % 5) * 0.2 - 0.4);
    }
    expect(two[0].jar.items).toHaveLength(11);
    expect(two[0].jar.hands).toHaveLength(10);
    expect([two[0].shelf, two[1].shelf]).toEqual([[], []]);
  });

  it("stays beside mine when both were changed, and nothing is mixed", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    ana.open(miko.send());
    ana.add("clover");
    miko.add("pine");
    expect(miko.open(ana.send())).toBe("beside");
    expect(kinds(miko.jar)).toEqual(["fern", "clover"]);
    expect(miko.shelf.map((state) => [kinds(state), state.aside])).toEqual([[["fern", "pine"], true]]);
  });

  it("finds mine on the shelf, and the jar that is open goes there", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    const link = miko.send();
    miko.here(() => {
      const jar = openJar(() => miko.store, NOW, 2);
      const other = createJar(2, NOW);
      placeItem(other, nextItem(other, "pine"));
      expect(jar.open(serialize(other), jar.state, NOW)).toBe("opened");
    });
    ana.open(link);
    ana.add("clover");
    expect(miko.open(ana.send())).toBe("takes");
    expect(kinds(miko.jar)).toEqual(["fern", "clover"]);
    expect(miko.shelf.map(kinds)).toEqual([["pine"]]);
  });

  it("opens nothing that is older than what is here, and only shows one's own link", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    const first = miko.send();
    expect(miko.open(first)).toBe("own");
    ana.open(first);
    ana.add();
    miko.open(ana.send());
    const before = [...miko.items];
    expect(miko.open(first)).toBe("older");
    expect([...miko.items]).toEqual(before);
  });

  it("knows a jar again that went around three people", () => {
    const [miko, ana, ivo] = [new Person("MiKo"), new Person("Ana"), new Person("")];
    miko.begin(1);
    ana.open(miko.send());
    ana.add();
    expect(ivo.open(ana.send())).toBe("new");
    ivo.add("clover");
    expect(miko.open(ivo.send())).toBe("takes");
    expect(miko.jar.hands.map(({ name }) => name)).toEqual(["MiKo", "Ana", ""]);
  });

  it("keeps what two people made out of one gift apart", () => {
    const [miko, ana, ivo] = [new Person("MiKo"), new Person("Ana"), new Person("Ivo")];
    miko.begin(1);
    const link = miko.send();
    ana.open(link);
    ivo.open(link);
    ana.add("clover");
    ivo.add("pine");
    expect(miko.open(ana.send())).toBe("takes");
    expect(miko.open(ivo.send())).toBe("beside");
    expect([kinds(miko.jar), ...miko.shelf.map(kinds)]).toEqual([["fern", "pine"], ["fern", "clover"]]);
  });

  it("goes on growing while it is on its way, and brings back my own pages and words", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    const link = miko.send();
    const mine = miko.jar;
    mine.words = "only for me";
    grow(mine, 8 * DAY_MS);
    mine.words = "and this";
    miko.save(mine);
    ana.open(link);
    later(8);
    const hers = ana.jar;
    grow(hers, 8 * DAY_MS);
    ana.save(hers);
    const back = ana.send();
    expect(back).not.toContain("only");
    later(2);
    // Writing something down is no change to the jar.
    expect(miko.open(back)).toBe("takes");
    expect(miko.jar.words).toBe("and this");
    expect(miko.jar.pages.map(({ day, words }) => [day, words])).toEqual([[1, "only for me"], [7, ""]]);
    // Two days in the post, which it catches up with once it is open.
    expect(Date.now() - miko.jar.lastSeen).toBeGreaterThanOrEqual(2 * DAY_MS);
    expect(Date.now() - miko.jar.lastSeen).toBeLessThan(2 * DAY_MS + DAY_MS / 12);
  });

  it("keeps the lines that a full link had to leave behind", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    // Rough ground takes more room than a link has, until the older lines stay behind.
    const random = createRandom(2);
    const rough = miko.jar;
    rough.layers = [{ material: "white-sand", thickness: rough.soil.heights.map(() => 0.02 + 0.6 * random()) }];
    miko.save(rough);
    const long = (who: string) => `${who} ${"writes a rather long line about it ".repeat(3)}`.trim();
    const two = [miko, ana] as const;
    for (let round = 0; round < 8; round++) {
      const [from, to] = [two[round % 2]!, two[(round + 1) % 2]!];
      expect(to.open(from.send(long(`${round}`)))).toBe(round === 0 ? "new" : "takes");
      to.add("moss", 0);
    }
    const all = Array.from({ length: 8 }, (_, round) => long(`${round}`));
    expect(miko.jar.hands.map(({ words }) => words)).toEqual(all);
    const link = miko.send(long("8"));
    const carried = unpack(link.slice(PAGE.length + 5), NOW);
    if (!carried.ok) throw new Error(carried.why);
    // Otherwise this would show nothing.
    expect(carried.gift.state.hands.filter(({ words }) => words === "").length).toBeGreaterThan(0);
    expect(carried.gift.state.hands.at(-1)!.words).toBe(long("8"));
  });

  it("takes over what was written in another window until the moment it is unwrapped", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    ana.open(miko.send());
    ana.add("clover");
    const link = ana.send();
    miko.here(() => {
      const arrival = openGift(link.slice(`${PAGE}#jar=`.length), { kept() {} });
      if (typeof arrival === "string") throw new Error(arrival);
      const page = openJar(() => arrival.store, NOW, 5);
      page.save(page.state);
      // Meanwhile, in the other window.
      const other = miko.jar;
      other.words = "written at the last moment";
      miko.save(other);
      expect(arrival.accept()).toBe("takes");
      expect(miko.jar.words).toBe("written at the last moment");
      // The page goes on from there, and doesn't take it for the work of somebody else.
      page.state.words = arrival.kept!.words;
      placeItem(page.state, nextItem(page.state, "pine", { x: -0.3, z: 0 }));
      expect(page.save(page.state)).toBe(true);
      expect([miko.jar.words, kinds(miko.jar)]).toEqual(["written at the last moment", ["fern", "clover", "pine"]]);
    });
  });

  it("keeps a page that the jar reached while it was still wrapped", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    ana.open(miko.send());
    ana.add("clover");
    const link = ana.send();
    miko.here(() => {
      const mine = miko.jar;
      mine.words = "for its first day";
      miko.save(mine);
      const arrival = openGift(link.slice(`${PAGE}#jar=`.length), { kept() {} });
      if (typeof arrival === "string") throw new Error(arrival);
      const page = openJar(() => arrival.store, NOW, 5);
      grow(page.state, 2 * DAY_MS);
      page.save(page.state);
      const other = miko.jar;
      other.words = "better words";
      miko.save(other);
      arrival.accept();
      expect(miko.jar.pages.map(({ day, words }) => [day, words])).toEqual([[1, "better words"]]);
      expect(miko.jar.words).toBe("");
    });
  });

  it("isn't taken for one's own when somebody sends it once more", () => {
    const [ben, ana] = [new Person("Ben"), new Person("Ana")];
    ben.begin(1);
    const [first, second] = [ben.send("Look"), ben.send("Look closely")];
    expect(ana.open(first)).toBe("new");
    const before = [...ana.items];
    expect(ana.open(second)).toBe("again");
    expect([...ana.items]).toEqual(before);
    expect(ben.open(second)).toBe("own");
  });

  it("is the same sending when nothing was changed, and another once something was", () => {
    const miko = new Person("MiKo");
    miko.begin(1);
    miko.send("First try");
    miko.send("Better words");
    expect(miko.jar.hands.map(({ words }) => words)).toEqual(["Better words"]);
    miko.add();
    miko.send();
    expect(miko.jar.hands).toHaveLength(2);
  });

  it("changes nothing at all when there is no room", () => {
    const [miko, ana] = [new Person("MiKo"), new Person("Ana")];
    miko.begin(1);
    ana.open(miko.send());
    for (const changed of [false, true]) {
      ana.add("clover");
      const link = ana.send();
      if (changed) miko.add("pine");
      miko.room = [...miko.items.values()].reduce((sum, text) => sum + text.length, 0) + 500;
      const before = [miko.items.get(SAVE_KEY), miko.items.get(BEFORE_KEY) || "[]", miko.items.get(KEPT_KEY) || ""];
      expect(miko.open(link)).toBe("not kept");
      expect([miko.items.get(SAVE_KEY), miko.items.get(BEFORE_KEY), miko.items.get(KEPT_KEY)]).toEqual(before);
      miko.room = Infinity;
    }
  });
});

const seen60 = new Set<string>();
it("never loses a jar, whatever three people do with theirs", () => {
  for (let game = 1; game <= 60; game++) {
    const random = createRandom(game);
    const pick = <T,>(all: readonly T[]): T => all[Math.floor(random() * all.length)]!;
    const people = [new Person("MiKo"), new Person("Ana"), new Person("")];
    people.forEach((person, i) => person.begin(i < 2 ? 1 + i : 1 + game));
    const links: string[] = [];
    
    for (let step = 0; step < 40; step++) {
      const person = pick(people);
      const what = random();
      if (what < 0.3) person.add(pick(["moss", "clover", "pine"]), random() - 0.5);
      else if (what < 0.55) links.push(person.send(pick(["", "Look", "Your turn"])));
      else if (what < 0.62) keepMineToo(person.store, Date.now());
      else if (what < 0.7 && person.shelf.length > 0) {
        const jar = openJar(() => person.store, Date.now(), 9);
        jar.takeFromShelf(pick(jar.shelf(Date.now())).at, jar.state, Date.now());
      } else if (links.length > 0) {
        if (random() < 0.15) person.room = [...person.items.values()].reduce((sum, text) => sum + text.length, 0) + random() * 20_000;
        const [before, back] = [[person.jar, ...person.shelf].map(workMark), keptBack(person.store, Date.now())];
        const link = pick(links);
        const how = person.open(random() < 0.1 ? link.slice(0, -5) : link);
        seen60.add(how);
        person.room = Infinity;
        const after = person.all;
        for (const jar of before) expect(after, `game ${game}, step ${step}: ${how}`).toContain(jar);
        // The one before that is only given up when another takes its place.
        if (back && how !== "takes") expect(after).toContain(workMark(back));
      }
      later(random());
    }
  }
  expect([...seen60].sort()).toEqual(["again", "beside", "cut", "new, with others", "not kept", "older", "own", "takes"]);
});

describe("what a stranger can put in a link", () => {
  it("is plain text of a sensible length", () => {
    expect(plain("  Ana\n\tB\u0000 ", 40)).toBe("Ana B");
    // This one turns around everything after it.
    expect(plain("Ana\u202egnp.exe", 40)).toBe("Anagnp.exe");
    expect(plain("\u200b\u2066 \ufeff", 40)).toBe("");
    expect(plain("👩‍🌾 Мария", 40)).toBe("👩‍🌾 Мария");
    expect(plain("x".repeat(500), 40)).toHaveLength(40);
    expect(plain("👩‍🌾".repeat(100), 40).length).toBeLessThanOrEqual(80);
  });

  it("says nothing by itself: markup stays what was typed", () => {
    const ana = new Person("<img src=x onerror=alert(1)>");
    ana.begin(1);
    const miko = new Person("MiKo");
    miko.open(ana.send("<b>Hi</b>"));
    expect(miko.jar.hands[0]).toMatchObject({ name: "<img src=x onerror=alert(1)>", words: "<b>Hi</b>" });
  });

  it("never touches a jar when it is nonsense", () => {
    const miko = new Person("MiKo");
    miko.begin(1);
    const good = new Person("Ana");
    good.begin(5);
    const letters = good.send("Hello").slice(PAGE.length + 5);
    const random = createRandom(4);
    const before = [...miko.items];
    const nonsense = ["", "b", "%", "bAAAA", "b".repeat(19_000), "b".repeat(3_000_000), "<script>", "../../etc", "b\u0000", "🌱".repeat(50), `${letters}%20`, ` ${letters}`];
    for (let i = 0; i < 300; i++) nonsense.push(`b${Array.from({ length: 1 + Math.floor(random() * 900) }, () => "ABCDEFabcdef0123456789-_"[Math.floor(random() * 24)]).join("")}`);
    for (const one of nonsense) expect(["cut", "newer"]).toContain(miko.open(`${PAGE}#jar=${one}`));
    expect([...miko.items]).toEqual(before);
  });

  it("is refused kindly when the letters fit and what they say does not", () => {
    // A checksum is no secret, so somebody can make one for anything.
    const random = createRandom(8);
    const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const started = performance.now();
    for (let i = 0; i < 400; i++) {
      const bytes = Array.from({ length: 4 + Math.floor(random() * 700) }, () => (random() < 0.3 ? 0 : Math.floor(random() * 256)));
      let sum = 5381;
      for (const byte of bytes) sum = (Math.imul(sum, 33) ^ byte) >>> 0;
      sum = (sum ^ (sum >>> 24) ^ bytes.length) >>> 0;
      const all = [sum & 255, (sum >>> 8) & 255, (sum >>> 16) & 255, ...bytes];
      let letters = "";
      for (let at = 0; at < all.length; at += 3) {
        const three = (all[at]! << 16) | ((all[at + 1] ?? 0) << 8) | (all[at + 2] ?? 0);
        for (let k = 0; k < Math.min(all.length - at, 3) + 1; k++) letters += LETTERS[(three >> (18 - 6 * k)) & 63];
      }
      for (const packing of ["a", "b"]) {
        const result = unpack(packing + letters, NOW);
        // Should it make sense by chance, then only as a jar that can be saved.
        if (result.ok) expect(deserialize(serialize(result.gift.state), NOW).ok).toBe(true);
        else expect(result.why).toBe("newer");
      }
    }
    expect(performance.now() - started).toBeLessThan(5000);
  });

  it("still opens a link from before jars could come back", () => {
    const result = unpack(OLD_LINK.trim(), NOW);
    if (!result.ok) throw new Error(result.why);
    expect(result.gift.name).toBe("Garden");
    expect(result.gift.state.hands).toEqual([{ mark: expect.any(Number) as number, name: "MiKo", words: "For you" }]);
    expect(result.gift.state.items.map(({ kind }) => kind)).toEqual(["fern", "moss", "pine", "clover", "ornament"]);
    const miko = new Person("MiKo");
    miko.begin(1);
    expect(miko.open(`${PAGE}#jar=${OLD_LINK.trim()}`)).toBe("new, with others");
    expect(miko.open(`${PAGE}#jar=${OLD_LINK.trim()}`)).toBe("again");
  });
});

it("tells how two jars belong together", () => {
  const hands = (...all: number[]): Hand[] => all.map((mark) => ({ mark, name: "", words: "" }));
  expect(kinship([], [])).toBe("strangers");
  expect(kinship(hands(1), hands(2))).toBe("strangers");
  expect(kinship(hands(1, 2), hands(1, 2))).toBe("same");
  expect(kinship(hands(1, 2), hands(1))).toBe("older");
  expect(kinship(hands(1), hands(1, 2, 3))).toBe("comes back");
  expect(kinship(hands(1, 2), hands(1, 3))).toBe("apart");
});
