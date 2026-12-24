import * as THREE from "three";
import { RAKE } from "../sim/rake";
import { innerRadiusAt, type Vessel } from "../sim/vessel";

/** Long enough to reach from the ground out through the mouth of any vessel. */
const LONG = 3;
/** How far apart the tips of the tweezers are when they are open, and how much that is around a stem. */
const OPEN = 0.16;
const CLOSED = 0.018;
/** How far behind the middle of a plant they take hold of it. */
const BEHIND = 0.035;

/** How long the tines of the rake are. */
const TINE = 0.075;

const steel = () => new THREE.MeshStandardMaterial({ color: "#dcdfda", metalness: 0.6, roughness: 0.36, side: THREE.DoubleSide });

/** One arm of the tweezers, from its tip at the origin upwards. It bows outwards and is narrow at the tip. */
function armGeometry(side: 1 | -1): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(0.012, LONG, 0.06, 1, 40, 1).translate(0, LONG / 2, 0);
  const places = geometry.attributes.position!;
  for (let i = 0; i < places.count; i++) {
    const along = places.getY(i) / LONG;
    const bow = Math.sin(Math.PI * Math.min(along * 1.02, 1)) * 0.075;
    places.setX(i, places.getX(i) + side * bow);
    places.setZ(i, places.getZ(i) * (0.13 + 0.87 * Math.min(along * 1.8, 1)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Straight away from whoever looks, along the ground. */
function awayFrom(camera: THREE.Camera, target: THREE.Vector3): THREE.Vector3 {
  return camera.getWorldDirection(target).setY(0).normalize();
}

/** Points a tool that stands on a place out through the mouth of the vessel, towards the hand that holds it. */
function reachIn(tool: THREE.Object3D, vessel: Vessel, camera: THREE.Camera, from = tool.position) {
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
  const mouth = innerRadiusAt(vessel, vessel.rim) * 0.45;
  const keep = (value: number, most: number) => Math.min(Math.max(value, -most), most);
  const out = new THREE.Vector3(
    keep(from.x, vessel.core.x) + right.x * mouth,
    vessel.rim,
    keep(from.z, vessel.core.z) + right.z * mouth,
  );
  tool.quaternion.setFromUnitVectors(UP, out.sub(from).normalize());
}

/** Long tweezers. `open` goes from 0 around a stem to 1. */
export function createTweezers(vessel: Vessel) {
  const group = new THREE.Group();
  const material = steel();
  const arms = ([1, -1] as const).map((side) => {
    const arm = new THREE.Mesh(armGeometry(side), material);
    arm.castShadow = true;
    // They are joined at the far end, and turn about it.
    const joint = new THREE.Group();
    joint.position.y = LONG;
    arm.position.y = -LONG;
    joint.add(arm);
    group.add(joint);
    return { joint, side };
  });
  group.visible = false;
  const back = new THREE.Vector3();
  return {
    group,
    pose(place: THREE.Vector3, open: number, camera: THREE.Camera) {
      // They hold a plant from behind, or they would hide a small one.
      group.position.copy(place).addScaledVector(awayFrom(camera, back), BEHIND);
      reachIn(group, vessel, camera);
      const apart = CLOSED + (OPEN - CLOSED) * open;
      for (const { joint, side } of arms) joint.rotation.z = (side * apart) / LONG;
    },
    /** Draws it back out along its own length. */
    withdraw(by: number) {
      group.translateY(by);
    },
  };
}

/** A long spoon with something on it. */
export function createSpoonView(vessel: Vessel) {
  const group = new THREE.Group();
  const bowl = new THREE.Group();
  const material = steel();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), material);
  shell.scale.set(1, 0.55, 1.3);
  const heapMaterial = new THREE.MeshStandardMaterial({ roughness: 1 });
  const heapGeometry = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const bumps = heapGeometry.attributes.position!;
  for (let i = 0; i < bumps.count; i++) {
    const [x, y, z] = [bumps.getX(i), bumps.getY(i), bumps.getZ(i)];
    bumps.setY(i, y * (1 + 0.14 * Math.sin(x * 9 + 1) * Math.cos(z * 8)));
  }
  heapGeometry.computeVertexNormals();
  const heap = new THREE.Mesh(heapGeometry, heapMaterial);
  bowl.add(shell, heap);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.017, LONG, 10).translate(0, LONG / 2, 0), material);
  for (const mesh of [shell, heap, handle]) mesh.castShadow = true;
  group.add(handle, bowl);
  group.visible = false;
  const level = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const along = new THREE.Vector3();
  return {
    group,
    /** `tipped` goes from 0 for level to 1 for turned over. */
    pose(place: THREE.Vector3, size: number, full: number, tipped: number, camera: THREE.Camera) {
      group.position.copy(place);
      reachIn(group, vessel, camera);
      along.copy(UP).applyQuaternion(group.quaternion);
      // The bowl lies level while the handle leans, and both roll together, as from a turn of the wrist.
      const heading = Math.atan2(along.x, along.z);
      level.setFromAxisAngle(UP, heading);
      roll.setFromAxisAngle(along.set(Math.sin(heading), 0, Math.cos(heading)), tipped * 1.9);
      turn.copy(group.quaternion).invert().multiply(roll).multiply(level);
      bowl.quaternion.copy(turn);
      bowl.scale.setScalar(size);
      // The handle begins at the rim of the bowl.
      bowl.position.set(0, 0, -size * 1.25).applyQuaternion(turn);
      heap.visible = full > 0.02;
      heap.scale.set(0.93, 0.5 * full, 1.22);
    },
    setColor(color: string) {
      heapMaterial.color.set(color);
    },
    /** The middle of the bowl. */
    mouth: (target: THREE.Vector3) => bowl.getWorldPosition(target),
  };
}

/** A small rake. Its head turns with the way it is drawn, while the handle always leads out to the hand. */
export function createRakeView(vessel: Vessel) {
  const group = new THREE.Group();
  const head = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: "#a8804f", roughness: 0.7 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(RAKE.wide * 2 + 0.03, 0.026, 0.034).translate(0, TINE, 0), wood);
  const tines = Array.from({ length: RAKE.tines }, (_, i) =>
    new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.005, TINE, 8).translate(i * RAKE.apart - RAKE.wide, TINE / 2, 0), wood),
  );
  head.add(bar, ...tines);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.013, LONG, 10).translate(0, LONG / 2, 0), wood);
  handle.position.y = TINE;
  for (const mesh of [bar, ...tines, handle]) mesh.castShadow = true;
  group.add(head, handle);
  group.visible = false;
  const joint = new THREE.Vector3();
  const forward = new THREE.Vector3();
  return {
    group,
    /** Which way it points before it has been drawn anywhere: towards whoever holds it. */
    towards(camera: THREE.Camera): number {
      awayFrom(camera, forward);
      return Math.atan2(-forward.x, -forward.z);
    },
    /** `heading` is the way it is drawn, as an angle. */
    pose(place: THREE.Vector3, heading: number, camera: THREE.Camera) {
      group.position.copy(place);
      head.rotation.y = heading;
      reachIn(handle, vessel, camera, joint.copy(place).setY(place.y + TINE));
    },
  };
}

/** How far the trigger goes in. */
const SQUEEZE = 0.42;

/** A glass bottle with a brass head. It sprays from the origin, along its z axis. */
export function createMisterView() {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: "#d3b070", metalness: 0.5, roughness: 0.38, transparent: true });
  const glass = new THREE.MeshStandardMaterial({ color: "#dfeee6", roughness: 0.12, transparent: true, opacity: 0.34, depthWrite: false });
  const water = new THREE.MeshStandardMaterial({ color: "#5f9a9c", roughness: 0.2, transparent: true, opacity: 0.4, depthWrite: false });
  const turned = (points: readonly (readonly [number, number])[], material: THREE.Material) =>
    new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 36), material);

  // Everything but the spout stands around an axis a little behind it.
  const body = new THREE.Group();
  body.position.z = -0.17;
  const bottle = turned([[0, -1], [0.27, -1], [0.31, -0.96], [0.31, -0.52], [0.28, -0.4], [0.16, -0.27], [0.11, -0.2], [0.11, -0.13]], glass);
  const inside = turned([[0, -0.97], [0.26, -0.97], [0.285, -0.94], [0.285, -0.62], [0, -0.62]], water);
  const collar = turned([[0, -0.17], [0.13, -0.17], [0.13, -0.07], [0.07, -0.05], [0.07, 0.06], [0.045, 0.09], [0, 0.09]], brass);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.76, 8).translate(0, -0.55, 0), brass);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.17, 16).rotateX(Math.PI / 2).translate(0, 0, 0.085), brass);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0, 0.155), brass);
  const trigger = new THREE.Group();
  trigger.position.set(0, -0.02, 0.07);
  trigger.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.27, 0.034).translate(0, -0.135, 0).rotateX(-0.5), brass));
  body.add(straw, inside, bottle, collar, spout, tip, trigger);
  // It is always in front of the jar, so the jar's glass, its drops and the spray's cloud are drawn first.
  for (const mesh of [straw, collar, spout, tip, trigger.children[0]!]) mesh.renderOrder = 20;
  inside.renderOrder = 21;
  bottle.renderOrder = 22;
  group.add(body);
  group.visible = false;
  const aim = new THREE.Vector3();
  return {
    group,
    /** `squeezed` goes from 0 to 1. */
    pose(at: THREE.Vector3, size: number, target: THREE.Vector3, squeezed: number) {
      group.position.copy(at);
      group.scale.setScalar(size);
      aim.copy(target).sub(at);
      const level = Math.hypot(aim.x, aim.z);
      // Held upright, it only leans a little towards what it is pointed at.
      group.rotation.set(Math.atan2(-aim.y, level) * 0.5, Math.atan2(aim.x, aim.z), 0, "YXZ");
      trigger.rotation.x = squeezed * SQUEEZE;
    },
  };
}

const MOST = 140;

/** Grains that fall from the spoon. */
export function createGrains() {
  const places = new Float32Array(MOST * 3).fill(-9);
  const speeds = new Float32Array(MOST);
  const ends = new Float32Array(MOST).fill(Infinity);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  const material = new THREE.PointsMaterial({ size: 0.022 });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  let next = 0;
  let due = 0;
  return {
    points,
    fall(from: THREE.Vector3, wide: number, ground: number, seconds: number, color: string) {
      material.color.set(color);
      due += seconds * 190;
      for (; due >= 1; due--) {
        const i = next++ % MOST;
        const angle = Math.random() * Math.PI * 2;
        const far = Math.sqrt(Math.random()) * wide;
        places.set([from.x + Math.cos(angle) * far, from.y + Math.random() * 0.03, from.z + Math.sin(angle) * far], i * 3);
        speeds[i] = 0.1;
        ends[i] = ground;
      }
      points.visible = true;
    },
    /** Moves them on, and returns whether any are still falling. */
    step(seconds: number): boolean {
      if (!points.visible) return false;
      let left = false;
      for (let i = 0; i < MOST; i++) {
        if (ends[i] === Infinity) continue;
        speeds[i] = speeds[i]! + 4 * seconds;
        const y = places[i * 3 + 1]! - speeds[i]! * seconds;
        places[i * 3 + 1] = y;
        if (y <= ends[i]!) {
          // Out of sight, below the table.
          places[i * 3 + 1] = -9;
          ends[i] = Infinity;
        } else left = true;
      }
      geometry.attributes.position!.needsUpdate = true;
      points.visible = left;
      return left;
    },
  };
}
