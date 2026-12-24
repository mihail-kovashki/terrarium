import { describe, expect, it } from "vitest";
import { createLamp } from "../src/app/extras/lamp";
import type { Frame } from "../src/app/extras/extra";
import type { Game } from "../src/app/game";
import { landscapeOf } from "../src/landscape";
import { atHour } from "../src/render/daylight";
import { byLamp } from "../src/render/lamplight";
import { JAR } from "../src/sim/jar";

const night = () => atHour(landscapeOf("mossy-forest"), 23);
const noon = () => atHour(landscapeOf("mossy-forest"), 12);

describe("a lamp to work by", () => {
  it("lights the jar and leaves the night around it", () => {
    const [before, after] = [night(), byLamp(night(), 1)];
    // The moon stands behind the jar, and the lamp in front of it.
    const inFront = ({ look: { light } }: typeof before) => light.from[0] * Math.sin(JAR.front) + light.from[2] * Math.cos(JAR.front);
    expect(inFront(before)).toBeLessThan(0);
    expect(inFront(after)).toBeGreaterThan(0);
    expect(after.look.backdrop).toEqual(before.look.backdrop);
    expect(after.shade).toEqual(before.shade);
  });

  it("changes where the light comes from only while there is none", () => {
    let last = byLamp(night(), 0).look.light;
    for (let on = 0; on <= 1; on += 0.01) {
      const { light } = byLamp(night(), on).look;
      if (light.from.some((part, i) => Math.abs(part - last.from[i]!) > 1e-6)) expect(Math.max(light.strength, last.strength)).toBeLessThan(0.15);
      last = light;
    }
  });

  it("is weaker by the sea, which glows by itself", () => {
    const day = night();
    const sea = { ...day, look: { ...day.look, sea: true as const } };
    expect(byLamp(sea, 1).look.light.strength).toBeLessThan(byLamp(day, 1).look.light.strength / 2);
    expect(byLamp(sea, 1).night).toBeGreaterThan(byLamp(day, 1).night);
  });

  /** A lamp in a jar where something is in hand or not, at one hour. */
  const lampAt = (hour: typeof night) => {
    const now = { working: false, shown: 0 };
    const lamp = createLamp({ atWork: () => now.working, relight: () => void now.shown++ } as unknown as Game);
    const wait = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        lamp.shine!(hour());
        lamp.step!({ seconds: 0.1, watching: false } as Frame);
      }
    };
    const light = () => lamp.shine!(hour()).look.light;
    return { lamp, now, wait, light };
  };

  it("comes on when something is taken in hand, and goes out a while after", () => {
    const { lamp, now, wait, light } = lampAt(night);
    const dark = light();
    wait(5);
    expect([light(), lamp.passing!(), now.shown]).toEqual([dark, false, 0]);
    now.working = true;
    wait(2);
    const lit = light();
    expect(lit).not.toEqual(dark);
    now.working = false;
    wait(8);
    expect(light()).toEqual(lit);
    wait(12);
    expect([light(), lamp.passing!()]).toEqual([dark, false]);
  });

  it("stays out by day", () => {
    const { lamp, now, wait } = lampAt(noon);
    now.working = true;
    wait(3);
    expect([lamp.passing!(), now.shown]).toEqual([false, 0]);
  });

  it("is out at once for a picture, even with something in hand", () => {
    const { lamp, now, wait, light } = lampAt(night);
    const dark = light();
    now.working = true;
    wait(2);
    lamp.putAway!();
    expect(light()).toEqual(dark);
  });
});
