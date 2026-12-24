import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { OrbitCamera } from "../src/render/camera";

/** Just enough of a page for the one line, and for a gift that lies on it. */
const line = { hidden: true };
const text = { textContent: "" };
let gift = false;
/** The two buttons, and how to press them. */
const button = (label = "") => {
  const does: (() => void)[] = [];
  return { hidden: false, title: "", textContent: label, addEventListener: (_: string, one: () => void) => void does.push(one), click: () => does.at(-1)!() };
};
let [look, close] = [button(), button()];
beforeEach(() => {
  vi.useFakeTimers();
  line.hidden = true;
  [look, close] = [button(), button()];
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", {
    hidden: false,
    body: { matches: () => false },
    querySelectorAll: () => [],
    querySelector: (selector: string) => {
      if (selector.includes(".gift")) return gift ? {} : null;
      if (selector === "#noticed") return line;
      if (selector === "#noticed-text") return text;
      return selector === "#noticed-show" ? look : close;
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

it("offers to do something, says what came of it, and tells closing from going away by itself", () => {
  const notice = createNotice({} as OrbitCamera);
  const offer = { label: "Save it as a file", title: "", press: vi.fn(() => "Saved."), closed: vi.fn() };
  notice.say("A jar couldn't be read.", [], offer);
  expect([look.hidden, look.textContent]).toEqual([false, "Save it as a file"]);
  look.click();
  expect([text.textContent, look.hidden, line.hidden]).toEqual(["Saved.", true, false]);
  close.click();
  expect([offer.press.mock.calls.length, offer.closed.mock.calls.length, line.hidden]).toEqual([1, 0, true]);

  notice.say("A jar couldn't be read.", [], offer);
  vi.advanceTimersByTime(60_000);
  expect([line.hidden, offer.closed.mock.calls.length]).toEqual([true, 0]);
  notice.say("A jar couldn't be read.", [], offer);
  close.click();
  expect(offer.closed).toHaveBeenCalledTimes(1);
  // The next line has nothing to do with it.
  notice.say("A shoot has come up.", []);
  close.click();
  expect([look.hidden, offer.closed.mock.calls.length]).toEqual([true, 1]);
});
