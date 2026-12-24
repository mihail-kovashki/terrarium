import { describe, expect, it, vi } from "vitest";
import { createSpoon } from "../src/app/spoon";
import { MATERIALS } from "../src/materials";
import { OWN_GROUND, surfaceAt, type Bed } from "../src/sim/layers";
import { createSoil, soilHeight } from "../src/sim/soil";
import { scoop, spoonOf, tip } from "../src/sim/spoon";

const soil = createSoil(1);
const bare: Bed = { soil, layers: [], scatter: [], lines: [], furrows: [], trails: [] };
const sum = ({ soil }: Bed) => soil.heights.reduce((all, height) => all + height, 0);
const [here, there] = [{ x: -0.4, z: 0, reach: 0.3 }, { x: 0.4, z: 0.1, reach: 0.3 }];
const middle = (soil.heights.length - 1) / 2;
const sand = () => tip(bare, spoonOf("sand", 0.3), { x: 0, z: 0, reach: 0.3 });

describe("a spoonful", () => {
  it("leaves a hollow and makes a heap of the same size", () => {
    const { bed, load } = scoop(bare, here, 1);
    expect(load.material).toBe(OWN_GROUND);
    expect(soilHeight(bed.soil, here.x, here.z)).toBeLessThan(soilHeight(soil, here.x, here.z) - 0.05);
    const after = tip(bed, load, there);
    expect(soilHeight(after.soil, there.x, there.z)).toBeGreaterThan(soilHeight(soil, there.x, there.z) + 0.05);
    expect(Math.abs(sum(after) - sum(bare))).toBeLessThan(load.amount * 0.05);
    expect(after.layers).toEqual([]);
  });

  it("carries what lay on top", () => {
    const bed = sand();
    expect(surfaceAt(bed.layers, middle)).toBe("sand");
    const { load } = scoop(bed, { x: 0, z: 0, reach: 0.2 }, 1);
    expect(load.material).toBe("sand");
  });

  it("lays the jar's own ground over sand", () => {
    const { bed, load } = scoop(sand(), here, 1);
    const after = tip(bed, load, { x: 0, z: 0, reach: 0.3 });
    expect(surfaceAt(after.layers, middle)).toBe(OWN_GROUND);
  });
});

function hold(room = true) {
  let bed = bare;
  const finish = vi.fn();
  const spoon = createSpoon({
    bed: () => bed,
    reshape: (next) => {
      if (room) bed = next;
      return room;
    },
    change: (next) => void (bed = next),
    finish,
    material: () => MATERIALS.find(({ name }) => name === "sand")!,
    reach: () => 0.3,
  });
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) spoon.step(1 / 60);
  };
  return { spoon, finish, wait, bed: () => bed };
}

describe("working with the spoon", () => {
  it("carries ground in one drag, as one step", () => {
    const { spoon, finish, wait, bed } = hold();
    spoon.press(here);
    spoon.move(there);
    spoon.release();
    wait(1);
    expect(finish.mock.calls).toEqual([[bare, "Moved a spoonful"]]);
    expect(soilHeight(bed().soil, there.x, there.z)).toBeGreaterThan(soilHeight(soil, there.x, there.z) + 0.05);
    expect(spoon.busy).toBe(false);
  });

  it("adds one with a click, and leaves nothing behind when it was only held", () => {
    const { spoon, finish, wait, bed } = hold();
    spoon.press({ x: 0, z: 0 });
    wait(0.5);
    spoon.release();
    expect(bed()).toBe(bare);
    expect(finish).not.toHaveBeenCalled();
    spoon.press({ x: 0, z: 0 });
    wait(0.05);
    spoon.release();
    spoon.settle();
    expect(surfaceAt(bed().layers, middle)).toBe("sand");
    expect(finish).toHaveBeenCalledTimes(1);
  });

  it("finishes what was already let go, also when something else is cancelled", () => {
    const { spoon, finish, bed } = hold();
    spoon.press(here);
    spoon.move(there);
    spoon.release();
    spoon.cancel();
    expect(finish).toHaveBeenCalledTimes(1);
    expect(soilHeight(bed().soil, there.x, there.z)).toBeGreaterThan(soilHeight(soil, there.x, there.z) + 0.05);
  });

  it("takes ground out of the jar beside it, and puts everything back when cancelled", () => {
    const { spoon, finish, bed } = hold();
    spoon.press(here);
    spoon.move(there);
    spoon.cancel();
    expect(bed()).toBe(bare);
    spoon.press(here);
    spoon.move(there);
    spoon.move(undefined);
    spoon.release();
    expect(finish.mock.calls).toEqual([[bare, "Took out a spoonful"]]);
    expect(sum(bed())).toBeLessThan(sum(bare));
  });
});
