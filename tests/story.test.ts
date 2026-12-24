import { expect, it } from "vitest";
import { sayPlanted } from "../src/app/tidingWords";
import { newJar } from "../src/landscape";
import { DAY_MS, grow } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { MOST_CHAPTERS, storyOf } from "../src/sim/story";
import type { JarState } from "../src/sim/state";

function planted(...kinds: string[]): JarState {
  const state = newJar("forest", 3, 0);
  kinds.forEach((kind, i) => placeItem(state, nextItem(state, kind, { x: i * 0.4 - 0.6, z: 0, turn: 0, scale: 1 }, kind === "rock" ? ["rock-river-round"] : [])));
  return state;
}
function tell(state: JarState) {
  const work = storyOf(state, "summer");
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

it("begins on the first day, ends today and has few pictures, however old the jar is", () => {
  for (const days of [3, 12, 40, 1500]) {
    const state = planted("poppy", "fern", "rock", "vine");
    grow(state, days * DAY_MS);
    const story = tell(state);
    expect(story[0]).toMatchObject({ day: 1, kind: "page" });
    expect(story.at(-1)).toMatchObject({ day: days, kind: "today" });
    expect(story.length).toBeLessThanOrEqual(MOST_CHAPTERS);
    expect(story.map(({ day }) => day)).toEqual(story.map(({ day }) => day).sort((a, b) => a - b));
  }
});

it("shows a flower after it opened, with every plant as old as it was then", () => {
  const state = planted("rose");
  grow(state, 30 * DAY_MS);
  const moment = tell(state).find(({ tiding }) => tiding?.did === "flowered")!;
  expect(moment.jar.items[0]!.age).toBeCloseTo(moment.day * DAY_MS, -3);
  expect(moment.kind).toBe("moment");
  expect(moment.jar.items[0]!.age).toBeLessThan(state.items[0]!.age);
});

it("makes nothing up when something was moved in between", () => {
  const state = planted("birch", "poppy", "rock");
  grow(state, 8 * DAY_MS);
  state.items[0]!.x += 0.1;
  grow(state, 21 * DAY_MS);
  expect(tell(state).filter(({ kind, day }) => kind === "moment" && day > 7)).toEqual([]);
});

it("does not show the same twice, but keeps what the player wrote about", () => {
  const state = planted("rock");
  grow(state, 40 * DAY_MS);
  expect(tell(state).map(({ day }) => day)).toEqual([1, 40]);
  state.pages[2]!.words = "Snow outside";
  expect(tell(state).map(({ day }) => day)).toEqual([1, 30, 40]);
});

it("has a single picture on the first day, and none that is empty of time", () => {
  const state = planted("fern");
  grow(state, DAY_MS / 2);
  expect(tell(state)).toHaveLength(1);
});

it("says when it was planted as somebody would", () => {
  const now = new Date(2027, 1, 3);
  expect(sayPlanted(new Date(2027, 0, 9), now)).toBe("Planted on 9 January.");
  expect(sayPlanted(new Date(2026, 11, 24), now)).toBe("Planted on Christmas Eve 2026.");
});
