import { describe, expect, it } from "vitest";
import { createNearer, placeFor } from "../src/app/nearer";
import type { View } from "../src/sim/state";
import { JAR } from "../src/sim/jar";

/** An orbit that arrives in one go. */
const jarWith = (things: number, view: View = JAR.view, closest = 0.5, brought?: number) => {
  const jar = { things, view, trips: 0, brought };
  const nearer = createNearer({
    orbit: { view: () => jar.view, stay: () => {}, closest: () => closest, travel: (to) => void ((jar.view = { ...jar.view, ...to }), jar.trips++) },
    vessel: JAR,
    things: () => jar.things,
    remembered: { read: () => jar.brought, keep: (distance) => void (jar.brought = distance) },
  });
  const wait = (free = true) => {
    for (let i = 0; i < 20; i++) nearer.step(0.5, free);
  };
  return { jar, nearer, wait };
};

describe("the view of a jar that was begun empty", () => {
  it("comes closer to the first things and draws back as it fills", () => {
    const { jar, wait } = jarWith(0);
    wait();
    expect(jar.trips).toBe(0);
    jar.things = 3;
    wait();
    const near = jar.view.distance;
    expect(near).toBeLessThan(JAR.view.distance * 0.9);
    jar.things = 10;
    wait();
    expect(jar.view.distance).toBeGreaterThan(near);
    jar.things = 20;
    wait();
    expect(jar.view).toEqual(JAR.view);
  });

  it("keeps still while something is in hand", () => {
    const { jar, wait } = jarWith(0);
    jar.things = 1;
    wait(false);
    expect(jar.trips).toBe(0);
    wait();
    expect(jar.trips).toBe(1);
  });

  it("leaves the view to the player once they have moved it", () => {
    const moved = jarWith(0);
    moved.jar.view = { ...JAR.view, azimuth: 1 };
    moved.jar.things = 2;
    moved.wait();
    expect(moved.jar.trips).toBe(0);

    const left = jarWith(0);
    left.nearer.leave();
    left.jar.things = 2;
    left.wait();
    expect(left.jar.trips).toBe(0);
  });

  it("never moves the view of a jar that was opened with things in it, or that starts planted", () => {
    for (const things of [1, 5, 9, 26]) {
      const { jar, wait } = jarWith(things);
      wait();
      jar.things++;
      wait();
      expect(jar.trips).toBe(0);
    }
    const planted = jarWith(0);
    planted.jar.things = 26;
    planted.wait();
    expect(planted.jar.trips).toBe(0);
  });

  it("keeps the sides of the jar in the picture on a phone", () => {
    const { jar, wait } = jarWith(0, JAR.view, 0.95);
    jar.things = 3;
    wait();
    expect(jar.view.distance).toBeCloseTo(JAR.view.distance * 0.95);
  });

  it("never takes a view that the player zoomed to for its own", () => {
    for (const brought of [undefined, JAR.view.distance * 0.82]) {
      const { jar, wait } = jarWith(3, { ...JAR.view, distance: JAR.view.distance * 0.9 }, 0.5, brought);
      jar.things = 4;
      wait();
      expect(jar.trips).toBe(0);
    }
  });

  it("goes on in a jar that it had come closer to on an earlier visit", () => {
    const { jar, wait } = jarWith(4, placeFor(JAR, 4), 0.5, placeFor(JAR, 4).distance);
    wait();
    expect(jar.trips).toBe(0);
    jar.things = 14;
    wait();
    expect(jar.view).toEqual(JAR.view);
  });
});
