import { describe, expect, it } from "vitest";
import { LANDSCAPES, newJar, vesselOf } from "../src/landscape";
import { MATERIALS } from "../src/materials";
import { openJar } from "../src/app/storage";
import { MOST_LAYERS, OWN_GROUND, surfaceAt } from "../src/sim/layers";
import { deserialize, serialize } from "../src/sim/save";
import { SOIL } from "../src/sim/soil";

const withArt = [...LANDSCAPES].filter(([, { art }]) => art).map(([name]) => name);

describe("landscapes with layers of their own", () => {
  it("has some, and only gives them to jars that ask", () => {
    expect(withArt.length).toBeGreaterThan(3);
    for (const name of LANDSCAPES.keys()) expect(newJar(name, 3, 0)).toMatchObject({ layers: [], lines: [] });
  });

  it.each(withArt)("fills %s from the bottom to its own ground", (name) => {
    const jar = newJar(name, 3, 0, vesselOf(name), true);
    expect(jar.layers.length).toBeLessThanOrEqual(MOST_LAYERS - 4);
    for (const { material } of jar.layers) expect([OWN_GROUND, ...MATERIALS.map((one) => one.name)]).toContain(material);
    jar.soil.heights.forEach((height, at) => {
      const whole = jar.layers.reduce<number>((sum, { thickness }) => sum + thickness[at]!, SOIL.lowest);
      expect(Math.abs(whole - height)).toBeLessThan(0.002);
      if (height > SOIL.lowest + 0.01) expect(surfaceAt(jar.layers, at)).toBe(OWN_GROUND);
    });
    expect(deserialize(serialize(jar), 0)).toEqual({ ok: true, state: jar });
  });

  it("does not keep one that nobody touched when another is opened", () => {
    const items = new Map<string, string>();
    const store = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
    const jar = openJar(() => store, 0, 5);
    jar.save(jar.state);
    const art = newJar(withArt[0]!, 3, 0, vesselOf(withArt[0]!), true);
    expect(jar.open(serialize(art), jar.state, 0)).toBe("opened");
    const next = openJar(() => store, 0, 6);
    expect(next.open(serialize(newJar("forest", 4, 0)), next.state, 0)).toBe("opened");
    expect(openJar(() => store, 0, 7).shelf(0)).toEqual([]);
  });
});
