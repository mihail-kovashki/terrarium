import { describe, expect, it } from "vitest";
import { SECRETS } from "../src/app/extras/secrets";
import { LANDSCAPES, landscapeOf } from "../src/landscape";
import { DAY_MS } from "../src/sim/growth";
import { deepVisitor, farLight, footprints, inBed, isShower, ringClosed, shootingStar, sinceFullMoon, smoking, spawning, tentLight } from "../src/sim/secrets";

const MINUTE = 60_000;
/** A quarter of an hour in steps of a tenth of a second. */
const clock = Array.from({ length: 9000 }, (_, i) => i * 100);

describe("secrets (see docs/SECRETS.md)", () => {
  it("bring something up from the deep now and then at night, and never by day", () => {
    expect(clock.some((now) => deepVisitor(now, 12).near > 0)).toBe(false);
    const night = clock.map((now) => deepVisitor(now, 23));
    expect(Math.max(...night.map(({ near }) => near))).toBeCloseTo(1, 2);
    // Most of the time there is nothing, and it says for how long.
    expect(night.filter(({ near }) => near > 0).length / night.length).toBeLessThan(0.12);
    const { next } = deepVisitor(5 * MINUTE, 23);
    expect(deepVisitor(5 * MINUTE + next + 5000, 23).near).toBeGreaterThan(0);
  });

  it("let it come and go without a jump", () => {
    for (let i = 1; i < clock.length; i++) expect(Math.abs(deepVisitor(clock[i]!, 23).near - deepVisitor(clock[i - 1]!, 23).near)).toBeLessThan(0.03);
  });

  it("answer after dark with two flashes in nine seconds", () => {
    expect(clock.some((now) => farLight(now, 15) > 0)).toBe(false);
    const lit = clock.filter((now) => now < 9000).map((now) => farLight(now, 22) > 0.05);
    expect(lit.filter((on, i) => on && !lit[i - 1]).length).toBe(2);
    expect(farLight(9350, 22)).toBe(farLight(350, 22));
  });

  it("close the ring after a week, slowly", () => {
    expect(ringClosed(6.9 * DAY_MS)).toBe(0);
    expect(ringClosed(8 * DAY_MS)).toBeCloseTo(0.5);
    expect(ringClosed(30 * DAY_MS)).toBe(1);
  });

  it("know the real moon", () => {
    // Full moons as the almanac has them. The even count is off by up to half a day, because the moon's way is not a circle.
    for (const full of [Date.UTC(2025, 2, 14, 6, 55), Date.UTC(2026, 0, 3, 10, 3), Date.UTC(2026, 11, 24, 1, 28)]) expect(Math.abs(sinceFullMoon(full))).toBeLessThan(0.7);
  });

  it("let the corals spawn in the evenings after a full moon, and in no others", () => {
    const evening = Date.UTC(2026, 11, 25, 20);
    expect(spawning(evening, 22)).toBe(1);
    expect(spawning(evening, 14)).toBe(0);
    expect(spawning(evening + 10 * DAY_MS, 22)).toBe(0);
    const year = Array.from({ length: 365 }, (_, day) => spawning(evening + day * DAY_MS, 22));
    expect(year.filter((part) => part > 0).length).toBeGreaterThan(40);
    expect(year.filter((part) => part > 0).length).toBeLessThan(56);
  });

  it("light the stove in the morning and put out the lamp at night", () => {
    expect([5, 7.5, 12, 22].map(smoking)).toEqual([0, 1, 0, 0]);
    expect([5, 7.5, 22.9, 23.1].map(inBed)).toEqual([true, false, false, true]);
    expect([23, 1, 4, 13].map(tentLight)).toEqual([0, 1, 0, 0]);
  });

  it("let one star fall in five minutes, and many in the nights of a shower", () => {
    const falls = (minutes: number, shower: boolean) => {
      const seen = Array.from({ length: minutes * 600 }, (_, i) => shootingStar(1_800_000_000_000 + i * 100, shower) !== undefined);
      return seen.filter((on, i) => on && !seen[i - 1]).length;
    };
    expect(falls(60, false)).toBe(12);
    expect(falls(60, true)).toBe(90);
    expect([isShower(12, 13), isShower(8, 12), isShower(12, 24)]).toEqual([true, true, false]);
  });

  it("leave footprints on one morning in three, until the snow covers them", () => {
    expect([0, 1, 2, 3].map((day) => footprints(20_000 * 3 + day, 7))).toEqual([1, 0, 0, 1]);
    expect([5, 9, 12, 20].map((hour) => footprints(3, hour))).toEqual([0, 1, 0, 0]);
    expect(footprints(3, 10.5)).toBeLessThan(0.4);
  });

  it("belong only to landscapes that are new, so that no older jar has one", () => {
    for (const name of SECRETS.keys()) expect(LANDSCAPES.get(name)?.retired, name).toBeUndefined();
    for (const [name, { retired }] of LANDSCAPES) if (retired) expect(SECRETS.has(name), name).toBe(false);
  });

  it("find the ring with one gap in it, at the front", () => {
    const ring = landscapeOf("fairy-ring").sample.filter(([name]) => name === "toadstool");
    expect(ring.length).toBe(8);
    for (const [, x, z] of ring) expect(Math.hypot(x, z)).toBeCloseTo(0.6, 1);
    expect(Math.min(...ring.map(([, x, z]) => Math.hypot(x + 0.02, z - 0.6)))).toBeGreaterThan(0.35);
  });
});
