import { describe, expect, it } from "vitest";
import { createHand } from "../src/app/hand";

/** Moves the pointer for a second, and counts the frames that are drawn because of it. */
function framesWhile({ buttons = 0, holding = false }): number {
  const hand = createHand(() => holding, -5000);
  let drawn = 0;
  for (let now = 0; now < 1000; now += 16) {
    hand.did({ type: "pointermove", buttons }, now);
    if (hand.acting(now)) drawn++;
    expect(hand.quiet(now)).toBe(0);
  }
  return drawn;
}
const EVERY = Math.ceil(1000 / 16);

describe("what follows the hand", () => {
  it("gets every frame while a button is down, as for a stroke, a slider or a thing being dragged", () => {
    expect(framesWhile({ buttons: 1 })).toBe(EVERY);
  });

  it("gets every frame while a plant or a tool is in the hand", () => {
    expect(framesWhile({ holding: true })).toBe(EVERY);
  });

  it("gets none while the pointer only passes over the jar", () => {
    expect(framesWhile({})).toBe(0);
  });

  it.each(["pointerdown", "pointerup", "pointercancel", "wheel", "keydown", "click", "resize", "focus"])("goes on for a moment after %s", (type) => {
    const hand = createHand(() => false, -5000);
    hand.did({ type }, 0);
    expect([hand.acting(0), hand.acting(299), hand.acting(301)]).toEqual([true, true, false]);
  });
});
