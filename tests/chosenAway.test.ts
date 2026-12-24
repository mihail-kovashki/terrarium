import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Scene } from "three";
import { createResidents } from "../src/app/residents";
import type { Frame } from "../src/app/extras/extra";
import type { Notice } from "../src/app/notice";
import { landscapeOf, newJar } from "../src/landscape";
import { ItemsView } from "../src/render/items";
import { nextItem, placeItem } from "../src/sim/items";

const HOUR_MS = 3_600_000;

/** The parts of a page that the figures listen to. */
function page() {
  const listeners = new Map<string, (() => void)[]>();
  const kept = new Map<string, string>();
  const target = {
    addEventListener: (name: string, does: () => void) => void listeners.set(name, [...(listeners.get(name) ?? []), does]),
    localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) },
  };
  const button = { hidden: true, setAttribute() {}, addEventListener: (_: string, press: () => void) => void listeners.set("live here", [press]) };
  const document = { ...target, visibilityState: "visible", querySelector: () => button };
  vi.stubGlobal("window", target);
  vi.stubGlobal("document", document);
  const send = (name: string) => listeners.get(name)!.forEach((does) => does());
  return {
    press: () => send("live here"),
    leaveFor(ms: number) {
      document.visibilityState = "hidden";
      send("visibilitychange");
      vi.advanceTimersByTime(ms);
      document.visibilityState = "visible";
      send("visibilitychange");
    },
  };
}

beforeEach(() => void vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** A hedgehog that lives in a jar beside a door, found at its evening place and chosen there. */
function chosenInTheEvening() {
  const { press, leaveFor } = page();
  const state = newJar("forest", 3, 0);
  for (const [x, z, model] of [[0, 0.5, "ornament-hedgehog-asleep"], [0.4, -0.2, "ornament-door-round"]] as const) {
    placeItem(state, { ...nextItem(state, "ornament", { x, z, turn: 0, scale: 1 }), model });
  }
  const figure = state.items[0]!;
  const home = { x: figure.x, z: figure.z, turn: figure.turn };
  const items = new ItemsView(state);
  const choose = (...ids: number[]) => {
    items.attention = { ...items.attention, selected: new Set(ids) };
  };
  let hour = 12;
  const residents = createResidents({
    state,
    items,
    away: 0,
    hour: () => hour,
    fetch: async () => {},
    look: () => landscapeOf("forest"),
    scene: new Scene(),
    notice: { say() {} } as unknown as Notice,
    pick: vi.fn(),
  });
  choose(figure.id);
  press();
  choose();
  residents.step!({} as Frame);
  hour = 20;
  leaveFor(2 * HOUR_MS);
  choose(figure.id);
  residents.step!({} as Frame);
  expect(figure).not.toMatchObject(home);
  return { figure, home, choose, step: () => residents.step!({} as Frame), backAt: (then: number) => void ((hour = then), leaveFor(4 * HOUR_MS)) };
}

it("goes home from the evening place when it is no longer chosen", () => {
  const { figure, home, choose, step } = chosenInTheEvening();
  choose();
  step();
  expect(figure).toMatchObject(home);
});

for (const [when, hour] of [["by day", 12], ["later that night", 22]] as const) {
  it(`goes home as well when the page was left with it chosen, and seen again ${when}`, () => {
    const { figure, home, choose, step, backAt } = chosenInTheEvening();
    backAt(hour);
    step();
    choose();
    step();
    expect(figure).toMatchObject(home);
  });
}
