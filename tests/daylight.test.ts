import { Color } from "three";
import { expect, it } from "vitest";
import { isWinter, LANDSCAPES, type Landscape } from "../src/landscape";
import { atHour } from "../src/render/daylight";
import { createFireflies, flight, MOST_FIREFLIES } from "../src/render/fireflies";
import { isDark } from "../src/render/stage";
import { JAR } from "../src/sim/jar";
import { innerRadiusAt } from "../src/sim/vessel";

const all = [...LANDSCAPES.values()];
const bright = (value: string) => {
  const { r, g, b } = new Color(value);
  return 0.21 * r + 0.72 * g + 0.07 * b;
};
const top = ({ backdrop }: Landscape) => (typeof backdrop === "string" ? backdrop : backdrop.top);

it("shows every landscape as it was made in the middle of the day, and never changes it", () => {
  for (const look of all) {
    const before = structuredClone(look);
    for (let hour = 0; hour < 24; hour++) atHour(look, hour);
    expect(look).toEqual(before);
    for (const hour of [10.5, 13, 15.4]) expect(atHour(look, hour).look).toBe(look);
  }
});

it("is a warm evening and a dark, blue night with enough light to see by", () => {
  for (const look of all.filter((look) => !isDark(look) || look.daylit)) {
    const evening = new Color(atHour(look, 18.5).look.light.color);
    expect(evening.r).toBeGreaterThan(evening.b);
    const night = atHour(look, 23);
    const moon = new Color(night.look.light.color);
    expect(moon.b).toBeGreaterThan(moon.r);
    expect(bright(top(night.look))).toBeLessThan(0.06);
    expect(night.look.light.strength + night.look.fill).toBeGreaterThan(2);
    expect(night.night).toBe(1);
  }
});

it("has a moon and stars at night, and no sun of a landscape's own", () => {
  for (const look of all.filter((look) => !isDark(look) || look.daylit)) {
    const { sky } = atHour(look, 23).look;
    expect(sky?.stars).toBeGreaterThan(0);
    expect(sky?.moon?.size).toBeGreaterThan(0);
    expect(atHour(look, 20).look.sky?.moon?.size ?? 0).toBeCloseTo(0);
    expect(sky?.horizon?.shape).toBe(look.sky?.horizon?.shape);
  }
});

it("brings no fireflies to the snow", () => {
  for (const look of all.filter(isWinter)) expect(atHour(look, 23).fireflies).toBe(0);
  expect(atHour(LANDSCAPES.get("forest")!, 23).fireflies).toBe(1);
});

it("leaves a landscape alone that is dark by design, and still brings out what comes at night", () => {
  for (const look of all.filter((one) => isDark(one) && !one.dusk && !one.daylit)) {
    expect(atHour(look, 18.5).look).toBe(look);
    expect(atHour(look, 23)).toMatchObject({ look, night: 1 });
  }
});

it("never jumps, also not at midnight", () => {
  const second = 1 / 3600;
  for (const look of all) {
    for (let hour = 0; hour < 24; hour += 0.05) {
      const [a, b] = [atHour(look, hour - second), atHour(look, hour)];
      const [p, q] = [a.look.light.from, b.look.light.from];
      const length = Math.hypot(...p);
      const turned = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / length;
      expect(turned, `the light at ${hour}`).toBeLessThan(0.002);
      expect(Math.abs(a.look.light.strength - b.look.light.strength)).toBeLessThan(0.005);
      expect(Math.abs(a.look.fill - b.look.fill)).toBeLessThan(0.002);
      expect(q[1], "the light is always above the table").toBeGreaterThan(0);
    }
  }
  // Longer than the usual 5 seconds, because it looks at every landscape and there are more all the time.
}, 30_000);

it("lets a firefly come, rest and go", () => {
  expect(flight(0).glow).toBe(0);
  expect(flight(1).glow).toBe(0);
  expect(flight(0.5)).toEqual({ glow: 1, away: 0 });
});

const garden = {
  topOf: (id: number, target: import("three").Vector3) => (id < 9 ? target.set(0.9, 0.8, id / 10) : undefined),
  heightAt: () => 0.5,
};

function brightest(flies: ReturnType<typeof createFireflies>) {
  return Math.max(...flies.points.geometry.getAttribute("glow").array);
}

it("brings fireflies out at night, keeps them inside the glass, and lets them fade", () => {
  const flies = createFireflies(JAR, 3, garden);
  flies.step([1, 2], 0, 0.05);
  expect(flies.out).toBe(false);
  let seen = 0;
  for (let i = 0; i < 2000; i++) {
    flies.step([1, 2, 3, 4, 5, 6, 7], 1, 0.05);
    seen = Math.max(seen, brightest(flies));
    const at = flies.points.geometry.getAttribute("position");
    for (let fly = 0; fly < MOST_FIREFLIES; fly++) {
      const y = at.getY(fly);
      if (y === 0) continue;
      expect(y).toBeGreaterThan(0.5);
      expect(y).toBeLessThanOrEqual(JAR.shoulder);
      expect(Math.hypot(at.getX(fly), at.getZ(fly))).toBeLessThan(innerRadiusAt(JAR, y));
    }
  }
  expect(seen).toBeGreaterThan(0.6);
  // Every plant is taken away, and morning comes.
  const before = brightest(flies);
  flies.step([], 1, 0.05);
  expect(brightest(flies)).toBeGreaterThan(before * 0.8);
  for (let i = 0; i < 200; i++) flies.step([], 0, 0.05);
  expect(flies.out).toBe(false);
});

it("keeps fireflies still for those who prefer it", () => {
  const flies = createFireflies(JAR, 3, garden, true);
  flies.step([1, 2, 3], 1, 1);
  expect(flies.out).toBe(false);
  expect(brightest(flies)).toBeGreaterThan(0.3);
  const at = flies.points.geometry.getAttribute("position").array.slice(0, 3);
  flies.step([1, 2, 3], 1, 1);
  expect(flies.points.geometry.getAttribute("position").array.slice(0, 3)).toEqual(at);
});

it("lets a night come after a landscape that is a dusk, and leaves other dark ones as they are", () => {
  const dusk = LANDSCAPES.get("lighthouse-dusk")!;
  expect(atHour(dusk, 12.5).look).toBe(dusk);
  expect(atHour(dusk, 23).look.light.strength).not.toBe(dusk.light.strength);
  const always = LANDSCAPES.get("lighthouse-rock")!;
  expect(atHour(always, 23).look).toBe(always);
});

it("gives a night to a day whose sky is dark, and to nothing that is dark by design", () => {
  const daylit = all.filter((look) => look.daylit);
  expect(daylit.length).toBeGreaterThan(5);
  // The word is only for places that would be taken for night, and not for caves or stars.
  for (const look of daylit) {
    expect(isDark(look), look.label).toBe(true);
    expect([look.sky?.stars, look.indoors === "cave"], look.label).toEqual([undefined, false]);
  }
});
