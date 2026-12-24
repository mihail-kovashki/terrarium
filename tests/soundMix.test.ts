import { describe, expect, it } from "vitest";
import { LAYERS, mixOf } from "../src/app/soundMix";
import { LANDSCAPES, landscapeOf } from "../src/landscape";
import { atSeason, middleOf, type SeasonName } from "../src/render/seasons";

const at = (name: string, hour?: number, water = false) => mixOf(landscapeOf(name), { hour, water }).layers;
const forestIn = (season: SeasonName, hour: number) => mixOf(atSeason(landscapeOf("forest"), middleOf(season)), { hour, water: false }).layers;

describe("the sound of a place", () => {
  it("keeps every layer between nothing and all of it, and never jumps", () => {
    for (const [name, look] of LANDSCAPES) {
      let before = mixOf(look, { hour: 0, water: true }).layers;
      for (let hour = 0.1; hour <= 24; hour += 0.1) {
        const { layers } = mixOf(look, { hour: hour % 24, water: true });
        const wrong = LAYERS.filter((layer) => !(layers[layer] >= 0 && layers[layer] <= 1 && Math.abs(layers[layer] - before[layer]) < 0.15));
        if (wrong.length > 0) expect.fail(`${name} at ${hour.toFixed(1)}: ${wrong.join()}`);
        before = layers;
      }
    }
  });

  it("lets everything be heard that a landscape names, at some hour", () => {
    for (const [name, look] of LANDSCAPES) {
      for (const sound of look.sounds ?? []) {
        const most = Math.max(...[6, 12, 17, 23].map((hour) => mixOf(look, { hour, water: true }).layers[sound]));
        expect(most, `${name} ${sound}`).toBeGreaterThan(0.5);
      }
    }
  });

  it("has no creatures before something grows, and all the rest", () => {
    for (const [name, look] of LANDSCAPES) {
      const [bare, grown] = [false, true].map((grown) => mixOf(look, { hour: 6.5, water: true, grown }).layers) as [ReturnType<typeof at>, ReturnType<typeof at>];
      for (const layer of LAYERS) {
        const creature = ["birds", "bees", "grasshoppers", "crickets", "frogs", "owl"].includes(layer);
        expect(bare[layer], `${name} ${layer}`).toBe(creature ? 0 : grown[layer]);
      }
    }
  });

  it("has birds at dawn, fewer at noon, and an owl at night", () => {
    expect(at("forest", 6.5).birds).toBeGreaterThan(at("forest", 13).birds);
    expect(at("forest", 13).birds).toBeGreaterThan(0.2);
    expect(at("forest", 23).birds).toBe(0);
    expect(at("forest", 23).owl).toBeGreaterThan(0.5);
    expect(at("forest", 13).owl).toBe(0);
  });

  it("sounds like day by itself, and like night where it is always dark", () => {
    expect(at("wildflower-meadow").bees).toBeGreaterThan(0.5);
    expect(at("firefly-glade", 13).crickets).toBe(at("firefly-glade").crickets);
    // The shade of a wood is not a night.
    expect(at("moss-temple", 13).owl).toBe(0);
  });

  it("sounds like day by day under a sky that is only dark, and like night at night", () => {
    const [noon, night] = [13, 23].map((hour) => at("before-rain", hour, true));
    expect(noon!.birds).toBeGreaterThan(0.1);
    expect([noon!.owl, noon!.crickets, noon!.frogs]).toEqual([0, 0, 0]);
    expect(night!.owl).toBeGreaterThan(0.3);
  });

  it("has frogs only where there is water", () => {
    expect(at("lily-pond", 23, true).frogs).toBeGreaterThan(0.5);
    expect(at("lily-pond", 23, false).frogs).toBe(0);
    expect(at("tide-pools", 23, true).frogs).toBe(0);
  });

  it("hears a waterfall, and not the brook that feeds it", () => {
    const { waterfall, stream } = at("maple-falls");
    expect(waterfall).toBe(1);
    expect(stream).toBe(0);
    expect(at("mountain-stream").waterfall).toBe(0);
  });

  it("follows the season", () => {
    expect(forestIn("spring", 13).birds).toBeGreaterThan(forestIn("autumn", 13).birds);
    expect(forestIn("autumn", 13).leaves).toBeGreaterThan(forestIn("summer", 13).leaves);
    const winter = forestIn("winter", 6.5);
    expect(winter.wind).toBeGreaterThan(0.3);
    for (const layer of ["birds", "bees", "crickets", "leaves", "owl"] as const) expect(winter[layer]).toBe(0);
  });

  it("has only drops in a cave, only water below it, and nothing on the moon", () => {
    const heard = (name: string) => LAYERS.filter((layer) => at(name, 13, true)[layer] > 0);
    expect(heard("glow-cave")).toEqual(["drips"]);
    expect(heard("sunken-reef")).toEqual(["underwater"]);
    expect(heard("moon-garden")).toEqual([]);
  });
});
