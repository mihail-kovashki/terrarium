import { DAY_MS } from "../growth";
import { createRandom, deriveSeed } from "../random";
import { add, along, between, clamp, cross, ease, lerp, scale, sideOf, unit } from "../shapes/kit";
import { noise, type Vec3 } from "../shapes/shape";
import type { SeasonName } from "../season";
import { HABITS, type Habit, type TreeKind } from "./kinds";
import type { PotName } from "./pots";

/**
 * A tree made of limbs that a player can cut and bend. What is kept is its seed,
 * its age and what was done to it and when. The tree is worked out from those.
 *
 * It grows as wood does: only at the tips. A place on a limb never moves once it is
 * there, so growth can add to what the player shaped and never undo it.
 */
export type Deed = Cut | Wire | Sprout | Strip | Repot;

/** Everything on a limb beyond this place went. */
export interface Cut {
  do: "cut";
  /** The tree's age when it happened, in milliseconds. */
  at: number;
  /** The limb's name, as in `Limb`. */
  limb: string;
  /** How far along the limb. */
  from: number;
  /** The season it was made in, on a tree that has seasons. The tree answers by it. */
  in?: SeasonName;
}

/** A limb was wrapped in wire and bent near its foot. Angles are in radians, and those of several wires add up. */
export interface Wire {
  do: "wire";
  at: number;
  limb: string;
  /** Around the upright axis. */
  turn: number;
  /** Up, or down when negative. */
  rise: number;
}

/** Bare wood woke here, because hardly anything was left to carry leaves. It is the tree's answer to a cut and stands beside it, so that both are taken back together. */
export interface Sprout {
  do: "sprout";
  at: number;
  limb: string;
  from: number;
  in?: SeasonName;
}

/** The bark was taken off dead wood, from this place on and from all that is dead beyond it. It bleaches and stays. */
export interface Strip {
  do: "strip";
  at: number;
  limb: string;
  from: number;
}

/** The tree was put into a pot with fresh soil. It changes no limb. */
export interface Repot {
  do: "pot";
  at: number;
  pot: PotName;
}

/** Whether something was done to a limb, and not to the whole tree. */
export const onLimb = (deed: Deed): deed is Exclude<Deed, Repot> => deed.do !== "pot";

/** Where the bark of dead wood is off, and since when. */
interface Stripped {
  from: number;
  at: number;
}

export interface Limb {
  /** Where it comes from: "0" is the trunk, "0/3" is on its third bud, "0/3~1a" grew where that was cut, and "0!2" from bare wood. Never changes. */
  name: string;
  /** The seed of all that is on it and not on another limb. */
  seed: number;
  /** Its place in the list, or -1 for the trunk. */
  parent: number;
  /** How far along its parent it starts. */
  foot: number;
  /** 0 for the trunk, 1 for a branch on it, up to 3 for a twig. */
  order: number;
  /** How many cuts it owes its place to. The more there are, the finer everything on it is. */
  finer: number;
  /** Its middle, from its foot to its tip, `STEP` apart. */
  path: Vec3[];
  /** How long it is now, and would be if it were left alone. */
  length: number;
  full: number;
  /** When its bud opened. */
  born: number;
  /** How long it takes to reach its full length. */
  takes: number;
  /** Its thickness when old, at its foot. */
  stout: number;
  /** When its tip was cut off, unless it grew again. */
  cutAt?: number;
  /** Fine wood does not fork when it is cut. It grows again from there, so that a tree which is clipped for years stays a tree. */
  regrows: boolean;
  /** Where and when it began to grow again. */
  again?: { from: number; at: number };
  /** How much further it runs in the end when nobody holds it back, beyond its full length. */
  runs: number;
  /** How much thicker it is for having grown freely, from 1. A cut does not take that away. */
  heft: number;
  /** How much of its leaves it has lost in the shade of the others, from 0 to 1. They come back with the light. */
  thin: number;
  /** How readily it sets flower buds, from 0 to 1, on a tree that has any. What a cut has brought does so by the season of the cut. */
  blooms: number;
  /** How large its leaves are, compared to others, and from where on. */
  small: { by: number; from: number };
  /** When it was last wired, while the wire is still on it. */
  wiredAt?: number;
  /** On a tree whose bare wood never wakes: nothing green is left from here on, since then. */
  dead?: { from: number; at: number; stripped: readonly Stripped[] };
  /** Below each stripped branch, a strip of this one is bare too. */
  streaks?: { foot: number; way: Vec3; wide: number; at: number }[];
}

/** How far apart the points of a path are. */
export const STEP = 0.03;
const COLLAR = 0.045;
/** This much wood outside the bark still counts as close to it. */
const CLOSE = 0.06;
/** A cut this close to the foot of a branch takes it away for good. */
export const collarOf = ({ full }: Pick<Limb, "full">): number => Math.min(COLLAR, full * 0.3);
/**
 * A cut up to here is meant to take the whole limb. Its foot is in the middle of what it stands on, so what one sees of
 * it begins at the bark, which on an old trunk is far beyond the collar.
 */
export function wholeUpTo(limb: Limb, parent: Limb, now: number): number {
  return Math.max(collarOf(limb), Math.min(radiusAt(parent, limb.foot, now) * 1.1 + CLOSE, limb.length * 0.45));
}
/** This much of the trunk always stays, so that there is always a tree. */
export const LEAST_TRUNK = 0.2;
/** After this long the wire comes off by itself, and the limb stays as it was bent. */
export const WIRE_STAYS = 12 * DAY_MS;
/** The furthest that all wires together bend a limb. */
const MOST_BENT = 1.3;
/** A tree to begin with has been left alone for this long. */
export const STARTS_AT = 45 * DAY_MS;
const UP: Vec3 = [0, 1, 0];

/** How a tree answers a cut in each season, compared to spring. No season is wrong: each gives something of its own. */
interface Answer {
  /** How long the new shoots get. */
  long: number;
  /** How large the leaves on them are, which then also stand closer. */
  leaf: number;
  /** How many days longer it takes. */
  waits: number;
  /** What part of a branch has to go before all that is left of it wakes. */
  hard: readonly [number, number];
}
const USUAL: Answer = { long: 1, leaf: 1, waits: 0, hard: [0.15, 0.55] };
export const ANSWERS: Record<SeasonName, Answer> = {
  spring: USUAL,
  // Short shoots with small leaves, which is how a crown gets fine.
  summer: { ...USUAL, long: 0.72, leaf: 0.8 },
  // It is about to sleep.
  autumn: { ...USUAL, waits: 6 },
  // All its strength is saved up for what is left.
  winter: { ...USUAL, long: 1.18, hard: [0.05, 0.35] },
};
/** A pine answers more slowly, and only where it has needles. */
const OF_PINE: Record<SeasonName, Answer> = {
  // Its candles are shortened, and the pads get dense.
  spring: { ...USUAL, long: 0.8 },
  // Without its candles it makes a second, smaller set.
  summer: { ...USUAL, long: 0.62, leaf: 0.72, waits: 2 },
  autumn: { ...USUAL, long: 0.8, waits: 9 },
  winter: { ...USUAL, waits: 12 },
};
const answerTo = (cut: Cut | Sprout | undefined, { wakens }: Habit): Answer => (cut?.in ? (wakens ? ANSWERS : OF_PINE)[cut.in] : USUAL);

/**
 * How readily the shoots that a cut brings set flower buds. After a cut in winter they are strong, long and have
 * leaves alone, and after one in summer they are short and full of buds. What was never cut puts its strength into length.
 */
const BLOOMS: Record<SeasonName, number> = { spring: 0.8, summer: 1, autumn: 0.5, winter: 0.12 };
const NEVER_CUT = 0.2;
const bloomsAfter = (cut: Cut | Sprout | undefined): number => BLOOMS[cut?.in ?? "spring"];

/** By order, the part of a limb that carries no leaves of its own. */
const BARE = [0.86, 0.5, 0.12, 0] as const;
/** From here on it does. One that owes its place to cuts carries them further in. */
export const leavesFrom = ({ order, finer, full }: Pick<Limb, "order" | "finer" | "full">): number => (finer > 0 ? Math.min(BARE[order]!, 0.3) : BARE[order]!) * full;
/** A dead end shorter than this is only a cut that heals, unless the wood is as thick as a trunk. There, this much of it dies. */
const DEAD_END = 0.045;
const THICK_END = 0.025;

interface Plan {
  name: string;
  parent: number;
  foot: number;
  order: number;
  finer: number;
  at: Vec3;
  towards: Vec3;
  full: number;
  born: number;
  /** It can be no thicker than what it stands on. */
  most: number;
  /** As in `Limb`. The top of a tree is the strongest, and runs furthest. */
  runs: number;
  /** How dark it gets here when the tree is left alone, from 0 to 1: darkest low down and close to the trunk. */
  shaded: number;
  /** How large its leaves are, compared to others. */
  leaf: number;
  /** As in `Limb`. */
  blooms: number;
}

/** By order: how long its growing takes in days, the space between buds, and where the first one is. */
const ORDERS = [
  { days: 30, apart: 0.052, first: 0.27, stout: (full: number) => 0.012 + full * 0.06 },
  { days: 18, apart: 0.046, first: 0.09, stout: (full: number) => 0.012 + full * 0.045 },
  { days: 8, apart: 0.027, first: 0.03, stout: (full: number) => 0.004 + full * 0.03 },
  { days: 5, apart: Infinity, first: Infinity, stout: () => 0.0032 },
] as const;

const HOUR = DAY_MS / 24;
/** By order, after how many cuts a limb no longer forks. */
const FORKS = [2, 2, 1, 0] as const;
/** Taking the tip off wakes the buds this far behind it. */
const WAKES = 0.14;
/** Fine wood waits this long before it grows again. */
const RESTS = 12 * HOUR;

/** A limb that reached its full length waits this long, and then runs on for months if it is left alone. */
const WAITS = 20 * DAY_MS;
const RUNS_FOR = 70 * DAY_MS;
/** How much thicker growing freely makes it. */
const HEFT = 0.35;
/** Leaves in the shade begin to go after this many days without a cut nearby, have gone after so many more, and are back this soon after one. */
const SHADE = { waits: 50, takes: 110, back: 14 } as const;

/** Bare wood wakes slowly: the first shoots after this many days, and the others over so many more. */
export const SPROUTS = { first: 2, over: 6 } as const;

type Growing = Pick<Limb, "born" | "takes" | "full" | "again" | "runs">;

/** The part of its run that it has done. */
const ranAt = ({ born, takes, again }: Growing, now: number): number =>
  again ? 0 : 1 - Math.exp(-Math.max(now - born - takes - WAITS, 0) / RUNS_FOR);

/** When the tip of a limb passed this place, for the last time. */
export function passed({ born, takes, full, again, runs }: Growing, s: number): number {
  if (s > full && runs > 0) return born + takes + WAITS - RUNS_FOR * Math.log(Math.max(1 - (s - full) / runs, 1e-6));
  const [at, from] = again && s > again.from ? [again.at, again.from] : [born, 0];
  return at + takes * (1 - Math.sqrt(Math.max(1 - (s - from) / (full - from), 0)));
}

/** How long a limb is at a time, if nothing more is done to it. */
function lengthAt(limb: Growing, now: number): number {
  const { born, takes, full, again, runs } = limb;
  const [at, from] = again ? [again.at, again.from] : [born, 0];
  return from + (full - from) * (1 - (1 - clamp((now - at) / takes)) ** 2) + runs * ranAt(limb, now);
}

/** How far the leaves in the shade have gone, after light was let in at these times, oldest first. */
function shadeAt(light: readonly number[], now: number): number {
  let shade = 0;
  let from = 0;
  for (const until of [...light, now]) {
    const days = (until - from) / DAY_MS;
    shade = clamp(Math.max(shade - (from > 0 ? days / SHADE.back : 0), 0) + Math.max(days - SHADE.waits, 0) / SHADE.takes);
    from = until;
  }
  return shade;
}

/** The part of a name that says on which branch of the trunk a limb is, or that it is a trunk itself. */
const branchIn = (name: string): string => /^0(?:~\d+a|\/r?\d+$)*(?:\/r?\d+|~\d+[b-d]|!\d+)?/.exec(name)![0];

/** The radius of a limb at a place. Wood only ever gets thicker, quickly at first and then for a year and more. */
export function radiusAt(limb: Limb, s: number, now: number): number {
  // Dead wood no longer grows. What lives closes in around it.
  const grew = limb.dead && limb.dead.at < now ? lerp(now, limb.dead.at, ease(limb.dead.from, limb.dead.from + 0.1, s)) : now;
  const days = Math.max(grew - passed(limb, s), 0) / DAY_MS;
  const age = 0.3 + 0.55 * (1 - Math.exp(-days / 14)) + 0.4 * (1 - Math.exp(-days / 200));
  // It is slender towards a tip that still grows, and blunt where it was cut.
  const slender = limb.cutAt === undefined ? 0.22 + 0.78 * ease(0, limb.full * 0.3, limb.length - s) : 1;
  return limb.stout * limb.heft * age * slender * (1 - 0.8 * Math.min(s / limb.full, 1));
}

/** How thick a limb gets at a place in the end. */
const stoutAt = ({ stout, full }: Limb, s: number) => stout * 1.25 * (1 - 0.8 * Math.min(s / full, 1));

export function pointAt({ path, length }: Limb, s: number): Vec3 {
  const last = path.length - 1;
  const i = Math.min(Math.floor(s / STEP), last - 1);
  const from = path[i]!;
  const to = path[i + 1]!;
  // The last piece is shorter than the others.
  const piece = i === last - 1 ? length - i * STEP : STEP;
  const t = clamp((s - i * STEP) / (piece || 1));
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
}

export function forwardAt({ path }: Limb, s: number): Vec3 {
  const i = Math.min(Math.floor(s / STEP), path.length - 2);
  const [a, m, b] = [path[Math.max(i - 1, 0)]!, path[i]!, path[i + 1]!];
  // The last piece counts as much as a whole one. Otherwise what grows here would turn when the piece gets longer.
  const [near, far] = [i === 0 ? 0 : 1 / STEP, 1 / (Math.hypot(b[0] - m[0], b[1] - m[1], b[2] - m[2]) || 1)];
  return unit([(m[0] - a[0]) * near + (b[0] - m[0]) * far, (m[1] - a[1]) * near + (b[1] - m[1]) * far, (m[2] - a[2]) * near + (b[2] - m[2]) * far]);
}

/** Whether a limb is this one or stands on it, however far out. */
const standsOn = (name: string, on: string): boolean => name.startsWith(on) && /^(?:$|[/~+!])/.test(name.slice(on.length));

/**
 * All limbs of the tree at this age, each after the one it grows on, and all that stand on one limb right after it.
 * With `only`, just that one, what stands on it and what it stands on.
 */
export function growLimbs(seed: number, all: readonly Deed[], now: number, only?: string, tree: TreeKind = "elm"): Limb[] {
  const deeds = all.filter(onLimb);
  const habit = HABITS[tree];
  const longs = (part: number) => (habit.uneven === 1 ? part : 1 + (part - 1) * habit.uneven);
  const done = new Map<string, Deed[]>();
  for (const deed of deeds) {
    if (deed.at > now) continue;
    const list = done.get(deed.limb);
    if (list) list.push(deed);
    else done.set(deed.limb, [deed]);
  }
  /** When light came into each branch: whenever something was cut there, or the trunk above it. */
  const light = new Map<string, number[]>();
  for (const { do: what, at, limb } of deeds) {
    if (what !== "cut" || at > now) continue;
    const branch = branchIn(limb);
    const list = light.get(branch);
    if (!list) light.set(branch, [at]);
    else if (list.at(-1) !== at) list.push(at);
  }
  const onTrunk = [...light].filter(([name]) => /^0(?:~\d+a)*$/.test(name)).flatMap(([, times]) => times);
  const shades = new Map<string, number>();
  const shadeOf = (branch: string): number => {
    let shade = shades.get(branch);
    if (shade === undefined) shades.set(branch, (shade = shadeAt([...(light.get(branch) ?? []), ...onTrunk].sort((a, b) => a - b), now)));
    return shade;
  };

  const limbs: Limb[] = [];
  const grow = (plan: Plan): void => {
    if (plan.born >= now) return;
    const { name, order, finer, full } = plan;
    if (only !== undefined && !standsOn(name, only) && !standsOn(only, name)) return;
    const own = deriveSeed(seed, hash(name));
    const random = createRandom(own);
    const kind = ORDERS[order]!;
    const limb: Limb = {
      name,
      seed: own,
      parent: plan.parent,
      foot: plan.foot,
      order,
      finer,
      path: [],
      length: 0,
      full,
      born: plan.born,
      takes: kind.days * DAY_MS * (finer > 0 ? 0.55 : 1) * between(random, 0.85, 1.15),
      stout: Math.min(kind.stout(full) * (order > 1 ? habit.twigs[order - 2]! : 1), plan.most),
      regrows: finer >= FORKS[order]!,
      runs: finer >= FORKS[order]! ? 0 : plan.runs,
      heft: 1,
      blooms: plan.blooms,
      small: { by: plan.leaf, from: 0 },
      thin: order < 2 ? 0 : Math.min(shadeOf(branchIn(name)), clamp((now - plan.born) / DAY_MS / SHADE.takes)) * plan.shaded * habit.thins,
    };
    /** What was done to it since its bud opened. One that grew again may have had buds here before. */
    const deedsHere = (done.get(name) ?? []).filter(({ at }) => at > plan.born);

    let [turn, rise, cuts, went] = [0, 0, 0, 0];
    let ended: Cut | undefined;
    /** Since when nothing green was left on its own wood. */
    let died: number | undefined;
    const stripped: Stripped[] = [];
    for (const deed of deedsHere) {
      if (deed.do === "wire") {
        turn += deed.turn;
        rise += deed.rise;
        if (now - deed.at < WIRE_STAYS) limb.wiredAt = deed.at;
      } else if (deed.do === "strip") stripped.push({ from: deed.from, at: deed.at });
      else if (deed.do === "cut") {
        const long = limb.cutAt === undefined ? lengthAt(limb, deed.at) : limb.length;
        cuts++;
        if (limb.runs > 0) limb.heft = 1 + HEFT * ranAt(limb, limb.cutAt ?? deed.at);
        if (deed.from >= long) continue;
        went = long - deed.from;
        const kills = !habit.wakens && order < 2 && deed.from <= leavesFrom(limb);
        if (kills) died ??= deed.at;
        if (limb.regrows && !kills && deed.from >= collarOf(limb)) {
          const { waits, leaf } = answerTo(deed, habit);
          limb.again = { from: deed.from, at: deed.at + RESTS + waits * DAY_MS };
          limb.blooms = bloomsAfter(deed);
          limb.small = { by: Math.min(plan.leaf, leaf), from: leaf < plan.leaf ? deed.from : 0 };
        }
        else {
          limb.length = deed.from;
          limb.cutAt = deed.at;
          ended = deed;
        }
      }
    }
    if (limb.cutAt === undefined) {
      limb.length = lengthAt(limb, now);
      if (limb.runs > 0) limb.heft = 1 + HEFT * ranAt(limb, now);
    }
    limb.path = pathOf(plan, own, limb.length, clamp(turn, -MOST_BENT, MOST_BENT), clamp(rise, -MOST_BENT, MOST_BENT), habit);
    if (died !== undefined) limb.dead = { from: 0, at: died, stripped };
    const index = limbs.push(limb) - 1;

    // Buds along it. One that the tip has not reached yet waits. The finest twigs have none, nor do small ones that owe their place to cuts, or a tree that is clipped for years would get too dense to draw.
    const side = random() < 0.5 ? 1 : -1;
    const phase = random() * Math.PI * 2;
    const last = order === 3 || (order === 2 && finer >= 2) ? 0 : full * (order === 0 && habit.sheds ? 0.995 : 0.97);
    const pairs = habit.pairs && order > 0;
    const first = habit.bare !== undefined && order === 1 ? full * Math.min(habit.bare, finer > 0 ? 0.26 : 1) : Math.min(kind.first, full * 0.28);
    const apart = order === 0 ? kind.apart * habit.airy : kind.apart;
    for (let bud = 0, s = first; s < last; bud++, s += pairs ? (bud % 2 === 1 ? 0 : apart * 2) : apart) {
      const [far, bias, lean] = [longs(between(random, 0.75, 1.2)), between(random, -0.3, 0.3), between(random, -0.12, 0.12)];
      if (s >= limb.length) continue;
      const u = s / full;
      // The top of a tree that shows its wood in winter branches up to its very tip.
      const next = Math.max(sizeOf(order, full, s, u) * far, order === 0 && habit.sheds ? 0.07 : 0);
      if (next < 0.035) continue;
      const forward = forwardAt(limb, s);
      const level = sideOf(forward);
      let towards: Vec3;
      if (order === 0) {
        // Around the trunk, each well away from the last.
        const angle = phase + bud * 2.4 + bias;
        const up = lerp(0.35, 1, u) + lean;
        towards = unit([Math.cos(angle), up, Math.sin(angle)]);
      } else {
        const hand = bud % 2 === 0 ? side : -side;
        towards = unit(add(add(scale(forward, 0.75), scale(level, hand * (0.85 + bias))), scale(UP, 0.22 + lean)));
      }
      grow({
        name: `${name}/${bud}`,
        parent: index,
        foot: s,
        order: order + 1,
        finer,
        at: pointAt(limb, s),
        towards,
        full: next,
        born: passed(limb, s) + (order === 0 ? 2 : 1) * DAY_MS,
        most: stoutAt(limb, s) * 0.72,
        leaf: plan.leaf,
        blooms: limb.blooms,
        ...placeOf(plan, order + 1, u),
      });
    }

    // Where it ran on, shoots come too. They have chances of their own, or everything after this would change with time.
    if (limb.length > full && order < 2) {
      const chance = createRandom(deriveSeed(own, 1));
      for (let k = 0, s = full; k < 9; k++, s += order === 0 ? 0.05 : 0.036) {
        const [far, lean] = [between(chance, 0.75, 1.2), between(chance, -0.12, 0.12)];
        if (s >= limb.length) break;
        const forward = forwardAt(limb, s);
        const hand = k % 2 === 0 ? side : -side;
        const angle = phase + k * 2.4;
        grow({
          name: `${name}/r${k}`,
          parent: index,
          foot: s,
          order: order + 1,
          finer,
          at: pointAt(limb, s),
          towards: order === 0 ? unit([Math.cos(angle), 0.8 + lean, Math.sin(angle)]) : unit(add(add(scale(forward, 0.75), scale(sideOf(forward), hand * 0.85)), scale(UP, 0.22 + lean))),
          full: (order === 0 ? 0.17 : 0.075) * far,
          born: passed(limb, s) + 2 * DAY_MS,
          most: stoutAt(limb, s) * 0.72,
          leaf: plan.leaf,
          blooms: NEVER_CUT,
          ...placeOf(plan, order + 1, 1),
        });
      }
    }

    // Bare wood that woke. Each has chances of its own, so that nothing else changes for it.
    let woke = 0;
    for (const deed of deedsHere) {
      if (deed.do !== "sprout" || order > 1) continue;
      const k = woke++;
      const { from: s } = deed;
      if (s >= limb.length || passed(limb, s) > deed.at) continue;
      const chance = createRandom(deriveSeed(own, 2 + k));
      const [far, late, lean] = [between(chance, 0.8, 1.15), chance(), between(chance, -0.12, 0.12)];
      const u = s / full;
      const angle = phase + k * 2.4;
      const forward = forwardAt(limb, s);
      const answer = answerTo(deed, habit);
      grow({
        name: `${name}!${k}`,
        parent: index,
        foot: s,
        order: order + 1,
        finer: 1,
        at: pointAt(limb, s),
        towards: order === 0 ? unit([Math.cos(angle), lerp(0.35, 1, u) + lean, Math.sin(angle)]) : unit(add(add(scale(forward, 0.7), scale(sideOf(forward), k % 2 === 0 ? side : -side)), scale(UP, 0.22 + lean))),
        full: (order === 0 ? lerp(0.52, 0.24, u) : 0.13) * far * answer.long,
        born: deed.at + (SPROUTS.first + late * SPROUTS.over + answer.waits) * DAY_MS,
        most: stoutAt(limb, s) * 0.6,
        leaf: Math.min(plan.leaf, answer.leaf),
        blooms: bloomsAfter(deed),
        ...placeOf(plan, order + 1, u),
      });
    }

    // The tip kept the buds behind it asleep. Without it they wake, those nearest to the cut first and strongest, and
    // these hold back the others again. So a tip makes a branch a little denser, and a hard cut wakes all of what is left.
    const woken = deedsHere.find((deed): deed is Cut => deed.do === "cut");
    if (woken && died === undefined && finer < 2 && (order === 1 || order === 2) && limb.length >= collarOf(limb)) {
      const hard = 1 - limb.length / lengthAt(limb, woken.at);
      const answer = answerTo(woken, habit);
      const reach = lerp(WAKES, Math.max(limb.length, WAKES), ease(...answer.hard, hard));
      for (let k = 0, s = Math.min(kind.first, full * 0.28) - kind.apart / 2; s < limb.length; k++, s += kind.apart / (order === 1 ? 2 : 1)) {
        const [far, late] = [longs(between(random, 0.75, 1.2)), between(random, 0, 24)];
        const behind = (limb.length - s) / reach;
        if (s < (habit.wakens || order > 1 ? collarOf(limb) / 2 : leavesFrom(limb)) || behind > 1 || passed(limb, s) > woken.at) continue;
        const forward = forwardAt(limb, s);
        const hand = k % 2 === 0 ? 1 : -1;
        grow({
          name: `${name}+${k}`,
          parent: index,
          foot: s,
          order: order + 1,
          finer: finer + 1,
          at: pointAt(limb, s),
          towards: unit(add(add(scale(forward, 0.6), scale(sideOf(forward), hand * 0.7)), scale(UP, habit.wakes))),
          full: (order === 1 ? 0.115 : 0.068) * far * lerp(1.1, 0.7, behind) * answer.long,
          born: woken.at + (20 + late + behind * 96) * HOUR + answer.waits * DAY_MS,
          most: stoutAt(limb, s) * 0.6,
          leaf: Math.min(plan.leaf, answer.leaf),
          blooms: bloomsAfter(woken),
          ...placeOf(plan, order + 1, s / full),
        });
      }
    }

    // Where it was cut, new shoots carry on. They make up for a good part of what went, and never for all of it.
    if (limb.cutAt === undefined || died !== undefined || (order > 0 && limb.length < collarOf(limb))) return;
    const forward = forwardAt(limb, limb.length);
    const level = sideOf(forward);
    const across = cross(level, forward);
    const answer = answerTo(ended, habit);
    const count = order === 0 ? 4 : 2;
    const [spin, back] = [random() * Math.PI * 2, order === 0 ? 0.035 : 0.004];
    for (let i = 0; i < count; i++) {
      const [far, late] = [between(random, 0.8, 1.15), between(random, 0, 14)];
      const angle = order === 0 ? spin + i * 2.4 : (i === 0 ? 0 : Math.PI) + between(random, -0.5, 0.5);
      const out = add(scale(level, Math.cos(angle)), scale(across, Math.sin(angle)));
      const leads = order === 0 && i === 0;
      const s = Math.max(limb.length - (leads ? 0.01 : back * (i + 1)), limb.length * 0.6);
      // The first one is the strongest, and holds the others back.
      const wanted = went * (leads ? 0.85 : order === 0 ? 0.72 - i * 0.1 : i === 0 ? 0.74 : 0.5) * far;
      grow({
        name: `${name}~${cuts}${"abcd"[i]}`,
        parent: index,
        foot: s,
        // The leader is a trunk again. Beside it, branches sprout.
        order: order === 0 && !leads ? 1 : order,
        finer: finer + 1,
        at: pointAt(limb, s),
        towards: unit(along(along(forward, out, leads ? 0.25 : 0.62), UP, 0.12)),
        full: Math.max(answer.long > 1 ? Math.min(wanted * answer.long, Math.max(wanted, went * 0.9)) : wanted * answer.long, 0.05),
        born: limb.cutAt + (10 + late + i * 14) * HOUR + answer.waits * DAY_MS,
        leaf: Math.min(plan.leaf, answer.leaf),
        blooms: bloomsAfter(ended),
        most: stoutAt(limb, s) * 0.85,
        ...(order === 0 && !leads ? placeOf(plan, 1, clamp(s / full)) : { runs: plan.runs * 0.8, shaded: plan.shaded }),
      });
    }
  };

  grow({ name: "0", parent: -1, foot: 0, order: 0, finer: 0, at: [0, -0.03, 0], towards: UP, full: 1.18, born: 0, most: Infinity, runs: 0.3, shaded: 0, leaf: 1, blooms: NEVER_CUT });
  if (!habit.wakens) findDead(limbs);
  return limbs;
}

/** Where flower buds sit along a twig, this far apart. */
const BUDS_APART = 0.024;
/** Wood sets its first ones this many days after it grew, and has all of them after so many. */
export const BUDS_SET = [18, 36] as const;
/** The places along a limb where flower buds sit at this age, and a number from 0 to 1 for each. Once one is there it stays for as long as the wood does. */
export function budsOn(limb: Limb, now: number): { s: number; own: number }[] {
  if (limb.order < 2) return [];
  const { length, full, blooms, thin, seed } = limb;
  const random = createRandom(deriveSeed(seed, 9));
  // Spurs are short. A long shoot has only a few.
  const ready = blooms * (1 - 0.6 * ease(0.09, 0.2, full)) * (1 - thin);
  const buds: { s: number; own: number }[] = [];
  for (let s = BUDS_APART * 0.6; s <= length; s += BUDS_APART) {
    const [takes, own] = [random(), random()];
    if (takes < ready * ease(...BUDS_SET, (now - passed(limb, s)) / DAY_MS)) buds.push({ s, own });
  }
  return buds;
}

/** Whether it still counts as a branch, and not as a place where one was taken off. */
const stands = (limb: Limb): boolean => limb.cutAt === undefined || limb.order === 0 || limb.length >= collarOf(limb);

/** Works out how much of each limb is dead: all beyond the last green thing on it. Until here, only those are known whose own wood lost its needles. */
function findDead(limbs: Limb[]): void {
  /** For each limb, where the last green thing on it stands, and when the last of the others died. */
  const last = limbs.map(() => ({ green: -1, at: 0 }));
  for (let i = limbs.length - 1; i >= 0; i--) {
    const limb = limbs[i]!;
    const { dead, parent, foot, cutAt } = limb;
    const { green, at } = last[i]!;
    const on = last[parent];
    if (dead) {
      const short = limb.length - green < DEAD_END;
      if (green >= 0 && short && limb.order > 0) delete limb.dead;
      else limb.dead = { ...dead, from: Math.max(short ? Math.min(green, limb.length - THICK_END) : green, 0), at: Math.max(dead.at, at) };
    }
    if (!on) continue;
    if (stands(limb) && (!dead || green >= 0)) on.green = Math.max(on.green, foot);
    else on.at = Math.max(on.at, limb.dead?.at ?? cutAt ?? 0);
    // Taken off at the bark, nothing of it is left that could be dead.
    if (!stands(limb)) delete limb.dead;
  }
  for (const limb of limbs) {
    const { dead, parent, foot } = limb;
    const on = limbs[parent];
    if (!dead || !on) continue;
    // What stands on dead wood lost its bark together with it.
    const together = on.dead && foot >= on.dead.from ? on.dead.stripped.filter(({ from }) => foot >= from) : [];
    if (together.length > 0) dead.stripped = [...dead.stripped, ...together.map(({ at }) => ({ from: 0, at }))];
    const at = strippedAt(limb, 0);
    if (at === undefined) continue;
    (on.streaks ??= []).push({ foot, way: unit(add(limb.path[1]!, scale(limb.path[0]!, -1))), wide: limb.stout, at });
  }
}

/** Since when dead wood has no bark at this place, if that is so. */
export function strippedAt({ dead }: Pick<Limb, "dead">, s: number): number | undefined {
  if (!dead || s < dead.from) return undefined;
  const all = dead.stripped.filter(({ from }) => s >= from - 1e-3).map(({ at }) => at);
  return all.length > 0 ? Math.min(...all) : undefined;
}

/** All of the dead wood that this place is part of, if it still has its bark: where it begins. */
export function toStrip(limbs: readonly Limb[], limb: number, s: number): { limb: number; from: number } | undefined {
  const { dead, parent, foot } = limbs[limb]!;
  if (!dead || s < dead.from || strippedAt(limbs[limb]!, s) !== undefined) return undefined;
  return (parent >= 0 && toStrip(limbs, parent, foot)) || { limb, from: dead.from };
}

/** So much living wood with needles always stays on a tree that can't make new ones. All its twigs together are this long. */
const LEAST_GREEN = 2.4;
/** Whether a cut here would leave too little of a tree whose bare wood never wakes. Then the shears leave it. */
export function takesLast(limbs: readonly Limb[], limb: number, from: number, tree: TreeKind): boolean {
  if (HABITS[tree].wakens) return false;
  const gone = beyond(limbs, limb, from);
  if (from < collarOf(limbs[limb]!)) gone.add(limb);
  let [left, goes] = [0, 0];
  limbs.forEach((one, i) => {
    if (one.order < 2 || !stands(one)) return;
    if (gone.has(i)) goes += one.length;
    else left += one.length;
  });
  return goes > 0 && left < LEAST_GREEN;
}

/** What its place on the tree means for a limb that starts this far along the one of `on`. */
function placeOf(on: Pick<Plan, "shaded">, order: number, u: number): Pick<Plan, "runs" | "shaded"> {
  if (order === 1) return { runs: 0.06 + 0.24 * u, shaded: lerp(1, 0.45, u) };
  return { runs: 0, shaded: order === 2 ? on.shaded * (1 - ease(0.35, 0.85, u)) : on.shaded };
}

/** How long a limb gets that starts at this place of another one. */
function sizeOf(order: number, full: number, s: number, u: number): number {
  if (order === 0) return Math.min(lerp(0.78, 0.24, u ** 0.9), full * 0.62);
  if (order === 1) return Math.min(0.05 + (full - s) * 0.42, 0.24);
  return Math.min(0.045 + (full - s) * 0.3, 0.085);
}

/** It winds as it goes, and never depends on how far it has come. */
function pathOf({ at, towards, order, full }: Plan, seed: number, length: number, turn: number, rise: number, { rises }: Habit): Vec3[] {
  const path: Vec3[] = [at];
  const phase = noise(seed, 0.5, 0, 0) * Math.PI * 2;
  let now = at;
  for (let s = 0; s < length - 1e-6; s += STEP) {
    const u = Math.min(s / full, 1);
    let heading = Math.atan2(towards[2], towards[0]);
    let pitch = Math.asin(clamp(towards[1], -1, 1));
    const wander = (part: number, often: number) => noise(seed + part, s * often, 0, 0) - 0.5;
    if (order === 0 && full > 0.5) {
      // Swings one way and back, less and less towards the top.
      heading = phase + 0.5 * Math.sin(u * 5);
      pitch = Math.PI / 2 - 0.62 * Math.sin(u * 7.4 + 0.35) * (1 - 0.55 * u);
    } else {
      heading += wander(1, 9) * (order === 1 ? 1 : 0.7);
      // Branches level out on their way, and lift their tips to the light.
      if (order < 2) pitch = lerp(pitch, order === 0 ? 1.35 : rises.branch, ease(0, 0.6, u) * 0.7) + wander(2, 11) * 0.8 + 0.35 * ease(0.6, 1, u);
      // Twigs spread out flat, so that each branch carries a pad with air above and below it.
      else pitch = lerp(pitch, rises.twig, 0.45 + 0.5 * ease(0, 0.4, u)) + wander(2, 11) * 0.35;
    }
    // What runs on beyond its length reaches up.
    if (s > full) pitch = lerp(pitch, 1.1, ease(full, full + 0.2, s) * 0.55);
    const bent = ease(0, 0.3, u + 0.06);
    heading += turn * bent;
    pitch = clamp(pitch + rise * bent, -1.5, order === 0 ? 3 : 1.55);
    // The last piece may be shorter, but not by what a computer loses in rounding.
    const pace = length - s > STEP - 1e-9 ? STEP : length - s;
    now = along(now, [Math.cos(pitch) * Math.cos(heading), Math.sin(pitch), Math.cos(pitch) * Math.sin(heading)], pace);
    path.push(now);
  }
  if (path.length === 1) path.push(along(at, towards, 1e-4));
  return path;
}

/** A number for a name, the same everywhere. */
function hash(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Which limbs would go with everything beyond this place, the limb itself left out. */
export function beyond(limbs: readonly Limb[], limb: number, from: number): Set<number> {
  const gone = new Set<number>();
  for (let i = limb + 1; i < limbs.length; i++) {
    const { parent, foot } = limbs[i]!;
    if (gone.has(parent) || (parent === limb && foot >= from)) gone.add(i);
  }
  return gone;
}
