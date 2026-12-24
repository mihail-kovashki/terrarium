import { footprintOf } from "./footprints";
import { groundHeight, laid, layOut, placeAmong, settledPose, type Layout } from "./ground";
import { looksAge } from "./growth";
import { isPlant, reachOf, type Item, type Placement } from "./items";
import { createRandom, deriveSeed } from "./random";
import { drawOf, type Errand } from "./residents";
import { itemShape } from "./shapes";
import { fitPlant } from "./shapes/fit";
import { soilHeight, type Soil } from "./soil";

/** Where somebody stands and which way they look. */
export type Spot = Pick<Placement, "x" | "z" | "turn">;

/** Room to stand beside something, further and further away from it, in units. */
const STEPS = 9;
const STEP = 0.07;
const WAYS = 20;
/** What is lower than this can be stood on, as a pebble in the ground can. */
const UNDERFOOT = 0.02;
/** Where the ground rises by more than this under somebody's feet, it is too steep to stop. */
const STEEP = 0.75;

/** Which way things look before they are turned, and which way they do then. */
const facing = (turn: number): [x: number, z: number] => [Math.sin(turn), Math.cos(turn)];

/**
 * Finds free places for small figures among everything else in a jar. Nobody
 * stands in a plant, on top of something, in water or against the glass.
 */
export class Room {
  private readonly layout: Layout;
  private readonly points = new Map<number, Float32Array>();
  private readonly things: { item: Item; shape: ReturnType<typeof itemShape> }[];

  constructor(
    private readonly soil: Soil,
    private readonly items: readonly Item[],
    private readonly water: number | undefined,
  ) {
    this.things = items.filter(({ kind }) => !isPlant(kind)).map((item) => ({ item, shape: itemShape(item.kind, item.seed, 0, item.model) }));
    this.layout = layOut(soil, this.things, water);
  }

  /** Everything of a thing or a plant, as points in the jar. */
  private pointsOf(item: Item): Float32Array {
    let points = this.points.get(item.id);
    if (points) return points;
    if (isPlant(item.kind)) {
      const { ground } = this.layout;
      const foot = groundHeight(ground, item.x, item.z) + item.lift;
      points = Float32Array.from(fitPlant(itemShape(item.kind, item.seed, looksAge(item)), item, ground).positions, (value, i) => value + [item.x, foot, item.z][i % 3]!);
    } else {
      const shape = itemShape(item.kind, item.seed, 0, item.model);
      points = laid(shape, item, this.layout.poses.get(item.id) ?? settledPose(this.layout.tops, { item, shape }));
    }
    this.points.set(item.id, points);
    return points;
  }

  /** Whether somebody of this size can stand there. */
  isFree(x: number, z: number, radius: number, tall: number): boolean {
    const { soil } = this;
    const foot = soilHeight(soil, x, z);
    let [low, high] = [foot, foot];
    for (let i = 0; i < 16; i++) {
      const out = i % 2 ? radius : radius * 0.55;
      const [px, pz] = [x + Math.cos((i * Math.PI) / 8) * out, z + Math.sin((i * Math.PI) / 8) * out];
      const height = soilHeight(soil, px, pz);
      if (groundHeight(this.layout.tops, px, pz) - height > UNDERFOOT) return false;
      [low, high] = [Math.min(low, height), Math.max(high, height)];
    }
    if ((high - low) / (2 * radius) > STEEP || (this.water !== undefined && low < this.water + 0.01)) return false;
    for (const item of this.items) {
      const points = this.pointsOf(item);
      for (let i = 0; i < points.length; i += 3) {
        const y = points[i + 1]! - foot;
        if (y > UNDERFOOT && y < tall && Math.hypot(points[i]! - x, points[i + 2]! - z) < radius && points[i + 1]! - soilHeight(soil, points[i]!, points[i + 2]!) > UNDERFOOT) return false;
      }
    }
    return true;
  }

  /**
   * The best place for `figure` beside something, or nothing. `front` is the side
   * from which the jar is seen. Whoever `looks` turns to it, but not so far that
   * nobody sees their face. The others only keep it company.
   */
  beside(figure: Item, by: Item, front: number, looks: boolean): Spot | undefined {
    const print = footprintOf(figure.model);
    const size = { radius: reachOf(figure) * 0.9, tall: (print?.height ?? 0.33) * figure.scale };
    const towards = facing(front);
    // A door is waited for before it, not behind the house.
    const own = /-(door|cottage|tent)-/.test(by.model ?? "") ? facing(by.turn) : undefined;
    const chance = createRandom(deriveSeed(figure.seed, by.id));
    const spots: { spot: Spot; cost: number }[] = [];
    for (let way = 0; way < WAYS; way++) {
      const angle = (way / WAYS) * Math.PI * 2;
      const [dx, dz] = facing(angle);
      const seen = dx * towards[0] + dz * towards[1];
      const before = own ? dx * own[0] + dz * own[1] : 1;
      const odd = chance() * 0.08;
      if (before < 0.3) continue;
      for (let step = 0; step < STEPS; step++) {
        const far = (isPlant(by.kind) ? 0.04 : reachOf(by) * 0.6) + size.radius + step * STEP;
        const [x, z] = [by.x + dx * far, by.z + dz * far];
        if (!this.isFree(x, z, size.radius, size.tall)) continue;
        // Straight in front it would hide what it stands beside, and behind it nobody sees it.
        const cost = far + Math.abs(seen - 0.35) * 0.25 + odd;
        const share = looks ? 0.75 : 1.6;
        spots.push({ spot: { x, z, turn: Math.atan2(-dx + towards[0] * share, -dz + towards[1] * share) }, cost });
        break;
      }
    }
    spots.sort((a, b) => a.cost - b.cost);
    return spots.slice(0, 5).find(({ spot }) => this.takes(figure, spot))?.spot;
  }

  /** Whether it can stay exactly there, inside the glass and without pushing anything. */
  takes(figure: Item, spot: Spot): boolean {
    const item: Item = { ...figure, ...spot, lift: 0, tilt: null };
    const thing = { item, shape: itemShape(item.kind, item.seed, 0, item.model) };
    const place = placeAmong(this.layout, [...this.things, thing], item.id, item)?.place;
    return !!place && Math.hypot(place.x - spot.x, place.z - spot.z) < 0.001;
  }

  /** Whether somebody could still stand where they stood. */
  isStillFree(figure: Item, spot: Spot): boolean {
    return this.isFree(spot.x, spot.z, reachOf(figure) * 0.9, (footprintOf(figure.model)?.height ?? 0.33) * figure.scale) && this.takes(figure, spot);
  }

  /** What draws this figure most in this jar, best first. Each has a taste of its own. */
  drawnTo(figure: Item, errand: Errand): Item[] {
    return this.items
      .map((item) => ({ item, draw: drawOf(errand, item), taste: createRandom(deriveSeed(figure.seed, item.id))() }))
      .filter(({ item, draw }) => draw > 0 && item.id !== figure.id)
      .sort((a, b) => b.draw - a.draw || b.taste - a.taste)
      .map(({ item }) => item);
  }
}
