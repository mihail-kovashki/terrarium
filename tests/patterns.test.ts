import { describe, expect, it } from "vitest";
import { patternLines, type PatternName } from "../src/sim/patterns";
import { createSoil } from "../src/sim/soil";

describe("patterns of the stick", () => {
  const soil = createSoil(1);
  it.each<PatternName>(["peaks", "flames", "petals"])("repeats %s evenly, and no deeper than asked", (name) => {
    const lines = patternLines(soil, { name, count: 8, depth: 0.2, along: 0.9 });
    const each = lines.length / 8;
    expect(Number.isInteger(each)).toBe(true);
    expect(lines[0]![0]).toBeCloseTo(0.9, 3);
    for (let i = each; i < lines.length; i++) {
      const gone = (lines[i]![0]! - lines[i - each]![0]! + 1) % 1;
      expect(gone).toBeCloseTo(1 / 8, 3);
    }
    for (const line of lines) {
      for (let i = 0; i < line.length; i += 3) {
        expect(line[i + 2]! - line[i + 1]!).toBeGreaterThanOrEqual(-1e-4);
        expect(line[i + 2]! - line[i + 1]!).toBeLessThanOrEqual(0.2 + 2e-4);
      }
    }
  });
});
