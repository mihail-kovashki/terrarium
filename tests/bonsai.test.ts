import { describe, expect, it } from "vitest";
import { askOf, firstBonsai } from "../src/sim/bonsai/first";
import { addCut, hasOwn, newBonsai, readBonsai, takeBack, writeBonsai } from "../src/sim/bonsai/keep";
import { bonsaiShape, carryAlong, putBack, stillOf, type BonsaiShape } from "../src/sim/bonsai/shape";
import { dayOf, momentsOf } from "../src/sim/bonsai/story";
import { baredAt, potOf, repotted, rootsShown } from "../src/sim/bonsai/pots";
import { rootsShape } from "../src/sim/bonsai/roots";
import { bendTowards } from "../src/bonsai/bend";
import { fallen, hangs, isThere, petalsDown } from "../src/bonsai/year";
import { deedWords, whatGoes } from "../src/bonsai/words";
import { beyond, budsOn, growLimbs, LEAST_TRUNK, pointAt, radiusAt, STARTS_AT, STEP, strippedAt, takesLast, toStrip, WIRE_STAYS, wholeUpTo, type Deed, type Limb } from "../src/sim/bonsai/tree";
import { newsBetween } from "../src/bonsai/news";
import { sproutsAfter } from "../src/sim/bonsai/sprout";
import { HABITS, TREE_KINDS, type TreeKind } from "../src/sim/bonsai/kinds";
import { DAY_MS } from "../src/sim/growth";
import { SEASONS, type SeasonName } from "../src/sim/season";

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
      limb.path.slice(0, -1).forEach((point, i) => point.forEach((value, axis) => expect(later.path[i]![axis]).toBeCloseTo(value, 9)));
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

  it("wakes a few buds behind a tip, and many after a hard cut, with the strongest shoot at the cut", () => {
    const woken = (from: number) => growLimbs(SEED, [cut(branch.name, from)], NOW + 8 * DAY_MS).filter(({ name }) => name.startsWith(`${branch.name}+`) && !name.includes("/", branch.name.length));
    const tip = woken(branch.length * 0.92);
    const hard = woken(branch.length * 0.4);
    expect(tip.length).toBeGreaterThan(1);
    for (const { foot } of tip) expect(foot).toBeGreaterThan(branch.length * 0.92 - 0.15);
    expect(Math.min(...hard.map(({ foot }) => foot))).toBeLessThan(0.1);
    const after = byName(growLimbs(SEED, [cut(branch.name, branch.length * 0.4)], NOW + 60 * DAY_MS));
    expect(after.get(`${branch.name}~1a`)!.length).toBeGreaterThan(after.get(`${branch.name}~1b`)!.length);
  });

  it("runs on at the top and thins inside when it is left alone, and one cut lets the leaves come back", () => {
    const later = NOW + 170 * DAY_MS;
    const [now, wild] = [young, growLimbs(SEED, [], later)];
    expect(wild[0]!.length).toBeGreaterThan(now[0]!.length + 0.2);
    expect(radiusAt(wild[0]!, 0, later)).toBeGreaterThan(radiusAt(now[0]!, 0, NOW) * 1.2);
    const thinnest = (limbs: readonly Limb[]) => Math.max(...limbs.map(({ thin }) => thin));
    expect(thinnest(now)).toBe(0);
    expect(thinnest(wild)).toBeGreaterThan(0.6);
    const brave = [cut("0", 0.7, later)];
    expect(thinnest(growLimbs(SEED, brave, later))).toBeGreaterThan(0.6);
    expect(thinnest(growLimbs(SEED, brave, later + 20 * DAY_MS))).toBeLessThan(0.05);
    // The trunk keeps the strength that it grew.
    expect(radiusAt(growLimbs(SEED, brave, later + DAY_MS)[0]!, 0, later + DAY_MS)).toBeGreaterThanOrEqual(radiusAt(wild[0]!, 0, later));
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
    console.info(`${deeds.length} snips, ${writeBonsai({ ...newBonsai(SEED, 0), deeds }).length} bytes, ${limbs.length} limbs, ${bonsaiShape(limbs, SEED, end).indices.length / 3} triangles`);
    expect(bonsaiShape(limbs, SEED, end).indices.length / 3).toBeLessThan(60_000);
  });

  it("is kept by seed, age and deeds, and refuses anything else", () => {
    const wire: Deed = { do: "wire", at: 9, limb: "0/1", turn: 0.25, rise: -0.5 };
    const deeds = [cut("0/1/2", 0.1234, 7), cut("0/1", 0.1, 7), wire, cut("0/1~1a", 0.02, 9), cut("0/12", 0.3, 9)];
    const bonsai = { ...newBonsai(SEED, 5), deeds };
    expect(readBonsai(writeBonsai(bonsai))).toEqual(bonsai);
    // As the first version wrote it.
    expect(readBonsai(JSON.stringify({ version: 1, ...bonsai }))).toEqual(bonsai);
    for (const text of ["", "{}", "null", '{"version":4}', '{"version":2}', writeBonsai(bonsai).replace('"00/1"', "7"), JSON.stringify({ version: 1, ...bonsai }).replace('"cut"', '"burn"')])
      expect(readBonsai(text), text).toBeUndefined();
  });

  it("is bent the same whether all of it is drawn anew or only the branch", () => {
    const wire: Deed = { do: "wire", at: NOW, limb: branch.name, turn: 0.2, rise: -0.4 };
    const whole = growLimbs(SEED, [wire], NOW);
    const part = growLimbs(SEED, [wire], NOW, branch.name);
    const [first, from] = [whole, part].map((limbs) => limbs.findIndex(({ name }) => name === branch.name)) as [number, number];
    const all = bonsaiShape(whole, SEED, NOW);
    const some = bonsaiShape(part, SEED, NOW, from, all.crown);
    const vertex = all.starts[first * 2]!;
    expect(all.starts[(first + part.length - from) * 2]).toBe(vertex + some.owner.length);
    expect(some.positions).toEqual(all.positions.slice(vertex * 3, vertex * 3 + some.positions.length));
    // The wire that was just put on takes room of its own, and coming off it gives that back.
    const bare = () => bonsaiShape(growLimbs(SEED, [], NOW), SEED, NOW, 0, all.crown);
    const plain = growLimbs(SEED, [], NOW, branch.name);
    const again = bonsaiShape(plain, SEED, NOW, from, all.crown);
    expect(bare().owner.length).toBeLessThan(all.owner.length);
    // One by one, because a comparison of such long lists would take seconds.
    const same = (one: BonsaiShape, other: BonsaiShape) =>
      (["positions", "normals", "colors", "grain", "along", "owner", "indices", "starts"] as const).filter((name) => one[name].length !== other[name].length || one[name].some((value, i) => value !== other[name][i]));
    expect(same(putBack(bare(), some, first), all)).toEqual([]);
    expect(same(putBack(putBack(bare(), some, first), some, first), all)).toEqual([]);
    expect(same(putBack(putBack(bare(), some, first), again, first), bare())).toEqual([]);
  });

  it("carries along what stands on a trunk that bends, hardly anywhere else than it belongs", () => {
    const bent = growLimbs(SEED, [{ do: "wire", at: NOW, limb: "0", turn: 0.4, rise: -0.1 }], NOW, "0");
    const shape = bonsaiShape(young, SEED, NOW);
    const still = stillOf(shape, young);
    const quick = putBack(shape, bonsaiShape(bent.slice(0, 1), SEED, NOW, 0, shape.crown), 0);
    carryAlong(quick, still, bent, 1, bent.length);
    const exact = bonsaiShape(bent, SEED, NOW, 0, shape.crown);
    const off: number[] = [];
    let moved = 0;
    bent.forEach((_, i) => {
      const [a, b] = [quick.starts[i * 2]! * 3, exact.starts[i * 2]! * 3];
      const size = quick.starts[i * 2 + 2]! * 3 - a;
      // Now and then, a leaf more or less finds room on a limb.
      if (size !== exact.starts[i * 2 + 2]! * 3 - b) return;
      for (let v = 0; v < size; v += 3) {
        const far = (one: Float32Array, at: number, other: Float32Array, to: number) => Math.hypot(one[at]! - other[to]!, one[at + 1]! - other[to + 1]!, one[at + 2]! - other[to + 2]!);
        off.push(far(quick.positions, a + v, exact.positions, b + v));
        moved = Math.max(moved, far(exact.positions, b + v, still.positions, still.starts[i * 2]! * 3 + v));
      }
    });
    off.sort((a, b) => a - b);
    expect(off.length).toBeGreaterThan(exact.owner.length * 0.9);
    expect(moved).toBeGreaterThan(0.1);
    expect(off[Math.floor(off.length * 0.95)]).toBeLessThan(0.01);
  });

  it("takes a whole branch where one cuts close to the bark, and says so before", () => {
    const [trunk, i] = [young[branch.parent]!, young.indexOf(branch)];
    const close = wholeUpTo(branch, trunk, NOW);
    // What one sees of a branch begins at the bark of the trunk.
    expect(close).toBeGreaterThan(radiusAt(trunk, branch.foot, NOW));
    expect(close).toBeLessThan(branch.length / 2);
    expect(whatGoes(young, { limb: i, from: 0.01 }, NOW)).toMatch(/^The whole branch, for good: /);
    expect(whatGoes(young, { limb: i, from: close + 0.05 }, NOW)).not.toMatch(/whole/);
  });

  it("follows the hand slowly, thick wood slower than thin, and never away from it", () => {
    // A screen that looks straight along z, 500 pixels for each unit.
    const project = (x: number, y: number) => [x * 500, -y * 500] as const;
    const reach = (limb: Limb, dx: number, dy: number, seconds: number) => {
      const from = limb.length * 0.8;
      const begin = project(...(pointAt(limb, from).slice(0, 2) as [number, number]));
      let bent = { turn: 0, rise: 0 };
      let held = limb;
      for (let t = 0; t < seconds; t += 0.05) {
        bent = bendTowards(bent, { limb: held, from, hand: [begin[0] + dx, begin[1] + dy], now: NOW, seconds: 0.05, project });
        held = byName(growLimbs(SEED, [{ do: "wire", at: NOW, limb: limb.name, ...bent }], NOW, limb.name)).get(limb.name)!;
      }
      const end = project(...(pointAt(held, from).slice(0, 2) as [number, number]));
      return [end[0] - begin[0], end[1] - begin[1]] as const;
    };
    const twig = young.filter(({ order, length }) => order === 2 && length > 0.1)[0]!;
    expect(reach(branch, 0, 40, 0.3)[1]).toBeLessThan(25);
    expect(reach(branch, 0, 40, 3)[1]).toBeGreaterThan(20);
    expect(reach(twig, 0, 15, 0.3)[1] / 15).toBeGreaterThan(reach(branch, 0, 15, 0.3)[1] / 15);
    for (const limb of young.filter(({ order, length }) => order === 1 && length > 0.15)) expect(reach(limb, 40, 0, 1)[0], limb.name).toBeGreaterThan(-1);
  });

  it("takes back a whole stroke at once", () => {
    const deeds = [cut("0/1", 0.1, 1), cut("0/2", 0.1, 2), cut("0/3", 0.1, 2)];
    expect(takeBack(deeds)).toEqual({ left: deeds.slice(0, 1), taken: deeds.slice(1) });
    expect(takeBack([])).toEqual({ left: [], taken: [] });
  });

  it("comes first as a tree with three wishes, and what was done to it before stays", () => {
    let bonsai = firstBonsai(5);
    const given = bonsai.deeds.length;
    expect(given).toBeGreaterThan(100);
    expect(readBonsai(writeBonsai(bonsai))).toEqual(bonsai);
    expect(hasOwn(bonsai)).toBe(false);
    expect(takeBack(bonsai.deeds, bonsai.since).left).toHaveLength(given);
    for (let i = 0; i < 3; i++) {
      const limbs = growLimbs(bonsai.seed, bonsai.deeds, bonsai.age);
      const ask = askOf(bonsai)!;
      expect(ask.place).toBe(i);
      const limb = limbs.findIndex(({ name }) => name === ask.limb);
      // It is worth asking for: there is a good part of the crown on it.
      expect(limbs[limb]!.length).toBeGreaterThan(ask.from + 0.15);
      expect(beyond(limbs, limb, ask.from).size).toBeGreaterThan(8);
      bonsai = { ...bonsai, age: bonsai.age + 1000, deeds: [...bonsai.deeds, cut(ask.limb, ask.from, bonsai.age)] };
    }
    expect(askOf(bonsai)).toBeUndefined();
    expect(askOf(newBonsai(SEED, 5))).toBeUndefined();
    expect(takeBack(bonsai.deeds, bonsai.since).taken).toHaveLength(1);
  });

  it("tells its story from how it came until now, with as many pictures as fit", () => {
    const since = NOW;
    const deeds = [cut("0/9", 0.1, since - DAY_MS), cut("0/1", 0.1, since), cut("0/2", 0.1, since + 5), cut("0/3", 0.1, since + 5)];
    const age = since + 3 * DAY_MS;
    expect(momentsOf({ deeds, since, age }, 12)).toEqual([{ age: since, deeds: 1 }, { age: since, deeds: 2 }, { age: since + 5, deeds: 4 }, { age, deeds: 4 }]);
    // Nothing has changed yet since the last cut.
    expect(momentsOf({ deeds, since, age: since + 9 }, 12)).toHaveLength(3);
    const many = Array.from({ length: 90 }, (_, i) => cut("0/1", 0.1, since + (i * DAY_MS) / 3));
    const told = momentsOf({ deeds: many, since, age: since + 60 * DAY_MS }, 12);
    expect(told).toHaveLength(12);
    expect(told[0]).toEqual({ age: since, deeds: 0 });
    expect(told.at(-2)!.deeds).toBe(90);
    expect(told.every((moment, i) => i === 0 || moment.age > told[i - 1]!.age || i === 1)).toBe(true);
    expect(dayOf(age, since)).toBe(4);
  });

  it("says in a few words what was done last", () => {
    const words = (limb: string) => deedWords([cut(limb, 0.1)]);
    expect(["0", "0~1a"].map(words)).toEqual(["The top cut", "The top cut"]);
    expect(["0/3", "0~1b", "0~1a/2", "0/r1", "0/3~1b"].map(words)).toEqual(Array(5).fill("A branch cut"));
    expect(["0/3/1", "0/3+2", "0~1b/0"].map(words)).toEqual(Array(3).fill("A twig cut"));
    expect(deedWords([cut("0/3/1", 0.1, 1), cut("0/3/2", 0.1, 2), cut("0/4/2", 0.1, 2)])).toBe("2 twigs clipped");
    expect(deedWords([{ do: "wire", at: 1, limb: "0/3", turn: 0, rise: 1 }])).toBe("A branch bent");
  });

  it("has branches that flow out of the bark, without a gap or a tube inside", () => {
    const { positions, owner, along, normals } = bonsaiShape(young, SEED, NOW);
    expect(normals.every(Number.isFinite)).toBe(true);
    const index = young.findIndex(({ name }) => name === branch.name);
    const first = owner.indexOf(index);
    // Its first ring lies on the trunk, as far from the middle as the bark is.
    for (let v = first; v < first + 14; v++) {
      expect(along[v]).toBe(0);
      const at = positions.slice(v * 3, v * 3 + 3);
      const near = Math.min(...young[0]!.path.map((p) => Math.hypot(p[0] - at[0]!, p[1] - at[1]!, p[2] - at[2]!)));
      const trunk = radiusAt(young[0]!, branch.foot, NOW);
      expect(near).toBeGreaterThan(trunk * 0.7);
      expect(near).toBeLessThan(trunk * 1.6);
    }
  });

  it("can be a maple, which is another tree, and every save from before is an elm", () => {
    const maple = growLimbs(SEED, [], NOW, undefined, "maple");
    // Its buds come in pairs.
    const feet = maple.filter(({ name }) => /^0\/2\/\d+$/.test(name)).map(({ foot }) => foot);
    expect(feet.length).toBeGreaterThan(3);
    expect(feet[0]).toBe(feet[1]);
    const kept = { ...newBonsai(SEED, 5, "maple"), deeds: [{ ...cut("0/1", 0.1, 7), in: "winter" }, { ...cut("0/2", 0.1, 7), in: "winter" }, cut("0/3", 0.2, 9)] as Deed[] };
    expect(readBonsai(writeBonsai(kept))).toEqual(kept);
    const { version: _, kind: __, ...before } = JSON.parse(writeBonsai(newBonsai(SEED, 5))) as Record<string, unknown>;
    expect(readBonsai(JSON.stringify({ version: 2, ...before }))!.kind).toBe("elm");
    expect(readBonsai(writeBonsai(kept).replace('"maple"', '"oak"'))).toBeUndefined();
  });

  it("carries leaves that know their foot and their turn when it is a maple, and none when it is an elm", () => {
    const leaves = (kind: "elm" | "maple") => {
      const { grain } = bonsaiShape(growLimbs(SEED, [], NOW, undefined, kind), SEED, NOW, 0, undefined, kind);
      return grain.filter((value, i) => i % 4 === 3 && value < 0);
    };
    expect(leaves("elm")).toHaveLength(0);
    const turns = leaves("maple");
    expect(turns.length).toBeGreaterThan(1000);
    expect(turns.every((turn) => turn >= -1)).toBe(true);
  });

  it("grows a maple only at its tips too, whatever the season of a cut", () => {
    for (const season of SEASONS) {
      const long = growLimbs(SEED, [], NOW, undefined, "maple").find(({ name }) => name === "0/2")!.length;
      const deeds = [{ ...cut("0/2", long * 0.5), in: season } as Deed];
      const after = byName(growLimbs(SEED, deeds, NOW + 60 * DAY_MS, undefined, "maple"));
      for (const limb of growLimbs(SEED, deeds, NOW + 9 * DAY_MS, undefined, "maple"))
        limb.path.slice(0, -1).forEach((point, i) => point.forEach((value, axis) => expect(after.get(limb.name)!.path[i]![axis]).toBeCloseTo(value, 9)));
    }
  });

  it("answers a cut by its season, and always answers", () => {
    const from = growLimbs(SEED, [], NOW, undefined, "maple").find(({ name }) => name === "0/2")!.length * 0.6;
    const shoots = (season: SeasonName, days: number) => growLimbs(SEED, [{ do: "cut", at: NOW, limb: "0/2", from, in: season }], NOW + days * DAY_MS, undefined, "maple").filter(({ name }) => /^0\/2[~+][^/~+]*$/.test(name));
    const wood = (season: SeasonName) => shoots(season, 60).reduce((sum, { length }) => sum + length, 0);
    expect(shoots("spring", 4).length).toBeGreaterThan(0);
    expect(shoots("autumn", 4)).toHaveLength(0);
    expect(shoots("autumn", 60)).toHaveLength(shoots("spring", 60).length);
    expect(wood("winter")).toBeGreaterThan(wood("spring") * 1.1);
    expect(wood("summer")).toBeLessThan(wood("spring") * 0.9);
    expect(shoots("summer", 60).every(({ small }) => small.by < 1)).toBe(true);
    for (const season of SEASONS) expect(shoots(season, 60).length).toBeGreaterThan(1);
  });

  it("has lost every leaf by winter, and has them all back by summer", () => {
    const all = Array.from({ length: 101 }, (_, i) => i / 100);
    const share = (year: number) => all.filter((late) => hangs(late, year)).length / all.length;
    expect([0, 1, 3].map(share)).toEqual([1, 1, 0]);
    expect(share(2)).toBeGreaterThan(0.7);
    expect(share(2)).toBeLessThan(0.9);
    // Nothing is caught in the air while a season stands still.
    expect([0, 1].map(fallen)).toEqual([0, 0]);
  });
});

describe("a tree that lost nearly everything", () => {
  const start = (kind: TreeKind) => newBonsai(SEED, 0, kind).age;
  const grown = (kind: TreeKind, deeds: readonly Deed[], at: number) => growLimbs(SEED, deeds, at, undefined, kind);
  const offAt = (limbs: readonly Limb[], at: number): Deed[] => limbs.map(({ name, full }) => cut(name, Math.min(0.012, full * 0.15), at));
  const withAnswer = (kind: TreeKind, deeds: readonly Deed[], at: number): Deed[] => [...deeds, ...sproutsAfter({ seed: SEED, kind }, deeds, at)];
  const branches = (kind: TreeKind) => grown(kind, [], start(kind)).filter(({ order }) => order === 1);

  it.each(TREE_KINDS.filter((kind) => HABITS[kind].wakens))("has a crown again after the worst that can be done to it: %s", (kind) => {
    const at = start(kind);
    const all = grown(kind, [], at);
    const worst: Record<string, Deed[]> = {
      "every branch off": offAt(branches(kind), at),
      "every branch off, and the tip": [...offAt(branches(kind), at), cut("0", 1, at)],
      "down to a stump": [cut("0", LEAST_TRUNK, at)],
      "every twig off": offAt(all.filter(({ order }) => order === 2), at),
    };
    for (const [what, deeds] of Object.entries(worst)) {
      const answered = withAnswer(kind, deeds, at);
      const left = grown(kind, answered, at + 1).length;
      const later = [2, 6, 12].map((weeks) => grown(kind, answered, at + weeks * 7 * DAY_MS).length);
      expect(later[0]! - left, what).toBeGreaterThan(80);
      expect(later[1]!, what).toBeGreaterThanOrEqual(later[0]!);
      expect(later[2]!, what).toBeGreaterThanOrEqual(later[1]!);
    }
  });

  it("wakes each time it is stripped, and never twice for the same loss", () => {
    const at = start("elm");
    let deeds = withAnswer("elm", offAt(branches("elm"), at), at);
    const first = deeds.filter((deed) => deed.do === "sprout").length;
    expect(first).toBeGreaterThan(4);
    // Another cut before the shoots are there.
    const top = grown("elm", deeds, at + DAY_MS).findLast(({ order, length }) => order === 1 && length > 0.02);
    if (top) expect(sproutsAfter({ seed: SEED, kind: "elm" }, [...deeds, ...offAt([top], at + DAY_MS)], at + DAY_MS)).toEqual([]);
    const later = at + 21 * DAY_MS;
    deeds = withAnswer("elm", [...deeds, ...offAt(grown("elm", deeds, later).filter(({ order, cutAt }) => order === 1 && cutAt === undefined), later)], later);
    expect(deeds.filter((deed) => deed.do === "sprout").length).toBeGreaterThan(first + 4);
    const names = grown("elm", deeds, later + 60 * DAY_MS).map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("keeps a bare trunk when a real crown is left on top", () => {
    const at = start("elm");
    expect(sproutsAfter({ seed: SEED, kind: "elm" }, offAt(branches("elm").filter(({ foot }) => foot < 0.8), at), at)).toEqual([]);
    expect(sproutsAfter({ seed: SEED, kind: "elm" }, [cut(branches("elm")[3]!.name, 0.01, at)], at)).toEqual([]);
  });

  it("is saved with what woke, moves nothing else, and takes both back at once", () => {
    const at = start("maple");
    const deeds = withAnswer("maple", offAt(branches("maple"), at).map((deed): Deed => ({ ...deed, in: "autumn" }) as Deed), at);
    const bonsai = { ...newBonsai(SEED, 0, "maple"), deeds };
    expect(readBonsai(writeBonsai(bonsai))).toEqual(bonsai);
    const plain = byName(grown("maple", deeds.filter(({ do: what }) => what === "cut"), at + 40 * DAY_MS));
    const woken = byName(grown("maple", deeds, at + 40 * DAY_MS));
    for (const [name, { path }] of plain) expect(woken.get(name)?.path, name).toEqual(path);
    expect(takeBack(deeds).left).toEqual([]);
    expect(deedWords(deeds)).toMatch(/clipped$/);
  });
});

describe("a pine", () => {
  const { age } = newBonsai(SEED, 0, "pine");
  const grown = (deeds: readonly Deed[], at: number) => growLimbs(SEED, deeds, at, undefined, "pine");
  const young = grown([], age);
  const branch = branchOf(young);
  const find = (limbs: readonly Limb[], name: string) => limbs.findIndex((limb) => limb.name === name);
  const after = (deeds: readonly Deed[], days: number) => grown(deeds, age + days * DAY_MS);

  it("makes no shoot from bare wood: what is left of the branch is dead and stays", () => {
    const deeds = [cut(branch.name, 0.15, age)];
    expect(sproutsAfter({ seed: SEED, kind: "pine" }, deeds, age)).toEqual([]);
    for (const days of [0, 30, 300]) {
      const limbs = after(deeds, days);
      expect(limbs.filter(({ name }) => name.startsWith(`${branch.name}`) && /^[/~+!]/.test(name.slice(branch.name.length)))).toEqual([]);
      const stub = limbs[find(limbs, branch.name)]!;
      expect(stub.length).toBe(0.15);
      expect(stub.dead).toMatchObject({ from: 0, at: age });
      // It no longer gets thicker either.
      expect(radiusAt(stub, 0.12, age + days * DAY_MS)).toBeCloseTo(radiusAt(stub, 0.12, age), 9);
    }
  });

  it("answers where it has needles, with shoots that carry on", () => {
    const deeds = [cut(branch.name, branch.length * 0.8, age)];
    const limbs = after(deeds, 30);
    expect(limbs[find(limbs, branch.name)]!.dead).toBeUndefined();
    expect(limbs.some(({ name }) => name.startsWith(`${branch.name}~`))).toBe(true);
    expect(sproutsAfter({ seed: SEED, kind: "pine" }, deeds, age)).toEqual([]);
  });

  it("dies at the top down to the last green branch, and lower when that one goes", () => {
    const high = 0.9;
    const top = after([cut("0", high, age)], 1);
    const last = (limbs: readonly Limb[]) => Math.max(...limbs.filter(({ order, length, dead }) => order === 1 && length > 0.05 && !dead).map(({ foot }) => foot));
    expect(top[0]!.dead!.from).toBeCloseTo(Math.min(last(top), high - 0.025), 6);
    const next = top.find(({ foot, order }) => order === 1 && foot === last(top))!;
    const lower = after([cut("0", high, age), cut(next.name, 0.012, age + 1)], 1);
    expect(lower[0]!.dead!.from).toBe(last(lower));
    expect(lower[0]!.dead!.from).toBeLessThan(next.foot);
  });

  it("is stripped as a whole piece, bleaches, and all of that is kept and taken back", () => {
    const cuts = [cut("0", 0.9, age), cut(branch.name, 0.15, age + 1)];
    const before = after(cuts, 1);
    const at = age + DAY_MS;
    const { limb, from } = toStrip(before, 0, 0.9)!;
    const strip: Deed = { do: "strip", at, limb: before[limb]!.name, from };
    const limbs = after([...cuts, strip], 40);
    expect(strippedAt(limbs[0]!, 0.9)).toBe(at);
    expect(strippedAt(limbs[0]!, from - 0.1)).toBeUndefined();
    expect(toStrip(limbs, 0, 0.9)).toBeUndefined();
    // Nothing moves for it.
    expect(limbs.map(({ path }) => path)).toEqual(after(cuts, 40).map(({ path }) => path));
    const shape = bonsaiShape(limbs, SEED, age + 40 * DAY_MS, 0, undefined, "pine");
    expect([shape.positions, shape.normals, shape.colors].every((all) => all.every(Number.isFinite))).toBe(true);
    expect(shape.grain.some((value, i) => i % 4 === 3 && value === 2)).toBe(true);
    const kept = { ...newBonsai(SEED, 5, "pine"), age: at, deeds: [...cuts, strip].map((deed) => ({ ...deed, ...("from" in deed && { from: Math.round(deed.from * 1e4) / 1e4 }) })) as Deed[] };
    expect(readBonsai(writeBonsai(kept))).toEqual(kept);
    expect(takeBack(kept.deeds, kept.since).taken).toHaveLength(1);
    expect(deedWords(kept.deeds)).toBe("The top stripped");
  });

  it("never loses the last of its green, whatever is tried", () => {
    let deeds: Deed[] = [];
    let at = age;
    const refused = new Set<string>();
    for (let tries = 0; tries < 80; tries++) {
      const limbs = grown(deeds, at);
      const next = limbs.findIndex(({ name, order, dead }) => order < 2 && !dead && !refused.has(name));
      if (next < 0) break;
      const { name, order } = limbs[next]!;
      if (takesLast(limbs, next, order === 0 ? LEAST_TRUNK : 0.012, "pine")) refused.add(name);
      else deeds = [...deeds, cut(name, order === 0 ? LEAST_TRUNK : 0.012, at)];
      at += 1000;
    }
    const left = grown(deeds, at);
    expect(refused.size).toBeGreaterThan(0);
    expect(left.filter(({ order }) => order >= 2).length).toBeGreaterThan(15);
    expect(takesLast(young, find(young, branch.name), 0.012, "elm")).toBe(false);
  });

  it("gets denser when its tips are shortened, and stays within its budget", () => {
    let deeds: Deed[] = [];
    for (let visit = 0; visit < 12; visit++) {
      const at = age + visit * 14 * DAY_MS;
      for (const { name, length, regrows } of grown(deeds, at).filter(({ order, length, cutAt }) => order >= 2 && length > 0.03 && cutAt === undefined)) deeds = addCut(deeds, { do: "cut", at, limb: name, from: length * 0.5, in: "spring" }, regrows);
    }
    const limbs = after(deeds, 180);
    expect(limbs.length).toBeGreaterThan(young.length * 2);
    expect(bonsaiShape(limbs, SEED, age + 180 * DAY_MS, 0, undefined, "pine").indices.length / 3).toBeLessThan(80_000);
  });
});

describe("a cherry", () => {
  const { age } = newBonsai(SEED, 0, "cherry");
  const grown = (deeds: readonly Deed[], at: number) => growLimbs(SEED, deeds, at, undefined, "cherry");
  const buds = (deeds: readonly Deed[], at: number) => grown(deeds, at).reduce((sum, limb) => sum + budsOn(limb, at).length, 0);
  const clip = (deeds: readonly Deed[], at: number, season: SeasonName): Deed[] =>
    grown(deeds, at).filter(({ order, length }) => order >= 2 && length > 0.03).reduce<Deed[]>((all, { name, length, regrows }) => addCut(all, { do: "cut", at, limb: name, from: length * 0.5, in: season }, regrows), [...deeds]);
  const later = age + 55 * DAY_MS;

  it("is full of flowers weeks after a clipping in summer, and not after one in winter or none", () => {
    const summer = clip([], age, "summer");
    expect(buds(summer, later)).toBeGreaterThan(buds([], later) * 3);
    expect(buds(summer, later)).toBeGreaterThan(buds(clip([], age, "winter"), later) * 3);
    // It takes some patience.
    expect(buds(summer, age + 10 * DAY_MS)).toBeLessThan(buds(summer, later) / 4);
  });

  it("loses the buds that are cut off, and never any other", () => {
    const summer = clip([], age, "summer");
    expect(buds(clip(summer, later, "winter"), later + 1)).toBeLessThan(buds(summer, later) / 2);
    const twig = grown(summer, later).find((limb) => limb.order >= 2 && limb.thin === 0 && budsOn(limb, later).length > 1)!;
    const same = grown(summer, later + 9 * DAY_MS).find(({ name }) => name === twig.name)!;
    expect(budsOn(same, later + 9 * DAY_MS)).toEqual(expect.arrayContaining(budsOn(twig, later)));
  });

  it("says when they have set, opens them in spring and lets the petals fall by summer", () => {
    const deeds = clip([], age, "summer");
    const tree = { seed: SEED, kind: "cherry" as const, deeds };
    expect(newsBetween(tree, grown(deeds, later), age + 20 * DAY_MS, later)!.words).toMatch(/flower buds have set/i);
    const flower = [1.01, 1.5, 2];
    expect(flower.every((late) => isThere(late, 0, "flowers"))).toBe(true);
    expect(flower.some((late) => isThere(late, 1, "flowers"))).toBe(false);
    expect(petalsDown(0.6)).toBeGreaterThan(petalsDown(0));
    expect([1, 2, 3].map(petalsDown)).toEqual([0, 0, 0]);
  });

  it("stays within its budget in full flower", () => {
    const deeds = clip(clip([], age, "winter"), age + 30 * DAY_MS, "summer");
    const at = age + 85 * DAY_MS;
    const shape = bonsaiShape(grown(deeds, at), SEED, at, 0, undefined, "cherry");
    expect(shape.grain.some((value, i) => i % 4 === 3 && value < -1)).toBe(true);
    expect(shape.indices.length / 3).toBeLessThan(115_000);
  });
});

describe("a pot", () => {
  const age = 100 * DAY_MS;
  const after = (days: number) => age + days * DAY_MS;
  const three = repotted(repotted(repotted([], "clay", age), "oval", after(40)), "oval", after(80));

  it("is kept with the tree, and undo takes it back", () => {
    const tree = { ...newBonsai(SEED, 5), age, since: age - 1, deeds: [cut("0/3", 0.1, age - 5), ...repotted([], "square", age), cut("0/2", 0.1, after(1))] };
    expect(readBonsai(writeBonsai(tree))).toEqual(tree);
    expect(readBonsai(writeBonsai(tree).replace('"square"', '"bucket"'))).toBeUndefined();
    expect(potOf(tree.deeds)).toBe("square");
    expect(potOf(tree.deeds, age - 1)).toBe("blue");
    expect(potOf(takeBack(takeBack(tree.deeds, tree.since).left, tree.since).left)).toBe("blue");
  });

  it("can be tried and changed freely", () => {
    const tried = repotted(repotted(repotted([], "clay", age), "round", age + 1000), "oval", age + 2000);
    expect(tried).toEqual([{ do: "pot", at: age + 2000, pot: "oval" }]);
    expect(deedWords(tried)).toBe("Into a white oval");
    expect(deedWords(three)).toBe("Fresh soil");
  });

  it("changes no limb", () => {
    for (const kind of TREE_KINDS) expect(growLimbs(SEED, three, after(90), undefined, kind)).toEqual(growLimbs(SEED, [], after(90), undefined, kind));
  });

  it("shows more of the roots with fresh soil, three times and not too often", () => {
    const shown = [age - 1, age, after(35), after(40), after(75), after(80), after(120)].map((at) => rootsShown(three, at));
    expect(shown[0]).toBe(0);
    for (let i = 1; i < shown.length; i++) expect(shown[i]!).toBeGreaterThanOrEqual(shown[i - 1]!);
    expect(shown.at(-1)).toBeCloseTo(1);
    // Another one after a week does nothing for them, and neither does a fourth.
    expect(baredAt(repotted(repotted([], "clay", age), "blue", after(7)))).toEqual([age]);
    expect(baredAt(repotted(three, "blue", after(200)))).toHaveLength(3);
    const news = newsBetween({ seed: SEED, kind: "elm", deeds: repotted([], "clay", age) }, growLimbs(SEED, [], after(36)), after(30), after(36));
    expect(news!.words).toMatch(/roots have thickened/i);
  });

  it("holds the roots, which come to light where they run and never move", () => {
    const [trunk] = growLimbs(SEED, [], after(90));
    const rim = 0.3;
    const inside = (x: number, z: number) => (Math.hypot(x, z) > rim ? undefined : 0);
    const all = rootsShape(trunk!, SEED, after(90), 1, inside, "elm");
    expect(all.positions).toEqual(rootsShape(trunk!, SEED, after(90), 1, inside, "elm").positions);
    expect(all.indices.length / 3).toBeLessThan(6000);
    for (let i = 0; i < all.positions.length; i += 3) expect(Math.hypot(all.positions[i]!, all.positions[i + 2]!)).toBeLessThan(rim + 0.07);
    // Every place where a root showed early still has one close by.
    const early = rootsShape(trunk!, SEED, after(90), 0.4, inside, "elm").positions;
    for (let i = 0; i < early.length; i += 90) {
      let nearest = Infinity;
      for (let k = 0; k < all.positions.length; k += 3) nearest = Math.min(nearest, Math.hypot(early[i]! - all.positions[k]!, early[i + 2]! - all.positions[k + 2]!));
      expect(nearest).toBeLessThan(0.03);
    }
  });
});

describe("what a player sees on coming back", () => {
  const tree = (deeds: readonly Deed[]) => ({ seed: SEED, kind: "elm" as const, deeds });
  const newsOf = (deeds: readonly Deed[], from: number, to: number) => newsBetween(tree(deeds), growLimbs(SEED, deeds, to), from, to);
  const branch = branchOf(growLimbs(SEED, [], NOW));

  it("is what the last cut did, once", () => {
    const deeds = [cut(branch.name, 0.2)];
    const news = newsOf(deeds, NOW + 1, NOW + 6 * DAY_MS)!;
    expect(news.words).toMatch(/^\d+ new shoots have come where you cut$/);
    const limbs = growLimbs(SEED, deeds, NOW + 6 * DAY_MS);
    for (const i of news.which) expect(limbs[i]!.name.startsWith(branch.name)).toBe(true);
    expect(newsOf(deeds, NOW + 6 * DAY_MS, NOW + 7 * DAY_MS)?.words ?? "").not.toMatch(/shoot/);
  });

  it("is a branch that stays as it was bent, when the wire comes off", () => {
    const deeds: Deed[] = [{ do: "wire", at: NOW, limb: branch.name, turn: 0.3, rise: -0.2 }];
    expect(newsOf(deeds, NOW + 1, NOW + 5 * DAY_MS)?.words ?? "").not.toMatch(/wire/);
    const news = newsOf(deeds, NOW + 5 * DAY_MS, NOW + WIRE_STAYS + DAY_MS)!;
    expect(news.words).toBe("The wire came off, and the branch stayed as you bent it");
    expect(news.which.size).toBe(1);
  });

  it("is wood that got thicker when nothing else happened, and nothing after a day", () => {
    expect(newsOf([], NOW, NOW + 60 * DAY_MS)?.words).toMatch(/is thicker than when you last saw it$/);
    expect(newsOf([], NOW, NOW + DAY_MS)).toBeUndefined();
  });
});
