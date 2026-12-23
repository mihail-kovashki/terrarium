import * as THREE from "three";
import { growthAt, looksAge } from "../sim/growth";
import {
  findRoom,
  footing,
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
import { fitPlacement, isPlant, placementOf, type Item, type Placement } from "../sim/items";
import { itemShape } from "../sim/shapes";
import { fitPlant } from "../sim/shapes/fit";
import type { Shape } from "../sim/shapes/shape";
import type { Soil } from "../sim/soil";
import { SPECIES } from "../sim/species";
import type { JarState } from "../sim/state";
import { floatingGround, type Floating } from "../sim/water";
import { materialsFor, setShape, shapeGeometry } from "./shape";

const HELD_LIFT = 0.13;
/** Growing less than this is not worth drawing yet. */
const GROWTH_STEP = 0.002;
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

interface Node {
  item: Item;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  lift: Spring;
  size: Spring;
  leaving: boolean;
  /** Has been in hand, and has not touched down since. */
  aloft: boolean;
  shape: Shape;
  /** How something stiff lies as drawn. */
  pose?: { y: number; up: THREE.Vector3 };
  plant?: Plant;
}

/** What a plant was last shaped for, to notice when that is out of date. */
interface Plant {
  geometry: THREE.BufferGeometry;
  shape: Shape;
  growth: number;
  /** The age it looks, which catches up with its real age. */
  shownAge: number;
  fitted?: { x: number; z: number; turn: number; scale: number; ground: Ground };
}

export interface Attention {
  hovered?: number | undefined;
  selected?: number | undefined;
  held?: number | undefined;
}

/** Draws the items. Movement here is only for show: the state is always already where things end up. */
export class ItemsView {
  readonly group = new THREE.Group();
  attention: Attention = {};
  /** Called at the moment something that was put down touches what is below it. */
  onLand: (item: Item) => void = () => {};
  private readonly nodes = new Map<number, Node>();
  private readonly lean = new THREE.Quaternion();
  private readonly last = new THREE.Vector3();
  /** How everything lies, once it has settled. */
  private layout: Layout;
  /** The ground as drawn, which catches up when something is put down or taken away. */
  private shown: Ground;
  private stiff: Thing[] = [];
  /** How high water stands, or undefined when there is none. Floating plants rise and sink with it. */
  water: number | undefined;
  private readonly floating = new WeakMap<Ground, { water: number; on: Floating }>();
  /** Where the next round of reshaping starts. */
  private turn = 0;

  constructor(state: JarState) {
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
    for (const item of carried ? [...state.items, carried] : state.items) {
      present.add(item.id);
      const node = this.nodes.get(item.id);
      if (node && !node.leaving && sameLook(node.item, item)) node.item = item;
      else {
        if (node) this.drop(item.id, node);
        this.add(item);
      }
    }
    for (const [id, node] of this.nodes) if (!present.has(id)) node.leaving = true;
  }

  pick(raycaster: THREE.Raycaster): { id: number; point: THREE.Vector3 } | undefined {
    const meshes = [...this.nodes.values()].filter((n) => !n.leaving).map((n) => n.mesh);
    const hit = raycaster.intersectObjects(meshes, false)[0];
    return hit && { id: hit.object.userData.id as number, point: hit.point };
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
    const height = mesh.geometry.boundingBox!.max.y * mesh.scale.y;
    return target.copy(mesh.position).setY(mesh.position.y + height);
  }

  /** Moves everything on, and returns whether anything still has to move. */
  step(soil: Soil, seconds: number): boolean {
    const { hovered, selected, held } = this.attention;
    this.survey(soil);
    const draping = this.drape(seconds);
    let busy = this.reshape(seconds) || draping;
    // Springs stay calm only in small steps, even after a slow frame.
    const steps = Math.max(1, Math.ceil(seconds / 0.008));
    for (const [id, node] of this.nodes) {
      const { mesh, item, lift, size } = node;
      for (let i = 0; i < steps; i++) {
        lift.step(id === held ? HELD_LIFT : 0, seconds / steps);
        size.step(node.leaving ? 0 : 1, seconds / steps);
      }
      const raised = lift.busy(id === held ? HELD_LIFT : 0);
      if (size.busy(node.leaving ? 0 : 1) || raised) busy = true;
      if (id === held) node.aloft = true;
      else if (node.aloft && !node.leaving && lift.value <= 0) {
        node.aloft = false;
        this.onLand(item);
      }
      if (node.leaving && size.value < 0.05) {
        this.drop(id, node);
        continue;
      }
      const height = node.plant ? groundHeight(groundFor(item, this.under(item, this.shown)), item.x, item.z) : this.rest(node, seconds);
      if (!mesh.position.equals(this.last.set(item.x, height + lift.value, item.z))) busy = true;
      mesh.position.set(item.x, height + lift.value, item.z);
      // Falling stretches it a little and landing squashes it, about its base.
      const stretch = THREE.MathUtils.clamp(-lift.speed * 0.05, -0.05, 0.05);
      const scale = (node.plant ? 1 : item.scale) * Math.max(size.value, 0.001);
      mesh.scale.set(scale * (1 - stretch / 2), scale * (1 + stretch), scale * (1 - stretch / 2));
      const materials = materialsFor(node.shape);
      mesh.material =
        id === selected || id === held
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
    for (const { item, plant } of nodes) {
      if (!plant) continue;
      const age = looksAge(item);
      const behind = age - plant.shownAge;
      // Ordinary growth is far slower than this, so it is simply followed.
      plant.shownAge =
        Math.abs(behind) < 60_000 ||
        Math.abs(growthAt(age) - growthAt(plant.shownAge)) < GROWTH_STEP / 2
          ? age
          : plant.shownAge + behind * (1 - Math.exp(-(behind < 0 ? SNIP : UNFOLD) * seconds));
      if (plant.shownAge !== age) busy = true;
      if (item.id === held || item.id === selected) busy = reshapePlant(item, plant, this.under(item, this.shown)) || busy;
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
      busy = reshapePlant(item, plant, this.under(item, this.shown)) || busy;
    }
    return busy;
  }

  /** Works out the ground again when the soil or something stiff has changed. What is in hand is not on the ground. */
  private survey(soil: Soil): void {
    const stiff: Thing[] = [];
    for (const { item, shape, plant, leaving } of this.nodes.values()) {
      if (!plant && !leaving && item.id !== this.attention.held) stiff.push({ item: { ...item }, shape });
    }
    const same =
      soil === this.layout.ground.soil &&
      stiff.length === this.stiff.length &&
      stiff.every(({ item }, i) => sameItem(item, this.stiff[i]!.item));
    if (same) return;
    this.stiff = stiff;
    this.layout = layOut(soil, stiff);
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
    this.shown = furthest < 0.0005 ? ground : { soil: ground.soil, lift, bare };
    return true;
  }

  /** The ground under something, as if it were not there itself. */
  groundUnder(id: number): Ground {
    const { ground } = this.layoutWithout(id);
    const item = this.nodes.get(id)?.item;
    return item ? this.under(item, ground) : ground;
  }

  /** What an item lies on, which is the water for something that floats. */
  private under({ kind, x, z }: Item, ground: Ground): Ground {
    const { water } = this;
    if (water === undefined || !SPECIES.get(kind)?.floats) return ground;
    let made = this.floating.get(ground);
    if (made?.water !== water) {
      made = { water, on: floatingGround(ground, water) };
      this.floating.set(ground, made);
    }
    return groundHeight(ground, x, z) > water ? made.on.ashore : made.on.afloat;
  }

  private layoutWithout(id: number): Layout {
    const others = this.stiff.filter(({ item }) => item.id !== id);
    return others.length === this.stiff.length
      ? this.layout
      : layOut(this.layout.ground.soil, others);
  }

  private thing(item: Item): Thing {
    const shape = this.nodes.get(item.id)?.shape ?? itemShape(item.kind, item.seed, looksAge(item), item.model);
    return { item, shape };
  }

  /** Where something in hand would go when it is put down on top of the rest. Undefined when there is no room for it. */
  placeInHand(item: Item, wanted: Placement): Placement | undefined {
    if (isPlant(item.kind)) return fitPlacement(item.kind, wanted);
    return placeOnTop(this.layoutWithout(item.id).tops, this.thing(item), wanted);
  }

  /** The same for turning or resizing something where it lies, with others perhaps on top of it. */
  placeInJar(item: Item, wanted: Placement): Placement | undefined {
    if (isPlant(item.kind)) return fitPlacement(item.kind, wanted);
    const found = placeAmong(this.layout, this.stiff, item.id, wanted);
    if (!found) return undefined;
    [this.stiff, this.layout] = [found.things, found.layout];
    return found.place;
  }

  /** A place near the middle for something new. */
  placeAnywhere(item: Item): Placement {
    const middle = placementOf(item);
    return isPlant(item.kind) ? middle : (findRoom(this.layout.tops, this.thing(item)) ?? middle);
  }

  /** Whether the soil can take this shape without pushing a tall pile through the glass. */
  allows(soil: Soil): boolean {
    const next = layOut(soil, this.stiff);
    if (pushesOut(this.layout, next)) return false;
    // It is about to be needed, and takes a while to work out.
    this.layout = next;
    return true;
  }

  /** The height of the foot of something in the jar. */
  footOf(item: Item): number {
    return this.nodes.get(item.id)?.pose?.y ?? groundHeight(this.under(item, this.layout.ground), item.x, item.z);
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
    const shape = itemShape(item.kind, item.seed, looksAge(item), item.model);
    const geometry = shapeGeometry(shape);
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry, materialsFor(shape).plain);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.id = item.id;
    this.group.add(mesh);
    this.nodes.set(item.id, {
      item,
      mesh,
      lift: new Spring(0, 190, 17),
      size: new Spring(0.55, 260, 26),
      leaving: false,
      aloft: false,
      shape,
      ...(isPlant(item.kind) && { plant: { geometry, shape, growth: growthAt(looksAge(item)), shownAge: looksAge(item) } }),
    });
  }

  private drop(id: number, { mesh }: Node): void {
    this.group.remove(mesh);
    mesh.geometry.dispose();
    this.nodes.delete(id);
  }
}

/** Plants that cling follow every slope. The others stand on their foot. */
const groundFor = (item: Item, ground: Ground): Ground =>
  SPECIES.get(item.kind)?.clings ? ground : footing(ground, item);

/** Returns whether there was anything to change. */
function reshapePlant(item: Item, plant: Plant, ground: Ground): boolean {
  const growth = growthAt(plant.shownAge);
  const grown =
    Math.abs(growth - plant.growth) > GROWTH_STEP || (growth === 1 && plant.growth !== 1);
  const { fitted } = plant;
  const { x, z, turn, scale } = item;
  const moved =
    !fitted ||
    fitted.x !== x ||
    fitted.z !== z ||
    fitted.turn !== turn ||
    fitted.scale !== scale ||
    !sameGround(fitted.ground, ground, x, z, reachOf(plant));
  if (!grown && !moved) return false;
  if (grown) {
    plant.growth = growth;
    plant.shape = itemShape(item.kind, item.seed, plant.shownAge);
  }
  setShape(plant.geometry, { ...plant.shape, ...fitPlant(plant.shape, item, groundFor(item, ground)) });
  plant.fitted = { x, z, turn, scale, ground };
  return true;
}

const sameLook = (a: Item, b: Item) => a.kind === b.kind && a.seed === b.seed && a.model === b.model;

const sameItem = (a: Item, b: Item) =>
  a.id === b.id && a.x === b.x && a.z === b.z && a.turn === b.turn && a.scale === b.scale;

/** How far from its foot a fitted plant reaches across the ground, with room for the slope beside it. */
function reachOf({ geometry }: Plant): number {
  const { center, radius } = geometry.boundingSphere!;
  return Math.hypot(center.x, center.z) + radius + 0.05;
}
