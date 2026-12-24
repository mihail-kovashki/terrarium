import { describe, expect, it } from "vitest";
import { addCut, newBonsai, readBonsai, takeBack, writeBonsai } from "../src/sim/bonsai/keep";
import { bonsaiShape } from "../src/sim/bonsai/shape";
import { beyond, growLimbs, LEAST_TRUNK, radiusAt, STARTS_AT, STEP, WIRE_STAYS, type Deed, type Limb } from "../src/sim/bonsai/tree";
import { DAY_MS } from "../src/sim/growth";

const SEED = 11;
const NOW = STARTS_AT;
const byName = (limbs: readonly Limb[]) => new Map(limbs.map((limb) => [limb.name, limb]));
/** The longest branch on the trunk. */
const branchOf = (limbs: readonly Limb[]) => limbs.filter(({ order }) => order === 1).sort((a, b) => b.length - a.length)[0]!;
const cut = (limb: string, from: number, at = NOW): Deed => ({ do: "cut", at, limb, from });

describe("a bonsai", () => {
  const young = growLimbs(SEED, [], NOW);
  const branch = branchOf(young);

  it("is the same for the same seed, age and deeds, and drawn within its budget", () => {
    const deeds = [cut(branch.name, 0.2)];
    expect(growLimbs(SEED, deeds, NOW + DAY_MS)).toEqual(growLimbs(SEED, deeds, NOW + DAY_MS));
    for (const seed of [1, 2, 3, SEED]) {
      const { indices, positions } = bonsaiShape(growLimbs(seed, [], NOW), seed, NOW);
      expect(positions.every(Number.isFinite)).toBe(true);
      expect(indices.length / 3).toBeLessThan(40_000);
    }
  });

  it("grows only at its tips: nothing that is there ever moves, thins or goes", () => {
    const deeds = [cut(branch.name, 0.2), cut("0", 0.8)];
    const before = growLimbs(SEED, deeds, NOW + 5 * DAY_MS);
    const after = byName(growLimbs(SEED, deeds, NOW + 90 * DAY_MS));
    for (const limb of before) {
      const later = after.get(limb.name)!;
      expect(later, limb.name).toBeDefined();
      expect(later.length).toBeGreaterThanOrEqual(limb.length);
      // All but the tip, which was between two points.
      limb.path.slice(0, -1).forEach((point, i) => expect(later.path[i]).toEqual(point));
      expect(radiusAt(later, 0, NOW + 90 * DAY_MS)).toBeGreaterThanOrEqual(radiusAt(limb, 0, NOW + 5 * DAY_MS));
    }
  });

  it("loses what is beyond a cut and nothing else", () => {
    const at = young.indexOf(branch);
    const gone = beyond(young, at, 0.2);
    expect(gone.size).toBeGreaterThan(0);
    const after = byName(growLimbs(SEED, [cut(branch.name, 0.2)], NOW));
    young.forEach((limb, i) => {
      if (i === at) expect(after.get(limb.name)!.length).toBe(0.2);
      else expect(after.has(limb.name), limb.name).toBe(!gone.has(i));
    });
  });

  it("sprouts from a cut after a day or two, and grows denser but not back to all it was", () => {
    const deeds = [cut(branch.name, 0.2)];
    const shoots = (days: number) => growLimbs(SEED, deeds, NOW + days * DAY_MS).filter(({ name }) => name.startsWith(`${branch.name}~`));
    expect(shoots(0.2)).toHaveLength(0);
    expect(shoots(2).length).toBeGreaterThan(0);
    const long = Math.max(...shoots(200).filter(({ name }) => /~1[a-d]$/.test(name)).map(({ length }) => length));
    expect(long).toBeLessThan(branch.length - 0.2);
    const twigs = (from: readonly Deed[]) => growLimbs(SEED, from, NOW + 40 * DAY_MS).filter(({ name, foot }) => name.startsWith(branch.name) && name.split(/[/~+]/).length === 3 && foot < 0.2).length;
    expect(twigs(deeds)).toBeGreaterThan(twigs([]));
  });

  it("does not bring back a branch that was taken off at its foot", () => {
    const later = growLimbs(SEED, [cut(branch.name, 0.012)], NOW + 200 * DAY_MS);
    expect(later.filter(({ name }) => name.startsWith(branch.name) && name !== branch.name && /^[/~+]/.test(name.slice(branch.name.length)))).toHaveLength(0);
  });

  it("always comes back, however low its trunk is cut", () => {
    const bare = growLimbs(SEED, [cut("0", LEAST_TRUNK)], NOW + 60 * DAY_MS);
    expect(bare.length).toBeGreaterThan(30);
  });

  it("stays as it was bent when the wire has gone, with all that grows on it", () => {
    const wire: Deed = { do: "wire", at: NOW, limb: branch.name, turn: 0, rise: -0.5 };
    const bent = byName(growLimbs(SEED, [wire], NOW)).get(branch.name)!;
    expect(bent.wiredAt).toBe(NOW);
    expect(bent.path.at(-1)![1]).toBeLessThan(branch.path.at(-1)![1] - 0.05);
    const later = byName(growLimbs(SEED, [wire], NOW + WIRE_STAYS + 1)).get(branch.name)!;
    expect(later.wiredAt).toBeUndefined();
    expect(later.path[5]).toEqual(bent.path[5]);
    expect(bent.path).toHaveLength(Math.ceil(bent.length / STEP - 1e-6) + 1);
  });

  it("stays small when it is clipped over and over", () => {
    let deeds: Deed[] = [];
    for (let visit = 0; visit < 20; visit++) {
      const at = NOW + visit * 7 * DAY_MS;
      const twigs = growLimbs(SEED, deeds, at).filter(({ order, length }) => order >= 2 && length > 0.03);
      for (const { name, length, regrows } of twigs) deeds = addCut(deeds, { do: "cut", at, limb: name, from: length * 0.6 }, regrows);
    }
    const end = NOW + 150 * DAY_MS;
    const limbs = growLimbs(SEED, deeds, end);
    console.info(`${deeds.length} snips, ${JSON.stringify(deeds).length} bytes, ${limbs.length} limbs, ${bonsaiShape(limbs, SEED, end).indices.length / 3} triangles`);
    expect(bonsaiShape(limbs, SEED, end).indices.length / 3).toBeLessThan(60_000);
  });

  it("is kept by seed, age and deeds, and refuses anything else", () => {
    const bonsai = { ...newBonsai(SEED, 5), deeds: [cut("0/1", 0.1)] };
    expect(readBonsai(writeBonsai(bonsai))).toEqual(bonsai);
    for (const text of ["", "{}", "null", '{"version":2}', writeBonsai(bonsai).replace('"cut"', '"burn"')]) expect(readBonsai(text)).toBeUndefined();
  });

  it("takes back a whole stroke at once", () => {
    const deeds = [cut("0/1", 0.1, 1), cut("0/2", 0.1, 2), cut("0/3", 0.1, 2)];
    expect(takeBack(deeds)).toEqual({ left: deeds.slice(0, 1), taken: deeds.slice(1) });
    expect(takeBack([])).toEqual({ left: [], taken: [] });
  });
});
