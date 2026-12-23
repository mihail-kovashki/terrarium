import { expect, it } from "vitest";
import { createClipboard } from "../src/app/clipboard";
import { nextItem, placeItem } from "../src/sim/items";
import { createJar } from "../src/sim/state";

const jar = createJar(1, 5);
placeItem(jar, nextItem(jar, "fern", { x: 0.3, z: 0.1, tilt: [0.2, 0] }));

it("gives back what was copied, also to another page", () => {
  const items = new Map<string, string>();
  const store = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
  createClipboard(() => store).write(jar);
  expect(createClipboard(() => store).read()).toEqual(jar.items);
  items.set([...items.keys()][0]!, "{oops");
  expect(createClipboard(() => store).read()).toEqual([]);
});

it("works on one page when storage is blocked", () => {
  const clipboard = createClipboard(() => {
    throw new Error("blocked");
  });
  expect(clipboard.read()).toEqual([]);
  clipboard.write(jar);
  expect(clipboard.read()).toEqual(jar.items);
});
