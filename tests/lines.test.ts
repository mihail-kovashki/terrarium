import { describe, expect, it } from "vitest";
import { digOut, pour, spread, type Bed } from "../src/sim/layers";
import { createDragged, withPoint, type Line } from "../src/sim/lines";
import { deserialize, serialize } from "../src/sim/save";
import { createSoil, SOIL } from "../src/sim/soil";
import { createJar } from "../src/sim/state";
import { FLOOR } from "../src/sim/vessel";

const soil = createSoil(1);
const { vessel } = soil;
const WAY = 7.4;
/** Straight down at one place, in ground that is this high. */
const down = (along: number, from = 0.8, to = 0.4, top = 0.8) => {
  let line: Line = [];
  for (let i = 0; i <= 20; i++) line = withPoint(line, { along, y: from + ((to - from) * i) / 20, top });
  return line;
};
const field = (...lines: Line[]) => {
  const made = createDragged(vessel, WAY);
  made.follow(lines);
  return made;
};
/** How far up what is at a place came from. */
const from = ({ columns, rows, height, offsets }: ReturnType<typeof field>, along: number, y: number) => {
  const row = Math.floor(((y - FLOOR) / height) * rows);
  return offsets[(row * columns + (Math.floor(along * columns) % columns)) * 2 + 1]!;
};

describe("lines drawn with the stick", () => {
  it("drags what is above down along the line, and leaves the rest alone", () => {
    const drawn = field(down(0.3));
    expect(from(drawn, 0.3, 0.6)).toBeGreaterThan(0.05);
    expect(from(drawn, 0.33, 0.6)).toBe(0);
    expect(from(drawn, 0.3, 0.2)).toBe(0);
  });

  it("meets itself where the way around begins", () => {
    const [here, there] = [field(down(0)), field(down(0.5))];
    expect(from(here, 0, 0.6)).toBeCloseTo(from(there, 0.5, 0.6), 2);
    expect(from(here, 0.9999, 0.6)).toBeGreaterThan(0.05);
  });

  it("never drags down what was poured later", () => {
    const { columns, rows, height, offsets } = field(down(0.3), down(0.31), down(0.3));
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const y = FLOOR + ((row + 0.5) * height) / rows;
        const up = offsets[(row * columns + column) * 2 + 1]!;
        if (y > 0.8) expect(up).toBe(0);
        // Nor so close to its edge that grains of it would show.
        else expect(y + up).toBeLessThanOrEqual(Math.max(0.78, y) + 1e-6);
      }
    }
  });

  it("gives the same picture point by point as all at once, and forgets what is undone", () => {
    const [first, second] = [down(0.2), down(0.25, 0.7, 0.3)];
    const step = createDragged(vessel, WAY);
    for (let i = 3; i <= first.length; i += 3) step.follow([first.slice(0, i)]);
    for (let i = 3; i <= second.length; i += 3) step.follow([first, second.slice(0, i)]);
    expect(step.offsets).toEqual(field(first, second).offsets);
    step.follow([first]);
    expect(step.offsets).toEqual(field(first).offsets);
    step.follow([]);
    expect(step.offsets.every((offset) => offset === 0)).toBe(true);
  });
});

describe("layers poured at the glass", () => {
  const start: Bed = { soil, layers: [], scatter: [], lines: [down(0.3)], furrows: [], trails: [] };

  it("starts again from the bottom", () => {
    const empty = digOut(start);
    expect(empty.soil.heights.every((height) => height === SOIL.lowest)).toBe(true);
    expect(empty).toMatchObject({ layers: [], lines: [] });
  });

  it("covers everything, and lies flatter than what was below", () => {
    let bed = digOut(start);
    for (let i = 0; i < 20; i++) bed = pour(bed, "sand", { x: 0.8, z: 0, reach: 0.4, strength: 0.4, seconds: 1 / 30, level: 0 });
    const range = ({ soil: { heights } }: Bed) => Math.max(...heights) - Math.min(...heights);
    const heap = range(bed);
    for (let i = 0; i < 30; i++) bed = spread(bed, "ochre-sand", 0.005);
    expect(bed.layers.map(({ material }) => material)).toEqual(["sand", "ochre-sand"]);
    expect(Math.min(...bed.layers[1]!.thickness)).toBeGreaterThan(0.01);
    expect(range(bed)).toBeLessThan(heap);
  });

  it("saves lines exactly", () => {
    const state = createJar(1, 0);
    state.lines = [down(0.3), down(0.9999)];
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
  });
});
