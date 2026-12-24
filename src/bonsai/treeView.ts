import * as THREE from "three";
import { bonsaiShape, carryAlong, putBack, stillOf, type Still, type BonsaiShape } from "../sim/bonsai/shape";
import type { Bonsai } from "../sim/bonsai/keep";
import { HABITS } from "../sim/bonsai/kinds";
import { beyond, budsOn, growLimbs, LEAST_TRUNK, radiusAt, STEP, wholeUpTo, type Deed, type Limb } from "../sim/bonsai/tree";
import { lerp } from "../sim/math";
import { castShade } from "../render/shade";
import { rootsShown } from "../sim/bonsai/pots";
import { rootsShape } from "../sim/bonsai/roots";
import { TRAYS } from "../sim/bonsai/tray";
import { soilHeight } from "../sim/soil";
import { fromCore } from "../sim/vessel";
import { createLitter, type Place } from "./litter";
import { createWood } from "./wood";
import { fallen, isThere, petalsDown, yearShadow, type Changes } from "./year";

/** A place on the tree that the pointer is on. */
export interface Spot {
  /** Its limb's place in the list. */
  limb: number;
  from: number;
}

/** The pointer finds a branch from this many pixels away, because twigs are thin. */
const NEAR_PX = 26;
/** How much further in pixels something seems for each unit it lies behind something else. */
const DEEPER_PX = 26;
/** Branches on the trunk are what one mostly means, so they win when the pointer is on them, give or take these pixels. */
const ON_PX = 4;
/** They do not when leaves hide them, this far in front. */
const VEILED = 0.1;
/** Beside them, they still count as this much nearer. */
const FAVOURED_PX = 7;
/** A shoot shorter than this is not a branch yet. */
const SHORT = 0.1;
/** What is lit stays so until another one is this much nearer, in units and in pixels, or it would jump to and fro where branches meet. */
const STAYS = { near: 0.25, px: 5 };
/** A finger is not finer than this, so what is shorter on the screen counts as part of what it stands on. Coming closer makes everything longer. */
const FINGER = { shortest: 24, stays: 10 };
/** Of a piece with no more corners than this, the leaves shine through too, or nobody would see it behind the shears. */
const SMALL = 900;
const GRAVITY = 5.5;
/** With so many flower buds, all petals lie below the tree in the end. */
const MANY_BUDS = 1000;
/** How long what was cut lies in the tray, in seconds, and how long it takes to go. */
const LIES = 1.1;
const GOES = 0.7;
/** Roots stay this far from the rim of the pot. */
const NEAR_RIM = 0.035;

interface Falling {
  mesh: THREE.Mesh;
  speed: number;
  /** Small light pieces fall no faster than this. */
  fastest: number;
  spin: THREE.Vector3;
  lowest: number;
  landed: number;
}

/** Bytes on the graphics card with room to grow, because the tree has another size in every picture while it grows. */
function upload(geometry: THREE.BufferGeometry, name: "position" | "normal" | "color" | "grain", values: Float32Array, size: number): void {
  let attribute = geometry.getAttribute(name) as THREE.BufferAttribute | undefined;
  if (!attribute || attribute.array.length < values.length) {
    attribute = new THREE.BufferAttribute(new Float32Array(Math.ceil((values.length * 1.3) / size) * size), size);
    geometry.setAttribute(name, attribute);
  }
  attribute.array.set(values);
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, values.length);
  attribute.needsUpdate = true;
}

export type TreeView = ReturnType<typeof createTreeView>;

/** Draws the tree, finds what the pointer is on, and lets fall what was cut. */
export function createTreeView({ seed, kind }: Pick<Bonsai, "seed" | "kind">, stands: Place) {
  const { foot, ground, pot } = stands;
  const group = new THREE.Group();
  group.position.copy(foot);
  /** Of the leaves, from 0 for spring to 4, with summer for a tree that is the same all year. */
  const year = { value: 1 };
  const { sheds, seasons, flowers } = HABITS[kind];
  const changes: Changes = flowers ? "flowers" : seasons && !sheds ? "candles" : "leaves";
  const wood = createWood(year, changes);
  /** Whether something that comes and goes with the year is there, when its turn is `late`. */
  const there = (late: number) => isThere(late, year.value, changes);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), wood);
  mesh.castShadow = mesh.receiveShadow = true;
  const shadow = seasons ? yearShadow(year, changes) : undefined;
  if (shadow) mesh.customDepthMaterial = shadow;
  const litters = [...(sheds ? [createLitter(seed, stands, flowers ? "plain" : "lobed", fallen)] : []), ...(flowers ? [createLitter(seed + 1, stands, "petals", petalsDown)] : [])];
  for (const litter of litters) {
    litter.show(year.value);
    group.add(litter.mesh);
  }
  group.add(mesh);
  /** Roots that a repotting has bared. They are only looked at. */
  const roots = new THREE.Mesh(new THREE.BufferGeometry(), wood);
  roots.castShadow = roots.receiveShadow = true;
  roots.visible = false;
  castShade(roots);
  group.add(roots);
  const vessel = TRAYS[pot];
  const soilAt = (x: number, z: number) => (fromCore(vessel, x + foot.x, z + foot.z) > vessel.innerRadius - NEAR_RIM ? undefined : soilHeight(ground.soil, x + foot.x, z + foot.z) - foot.y);
  let rooted = "";
  /** How much of the roots shows, and with it how little moss is left on them. */
  let clean = 0;
  const showRoots = (deeds: readonly Deed[], trunk: Limb | undefined, age: number) => {
    const shown = (clean = trunk ? rootsShown(deeds, age) : 0);
    roots.visible = shown > 0;
    // They grow so slowly that they are drawn again only when somebody could see it.
    const name = trunk && shown > 0 ? `${shown.toFixed(3)} ${radiusAt(trunk, 0, age).toFixed(4)}` : "";
    if (name === rooted || !trunk || shown === 0) return;
    rooted = name;
    const { positions, normals, colors, grain, indices } = rootsShape(trunk, seed, age, shown, soilAt, kind);
    const { geometry } = roots;
    geometry.dispose();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("grain", new THREE.BufferAttribute(grain, 4));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
  };
  const through = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#ffd488", transparent: true, opacity: 0.5, depthFunc: THREE.AlwaysDepth, depthWrite: false, side: THREE.DoubleSide }));
  through.visible = false;
  through.frustumCulled = false;
  // After the shears.
  through.renderOrder = 40;
  group.add(through);
  // Large enough for any tree, so that nobody has to measure it again and again.
  const bounds = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.2);
  let limbs: Limb[] = [];
  let shape: BonsaiShape | undefined;
  let now = 0;
  let marked: string | undefined;
  /** The tree before its trunk was bent, for as long as that lasts. */
  let still: Still | undefined;
  const falling: Falling[] = [];

  const draw = () => {
    if (!shape) return;
    const { geometry } = mesh;
    const { indices } = shape;
    const [before, corners] = [geometry.getAttribute("position"), geometry.index];
    if (before && corners && (before.array.length < shape.positions.length || corners.array.length < indices.length)) geometry.dispose();
    upload(geometry, "position", shape.positions, 3);
    upload(geometry, "normal", shape.normals, 3);
    upload(geometry, "color", shape.colors, 3);
    upload(geometry, "grain", shape.grain, 4);
    if (!geometry.index || geometry.index.array.length < indices.length) geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(Math.ceil((indices.length * 1.3) / 3) * 3), 1));
    const index = geometry.index!;
    index.array.set(indices);
    index.clearUpdateRanges();
    index.addUpdateRange(0, indices.length);
    index.needsUpdate = true;
    geometry.setDrawRange(0, indices.length);
    geometry.boundingSphere = bounds;
    marked = undefined;
    through.visible = false;
  };

  /** Whether each vertex lies beyond a place on the tree. */
  const goesWith = ({ limb, from }: Spot): ((vertex: number) => boolean) => {
    const gone = beyond(limbs, limb, from);
    const { owner, along } = shape!;
    return (vertex) => gone.has(owner[vertex]!) || (owner[vertex] === limb && along[vertex]! >= from - 1e-6);
  };

  /** Paler and warmer, as if the light fell on it. */
  const lighten = (goes: (vertex: number) => boolean, amount: number) => {
    if (!shape) return;
    const colors = mesh.geometry.getAttribute("color") as THREE.BufferAttribute;
    colors.array.set(shape.colors);
    for (let v = 0; amount > 0 && v < shape.owner.length; v++) {
      if (!goes(v)) continue;
      const [r, g, b] = [shape.colors[v * 3]!, shape.colors[v * 3 + 1]!, shape.colors[v * 3 + 2]!];
      colors.setXYZ(v, lerp(r, r * 0.55 + 0.42, amount), lerp(g, g * 0.55 + 0.27, amount), lerp(b, b * 0.55 + 0.12, amount));
    }
    colors.needsUpdate = true;
  };

  /** Shows the wood of what is lit through leaves and shears. */
  const shineThrough = (spot: Spot | undefined) => {
    through.visible = false;
    if (!spot || !shape) return;
    const goes = goesWith(spot);
    const { indices, grain } = shape;
    const [wooden, all]: [number[], number[]] = [[], []];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
      if (!goes(a) || !goes(b) || !goes(c)) continue;
      const kind = grain[a * 4 + 3]!;
      if (kind > 0) wooden.push(a, b, c);
      if (kind >= 0 || there(-kind)) all.push(a, b, c);
    }
    const seen = all.length <= SMALL ? all : wooden;
    if (seen.length === 0) return;
    const { geometry } = through;
    geometry.setAttribute("position", mesh.geometry.getAttribute("position"));
    geometry.setIndex(seen);
    through.visible = true;
  };

  const mark = (spot: Spot | undefined) => {
    const name = spot && `${spot.limb} ${spot.from}`;
    if (!shape || name === marked) return;
    marked = name;
    shineThrough(spot);
    lighten(spot ? goesWith(spot) : () => false, spot ? 1 : 0);
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  /** What is seen at this place on the screen. */
  const seen = (x: number, y: number, camera: THREE.Camera, width: number, height: number) => {
    raycaster.setFromCamera(pointer.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    // Leaves that have fallen are still in the shape, but nobody sees them.
    const hit = raycaster.intersectObject(mesh, false).find(({ face }) => {
      const late = shape ? -shape.grain[face!.a * 4 + 3]! : 0;
      return late <= 0 || there(late);
    });
    if (!hit || !shape) return undefined;
    return { limb: shape.owner[hit.face!.a]!, from: shape.along[hit.face!.a]!, distance: hit.distance };
  };

  /** The nearest place to this one where a branch can be cut. */
  const settle = (index: number, s: number): Spot => {
    const limb = limbs[index]!;
    // Near its foot, a branch goes as a whole.
    const from = limb.name === "0" ? Math.max(s, LEAST_TRUNK) : s < wholeUpTo(limb, limbs[limb.parent]!, now) ? Math.min(0.012, limb.full * 0.15) : s;
    return { limb: index, from: Math.min(from, limb.length * 0.97) };
  };

  const at = new THREE.Vector3();
  return {
    group,
    get limbs(): readonly Limb[] {
      return limbs;
    },
    /** The age it is shown at. */
    get age() {
      return now;
    },
    show(deeds: readonly Deed[], age: number) {
      now = age;
      limbs = growLimbs(seed, deeds, age, undefined, kind);
      showRoots(deeds, limbs[0], age);
      shape = bonsaiShape(limbs, seed, age, 0, undefined, kind, clean);
      // A tree with few flowers drops few petals.
      if (flowers) litters[1]!.share = Math.min(limbs.reduce((sum, limb) => sum + budsOn(limb, age).length, 0) / MANY_BUDS, 1);
      still = undefined;
      draw();
    },
    /**
     * Shows only one limb anew, with all that stands on it, after it was bent. Nothing else may have changed. What
     * stands on the trunk is only carried along, or a slow computer could not follow the hand, so `show` comes after.
     */
    showBent(deeds: readonly Deed[], name: string, age: number) {
      now = age;
      const part = growLimbs(seed, deeds, now, name, kind);
      const [first, from] = [limbs.findIndex((limb) => limb.name === name), part.findIndex((limb) => limb.name === name)];
      if (!shape || first < 0 || from < 0) return;
      const trunk = part[from]!.order === 0;
      if (trunk) still ??= stillOf(shape, limbs);
      const moved = bonsaiShape(trunk ? part.slice(0, from + 1) : part, seed, now, from, shape.crown, kind, clean);
      shape = putBack(shape, moved, first);
      for (let i = 0; i < part.length - from; i++) {
        const { path, wiredAt } = part[from + i]!;
        Object.assign(limbs[first + i]!, { path, wiredAt });
      }
      if (!trunk) return draw();
      carryAlong(shape, still!, limbs, first + 1, first + part.length - from);
      // What the trunk goes on as bends too, and old cuts are part of the bark, so they would stand out from it. They are few.
      for (let i = from + 1; i < part.length; i++) {
        const { order, length, cutAt } = part[i]!;
        if (order === 0 || (order === 1 && cutAt !== undefined && length < SHORT)) shape = putBack(shape, bonsaiShape(part.slice(0, i + 1), seed, now, i, shape.crown, kind, clean), first + i - from);
      }
      draw();
    },
    /** Where in the year its leaves are, from 0 for spring to 4. */
    set year(value: number) {
      if (!seasons || value === year.value) return;
      year.value = value;
      for (const litter of litters) litter.show(value);
    },
    mark,
    /** Lights up some limbs, or all beyond a place, from 0 for not at all to 1. */
    glow(which: ReadonlySet<number> | Spot, amount: number) {
      marked = undefined;
      through.visible = false;
      lighten("limb" in which ? goesWith(which) : (v) => which.has(shape!.owner[v]!), amount);
    },
    dispose() {
      this.sweep();
      mesh.geometry.dispose();
      through.geometry.dispose();
      through.material.dispose();
      wood.dispose();
      shadow?.dispose();
      for (const litter of litters) litter.dispose();
    },

    /** The place on the tree that is meant by the pointer. Leaves mean the twig that carries them, or what that stands on. */
    pick(x: number, y: number, camera: THREE.Camera, width: number, height: number, allowed: (limb: Limb) => boolean = () => true, lit?: number, finger = false): Spot | undefined {
      let nearest: Spot | undefined;
      let least = Infinity;
      let on: { spot: Spot; distance: number; near: number } | undefined;
      const lens = (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5]! / 2;
      const eye = camera.position.distanceTo(at.copy(foot).setY(foot.y + 0.6));
      const shortest = finger ? (FINGER.shortest * eye) / (lens * height) : 0;
      const only = (limb: Limb) => allowed(limb) && limb.length > shortest;
      // So that there is enough to see of what would fall, a finger never takes only the very tip, unless that is dead.
      const here = ({ limb, from }: Spot) => settle(limb, limbs[limb]!.dead ? from : Math.min(from, limbs[limb]!.length - shortest));
      const wide = finger ? FINGER.stays : STAYS.px;
      const place = (limb: Limb, i: number) => {
        at.fromArray(limb.path[i]!).add(group.position);
        const distance = at.distanceTo(camera.position);
        at.project(camera);
        return [((at.x + 1) / 2) * width, ((1 - at.y) / 2) * height, distance] as const;
      };
      limbs.forEach((limb, index) => {
        if (!only(limb)) return;
        const main = limb.order === 0 || (limb.order === 1 && limb.length > SHORT);
        const stays = index === lit;
        let from = place(limb, 0);
        for (let i = 1; i < limb.path.length; i++) {
          const to = place(limb, i);
          const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
          const t = Math.min(Math.max(((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy || 1), 0), 1);
          const distance = lerp(from[2], to[2], t);
          // Thick wood is wider than its middle.
          const thick = (radiusAt(limb, (i - 1) * STEP, now) * lens * height) / distance;
          const off = Math.max(Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t) - thick, 0);
          const s = Math.min((i - 1 + t) * STEP, limb.length);
          const near = distance - (stays ? STAYS.near : 0);
          if (main && off < ON_PX + (stays ? wide : 0) && (!on || near < on.near)) on = { spot: { limb: index, from: s }, distance, near };
          const far = off + (distance - eye) * DEEPER_PX - (main ? FAVOURED_PX : 0) - (stays ? wide : 0);
          if (off < NEAR_PX && far < least) {
            least = far;
            nearest = { limb: index, from: s };
          }
          from = to;
        }
      });
      const hit = seen(x, y, camera, width, height);
      if (on && (!hit || hit.distance > on.distance - VEILED)) return here(on.spot);
      let spot = hit;
      while (spot && !only(limbs[spot.limb]!)) {
        const { parent, foot: s } = limbs[spot.limb]!;
        spot = parent < 0 ? undefined : { ...spot, limb: parent, from: s };
      }
      const best = spot ?? nearest;
      return best && here(best);
    },

    /** Lets everything beyond these places fall, just before the tree is shown without it. */
    drop(spots: readonly Spot[]) {
      if (!shape) return;
      // What stands on a twig that falls with another one falls once.
      const fell = new Uint8Array(shape.owner.length);
      for (const spot of [...spots].sort((a, b) => a.limb - b.limb)) this.dropOne(spot, fell);
    },
    dropOne(spot: Spot, fell: Uint8Array) {
      if (!shape) return;
      const beyondIt = goesWith(spot);
      const goes = (vertex: number) => fell[vertex] === 0 && beyondIt(vertex);
      const { indices } = shape;
      const kept: number[] = [];
      for (let i = 0; i < indices.length; i += 3) if (goes(indices[i]!) && goes(indices[i + 1]!) && goes(indices[i + 2]!)) kept.push(indices[i]!, indices[i + 1]!, indices[i + 2]!);
      for (const v of kept) fell[v] = 1;
      if (kept.length === 0) return;
      const names = new Map<number, number>();
      const positions: number[] = [];
      const normals: number[] = [];
      const colors: number[] = [];
      const grain: number[] = [];
      const own = kept.map((v) => {
        let name = names.get(v);
        if (name === undefined) {
          names.set(v, (name = names.size));
          for (const [to, of] of [[positions, shape!.positions], [normals, shape!.normals], [colors, shape!.colors]] as const) to.push(of[v * 3]!, of[v * 3 + 1]!, of[v * 3 + 2]!);
          grain.push(...shape!.grain.subarray(v * 4, v * 4 + 4));
        }
        return name;
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      geometry.setAttribute("grain", new THREE.Float32BufferAttribute(grain, 4));
      geometry.setIndex(own);
      geometry.computeBoundingBox();
      const middle = geometry.boundingBox!.getCenter(new THREE.Vector3());
      const size = geometry.boundingBox!.getSize(new THREE.Vector3());
      geometry.translate(-middle.x, -middle.y, -middle.z);
      // The foot of a leaf goes with it.
      const feet = geometry.getAttribute("grain");
      for (let v = 0; v < feet.count; v++) if (feet.getW(v) < 0) feet.setXYZ(v, feet.getX(v) - middle.x, feet.getY(v) - middle.y, feet.getZ(v) - middle.z);
      const piece = new THREE.Mesh(geometry, wood);
      if (shadow) piece.customDepthMaterial = shadow;
      piece.castShadow = true;
      piece.position.copy(middle);
      group.add(piece);
      // Tips over towards the side it reaches to.
      const spin = new THREE.Vector3(middle.z, 0, -middle.x).normalize().multiplyScalar(1.5);
      const big = Math.max(size.x, size.y, size.z);
      falling.push({ mesh: piece, speed: 0, fastest: big < 0.16 ? 0.35 + big * 5 : 9, spin, lowest: Math.min(size.x, size.y, size.z) * 0.35, landed: 0 });
    },

    /** Takes away what is falling, because it was put back on the tree. */
    sweep() {
      for (const { mesh: fallen } of falling.splice(0)) {
        group.remove(fallen);
        fallen.geometry.dispose();
      }
    },

    /** Moves what is falling, and returns whether anything still is. */
    step(seconds: number): boolean {
      for (const piece of [...falling]) {
        const { mesh: fallen, spin } = piece;
        if (piece.landed === 0) {
          piece.speed = Math.min(piece.speed + GRAVITY * seconds, piece.fastest);
          fallen.position.y -= piece.speed * seconds;
          fallen.rotation.x += spin.x * seconds;
          fallen.rotation.z += spin.z * seconds;
          if (fallen.position.y > piece.lowest) continue;
          fallen.position.y = piece.lowest;
        }
        piece.landed += seconds;
        const left = 1 - Math.max(piece.landed - LIES, 0) / GOES;
        if (left > 0) {
          fallen.scale.setScalar(left);
          continue;
        }
        group.remove(fallen);
        fallen.geometry.dispose();
        falling.splice(falling.indexOf(piece), 1);
      }
      return falling.length > 0;
    },
  };
}
