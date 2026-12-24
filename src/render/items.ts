import * as THREE from "three";
import { FOLDED, freshAt, settledAt, SETTLES_S } from "../sim/arrival";
import { ageBetween, looksAge, MATURE_MS, stageAt } from "../sim/growth";
import {
  findRoom,
  groundHeight,
  layOut,
  placeAmong,
  placeOnTop,
  pushesOut,
  sameGround,
  settledPose,
  type Ground,
  type Layout,
  type Thing,
} from "../sim/ground";
import { fitPlacement, isPlant, placementOf, samePlacement, tiltOf, type Item, type Placement, type Tilt } from "../sim/items";
import { creeperOf, creepOver, type Creeper } from "../sim/creep";
import { itemShape } from "../sim/shapes";
import type { Aim } from "./snipped";
import { boundsOf, cutPlant, type Bounds, type Cut } from "../sim/shapes/cut";
import { hangingOf, missing, snipAt, snipPlant, SPROUTS_MS, stillShort, type Hanging, type Snip } from "../sim/shapes/snip";
import { fitPlant, standsLike } from "../sim/shapes/fit";
import type { Shape } from "../sim/shapes/shape";
import type { Soil } from "../sim/soil";
import type { Vessel } from "../sim/vessel";
import { SPECIES } from "../sim/species";
import type { Spot } from "../sim/whereabouts";
import type { JarState } from "../sim/state";
import { fallOn, heftOf, shakesFor, Trail, Tremble } from "./heft";
import { castShade } from "./shade";
import { groundOf, isMoss, onWater, withMoss } from "../sim/surface";
import { withFreshLeaves } from "./freshLeaves";
import { materialsFor, setMoss, setShape, shapeGeometry } from "./shape";

const HELD_LIFT = 0.13;
/** Plants put in without a pointer stand at least this far apart, if there is room. */
const ROOMY = 0.32;
/** Growing less than this is not worth drawing yet. */
const GROWTH_STEP = 0.002;
/**
 * A plant that was just put in opens in steps of this much growing, finer while
 * the player still looks at it. Shaping one anew can take a slow laptop longer
 * than a frame, so there are few steps, and it glides from one to the next.
 */
const OPENING = { fine: 0.008, coarse: 0.016, fineFor: 5 };
/** How quickly a plant glides into such a step. Per second. */
const GLIDE = 4.5;
/** Seconds between any two such steps, so that a freshly planted jar never shapes several plants in one frame. */
const OPENING_GAP = 0.1;
/** So many plants glide on in one frame, and none in a frame that works on a step. The others wait for their turn, which can't be seen in a movement this small. */
const GLIDES = 3;
/** One that waited longer than this many seconds arrives later instead of hopping. */
const MOST_WAITED = 0.08;
/** Time each frame for reshaping plants, in milliseconds. The rest wait for the next frame. */
const RESHAPE_BUDGET = 7;
/** How quickly growth that happened all at once, such as while away, plays out. Per second. */
const UNFOLD = 1.3;
/** Trimming shows almost at once, so that the plant follows the hand. */
const SNIP = 16;
/** How quickly plants drape over something put down among them. Per second. */
const DRAPE = 7;
/** How quickly something stiff tips over to where it rests. Per second. */
const TIP = 14;

/** A value that is pulled towards a target like a weight on a soft spring. */
class Spring {
  speed = 0;
  constructor(
    public value: number,
    private readonly stiffness: number,
    private readonly damping: number,
  ) {}

  step(target: number, seconds: number) {
    this.speed += ((target - this.value) * this.stiffness - this.speed * this.damping) * seconds;
    this.value += this.speed * seconds;
  }

  /** Whether it is still moving. Once it has all but stopped, it is set to its target. */
  busy(target: number): boolean {
    if (Math.abs(this.value - target) > 1e-4 || Math.abs(this.speed) > 1e-3) return true;
    this.value = target;
    this.speed = 0;
    return false;
  }
}

/** What decides which mesh something gets. */
type Look = Readonly<Pick<Item, "kind" | "seed" | "model">>;

interface Node {
  item: Item;
  /** How the item was when it was drawn. The item itself may have been given another shape since. */
  look: Look;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  lift: Spring;
  size: Spring;
  /** How wide and tall it looks against its shape, while it glides into one with new leaves. */
  swell?: { wide: number; tall: number } | undefined;
  leaving: boolean;
  /** Has been in hand, and has not touched down since. */
  aloft: boolean;
  /** How it stays behind the hand, if it is something heavy. */
  trail: Trail;
  /** For a plant beside which something heavy has just landed. */
  trembles?: Tremble | undefined;
  shape: Shape;
  /** How mossy it is drawn. */
  moss: number;
  /** Moss that has crept onto it from beside it, as drawn and as it will be. */
  crept?: Float32Array | undefined;
  creep?: Float32Array | undefined;
  /** How something stiff lies as drawn. */
  pose?: { y: number; up: THREE.Vector3 };
  plant?: Plant;
}

/** What a plant was last shaped for, to notice when that is out of date. */
interface Plant {
  geometry: THREE.BufferGeometry;
  shape: Shape;
  /** From `stageAt`. */
  stage: number;
  /** The age it looks, which catches up with its real age. */
  shownAge: number;
  grown?: Bounds;
  /** Where every point is going, while it glides into a new shape with the same leaves. */
  towards?: Float32Array | undefined;
  /** Seconds since it last glided on. */
  waited: number;
  /** The next step of its opening. Growing it, fitting it to its place and showing it each have a frame of their own. */
  coming?: { age: number; grown: Grown; fitted?: Fitted } | undefined;
  /** The shape after it was cut, and what it was cut from. */
  cut?: { from: Shape; by: Cut; shape: Shape };
  /** What hangs on what in it, once scissors were at it. */
  hanging?: Hanging;
  fitted?: { place: Placement; cut: Cut | null; snips: readonly Snip[]; sprouted: number; ground: Ground; water: number | undefined };
}

/** A cut that scissors would make. */
export interface SnipAim extends Aim {
  id: number;
  snip: Snip;
}

/** What something is shown as, and where when that is not its own place. */
export interface Shown {
  model: string;
  at?: Spot | undefined;
}

export interface Attention {
  hovered?: number | undefined;
  /** Everything that is chosen. */
  selected?: ReadonlySet<number>;
  held?: number | undefined;
  /** Several things being moved together. Unlike what is held alone, they stay part of the ground. */
  carried?: ReadonlySet<number> | undefined;
}

/** Draws the items. Movement here is only for show: the state is always already where things end up. */
export class ItemsView {
  readonly group = new THREE.Group();
  attention: Attention = {};
  /** Called at the moment something that was put down touches what is below it. `heft` is from 0 to 1, for what has any. */
  onLand: (item: Item, heft: number) => void = () => {};
  /** Whether stones and wood move as if they had a weight, and whether what stands beside them feels it. */
  weighs: { falls: boolean; shakes: boolean } = { falls: false, shakes: false };
  private readonly nodes = new Map<number, Node>();
  private readonly lean = new THREE.Quaternion();
  private readonly box = new THREE.Box3();
  private readonly last = new THREE.Vector3();
  /** How everything lies, once it has settled. */
  private layout: Layout;
  /** The ground as drawn, which catches up when something is put down or taken away. */
  private shown: Ground;
  private stiff: Thing[] = [];
  private mosses: Thing[] = [];
  /** The layout and the mosses that the creeping moss was worked out for. */
  private creptFor: { layout?: Layout; creepers: string } = { creepers: "" };
  /** How high water stands, or undefined when there is none. Floating leaves rise and sink with it. */
  water: number | undefined;
  /** While the player watches what grew while they were away: how each plant was when they left, and how far it is on its way from there, from 0 to 1. */
  private back: { ages: ReadonlyMap<number, number>; part: number; days: boolean } | undefined;
  /** Plants that were just put in and are still opening, with the seconds since. Undoing and redoing gives back the same item, so it goes on from there. */
  private readonly settling = new WeakMap<Item, number>();
  /** Seconds since one of them was shaped anew. */
  private sinceOpened = 0;
  /** Whether this frame has worked on such a step. */
  private opened = false;
  /** Things that are shown as another model than they are, or elsewhere. */
  private poses: ReadonlyMap<number, Shown> = new Map();
  /** What scissors were last pointed at. */
  private aimed: { id: number; corner: number; shape: Shape; snips: readonly Snip[]; aim: SnipAim | "nothing" } | undefined;
  /** Where the next round of reshaping starts. */
  private turn = 0;

  private readonly vessel: Vessel;

  constructor(state: JarState) {
    this.vessel = state.soil.vessel;
    this.layout = layOut(state.soil, []);
    this.shown = this.layout.ground;
    this.sync(state);
    this.survey(state.soil);
    this.shown = this.layout.ground;
    // What was already here when the page opened should not pop into view.
    for (const { size } of this.nodes.values()) size.value = 1;
  }

  /** Matches what is drawn to what is in the jar, plus one item that is still being carried. */
  sync(state: JarState, carried?: Item): void {
    const present = new Set<number>();
    for (const placed of carried ? [...state.items, carried] : state.items) {
      const item = posed(placed, this.poses.get(placed.id));
      present.add(item.id);
      const node = this.nodes.get(item.id);
      if (node && !node.leaving && sameLook(node.look, item)) {
        node.item = item;
        // Things rest on what came before them, so they have to stay in the jar's order. Otherwise they would lie differently after a reload.
        this.nodes.delete(item.id);
        this.nodes.set(item.id, node);
      } else {
        if (node) this.drop(item.id, node);
        this.add(item);
      }
    }
    for (const [id, node] of this.nodes) if (!present.has(id)) node.leaving = true;
  }

  /** Shows some things as another model than they are, or in another place, without any movement. */
  pose(state: JarState, poses: ReadonlyMap<number, Shown>): void {
    const before = new Map([...this.nodes].map(([id, { mesh }]) => [id, mesh]));
    // What stands elsewhere now is put there anew, or it would be seen to turn and lean on its way.
    for (const [id, node] of [...this.nodes]) if (!node.plant && !samePlace(this.poses.get(id)?.at, poses.get(id)?.at)) this.drop(id, node);
    this.poses = poses;
    this.refresh(state);
    for (const [id, { mesh, size }] of this.nodes) if (before.has(id) && before.get(id) !== mesh) size.value = 1;
  }

  /** Whether another model has room where something stands, and leaves everything else where it is. */
  fits(id: number, model: string): boolean {
    const thing = this.stiff.find(({ item }) => item.id === id);
    if (!thing) return false;
    const item = { ...thing.item, model };
    const other = { item, shape: itemShape(item.kind, item.seed, 0, model) };
    const place = placeAmong(this.layout, this.stiff.map((one) => (one === thing ? other : one)), id, item)?.place;
    return !!place && Math.hypot(place.x - item.x, place.z - item.z) < 0.001 && place.scale === item.scale;
  }

  /** Everything as it is shown, which is not always how the jar keeps it. */
  get drawn(): Item[] {
    return [...this.nodes.values()].filter(({ leaving }) => !leaving).map(({ item }) => item);
  }

  pick(raycaster: THREE.Raycaster): { id: number; point: THREE.Vector3 } | undefined {
    const meshes = [...this.nodes.values()].filter((n) => !n.leaving).map((n) => n.mesh);
    const hit = raycaster.intersectObjects(meshes, false)[0];
    return hit && { id: hit.object.userData.id as number, point: hit.point };
  }

  /** What scissors would cut off here, or "nothing" where something is in the way that they can't cut. */
  snipUnder(raycaster: THREE.Raycaster): SnipAim | "nothing" | undefined {
    const nodes = [...this.nodes.values()].filter(({ leaving }) => !leaving);
    const hit = raycaster.intersectObjects(nodes.map(({ mesh }) => mesh), false)[0];
    if (!hit?.face) return undefined;
    const { item, mesh, plant } = this.nodes.get(hit.object.userData.id as number)!;
    if (!plant) return "nothing";
    const { position } = plant.geometry.attributes as { position: THREE.BufferAttribute };
    const cornerAt = (corner: number, to = new THREE.Vector3()) => mesh.localToWorld(to.fromBufferAttribute(position, corner));
    const near = (corner: number) => cornerAt(corner, this.last).distanceTo(hit.point);
    const { a, b, c } = hit.face;
    const corner = [a, b, c].reduce((best, one) => (near(one) < near(best) ? one : best));
    const { aimed } = this;
    if (aimed && aimed.corner === corner && aimed.shape === plant.shape && aimed.snips === item.snips && aimed.id === item.id) return aimed.aim;
    const aim = this.aimAt(item, plant, mesh, corner, cornerAt) ?? "nothing";
    this.aimed = { id: item.id, corner, shape: plant.shape, snips: item.snips, aim };
    return aim;
  }

  private aimAt(item: Item, plant: Plant, mesh: Node["mesh"], corner: number, cornerAt: (corner: number) => THREE.Vector3): SnipAim | undefined {
    const shape = cutShape(item, plant, plant.shape);
    const hanging = (plant.hanging = hangingOf(shape, plant.hanging));
    const age = agedOf(item, plant);
    const snip = snipAt(shape, corner, age);
    if (!snip) return undefined;
    const was = missing(shape, item.snips, age);
    const will = missing(shape, [...item.snips, snip], age);
    const falls = new Uint8Array(plant.geometry.getAttribute("position").count);
    const middle = new THREE.Vector3();
    let [count, nearest, least] = [0, corner, Infinity];
    for (let i = 0; i < hanging.corners; i++) {
      const [x, y, z] = [hanging.points[i * 3]! - snip.at[0], hanging.points[i * 3 + 1]! - snip.at[1], hanging.points[i * 3 + 2]! - snip.at[2]];
      const far = Math.hypot(x, y, z);
      if (far < least) [nearest, least] = [i, far];
      if (!will || will[i]! < 0 || (was && was[i]! >= 0)) continue;
      falls[i] = 1;
      count++;
      middle.add(cornerAt(i));
    }
    if (count === 0) return undefined;
    const at = cornerAt(nearest).clone();
    const forward = middle.divideScalar(count).sub(at);
    if (forward.lengthSq() < 1e-8) forward.set(0, 1, 0);
    return { id: item.id, snip, mesh, falls, at, forward: forward.normalize(), radius: snip.wide * hanging.size * item.scale * 0.5 };
  }

  /**
   * Shows how far the plants have come from how they were last seen to today,
   * from 0 to 1. Without a part, they catch up by themselves as always. With
   * `days`, that is a part of the time in between, and otherwise of the growing.
   */
  comeBack(part?: number, days = false): void {
    if (part === undefined) this.back = undefined;
    else if (this.back) Object.assign(this.back, { part, days });
    else this.back = { part, days, ages: new Map([...this.nodes].flatMap(([id, { plant }]) => (plant ? [[id, plant.shownAge]] : []))) };
  }

  /** Shows a plant that is taken in hand a little folded. Once it stands, it opens to its real age by itself. */
  arrive(item: Item): void {
    this.settling.set(item, 0);
  }

  /** The age a plant is drawn at first. */
  private firstAge(item: Item): number {
    const seconds = this.settling.get(item);
    const age = looksAge(item);
    return seconds === undefined ? age : ageBetween(age * FOLDED, age, settledAt(seconds));
  }

  /** Lets something that was put down without being carried be heard as well. */
  expectLanding(id: number): void {
    const node = this.nodes.get(id);
    if (node) node.aloft = true;
  }

  /** The point just above an item, where its handles go. */
  topOf(id: number, target: THREE.Vector3): THREE.Vector3 | undefined {
    const mesh = this.nodes.get(id)?.mesh;
    if (!mesh) return undefined;
    // Tipped over, its top is another part of it.
    mesh.updateMatrix();
    return target.copy(mesh.position).setY(this.box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrix).max.y);
  }

  /** Where tweezers take hold of something: a little way up from its foot. */
  gripOf(id: number, target: THREE.Vector3): THREE.Vector3 | undefined {
    const top = this.topOf(id, target)?.y;
    if (top === undefined) return undefined;
    const foot = this.nodes.get(id)!.mesh.position.y;
    return target.setY(foot + Math.min((top - foot) * 0.45, 0.3));
  }

  /** How wide, high and deep something is as it stands. */
  extentOf(id: number): THREE.Vector3 | undefined {
    const mesh = this.nodes.get(id)?.mesh;
    if (!mesh) return undefined;
    mesh.updateMatrix();
    return this.box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrix).getSize(new THREE.Vector3());
  }

  /** Moves everything on, and returns whether anything still has to move. */
  step(soil: Soil, seconds: number): boolean {
    const { hovered, selected, held, carried } = this.attention;
    this.survey(soil);
    const draping = this.drape(seconds);
    let busy = this.reshape(seconds) || draping;
    this.creep();
    // Springs stay calm only in small steps, even after a slow frame.
    const steps = Math.max(1, Math.ceil(seconds / 0.008));
    const gliding = this.glide(seconds);
    for (const [id, node] of this.nodes) {
      const { mesh, item, lift, size } = node;
      const up = id === held || carried?.has(id) ? HELD_LIFT : 0;
      const heft = this.weighs.falls && !node.plant ? heftOf(mesh.geometry.boundingBox!, item.scale) : 0;
      const falls = heft > 0 && !up && lift.value > 0;
      for (let i = 0; i < steps; i++) {
        if (falls) {
          if (fallOn(lift, heft, seconds / steps) && node.aloft && !node.leaving) {
            node.aloft = false;
            this.onLand(item, heft);
            this.shake(node, heft);
          }
          // Something heavy is not lifted in a blink either.
        } else lift.step(up, (seconds / steps) * (1 - 0.4 * heft));
        size.step(node.leaving ? 0 : 1, seconds / steps);
      }
      const raised = lift.busy(up);
      if (size.busy(node.leaving ? 0 : 1) || raised) busy = true;
      if (up) node.aloft = true;
      else if (node.aloft && !node.leaving && lift.value <= 0) {
        node.aloft = false;
        this.onLand(item, heft);
      }
      if (node.leaving && size.value < 0.05) {
        this.drop(id, node);
        continue;
      }
      const height = node.plant ? groundHeight(groundOf(item, this.shown), item.x, item.z) + item.lift : this.rest(node, seconds);
      if (heft > 0 && this.weighs.shakes && node.trail.follow(item, heft, id === held, seconds)) {
        mesh.quaternion.premultiply(node.trail.lean(this.lean));
        busy = true;
      }
      if (node.trembles) {
        if (!node.trembles.step(mesh.quaternion, seconds)) node.trembles = undefined;
        busy = true;
      }
      const { x: behindX, z: behindZ } = node.trail.behind;
      if (!mesh.position.equals(this.last.set(item.x + behindX, height + lift.value, item.z + behindZ))) busy = true;
      mesh.position.copy(this.last);
      // Falling stretches it a little and landing squashes it, about its base.
      const stretch = heft > 0 ? 0 : THREE.MathUtils.clamp(-lift.speed * 0.05, -0.05, 0.05);
      const scale = (node.plant ? 1 : item.scale) * Math.max(size.value, 0.001);
      if (node.swell) {
        node.swell = swellOn(node.swell, seconds);
        busy = true;
      }
      if (node.plant?.towards) {
        if (gliding.includes(node.plant)) {
          node.plant.towards = glideOn(node.plant.geometry, node.plant.towards, Math.min(node.plant.waited, MOST_WAITED));
          node.plant.waited = 0;
        }
        busy = true;
      }
      const { wide = 1, tall = 1 } = node.swell ?? {};
      mesh.scale.set(scale * wide * (1 - stretch / 2), scale * tall * (1 + stretch), scale * wide * (1 - stretch / 2));
      if (node.moss !== item.moss || node.crept !== node.creep) {
        node.moss = item.moss;
        if (node.crept !== node.creep) node.crept = spread(node.crept, node.creep, 1 - Math.exp(-DRAPE * seconds));
        setMoss(mesh.geometry, item.moss, node.crept);
        busy = true;
      }
      const materials = materialsFor(node.shape);
      mesh.material =
        selected?.has(id) || id === held
          ? materials.selected
          : id === hovered
            ? materials.hovered
            : materials.plain;
    }
    return busy;
  }

  /**
   * Brings plants up to date with their age, their place and the soil. The ones
   * being handled come first. The rest take turns, so that none is left behind
   * when there are too many for one frame.
   */
  private reshape(seconds: number): boolean {
    const started = performance.now();
    const { held, selected } = this.attention;
    const nodes = [...this.nodes.values()];
    let busy = false;
    this.sinceOpened += seconds;
    this.opened = false;
    for (const node of nodes) {
      const { item, plant } = node;
      if (!plant) continue;
      const age = looksAge(item);
      const left = this.back?.ages.get(item.id);
      if (left !== undefined && left < age) {
        const { part, days } = this.back!;
        // A trimmed plant grows only until it looks as it was trimmed.
        plant.shownAge = days ? Math.min(left + Math.max(item.age - left, 0) * part, age) : ageBetween(left, age, part);
        continue;
      }
      const settled = this.settling.get(item);
      if (settled !== undefined) {
        // In between its steps nothing has to be drawn, so the jar can rest.
        const now = settled + (item.id === held ? 0 : seconds);
        this.settling.set(item, now);
        if (plant.coming) {
          busy = true;
          if (this.opened) continue;
          this.opened = true;
          if (!this.bringOn(node, plant, plant.coming) || now < SETTLES_S) continue;
        } else {
          if (this.opened || this.sinceOpened < OPENING_GAP) continue;
          const wanted = this.firstAge(item);
          const step = now < OPENING.fineFor ? OPENING.fine : OPENING.coarse;
          if (now < SETTLES_S && Math.abs(stageAt(wanted) - stageAt(plant.shownAge)) < step) continue;
          this.sinceOpened = 0;
          this.opened = true;
          plant.coming = { age: wanted, grown: growTo(item, wanted) };
          busy = true;
          continue;
        }
        this.settling.delete(item);
      }
      const behind = age - plant.shownAge;
      // Ordinary growth is far slower than this, so it is simply followed.
      plant.shownAge =
        Math.abs(behind) < 60_000 ||
        Math.abs(stageAt(age) - stageAt(plant.shownAge)) < GROWTH_STEP / 2
          ? age
          : plant.shownAge + behind * (1 - Math.exp(-(behind < 0 ? SNIP : UNFOLD) * seconds));
      if (plant.shownAge !== age) busy = true;
      if (item.id === held || selected?.has(item.id)) busy = reshapePlant(item, plant, this.shown, this.water) || busy;
    }
    for (let i = 0; i < nodes.length; i++) {
      const { item, plant } = nodes[(this.turn + i) % nodes.length]!;
      if (!plant) continue;
      const late = performance.now() - started > RESHAPE_BUDGET;
      // A new plant has nothing to show until it has been fitted once.
      if (late && plant.fitted) {
        this.turn = (this.turn + i) % nodes.length;
        return true;
      }
      busy = reshapePlant(item, plant, this.shown, this.water) || busy;
    }
    return busy;
  }

  /** Takes a plant one frame further towards the next step of its opening. Returns whether it is there. */
  private bringOn(node: Node, plant: Plant, coming: NonNullable<Plant["coming"]>): boolean {
    const { item } = node;
    if (!coming.fitted) {
      coming.fitted = fit(item, plant, coming.grown, this.shown, this.water);
      return false;
    }
    plant.coming = undefined;
    plant.shownAge = coming.age;
    open(node, plant, () => show(plant, coming.grown, coming.fitted!));
    return true;
  }

  /** The plants whose turn it is to glide on. */
  private glide(seconds: number): Plant[] {
    const all = [...this.nodes.values()].flatMap(({ plant }) => (plant?.towards ? [plant] : []));
    for (const plant of all) plant.waited += seconds;
    return this.opened ? [] : all.sort((a, b) => b.waited - a.waited).slice(0, GLIDES);
  }

  /** Works out the ground again when the soil or something stiff has changed. What is in hand is not on the ground. */
  private survey(soil: Soil): void {
    const stiff: Thing[] = [];
    for (const { item, shape, plant, leaving } of this.nodes.values()) {
      if (!plant && !leaving && item.id !== this.attention.held) stiff.push({ item: { ...item }, shape });
    }
    const same =
      soil === this.layout.ground.soil &&
      this.water === this.layout.tops.water &&
      stiff.length === this.stiff.length &&
      stiff.every(({ item }, i) => sameItem(item, this.stiff[i]!.item));
    const mosses: Thing[] = [];
    for (const { item, plant, leaving } of this.nodes.values()) {
      if (plant && isMoss(item) && !leaving && item.id !== this.attention.held) mosses.push({ item: { ...item }, shape: plant.shape });
    }
    const sameMoss =
      mosses.length === this.mosses.length &&
      mosses.every(({ item, shape }, i) => shape === this.mosses[i]!.shape && sameItem(item, this.mosses[i]!.item));
    if (same && sameMoss) return;
    [this.stiff, this.mosses] = [stiff, mosses];
    this.layout = withMoss(same ? this.layout : layOut(soil, stiff, this.water), () => mosses);
  }

  /** Lets old moss creep onto the stones and logs beside it, once anything about them has changed. */
  private creep(): void {
    const old: Creeper[] = [];
    for (const { item, plant, leaving } of this.nodes.values()) {
      if (!plant || plant.stage <= 1 || !isMoss(item) || leaving || item.id === this.attention.held) continue;
      const { x, z, scale } = item;
      old.push(creeperOf(x, groundHeight(this.layout.ground, x, z) + item.lift, z, plant.shownAge, scale));
    }
    const creepers = old.map(({ x, y, z, elder, scale }) => [x, y, z, scale, elder.toFixed(2)].join()).join(";");
    const { layout } = this;
    if (creepers === this.creptFor.creepers && (creepers === "" || layout === this.creptFor.layout)) return;
    this.creptFor = { layout, creepers };
    for (const node of this.nodes.values()) {
      if (node.plant) continue;
      const pose = layout.poses.get(node.item.id);
      node.creep = pose && creepOver(node, pose, old);
    }
  }

  private drape(seconds: number): boolean {
    const { ground } = this.layout;
    if (this.shown === ground) return false;
    const part = 1 - Math.exp(-DRAPE * seconds);
    let furthest = 0;
    const towards = (from: Float32Array | undefined, to: Float32Array | undefined) => {
      const size = (to ?? from)?.length ?? 0;
      const next = new Float32Array(size);
      for (let i = 0; i < size; i++) {
        const start = from?.[i] ?? 0;
        const left = (to?.[i] ?? 0) - start;
        // Whatever has arrived stays put, so that the plants there can rest.
        next[i] = Math.abs(left) < 0.0005 ? start + left : start + left * part;
        furthest = Math.max(furthest, Math.abs(left));
      }
      return next;
    };
    const lift = towards(this.shown.lift, ground.lift);
    const bare = towards(this.shown.bare, ground.bare);
    this.shown = furthest < 0.0005 ? ground : { soil: ground.soil, lift, bare, moss: ground.moss };
    return true;
  }

  /** Takes note of things that were changed for others, without waiting for the next frame. */
  refresh(state: JarState): void {
    this.sync(state);
    this.survey(state.soil);
  }

  /** How everything stiff lies, apart from what is in hand. */
  get lying(): Layout {
    return this.layout;
  }

  /** What the player is holding over the jar. */
  get inHand(): Item | undefined {
    return this.attention.held === undefined ? undefined : this.nodes.get(this.attention.held)?.item;
  }

  /** The ground under something, as if it were not there itself. */
  groundUnder(id: number): Ground {
    return this.layoutWithout(id).ground;
  }

  private layoutWithout(id: number): Layout {
    const others = this.stiff.filter(({ item }) => item.id !== id);
    return others.length === this.stiff.length
      ? this.layout
      : layOut(this.layout.ground.soil, others, this.water);
  }

  private mossy(layout: Layout): Layout {
    const { mosses } = this;
    return withMoss(layout, () => mosses);
  }

  private thing(item: Item): Thing {
    const shape = this.nodes.get(item.id)?.shape ?? itemShape(item.kind, item.seed, looksAge(item), item.model);
    return { item, shape };
  }

  /** Where something in hand would go when it is put down on top of the rest. Undefined when there is no room for it. */
  placeInHand(item: Item, wanted: Placement): Placement | undefined {
    if (isPlant(item.kind)) return fitPlacement(this.vessel, item.kind, wanted);
    return placeOnTop(this.layoutWithout(item.id).tops, this.thing(item), wanted);
  }

  /** The same for turning or resizing something where it lies, with others perhaps on top of it. */
  placeInJar(item: Item, wanted: Placement): Placement | undefined {
    if (isPlant(item.kind)) return fitPlacement(this.vessel, item.kind, wanted);
    const found = placeAmong(this.layout, this.stiff, item.id, wanted);
    if (!found) return undefined;
    [this.stiff, this.layout] = [found.things, this.mossy(found.layout)];
    return found.place;
  }

  /**
   * Puts several things in new places at once, if every one of them fits there.
   * At the glass they all move inwards alike, so that they keep their places
   * among each other. Gives back where they went.
   */
  placeTogether(items: readonly Item[], wanted: ReadonlyMap<number, Placement>): Map<number, Placement> | undefined {
    const [shift, places] = [{ x: 0, z: 0 }, new Map<number, Placement>()];
    for (let round = 0; ; round++) {
      let furthest = 1e-4;
      const push = { x: 0, z: 0 };
      for (const { id, kind, model } of items) {
        const place = wanted.get(id)!;
        const moved = { ...place, x: place.x + shift.x, z: place.z + shift.z };
        const fitted = fitPlacement(this.vessel, kind, moved, model);
        const [dx, dz] = [fitted.x - moved.x, fitted.z - moved.z];
        if (Math.hypot(dx, dz) > furthest) {
          furthest = Math.hypot(dx, dz);
          Object.assign(push, { x: dx * 1.02, z: dz * 1.02 });
        }
        places.set(id, { ...fitted, x: moved.x, z: moved.z });
      }
      if (furthest === 1e-4) break;
      if (round === 12) return undefined;
      shift.x += push.x;
      shift.z += push.z;
    }
    const moved = this.stiff.map(({ item, shape }) => {
      const place = places.get(item.id);
      return { item: place ? { ...item, ...place } : item, shape };
    });
    const layout = layOut(this.layout.ground.soil, moved, this.water);
    if (pushesOut(this.layout, layout)) return undefined;
    [this.stiff, this.layout] = [moved, this.mossy(layout)];
    return places;
  }

  /** Whether new things fit where they are: inside the glass, on top of what is there. */
  hasRoom(items: readonly Item[]): boolean {
    for (const item of items) {
      const fitted = fitPlacement(this.vessel, item.kind, item, item.model);
      if (Math.hypot(fitted.x - item.x, fitted.z - item.z) > 1e-3) return false;
    }
    const things = items.filter(({ kind }) => !isPlant(kind)).map((item) => this.thing(item));
    if (things.length === 0) return true;
    const { outside } = layOut(this.layout.ground.soil, [...this.stiff, ...things], this.water);
    return !things.some(({ item }) => outside.has(item.id));
  }

  /** A place for something new, as near the middle as there is room. */
  placeAnywhere(item: Item): Placement {
    const middle = placementOf(item);
    if (!isPlant(item.kind)) return findRoom(this.layout.tops, this.thing(item)) ?? middle;
    const others = [...this.nodes.values()].filter((node) => !node.leaving && node.item.id !== item.id).map((node) => node.item);
    let best = { place: middle, free: -Infinity };
    // Outwards in a spiral, until a plant would not grow into its neighbour. In a full jar, the freest spot will do.
    for (let i = 0; i < 90; i++) {
      const [angle, away] = [i * 2.4, Math.sqrt(i) * 0.12];
      const place = fitPlacement(this.vessel, item.kind, { ...middle, x: middle.x + Math.cos(angle) * away, z: middle.z + Math.sin(angle) * away });
      const free = Math.min(...others.map((other) => Math.hypot(other.x - place.x, other.z - place.z)));
      if (free > ROOMY) return place;
      if (free > best.free) best = { place, free };
    }
    return best.place;
  }

  /** Whether the soil can take this shape without pushing a tall pile through the glass. */
  allows(soil: Soil): boolean {
    const next = layOut(soil, this.stiff, this.water);
    if (pushesOut(this.layout, next)) return false;
    // It is about to be needed, and takes a while to work out.
    this.layout = this.mossy(next);
    return true;
  }

  /** The height of the foot of something in the jar. */
  footOf(item: Item): number {
    const { id, x, z, lift } = item;
    return this.nodes.get(id)?.pose?.y ?? groundHeight(groundOf(item, this.layout.ground), x, z) + lift;
  }

  /** How far something is tipped over now, whether the player did that or it came to rest so. */
  tiltNow(item: Item): Tilt {
    if (item.tilt) return item.tilt;
    const pose = this.layout.poses.get(item.id);
    return pose ? tiltOf([pose.up[0], pose.up[1], pose.up[2]]) : [0, 0];
  }

  /** Lets the plants around something heavy that has just landed tremble, the nearer the more. */
  private shake({ item, mesh }: Node, heft: number): void {
    if (!this.weighs.shakes) return;
    const { min, max } = mesh.geometry.boundingBox!;
    const edge = ((max.x - min.x + max.z - min.z) / 4) * item.scale;
    for (const node of this.nodes.values()) {
      // Moss lies flat, and has nothing that could sway.
      if (!node.plant || node.leaving || isMoss(node.item)) continue;
      const [x, z] = [node.item.x - item.x, node.item.z - item.z];
      const near = 1 - Math.max(Math.hypot(x, z) - edge, 0) / shakesFor(heft);
      if (near > 0) node.trembles = new Tremble(x || 1, z, near * heft, node.mesh.geometry.boundingBox?.max.y ?? 0);
    }
  }

  /** Tips something stiff towards how it comes to rest, and returns its height. */
  private rest(node: Node, seconds: number): number {
    const { item, mesh, shape } = node;
    // What is in hand hovers over the place it would take on top of the rest.
    const pose = this.layout.poses.get(item.id) ?? settledPose(this.layout.tops, { item, shape });
    const up = new THREE.Vector3(...pose.up);
    if (!node.pose) node.pose = { y: pose.y, up };
    const part = 1 - Math.exp(-TIP * seconds);
    const there = Math.abs(pose.y - node.pose.y) < 1e-4 && node.pose.up.distanceTo(up) < 1e-3;
    if (there) node.pose = { y: pose.y, up };
    else {
      node.pose.y += (pose.y - node.pose.y) * part;
      node.pose.up.lerp(up, part).normalize();
    }
    this.lean.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, node.pose.up);
    mesh.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, item.turn).multiply(this.lean);
    return node.pose.y;
  }

  private add(item: Item): void {
    const age = this.firstAge(item);
    const grown = isPlant(item.kind) ? growTo(item, age) : undefined;
    const shape = grown?.shape ?? itemShape(item.kind, item.seed, age, item.model);
    const geometry = shapeGeometry(shape);
    const { plain, shadow } = materialsFor(shape);
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry, plain);
    if (shadow) mesh.customDepthMaterial = shadow;
    mesh.castShadow = mesh.receiveShadow = true;
    castShade(mesh);
    mesh.userData.id = item.id;
    this.group.add(mesh);
    this.nodes.set(item.id, {
      item,
      look: { kind: item.kind, seed: item.seed, model: item.model },
      mesh,
      lift: new Spring(0, 190, 17),
      size: new Spring(0.55, 260, 26),
      leaving: false,
      aloft: false,
      trail: new Trail(),
      shape,
      moss: 0,
      ...(grown && { plant: { ...grown, geometry, shownAge: age, waited: 0 } }),
    });
  }

  private drop(id: number, { mesh }: Node): void {
    this.group.remove(mesh);
    mesh.geometry.dispose();
    this.nodes.delete(id);
  }
}

/** The plant after the shears, which know how large it will be one day. */
function cutShape({ kind, seed, cut }: Item, plant: Plant, from: Shape): Shape {
  if (!cut) return from;
  if (plant.cut?.from !== from || plant.cut.by !== cut) {
    plant.grown ??= boundsOf(itemShape(kind, seed, MATURE_MS));
    plant.cut = { from, by: cut, shape: cutPlant(from, cut, plant.grown) };
  }
  return plant.cut.shape;
}

/** How old a plant is as it is shown, also while the days that were missed pass over it. */
const agedOf = (item: Item, plant: Plant): number => item.age - looksAge(item) + plant.shownAge;

/** Counts on while something that was cut grows back, so that the plant is drawn anew now and then. */
function sproutedOf(item: Item, plant: Plant): number {
  const age = agedOf(item, plant);
  return item.snips.some((snip) => stillShort(snip, age)) ? Math.floor(age / SPROUTS_MS) : -1;
}

/** The plant after the scissors. */
function snippedShape(item: Item, plant: Plant, from: Shape): Shape {
  if (item.snips.length === 0) return from;
  plant.hanging = hangingOf(from, plant.hanging);
  const snipped = snipPlant(from, item.snips, agedOf(item, plant));
  standsLike(snipped, from);
  return snipped;
}

/** Shapes a plant anew and lets it glide there from how it stood, so that the step is not seen. */
function open(node: Node, plant: Plant, shape: () => void): void {
  const { geometry } = plant;
  const extent = () => geometry.boundingBox!.getSize(new THREE.Vector3());
  const points = () => geometry.getAttribute("position").array as Float32Array;
  const [size, stood, leaves] = [extent(), points().slice(), geometry.index!.count];
  shape();
  plant.waited = 0;
  if (stood.length === points().length && leaves === geometry.index!.count) {
    plant.towards = points().slice();
    points().set(stood);
    return;
  }
  // With another leaf the points are others, so it only keeps its size.
  const now = extent();
  const { wide = 1, tall = 1 } = node.swell ?? {};
  const part = (from: number, to: number) => THREE.MathUtils.clamp(from / Math.max(to, 1e-3), 0.8, 1.25);
  node.swell = { wide: wide * part(Math.hypot(size.x, size.z), Math.hypot(now.x, now.z)), tall: tall * part(size.y, now.y) };
}

/** Moves every point on. Gives back where they are going, until they are all but there. */
function glideOn(geometry: THREE.BufferGeometry, towards: Float32Array, seconds: number): Float32Array | undefined {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const { array } = position;
  const part = 1 - Math.exp(-GLIDE * seconds);
  let furthest = 0;
  for (let i = 0; i < towards.length; i++) {
    const left = towards[i]! - array[i]!;
    furthest = Math.max(furthest, Math.abs(left));
    array[i]! += left * part;
  }
  position.needsUpdate = true;
  if (furthest > 5e-4) return towards;
  array.set(towards);
  return undefined;
}

/** Moves on towards the shape as it is. */
function swellOn(swell: { wide: number; tall: number }, seconds: number): { wide: number; tall: number } | undefined {
  const left = Math.exp(-GLIDE * seconds);
  const [wide, tall] = [1 + (swell.wide - 1) * left, 1 + (swell.tall - 1) * left];
  return Math.max(Math.abs(wide - 1), Math.abs(tall - 1)) < 1e-3 ? undefined : { wide, tall };
}

/** Returns whether there was anything to change. */
function reshapePlant(item: Item, plant: Plant, ground: Ground, water?: number): boolean {
  const stage = stageAt(plant.shownAge);
  const grown =
    Math.abs(stage - plant.stage) > GROWTH_STEP || ((stage === 1 || stage === 2) && plant.stage !== stage);
  const { fitted } = plant;
  const floats = SPECIES.get(item.kind)?.floats;
  const moved =
    !fitted ||
    !samePlacement(fitted.place, item) ||
    fitted.cut !== item.cut ||
    fitted.snips !== item.snips ||
    fitted.sprouted !== sproutedOf(item, plant) ||
    (floats !== undefined && fitted.water !== water) ||
    !sameGround(fitted.ground, ground, item.x, item.z, reachOf(plant)) ||
    !sameFoot(fitted.ground, ground, item);
  if (!grown && !moved) return false;
  const now = grown ? growTo(item, plant.shownAge) : { stage: plant.stage, shape: plant.shape };
  show(plant, now, fit(item, plant, now, ground, water));
  return true;
}

/** A plant as it is at some age, before it is put in its place. */
type Grown = Pick<Plant, "stage" | "shape">;
/** The same in its place, and what it was fitted to. */
type Fitted = { shape: Shape; to: NonNullable<Plant["fitted"]> };

const growTo = (item: Item, age: number): Grown => ({ stage: stageAt(age), shape: withFreshLeaves(itemShape(item.kind, item.seed, age), freshAt(item)) });

function fit(item: Item, plant: Plant, { shape }: Grown, ground: Ground, water?: number): Fitted {
  const under = groundOf(item, ground);
  const cut = snippedShape(item, plant, cutShape(item, plant, shape));
  return {
    shape: { ...cut, ...fitPlant(onWater(cut, item, under, water), item, under) },
    to: { place: placementOf(item), cut: item.cut, snips: item.snips, sprouted: sproutedOf(item, plant), ground, water },
  };
}

function show(plant: Plant, grown: Grown, { shape, to }: Fitted): void {
  Object.assign(plant, grown);
  plant.towards = undefined;
  setShape(plant.geometry, shape);
  plant.fitted = to;
}

/** Moss on its way from one amount to another. Gives back the other once it is all but there. */
function spread(from: Float32Array | undefined, to: Float32Array | undefined, part: number): Float32Array | undefined {
  const { length } = (to ?? from)!;
  const next = new Float32Array(length);
  let furthest = 0;
  for (let i = 0; i < length; i++) {
    const [start, end] = [from?.[i] ?? 0, to?.[i] ?? 0];
    next[i] = start + (end - start) * part;
    furthest = Math.max(furthest, Math.abs(end - start));
  }
  return furthest < 0.01 ? to : next;
}

/** Moss under a plant can come and go without any change to the ground itself. */
const sameFoot = (a: Ground, b: Ground, item: Item) =>
  a.moss === b.moss || groundHeight(groundOf(item, a), item.x, item.z) === groundHeight(groundOf(item, b), item.x, item.z);

/** The same item with another model or in another place. Everything else is read from the item itself, which may still be moved. */
function posed(item: Item, shown: Shown | undefined): Item {
  if (!shown || (shown.model === item.model && !shown.at)) return item;
  const instead: Partial<Item> = { model: shown.model, ...(shown.at && { ...shown.at, lift: 0, tilt: null }) };
  return new Proxy(item, { get: (from, key) => Reflect.get(Object.hasOwn(instead, key) ? instead : from, key) });
}

const samePlace = (a: Spot | undefined, b: Spot | undefined) => a?.x === b?.x && a?.z === b?.z && a?.turn === b?.turn;

const sameLook = (a: Look, b: Look) => a.kind === b.kind && a.seed === b.seed && a.model === b.model;

const sameItem = (a: Item, b: Item) =>
  a.id === b.id && sameLook(a, b) && samePlacement(a, b);

/** How far from its foot a fitted plant reaches across the ground, with room for the slope beside it. */
function reachOf({ geometry }: Plant): number {
  const { center, radius } = geometry.boundingSphere!;
  return Math.hypot(center.x, center.z) + radius + 0.05;
}
