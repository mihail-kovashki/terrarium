import * as THREE from "three";
import { growthAt } from "../sim/growth";
import { isPlant, restingHeight, type Item, type ItemKind } from "../sim/items";
import { itemShape } from "../sim/shapes";
import { fitPlant } from "../sim/shapes/fit";
import type { Shape } from "../sim/shapes/shape";
import { soilHeight, type Soil } from "../sim/soil";
import type { JarState } from "../sim/state";
import { MATERIALS, setShape, shapeGeometry } from "./shape";

/** How stiff things lie on a slope: how far out they touch the ground, and how much they lean with it. */
const STANCE: Partial<Record<ItemKind, { x: number; z: number; lean: number; sink: number }>> = {
  rock: { x: 0.2, z: 0.18, lean: 0.7, sink: 0.02 },
  wood: { x: 0.42, z: 0.08, lean: 1, sink: 0.015 },
};

const HELD_LIFT = 0.13;
/** Growing less than this is not worth drawing yet. */
const GROWTH_STEP = 0.002;
/** Time each frame for reshaping plants, in milliseconds. The rest wait for the next frame. */
const RESHAPE_BUDGET = 7;
/** How quickly growth that happened all at once, such as while away, plays out. Per second. */
const UNFOLD = 1.3;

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
}

interface Node {
  item: Item;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  lift: Spring;
  size: Spring;
  leaving: boolean;
  plant?: Plant;
}

/** What a plant was last shaped for, to notice when that is out of date. */
interface Plant {
  geometry: THREE.BufferGeometry;
  shape: Shape;
  growth: number;
  /** The age it looks, which catches up with its real age. */
  shownAge: number;
  fitted?: { x: number; z: number; turn: number; scale: number; soil: Soil };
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
  private readonly nodes = new Map<number, Node>();
  private readonly lean = new THREE.Quaternion();
  private readonly ground = new THREE.Vector3();
  /** Where the next round of reshaping starts. */
  private turn = 0;

  constructor(state: JarState) {
    this.sync(state);
    // What was already here when the page opened should not pop into view.
    for (const { size } of this.nodes.values()) size.value = 1;
  }

  /** Matches what is drawn to what is in the jar, plus one item that is still being carried. */
  sync(state: JarState, carried?: Item): void {
    const present = new Set<number>();
    for (const item of carried ? [...state.items, carried] : state.items) {
      present.add(item.id);
      const node = this.nodes.get(item.id);
      if (node && !node.leaving && node.item.kind === item.kind && node.item.seed === item.seed) node.item = item;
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

  /** The point just above an item, where its handles go. */
  topOf(id: number, target: THREE.Vector3): THREE.Vector3 | undefined {
    const mesh = this.nodes.get(id)?.mesh;
    if (!mesh) return undefined;
    const height = mesh.geometry.boundingBox!.max.y * mesh.scale.y;
    return target.copy(mesh.position).setY(mesh.position.y + height);
  }

  step(soil: Soil, seconds: number): void {
    const { hovered, selected, held } = this.attention;
    this.reshape(soil, seconds);
    // Springs stay calm only in small steps, even after a slow frame.
    const steps = Math.max(1, Math.ceil(seconds / 0.008));
    for (const [id, node] of this.nodes) {
      const { mesh, item, lift, size } = node;
      for (let i = 0; i < steps; i++) {
        lift.step(id === held ? HELD_LIFT : 0, seconds / steps);
        size.step(node.leaving ? 0 : 1, seconds / steps);
      }
      if (node.leaving && size.value < 0.05) {
        this.drop(id, node);
        continue;
      }
      if (node.plant) this.ground.y = restingHeight(soil, item);
      else this.rest(node, soil);
      mesh.position.set(item.x, this.ground.y + lift.value, item.z);
      // Falling stretches it a little and landing squashes it, about its base.
      const stretch = THREE.MathUtils.clamp(-lift.speed * 0.05, -0.05, 0.05);
      const scale = (node.plant ? 1 : item.scale) * Math.max(size.value, 0.001);
      mesh.scale.set(scale * (1 - stretch / 2), scale * (1 + stretch), scale * (1 - stretch / 2));
      mesh.material =
        id === selected || id === held
          ? MATERIALS.selected
          : id === hovered
            ? MATERIALS.hovered
            : MATERIALS.plain;
    }
  }

  /**
   * Brings plants up to date with their age, their place and the soil. The ones
   * being handled come first. The rest take turns, so that none is left behind
   * when there are too many for one frame.
   */
  private reshape(soil: Soil, seconds: number): void {
    const started = performance.now();
    const { held, selected } = this.attention;
    const nodes = [...this.nodes.values()];
    for (const { item, plant } of nodes) {
      if (!plant) continue;
      const behind = item.age - plant.shownAge;
      // Ordinary growth is far slower than this, so it is simply followed.
      plant.shownAge =
        Math.abs(behind) < 60_000
          ? item.age
          : plant.shownAge + behind * (1 - Math.exp(-UNFOLD * seconds));
      if (item.id === held || item.id === selected) reshapePlant(item, plant, soil);
    }
    for (let i = 0; i < nodes.length; i++) {
      const { item, plant } = nodes[(this.turn + i) % nodes.length]!;
      if (!plant) continue;
      const late = performance.now() - started > RESHAPE_BUDGET;
      // A new plant has nothing to show until it has been fitted once.
      if (late && plant.fitted) {
        this.turn = (this.turn + i) % nodes.length;
        return;
      }
      reshapePlant(item, plant, soil);
    }
  }

  /** Works out how an item lies on the ground. None of this is stored, since it follows from the soil. */
  private rest({ item, mesh }: Node, soil: Soil): void {
    const stance = STANCE[item.kind];
    if (!stance) return;
    const cos = Math.cos(item.turn);
    const sin = Math.sin(item.turn);
    const under = (x: number, z: number) =>
      soilHeight(
        soil,
        item.x + (x * cos + z * sin) * item.scale,
        item.z + (z * cos - x * sin) * item.scale,
      );
    const [right, left] = [under(stance.x, 0), under(-stance.x, 0)];
    const [front, back] = [under(0, stance.z), under(0, -stance.z)];
    const lean = stance.lean / (2 * item.scale);
    const up = new THREE.Vector3(
      ((left - right) / stance.x) * lean,
      1,
      ((back - front) / stance.z) * lean,
    ).normalize();
    this.lean.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, up);
    mesh.quaternion
      .setFromAxisAngle(THREE.Object3D.DEFAULT_UP, item.turn)
      .multiply(this.lean);
    const middle = (right + left + front + back) / 4;
    this.ground.y = Math.max(restingHeight(soil, item), middle) - stance.sink * item.scale;
  }

  private add(item: Item): void {
    const shape = itemShape(item.kind, item.seed, item.age);
    const geometry = shapeGeometry(shape);
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry, MATERIALS.plain);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.id = item.id;
    this.group.add(mesh);
    this.nodes.set(item.id, {
      item,
      mesh,
      lift: new Spring(0, 190, 17),
      size: new Spring(0.55, 260, 26),
      leaving: false,
      ...(isPlant(item.kind) && { plant: { geometry, shape, growth: growthAt(item.age), shownAge: item.age } }),
    });
  }

  private drop(id: number, { mesh }: Node): void {
    this.group.remove(mesh);
    mesh.geometry.dispose();
    this.nodes.delete(id);
  }
}

function reshapePlant(item: Item, plant: Plant, soil: Soil): void {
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
    fitted.soil !== soil;
  if (!grown && !moved) return;
  if (grown) {
    plant.growth = growth;
    plant.shape = itemShape(item.kind, item.seed, plant.shownAge);
  }
  setShape(plant.geometry, { ...plant.shape, ...fitPlant(plant.shape, item, soil) });
  plant.fitted = { x, z, turn, scale, soil };
}
