import { frontOf } from "../sim/items";
import { SPECIES } from "../sim/species";
import type { View } from "../sim/state";
import type { Vessel } from "../sim/vessel";
import { hiddenFrom, type Extent } from "./sight";

/** One picture that could be taken, and all that it takes to do so. */
export interface Angle {
  name: string;
  view: View;
  /** The hour of its light, from 0 up to 24. */
  hour: number;
  /** How soft whatever is not in focus gets, from 0 to 1. */
  soft: number;
}

interface Jar {
  now: Omit<Angle, "name">;
  extents: readonly Extent[];
  vessel: Vessel;
  /** How much fits into the frame from top to bottom, for each unit of distance. */
  reach: number;
  /** Width over height of the frame. */
  ratio: number;
  /** Whether the light follows the hour here. */
  lit: boolean;
  /** Moves a view until the whole jar fills the frame. */
  framed(view: View): View;
}

const HOURS = { morning: 8.2, last: 18.4, night: 22 } as const;
/** From just above the ground, a jar looks like a place. */
const LEVEL = 1.42;
/** The part of the frame that something seen close up takes. */
const FILLS = 0.5;
/** Nearer than this, the camera would stand among the leaves. */
const NEAREST = 1.25;
/** Of something this hidden, there is no picture. */
const HIDDEN = 0.6;

/** How much somebody would like to see this one close up. */
function appeal({ item, tall, wide }: Extent): number {
  if (item.kind === "ornament") return 3;
  const { group, clings } = SPECIES.get(item.kind) ?? {};
  // Moss and stones are what everything else stands on, and whatever climbs belongs to what it climbs on.
  if (!group || group === "ground cover" || clings) return 0;
  return (group === "flowers" || group === "fungi" ? 2 : 1) + Math.min(Math.max(tall, wide), 1);
}

/** From where one thing is seen best: from its front if it has one, and with as little as possible before it. */
function closeUp(one: Extent, { now, extents, reach, ratio }: Jar, polars: readonly number[]): { view: View; hidden: number } {
  const { item, foot, tall, wide } = one;
  const size = Math.max(tall, wide / ratio, 0.2);
  const at = { x: item.x, y: foot + tall * 0.55, z: item.z };
  const distance = Math.max(size / FILLS / reach, NEAREST);
  const others = extents.filter((other) => other !== one);
  const front = frontOf(item);
  const from = front ?? now.view.azimuth;
  let best = { view: { ...now.view, at, distance }, hidden: 1, cost: Infinity };
  for (const polar of polars) {
    for (let i = 0; i < 16; i++) {
      const turned = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 8);
      const azimuth = from + turned;
      const hidden = hiddenFrom(at, size, others, { polar, azimuth, distance });
      // A face has to be seen, and anything else is good from all sides.
      const cost = hidden + Math.abs(turned) * (front === undefined ? 0.04 : 0.5) + (polars[0]! - polar) * 0.3;
      if (cost < best.cost) best = { view: { at, distance, polar, azimuth }, hidden, cost };
    }
  }
  return best;
}

/**
 * A few good pictures of a jar, each different from the others: as the player
 * sees it now, whole in the last light, one or two things close up, by night and
 * from above.
 */
export function angles(jar: Jar): Angle[] {
  const { now, extents, vessel, lit, framed } = jar;
  const { azimuth } = now.view;
  const whole = { azimuth, polar: LEVEL, distance: vessel.view.distance, at: { x: 0, y: vessel.rim / 2, z: 0 } };
  const found: Angle[] = [
    { name: "As you see it", ...now },
    { name: lit ? "In the last light" : "From the side", view: framed(whole), hour: HOURS.last, soft: 0.35 },
  ];
  const close: Extent[] = [];
  const wanted = extents.filter((one) => appeal(one) > 0).sort((a, b) => appeal(b) - appeal(a) || a.item.id - b.item.id);
  for (const one of wanted) {
    if (close.length === 2) break;
    // Two of a kind would be the same picture twice.
    if (close.some(({ item }) => item.kind === one.item.kind && item.kind !== "ornament")) continue;
    const { view, hidden } = closeUp(one, jar, close.length === 0 ? [1.36, 1.2, 1] : [1.1, 0.9]);
    if (hidden > HIDDEN) continue;
    close.push(one);
    found.push({ name: close.length === 1 ? "Close up" : "Another close up", view, hour: close.length === 1 ? HOURS.morning : 16.6, soft: 0.6 });
  }
  if (lit) found.push({ name: "At night", view: framed({ ...whole, azimuth: azimuth - 0.35, polar: 1.3 }), hour: HOURS.night, soft: 0.3 });
  found.push({ name: "From above", view: framed({ ...whole, azimuth: azimuth + 0.3, polar: 0.42 }), hour: 12, soft: 0.2 });
  return found;
}
