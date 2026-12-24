import { sameSnips } from "./shapes/snip";
import type { Item } from "./items";
import type { JarState } from "./state";

/** What somebody did to a jar between two times. The items are those of the later jar, except for what is gone. */
export interface Changes {
  added: Item[];
  gone: Item[];
  /** Put somewhere else, turned, resized, or given another shape. */
  moved: Item[];
  /** Whether plants were cut or trimmed. */
  cut: boolean;
  ground: boolean;
  path: boolean;
  water: boolean;
  landscape: boolean;
}

/** Less than this comes from packing a jar into a link, and not from anybody's hand. In jar units, radians and parts. */
const PACKED = { place: 0.006, turn: 0.03, size: 0.012, height: 0.012, tilt: 0.02 } as const;

const around = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const away = (a: Item, b: Item) => Math.hypot(a.x - b.x, a.z - b.z, a.lift - b.lift);

const stands = (a: Item, b: Item): boolean =>
  away(a, b) <= PACKED.place &&
  around(a.turn, b.turn) <= PACKED.turn &&
  Math.abs(a.scale - b.scale) <= PACKED.size &&
  a.model === b.model &&
  Math.abs((a.tilt?.[0] ?? 0) - (b.tilt?.[0] ?? 0)) <= PACKED.tilt &&
  Math.abs((a.tilt?.[1] ?? 0) - (b.tilt?.[1] ?? 0)) <= PACKED.tilt;

const HOUR_MS = 3_600_000;
/** An hour is as exactly as a link keeps it. */
const sameCut = (a: Item, b: Item): boolean => a.cut?.form === b.cut?.form && Math.abs((a.cut?.size ?? 0) - (b.cut?.size ?? 0)) <= PACKED.size && (a.trim === null) === (b.trim === null) && Math.abs((a.trim ?? 0) - (b.trim ?? 0)) <= HOUR_MS && sameSnips(a.snips, b.snips, HOUR_MS);

/**
 * Compares a jar with itself from before. A thing is known by its kind and its
 * seed. Copies have the same seed, so among those the nearest belong together.
 */
export function whatChanged(before: JarState, after: JarState): Changes {
  const left = [...before.items];
  const changes: Changes = { added: [], gone: [], moved: [], cut: false, ground: false, path: false, water: false, landscape: before.landscape !== after.landscape };
  const pairs = after.items
    .flatMap((item) => before.items.filter(({ kind, seed }) => kind === item.kind && seed === item.seed).map((was) => ({ item, was, far: away(item, was) })))
    .sort((a, b) => a.far - b.far);
  const found = new Set<Item>();
  for (const { item, was } of pairs) {
    const at = left.indexOf(was);
    if (at < 0 || found.has(item)) continue;
    left.splice(at, 1);
    found.add(item);
    if (!stands(item, was)) changes.moved.push(item);
    if (!sameCut(item, was)) changes.cut = true;
  }
  changes.added = after.items.filter((item) => !found.has(item));
  changes.moved.sort((a, b) => after.items.indexOf(a) - after.items.indexOf(b));
  changes.gone = left;
  changes.water = Math.abs((before.water ?? -1) - (after.water ?? -1)) > PACKED.place;
  changes.ground = groundChanged(before, after);
  changes.path = after.trails.length > before.trails.length;
  return changes;
}

function groundChanged(before: JarState, after: JarState): boolean {
  const { vessel, heights } = after.soil;
  if (vessel !== before.soil.vessel || before.layers.length !== after.layers.length) return true;
  if (before.layers.some(({ material }, i) => material !== after.layers[i]!.material)) return true;
  if ([before.scatter.length - after.scatter.length, before.lines.length - after.lines.length, before.furrows.length - after.furrows.length].some((more) => more !== 0)) return true;
  const { columns, rows } = vessel.grid;
  const differs = (a: readonly number[], b: readonly number[]) =>
    a.some((value, i) => {
      // The corners of the grid are outside the glass, and a link doesn't keep them.
      const [x, z] = [(2 * (i % columns)) / (columns - 1) - 1, (2 * Math.floor(i / columns)) / (rows - 1) - 1];
      const inside = vessel.core.x > 0 || vessel.core.z > 0 ? Math.max(Math.abs(x), Math.abs(z)) < 0.9 : Math.hypot(x, z) < 0.95;
      return inside && Math.abs(value - b[i]!) > PACKED.height;
    });
  return differs(before.soil.heights, heights) || before.layers.some(({ thickness }, i) => differs(thickness, after.layers[i]!.thickness));
}
