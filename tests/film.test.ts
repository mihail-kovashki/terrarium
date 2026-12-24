import { expect, it } from "vitest";
import { FILMS, filmSize } from "../src/app/film";
import { innermost } from "../src/app/filmSound";
import { mp4, type Coded } from "../src/app/mp4";

it("ends every film where it began", () => {
  const { turn, day, year } = FILMS;
  expect(turn.at(1).turned).toBeCloseTo(Math.PI * 2);
  expect(day.at(1).hour).toBeCloseTo(day.at(0).hour!);
  expect(year.at(1).year).toBeCloseTo(year.at(0).year!);
  // No season is skipped, and none runs backwards.
  for (let i = 1; i < 100; i++) expect(year.at(i / 100).year).toBeGreaterThan(year.at((i - 1) / 100).year!);
});

it("chooses a size that every phone can play", () => {
  expect(filmSize(1)).toEqual({ width: 1080, height: 1080 });
  expect(filmSize(4 / 5)).toEqual({ width: 1080, height: 1350 });
  for (const ratio of [0.4, 0.8, 1, 1.38, 1.6, 2.4]) {
    const { width, height } = filmSize(ratio);
    expect(width % 2 + height % 2).toBe(0);
    expect(Math.ceil(width / 16) * Math.ceil(height / 16)).toBeLessThanOrEqual(8192);
    expect(width / height).toBeCloseTo(ratio, 1);
  }
});

const read = (file: Uint8Array) => {
  const view = new DataView(file.buffer);
  const find = (name: string) => {
    const letters = [...name].map((letter) => letter.charCodeAt(0));
    return file.findIndex((_, i) => letters.every((letter, j) => file[i + j] === letter)) + 4;
  };
  return { find, at: (name: string, offset: number) => view.getUint32(find(name) + offset) };
};
const film = (order: number[]) => {
  const pictures: Coded[] = order.map((index, i) => ({ data: new Uint8Array([200 + i, 1, 2]), key: i === 0, index }));
  return mp4({ width: 64, height: 48, rate: 30, codec: { name: "avc1", description: new Uint8Array([1, 2]) }, pictures });
};

it("says where the pictures are in the file", () => {
  const file = film([0, 1, 2]);
  const { find, at } = read(file);
  expect(file[at("stco", 8)]).toBe(200);
  expect(at("stco", 8)).toBe(find("mdat"));
  expect(at("stsz", 8)).toBe(3);
  expect(at("mdhd", 16) / at("mdhd", 12)).toBeCloseTo(3 / 30);
  expect(find("ctts")).toBe(3);
});

it("shows pictures in order when they were not coded in order", () => {
  const { at } = read(film([0, 2, 1, 3]));
  const shown = [0, 1, 2, 3].map((i) => i * 512 + at("ctts", 12 + i * 8) - at("elst", 12));
  expect(shown).toEqual([0, 1024, 512, 1536]);
});

it("puts pictures and sound side by side, and starts the sound where the film begins", () => {
  const packets = Array.from({ length: 100 }, (_, i) => new Uint8Array([100, i]));
  const pictures: Coded[] = Array.from({ length: 60 }, (_, index) => ({ data: new Uint8Array([200, index]), key: index === 0, index }));
  const file = mp4({
    width: 64, height: 48, rate: 30, codec: { name: "avc1", description: new Uint8Array([1]) }, pictures,
    sound: { codec: { name: "mp4a", description: new Uint8Array([0x11, 0x90]) }, rate: 48_000, each: 1024, before: 4096, packets },
  });
  const view = new DataView(file.buffer);
  const tables = [...file.keys()].filter((i) => String.fromCharCode(...file.subarray(i, i + 4)) === "stco").map((i) => i + 4);
  const [seen, heard] = tables.map((at) => Array.from({ length: view.getUint32(at + 4) }, (_, i) => view.getUint32(at + 8 + i * 4))) as [number[], number[]];
  // A second of pictures, the sound of that second, and so on.
  expect(seen.map((at) => [...file.subarray(at, at + 2)])).toEqual([[200, 0], [200, 30]]);
  expect(heard.map((at) => [...file.subarray(at, at + 2)])).toEqual([[100, 0], [100, 47], [100, 94]]);
  expect(seen[1]).toBeGreaterThan(heard[0]!);
  expect(read(file).at("elst", 8)).toBe(60 * 512);
  expect(read(file).at("elst", 12)).toBe(4096);
});

it("finds what a decoder needs in what Safari says about its sound", () => {
  // Word for word from WebKit on macOS 27.2.
  const safari = Uint8Array.from("0380808022000000048080801440140018000000000000000000000005808080021190068080800102".match(/../g)!, (two) => parseInt(two, 16));
  expect([...innermost(safari)]).toEqual([0x11, 0x90]);
  expect([...innermost(new Uint8Array([0x11, 0x90]))]).toEqual([0x11, 0x90]);
});
