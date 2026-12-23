import * as THREE from "three";
import { restingHeight, type Item, type ItemKind } from "../sim/items";
import { itemShape } from "../sim/shapes";
import { soilHeight, type Soil } from "../sim/soil";
import type { JarState } from "../sim/state";
import { MATERIALS, shapeGeometry } from "./shape";

/** How each kind lies on a slope: how far out it touches the ground, and how much it leans with it. */
const STANCE: Record<ItemKind, { x: number; z: number; lean: number; sink: number }> = {
  rock: { x: 0.2, z: 0.18, lean: 0.7, sink: 0.02 },
  wood: { x: 0.42, z: 0.08, lean: 1, sink: 0.015 },
};

const HELD_LIFT = 0.13;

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
      if (node && !node.leaving && node.item.seed === item.seed) node.item = item;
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
      this.rest(node, soil);
      mesh.position.set(item.x, this.ground.y + lift.value, item.z);
      // Falling stretches it a little and landing squashes it, about its base.
      const stretch = THREE.MathUtils.clamp(-lift.speed * 0.05, -0.05, 0.05);
      const scale = item.scale * Math.max(size.value, 0.001);
      mesh.scale.set(scale * (1 - stretch / 2), scale * (1 + stretch), scale * (1 - stretch / 2));
      mesh.material =
        id === selected || id === held
          ? MATERIALS.selected
          : id === hovered
            ? MATERIALS.hovered
            : MATERIALS.plain;
    }
  }

  /** Works out how an item lies on the ground. None of this is stored, since it follows from the soil. */
  private rest({ item, mesh }: Node, soil: Soil): void {
    const stance = STANCE[item.kind];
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
    const geometry = shapeGeometry(itemShape(item.kind, item.seed));
    geometry.computeBoundingBox();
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
    });
  }

  private drop(id: number, { mesh }: Node): void {
    this.group.remove(mesh);
    mesh.geometry.dispose();
    this.nodes.delete(id);
  }
}
