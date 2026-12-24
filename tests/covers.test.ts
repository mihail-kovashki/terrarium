import { expect, it } from "vitest";
import { createCovers } from "../src/app/covers";

const press = (key: string, metaKey = false) => ({ key, metaKey, ctrlKey: false }) as KeyboardEvent;

/** Opens with one key, closes with Escape, and writes down what it is asked. */
function cover(opens: string) {
  const heard: string[] = [];
  return {
    heard,
    open: false,
    key({ key }: KeyboardEvent) {
      heard.push(key);
      if (!this.open && key !== opens) return false;
      this.open = key !== "Escape";
      return true;
    },
  };
}

it("gives all keys to what is open, and asks everyone in their order when nothing is", () => {
  let dialog = false;
  const covers = createCovers(() => dialog);
  const [shelf, photo] = [cover("l"), cover("p")];
  covers.add(shelf, photo);

  expect(covers.key(press("x"))).toBe(false);
  expect([covers.open, shelf.heard, photo.heard]).toEqual([false, ["x"], ["x"]]);
  expect(covers.key(press("p"))).toBe(true);
  expect(covers.top).toBe(photo);

  expect(covers.key(press("l"))).toBe(true);
  expect(shelf.open).toBe(false);
  expect(covers.key(press("a", true)), "nothing reaches the jar behind it").toBe(true);
  expect(photo.heard).not.toContain("a");
  covers.key(press("Escape"));
  expect(covers.open).toBe(false);
  expect(covers.key(press("z", true)), "the jar has its own keys back").toBe(false);

  dialog = true;
  expect(covers.open).toBe(true);
  expect(covers.key(press("p"))).toBe(true);
  expect(photo.open).toBe(false);
});
