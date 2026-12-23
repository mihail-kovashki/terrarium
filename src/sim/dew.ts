import { createRandom, deriveSeed } from "./random";
import { isPlant } from "./items";
import type { JarState } from "./state";
import { soilHeight, type Soil } from "./soil";
import { fromCore, type Vessel } from "./vessel";

/** Dew is kept on a grid around the glass, from the front and back to there, and from the foot up. */
export const DEW = { columns: 384, rows: 128 } as const;
const { columns: COLUMNS, rows: ROWS } = DEW;

/** How fast things dry. In seconds until about a third is left. */
const DRIES = { sprayed: 70, wiped: 90 };
/** Drying is slow enough to be worked out this often. */
const TICK = 0.25;
/** At most this many drops run down at once. */
export const MOST_RUNS = 6;

/** A drop on its way down the glass. */
export interface Run {
  /** Where it is, from 0 to 1 around the glass, and its height. */
  along: number;
  y: number;
  size: number;
  readonly pace: number;
  readonly own: number;
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

/** How much dew the hour brings, from 0 to 1. It gathers at night, is thickest as the sun comes up, and is gone by midday. */
export function dewAtHour(hour: number): number {
  const since = (hour + 24 - 19) % 24;
  // Eleven hours from the evening to six in the morning, and six more until noon.
  return since <= 11 ? 0.75 * smooth(0, 9, since) + 0.25 * smooth(8, 11, since) : 1 - smooth(12, 17, since);
}

/** How damp the air in the jar is, from 0 to 1. Water, plants and a lid all help. */
export function dampnessOf({ items, soil }: Pick<JarState, "items" | "soil">, level: number | undefined): number {
  const plants = items.reduce((sum, { kind }) => sum + (isPlant(kind) ? 1 : 0), 0);
  return Math.min(0.35 + (level === undefined ? 0 : 0.3) + 0.35 * Math.min(plants / 14, 1) + (soil.vessel.closed ? 0.15 : 0), 1);
}

/** The way around the glass, from the middle of its front. The shader that draws the dew measures it in the same way. */
export const aroundWall = ({ core, innerRadius }: Vessel): number => 4 * (core.x + core.z) + 2 * Math.PI * innerRadius;

/** Where around the glass a place is, from 0 to 1. */
export function alongWall({ core, innerRadius }: Vessel, x: number, z: number): number {
  const quarter = core.x + core.z + (Math.PI / 2) * innerRadius;
  const [ax, az] = [Math.abs(x), Math.abs(z)];
  const way =
    Math.min(ax, core.x) + innerRadius * Math.atan2(Math.max(ax - core.x, 0), Math.max(az - core.z, 1e-6)) + core.z - Math.min(az, core.z);
  const from = x >= 0 ? (z >= 0 ? way : 2 * quarter - way) : z < 0 ? 2 * quarter + way : 4 * quarter - way;
  return (from / (4 * quarter)) % 1;
}

/** The other way round: the place on the inside of the glass. */
export function onWall({ core, innerRadius }: Vessel, along: number): { x: number; z: number } {
  const quarter = core.x + core.z + (Math.PI / 2) * innerRadius;
  const way = (((along % 1) + 1) % 1) * 4 * quarter;
  const part = Math.min(Math.floor(way / quarter), 3);
  const left = part % 2 === 0 ? way - part * quarter : (part + 1) * quarter - way;
  const angle = Math.min(Math.max((left - core.x) / innerRadius, 0), Math.PI / 2);
  const x = Math.min(left, core.x) + innerRadius * Math.sin(angle);
  const z = core.z - Math.max(left - core.x - (Math.PI / 2) * innerRadius, 0) + innerRadius * Math.cos(angle);
  return { x: part < 2 ? x : -x, z: part === 0 || part === 3 ? z : -z };
}

export interface Dew {
  /** For every spot, how much fine dew there is and how many larger beads, from 0 to 255 each. */
  readonly amounts: Uint8Array;
  readonly runs: readonly Run[];
  /** Whether there is anything to see. */
  readonly any: boolean;
  /** How much dew the air brings by itself, from 0 to 1. */
  settle(natural: number): void;
  /** What lies behind the lower part of the glass has no dew on it. */
  cover(soil: Soil, level: number | undefined): void;
  spray(along: number, y: number, strength: number, radius?: number): void;
  /** Clears the glass, as a finger does. */
  wipe(along: number, y: number, radius: number): void;
  /** Lets it dry and the drops run, if they may. Returns whether the amounts have changed. */
  step(seconds: number, running: boolean): boolean;
}

/**
 * Dew on the inside of the glass. It comes and goes by itself and with the
 * mister, and nothing in the jar depends on it. It is not saved.
 */
export function createDew(vessel: Vessel, seed: number): Dew {
  const random = createRandom(deriveSeed(seed, 9200));
  const around = aroundWall(vessel);
  const size = COLUMNS * ROWS;
  const heightOf = (row: number) => ((row + 0.5) / ROWS) * vessel.rim;
  const pattern = patches(random);
  const sprayed = new Float32Array(size);
  const wiped = new Float32Array(size);
  const foot = new Float32Array(COLUMNS);
  const fine = new Float32Array(size);
  const amounts = new Uint8Array(size * 2);
  const runs: Run[] = [];
  let natural = 0;
  let wet = false;
  let stale = true;
  let waited = 0;
  /** Seconds until the next drop lets go. */
  let next = 4;

  /** Where the fine dew of the air is by itself. As there is more, its patches grow together. */
  const fineAt = (row: number, column: number): number => {
    const y = heightOf(row);
    const above = smooth(foot[column]! + 0.03, foot[column]! + 0.3, y);
    // Warm air rises, so there is more of it towards the top.
    const high = 0.72 + 0.28 * smooth(vessel.rim * 0.35, vessel.rim * 0.8, y);
    return above * smooth(0, 0.5, natural * high * 1.45 - pattern[row * COLUMNS + column]!) * (0.45 + 0.55 * natural);
  };

  const gather = () => {
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) fine[row * COLUMNS + column] = natural > 0 ? fineAt(row, column) : 0;
    }
    stale = true;
  };

  /** Calls for every cell near a spot, with how close it is, from 0 at the edge to 1. */
  const near = (along: number, y: number, radius: number, visit: (at: number, close: number) => void) => {
    const middle = along * COLUMNS;
    const [wide, high] = [(radius / around) * COLUMNS, (radius / vessel.rim) * ROWS];
    const line = (y / vessel.rim) * ROWS;
    for (let row = Math.max(Math.ceil(line - high - 0.5), 0); row <= Math.min(line + high - 0.5, ROWS - 1); row++) {
      for (let column = Math.ceil(middle - wide - 0.5); column <= middle + wide - 0.5; column++) {
        const away = Math.hypot((column + 0.5 - middle) / wide, (row + 0.5 - line) / high);
        if (away < 1) visit(row * COLUMNS + ((column % COLUMNS) + COLUMNS) % COLUMNS, 1 - away);
      }
    }
  };

  const wipe = (along: number, y: number, radius: number) => {
    near(along, y, Math.max(radius, 0.03), (at, close) => {
      const cleared = Math.min(close * 2.2, 1);
      wiped[at] = Math.max(wiped[at]!, cleared);
      sprayed[at] = sprayed[at]! * (1 - cleared);
    });
    wet = stale = true;
  };

  const release = () => {
    // It starts where it is wettest, of a few places.
    let best = 0;
    let from = { along: 0, y: 0 };
    for (let i = 0; i < 24; i++) {
      const [column, row] = [Math.floor(random() * COLUMNS), Math.floor((0.35 + 0.63 * random()) * ROWS)];
      const at = row * COLUMNS + column;
      const y = heightOf(row);
      const heavy = (sprayed[at]! * 1.4 + (natural > 0.45 ? fine[at]! * (1 - wiped[at]!) * 0.7 : 0)) * (0.7 + 0.3 * random());
      if (y > foot[column]! + 0.35 && heavy > best) [best, from] = [heavy, { along: (column + 0.5) / COLUMNS, y }];
    }
    if (best < 0.3) return false;
    runs.push({ ...from, size: 0.017 + 0.009 * random(), pace: 0.1 + 0.16 * random(), own: random() * 40 });
    return true;
  };

  const run = (seconds: number) => {
    for (const drop of runs) {
      // It hesitates, and then lets go again.
      const pull = Math.max(0.12, 0.62 + 0.75 * Math.sin(drop.y * 9 + drop.own) * Math.sin(drop.y * 23 + drop.own * 2));
      drop.y -= drop.pace * pull * seconds;
      drop.along = (drop.along + (0.05 * Math.sin(drop.y * 11 + drop.own) * drop.pace * pull * seconds * 6) / around + 1) % 1;
      wipe(drop.along, drop.y + drop.size, drop.size * 1.5);
    }
    for (let i = runs.length - 1; i >= 0; i--) {
      const { along, y } = runs[i]!;
      if (y < foot[Math.floor(along * COLUMNS) % COLUMNS]! + 0.02) runs.splice(i, 1);
    }
  };

  const dry = (seconds: number) => {
    const [left, back] = [Math.exp(-seconds / DRIES.sprayed), Math.exp(-seconds / DRIES.wiped)];
    let most = 0;
    for (let at = 0; at < size; at++) {
      // The last of it goes at an even pace, so that it does end.
      const beads = Math.max(sprayed[at]! * left - seconds * 0.002, 0);
      const clear = Math.max(wiped[at]! * back - seconds * 0.002, 0);
      sprayed[at] = beads;
      wiped[at] = clear;
      most = Math.max(most, beads, clear);
    }
    wet = most > 0;
  };

  const write = () => {
    for (let at = 0; at < size; at++) {
      const breath = fine[at]! * (1 - wiped[at]!);
      amounts[at * 2] = Math.min(breath + sprayed[at]! * 0.55, 1) * 255;
      amounts[at * 2 + 1] = Math.min(sprayed[at]! + breath * 0.12, 1) * 255;
    }
  };

  return {
    amounts,
    runs,
    get any() {
      return natural > 0 || wet || runs.length > 0;
    },
    settle(amount) {
      const rounded = Math.round(amount * 100) / 100;
      if (rounded === natural) return;
      natural = rounded;
      gather();
    },
    cover(soil, level = 0) {
      for (let column = 0; column < COLUMNS; column++) {
        const { x, z } = onWall(vessel, (column + 0.5) / COLUMNS);
        foot[column] = Math.max(soilHeight(soil, x, z), level);
      }
      gather();
    },
    spray(along, y, strength, radius = 0.3) {
      near(along, y, radius, (at, close) => {
        // Uneven, as a spray is.
        const more = strength * close * (0.35 + 1.3 * random());
        sprayed[at] = Math.min(sprayed[at]! + more, 1);
        wiped[at] = wiped[at]! * (1 - Math.min(more * 2, 1));
      });
      wet = stale = true;
      next = Math.min(next, 0.8 + random());
    },
    wipe,
    step(seconds, running) {
      if (running && runs.length > 0) run(seconds);
      if (running && (natural > 0.45 || wet)) {
        next -= seconds;
        if (next <= 0) next = runs.length < MOST_RUNS && release() ? 1.5 + 9 * random() * (1.3 - natural) : 4;
      }
      waited += seconds;
      if (waited >= TICK) {
        if (wet) {
          dry(waited);
          stale = true;
        }
        waited = 0;
      }
      if (!stale) return false;
      stale = false;
      write();
      return true;
    },
  };
}

/** Smooth patches from 0 to 1 that meet again after a full turn. */
function patches(random: () => number): Float32Array {
  const made = new Float32Array(COLUMNS * ROWS);
  for (const [columns, rows, share] of [[14, 5, 0.6], [48, 16, 0.4]] as const) {
    const points = Float32Array.from({ length: columns * (rows + 1) }, random);
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const [u, v] = [(column / COLUMNS) * columns, (row / ROWS) * rows];
        const [i, k] = [Math.floor(u), Math.floor(v)];
        const [s, t] = [smooth(0, 1, u - i), smooth(0, 1, v - k)];
        const at = (a: number, b: number) => points[Math.min(b, rows) * columns + (a % columns)]!;
        made[row * COLUMNS + column]! += share * ((at(i, k) * (1 - s) + at(i + 1, k) * s) * (1 - t) + (at(i, k + 1) * (1 - s) + at(i + 1, k + 1) * s) * t);
      }
    }
  }
  return made;
}

/** How far a place on the glass is from the core, to tell a hit on the wall from one on the rim or the foot. */
export const isWall = (vessel: Vessel, x: number, y: number, z: number): boolean =>
  y > 0.1 && y < vessel.rim && fromCore(vessel, x, z) > vessel.innerRadius * 0.3;
