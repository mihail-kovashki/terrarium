import { describe, expect, it } from "vitest";
import type { Measured } from "../src/render/measure";
import { canWrite, widthOf, write } from "../src/app/sketch/lettering";
import { chooseModels, labelOf } from "../src/app/sketch/models";
import { createPencil, evenly } from "../src/app/sketch/pencil";
import { hullOf } from "../src/app/sketch/page";
import { chooseLines, smoothLine, traceLines } from "../src/app/sketch/trace";
import { placementOf, type Item } from "../src/sim/items";
import { SPECIES } from "../src/sim/species";
import { LANDSCAPES } from "../src/landscape";

/** A thing, 40 by 40, in the middle of nothing. */
function square(): Measured {
  const [width, height] = [80, 80];
  const all = width * height;
  const seen: Measured = { width, height, part: new Uint32Array(all), thing: new Uint16Array(all), depth: new Float32Array(all).fill(Infinity), facing: new Float32Array(all * 3) };
  for (let y = 20; y < 60; y++) {
    for (let x = 20; x < 60; x++) {
      const at = y * width + x;
      seen.part[at] = 2;
      seen.thing[at] = 2;
      seen.depth[at] = 5;
      seen.facing[at * 3 + 2] = 1;
    }
  }
  return seen;
}

/** Notes down what a pencil does instead of drawing it. */
function paper() {
  const done: string[] = [];
  const note = (name: string) => (...numbers: number[]) => void done.push(`${name} ${numbers.map((one) => one.toFixed(3)).join(" ")}`);
  const ink = { beginPath: () => {}, stroke: () => {}, moveTo: note("from"), lineTo: note("to") };
  return { ink: ink as unknown as CanvasRenderingContext2D, done };
}

const item = (id: number, kind: string, more: Partial<Item> = {}): Item =>
  ({ ...placementOf({ x: 0, z: 0, turn: 0, scale: 1 } as Item), id, kind, seed: id, age: id * 1000, put: null, trim: null, moss: 0, cut: null, model: null, group: null, ...more }) as Item;

describe("a page from a sketchbook", () => {
  it("finds the outline of a thing and nothing inside it", () => {
    const lines = traceLines(square());
    const points = lines.flatMap((line) => line.points);
    expect(points.length).toBeGreaterThan(120);
    for (const [x, y] of points) expect(Math.min(Math.abs(x - 20), Math.abs(x - 59), Math.abs(y - 20), Math.abs(y - 59))).toBeLessThanOrEqual(2);
  });

  it("draws a line where colors meet, once it knows them", () => {
    const seen = square();
    const colors = new Uint8ClampedArray(80 * 80 * 4).map((_, i) => ((i >> 2) % 80 < 40 ? 0 : 255));
    const inside = (lines: ReturnType<typeof traceLines>) => lines.flatMap(({ points }) => points).filter(([x, y]) => Math.abs(x - 40) < 3 && y > 25 && y < 55).length;
    expect(inside(traceLines(seen))).toBe(0);
    expect(inside(traceLines(seen, colors))).toBeGreaterThan(20);
  });

  it("leaves out a line right beside a longer one", () => {
    const line = (x: number, length: number) => ({ points: Array.from({ length }, (_, y) => [x, y] as const), weight: 2 });
    expect(chooseLines([line(10, 60), line(11, 40), line(50, 40)], 100, 100, 5).map(({ points }) => points[0]![0])).toEqual([10, 50]);
  });

  it("keeps the ends of a line when it smooths it", () => {
    const steps = Array.from({ length: 50 }, (_, i) => [i, Math.floor(i / 3)] as const);
    const smooth = smoothLine(steps, 9);
    expect(smooth[0]).toEqual([0, 0]);
    expect(smooth.at(-1)).toEqual([49, 16]);
  });

  it("finds the outline around the water", () => {
    const outline = hullOf([[0, 0], [10, 0], [5, 5], [10, 10], [0, 10], [5, 0]]);
    expect(outline).toHaveLength(4);
    expect(outline).not.toContainEqual([5, 5]);
  });

  it("puts points at even distances", () => {
    expect(evenly([[0, 0], [10, 0]], 4)).toEqual([[0, 0], [4, 0], [8, 0], [10, 0]]);
  });

  it("writes the same words the same way each time, and differently for another jar", () => {
    const written = (seed: number) => {
      const { ink, done } = paper();
      write(createPencil(ink, seed), "Fern, day 3", 0, 0, 50);
      return done.join("\n");
    };
    expect(written(4)).toBe(written(4));
    expect(written(4)).not.toBe(written(5));
  });

  it("has a letter for every name in the game, and for names in Bulgarian and most of Europe", () => {
    const names = [...[...SPECIES.values()].map(({ label }) => label), ...[...LANDSCAPES.values()].map(({ label }) => label)];
    for (const name of [...names, "0123456789", "Градината на Щъркела, жълъд, фея, цвят, юли, йод, гьол, ёж, экю, мышь", "Žofia Brontë: Müller’s Çay & Ñandú (façade)!?", "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz"]) {
      expect(canWrite(name), name).toBe(true);
      expect(widthOf(name, 50)).toBeGreaterThan(0);
    }
    expect(canWrite("苔の庭")).toBe(false);
  });

  it("chooses plants that differ, and somebody who lives there", () => {
    const items = [item(1, "moss"), item(2, "fern"), item(3, "fern"), item(4, "poppy"), item(5, "tulip"), item(6, "rock"), item(7, "ornament", { model: "ornament-door-round" }), item(8, "ornament", { model: "ornament-frog-umbrella" })];
    const chosen = chooseModels(items);
    expect(chosen).toHaveLength(3);
    expect(chosen.map(({ kind }) => kind).slice(0, 2)).toEqual(["fern", "poppy"]);
    expect(chosen[0]!.id).toBe(3);
    expect(labelOf(chosen[2]!)).toBe("frog");
    expect(chooseModels([item(6, "rock")])).toEqual([]);
  });
});
