import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { OrbitCamera } from "../src/render/camera";

/** Just enough of a page for the one line, and for a gift that lies on it. */
const line = { hidden: true };
const text = { textContent: "" };
let gift = false;
beforeEach(() => {
  vi.useFakeTimers();
  line.hidden = true;
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", {
    hidden: false,
    body: { matches: () => false },
    querySelectorAll: () => [],
    querySelector: (selector: string) => {
      if (selector.includes(".gift")) return gift ? {} : null;
      if (selector === "#noticed") return line;
      if (selector === "#noticed-text") return text;
      return { addEventListener() {} };
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const { createNotice } = await import("../src/app/notice");
const { isQuiet } = await import("../src/app/quiet");

it("leaves the moment to a gift, and speaks after it", () => {
  const notice = createNotice({} as OrbitCamera);
  gift = true;
  notice.say("A shoot has come up.", []);
  const takeBack = notice.say("A damselfly has come to the water.", [{ at: () => undefined }]);
  vi.advanceTimersByTime(60_000);
  expect([line.hidden, notice.busy, isQuiet()]).toEqual([true, true, false]);
  gift = false;
  vi.advanceTimersByTime(600);
  expect([line.hidden, text.textContent]).toEqual([false, "A damselfly has come to the water."]);
  takeBack();
  expect(line.hidden).toBe(true);
});

it("forgets what is no longer true by then", () => {
  const notice = createNotice({} as OrbitCamera);
  gift = true;
  notice.say("A damselfly has come to the water.", [])();
  gift = false;
  vi.advanceTimersByTime(5000);
  expect([line.hidden, notice.busy]).toEqual([true, false]);
});

it("speaks at once without a gift", () => {
  gift = false;
  createNotice({} as OrbitCamera).say("A shoot has come up.", []);
  expect([line.hidden, text.textContent]).toEqual([false, "A shoot has come up."]);
});
