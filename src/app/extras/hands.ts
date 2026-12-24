import * as THREE from "three";
import type { Landscape } from "../../landscape";
import { materialOf } from "../../materials";
import { createGrains, createMisterView, createRakeView, createSpoonView, createTweezers } from "../../render/handTools";
import { blend } from "../../render/colors";
import { createCrumbs } from "../../render/crumbs";
import { createDug } from "../../render/dug";
import { earthOf } from "../../render/groundShader";
import type { ItemsView } from "../../render/items";
import { isPlant, reachOf, type Item } from "../../sim/items";
import { groundAt, OWN_GROUND } from "../../sim/layers";
import { soilHeight } from "../../sim/soil";
import { SPECIES } from "../../sim/species";
import type { JarState } from "../../sim/state";
import { isMoss } from "../../sim/surface";
import type { ArrangeTool } from "../arrangeTool";
import type { Mister } from "../mister";
import type { SoilTool } from "../soilTool";
import { NOW, RESTS, type Extra } from "./extra";

/** How quickly the tools follow the hand and turn over. Per second. */
const FOLLOWS = 22;
/** How long the tweezers take to let go and to be drawn out of the jar, in seconds. */
const LETS_GO = 0.16;
const LEAVES = 0.45;
/** A stone that is pressed in pushes some crumbs aside each time it has gone this much deeper. */
const CRUMBS_EVERY = 0.008;
/** How wide the hollow for a plant is, by how far the plant reaches. */
const HOLLOW = { least: 0.055, part: 0.26, most: 0.16 } as const;
/** Half of how wide the foot of a stone is, measured in how wide the whole stone is. */
const FOOT = 0.36;
/** How high the spoon is held over the ground. */
const HOVERS = 0.13;
/** The same for the rake, and how quickly it turns into its way. Per second. */
const LIFTED = 0.05;
const TURNS = 14;
/** The mister is held in front of the glass, beside what it is pointed at. All of it is measured in how far the glass is away, so it looks as big from close up. */
const MIST = { before: 0.06, right: 0.1, down: -0.012, size: 0.085 } as const;

export interface Hands extends Extra {
  /** Puts the tools away at once, before a picture is taken. */
  hide(): void;
  /** Something has come down. `heft` is 0 for a plant and for what weighs nothing. */
  landed(item: Item, heft: number): void;
}

interface Options {
  scene: THREE.Scene;
  camera: THREE.Camera;
  items: ItemsView;
  state: JarState;
  arrange: ArrangeTool;
  soil: SoilTool;
  mister: Mister | undefined;
  look(): Landscape;
  /** Whether the player asked for less movement. */
  calm(): boolean;
}

/** The experiment "hands": the tweezers, the spoon, the rake and the mister, as they are seen. What they do is in `arrangeTool.ts`, `spoon.ts`, `rake.ts` and `mister.ts`. */
export function createHands({ scene, camera, items, state, arrange, soil, mister, look, calm }: Options): Hands {
  const { vessel } = state.soil;
  const tweezers = createTweezers(vessel);
  const spoon = createSpoonView(vessel);
  const rake = createRakeView(vessel);
  const grains = createGrains();
  const crumbs = createCrumbs();
  const dug = createDug();
  const bottle = createMisterView();
  scene.add(tweezers.group, spoon.group, rake.group, grains.points, crumbs.mesh, dug.group, bottle.group);

  const grip = new THREE.Vector3();
  /** Seconds since the tweezers let go, once they have. */
  let gone = Infinity;

  const stepTweezers = (seconds: number): boolean => {
    const held = arrange.handled;
    if (held && isPlant(held.kind) && items.gripOf(held.id, grip)) {
      gone = 0;
      tweezers.group.visible = true;
      tweezers.pose(grip, 0, camera);
      return true;
    }
    if (!tweezers.group.visible) return false;
    gone += seconds;
    const out = Math.max(gone - LETS_GO, 0) / LEAVES;
    tweezers.group.visible = !calm() && out < 1;
    tweezers.pose(grip, Math.min(gone / LETS_GO, 1), camera);
    tweezers.withdraw(out * out * 2.6);
    return true;
  };

  /** Where crumbs and loose earth can come from: not from under water. */
  const dry = (x: number, z: number) => {
    const height = soilHeight(state.soil, x, z);
    return height < (items.water ?? -Infinity) ? undefined : height;
  };
  /** Crumbs of the ground come out from under a stone, unless it lies on something else. */
  const crumble = (item: Item, count: number, strong: number) => {
    const extent = items.extentOf(item.id);
    // Uneven ground holds a wide one up a little.
    if (calm() || !extent || items.footOf(item) > soilHeight(state.soil, item.x, item.z) + 0.05 + extent.x * 0.12) return;
    const name = groundAt(state, item.x, item.z);
    const own = look().ground;
    const { dark, light } = materialOf(name);
    const colors = name === OWN_GROUND ? ([own.color, own.crumbs ?? own.color] as const) : ([dark, light] as const);
    crumbs.push({ x: item.x, z: item.z, wide: extent.x * FOOT, deep: extent.z * FOOT, count: Math.round(count), strong, colors }, dry);
  };

  /** A plant goes into a small hollow in the earth. Moss is only laid down, some plants float, and under water nothing is dug. */
  const dig = (item: Item) => {
    const ground = dry(item.x, item.z);
    if (calm() || ground === undefined || isMoss(item) || SPECIES.get(item.kind)?.floats !== undefined || Math.abs(items.footOf(item) - item.lift - ground) > 0.02) return;
    const name = groundAt(state, item.x, item.z);
    const { dark, light, edge = 1 } = materialOf(name);
    const own = look().ground;
    const isOwn = name === OWN_GROUND;
    // Only sand has ripples of its own, or a crisp edge.
    const fine = isOwn ? own.ripples !== undefined : edge < 0.2;
    // Earth from below is damp, and darker than what lies on top. Sand is not.
    const colors = isOwn ? ([blend(earthOf(own), "#000000", fine ? 0.08 : 0.35), earthOf(own)] as const) : ([dark, light] as const);
    dug.open(item, Math.min(HOLLOW.least + reachOf(item) * HOLLOW.part, HOLLOW.most), colors, fine);
  };

  /** How deep what is being pressed in has gone since the last crumbs. */
  let pressed: { id: number; lift: number } | undefined;
  /** Pressing a stone into the earth pushes some of it aside too. */
  const stepPressing = () => {
    const held = arrange.handled;
    const item = held?.planting && !isPlant(held.kind) ? arrange.inHand : undefined;
    if (!item) pressed = undefined;
    else if (pressed?.id !== item.id || item.lift > pressed.lift) pressed = { id: item.id, lift: item.lift };
    else if (pressed.lift - item.lift > CRUMBS_EVERY) {
      crumble(item, 3, 0.35);
      pressed.lift = item.lift;
    }
  };

  const place = new THREE.Vector3();
  const wanted = new THREE.Vector3();
  const mouth = new THREE.Vector3();
  let tipped = 0;

  const stepSpoon = (seconds: number): boolean => {
    const hand = soil.hand;
    const was = spoon.group.visible;
    // With something on it, it waits above the jar while the pointer is beside the ground.
    if (!hand || (!hand.at && hand.full === 0)) {
      spoon.group.visible = false;
      tipped = 0;
      return was;
    }
    const { at, reach, load, full, tips } = hand;
    const ground = at ? soilHeight(state.soil, at.x, at.z) : 0;
    const size = 0.05 + reach * 0.3;
    // It goes into the ground to fill, and is held over it otherwise.
    const digs = load !== undefined && !tips && full > 0 && full < 1;
    if (at) wanted.set(at.x, ground + (digs ? size * 0.4 : HOVERS + size * 0.6), at.z);
    else wanted.set(place.x * 0.5, vessel.rim + 0.25, place.z * 0.5);
    const part = was ? 1 - Math.exp(-FOLLOWS * seconds) : 1;
    place.lerp(wanted, part);
    tipped += ((tips ? 1 : 0) - tipped) * part;
    spoon.group.visible = true;
    const color = load === OWN_GROUND ? look().ground.color : materialOf(load ?? OWN_GROUND).light;
    if (load !== undefined) spoon.setColor(color);
    spoon.pose(place, size, load === undefined ? 0 : full, tipped, camera);
    if (tips && tipped > 0.35) grains.fall(spoon.mouth(mouth), size * 0.8, ground, seconds, color);
    return tips || digs || place.distanceTo(wanted) > 1e-3 || Math.abs((tips ? 1 : 0) - tipped) > 1e-3;
  };

  const rakeAt = new THREE.Vector3();
  let heading = 0;
  const stepRake = (seconds: number): boolean => {
    const held = soil.rake;
    const was = rake.group.visible;
    rake.group.visible = held !== undefined;
    if (!held) return was;
    const { at, drawn } = held;
    wanted.set(at.x, soilHeight(state.soil, at.x, at.z) + (drawn ? -0.012 : LIFTED), at.z);
    // While it draws it is exactly at the end of its lines.
    const part = was && !drawn ? 1 - Math.exp(-FOLLOWS * seconds) : 1;
    rakeAt.lerp(wanted, part);
    const towards = held.heading ?? (was ? heading : rake.towards(camera));
    const turn = Math.atan2(Math.sin(towards - heading), Math.cos(towards - heading));
    heading += was ? turn * (1 - Math.exp(-TURNS * seconds)) : turn;
    rake.pose(rakeAt, heading, camera);
    return drawn || Math.abs(turn) > 0.01 || rakeAt.distanceTo(wanted) > 1e-3;
  };

  const spout = new THREE.Vector3();
  const shift = new THREE.Vector3();
  let squeezed = 0;
  if (mister) mister.spout = spout;
  const stepBottle = (seconds: number): boolean => {
    const aim = mister?.aim;
    const was = bottle.group.visible;
    bottle.group.visible = aim !== undefined;
    if (!aim) {
      squeezed = 0;
      return was;
    }
    const glass = aim.wall ?? aim.place;
    const far = glass.distanceTo(camera.position);
    wanted.copy(glass).lerp(camera.position, MIST.before);
    wanted.addScaledVector(shift.setFromMatrixColumn(camera.matrixWorld, 0), far * MIST.right);
    wanted.addScaledVector(shift.setFromMatrixColumn(camera.matrixWorld, 1), -far * MIST.down);
    const part = was ? 1 - Math.exp(-FOLLOWS * seconds) : 1;
    spout.lerp(wanted, part);
    squeezed += ((aim.sprays ? 1 : 0) - squeezed) * part;
    bottle.pose(spout, far * MIST.size, glass, squeezed);
    return aim.sprays || squeezed > 0.01 || spout.distanceTo(wanted) > 1e-3;
  };

  const tools = [tweezers.group, spoon.group, rake.group, grains.points, crumbs.mesh, dug.group, ...(mister ? [bottle.group] : [])];
  const show = (visible: boolean, scale: number) => {
    for (const tool of tools) {
      tool.visible = visible;
      tool.scale.setScalar(scale);
    }
  };
  /** They are in the first picture, too small to be seen. Otherwise the game stops for a moment when one is first taken up. */
  let prepared: "not yet" | "now" | "done" = "not yet";

  return {
    hide() {
      for (const tool of tools) tool.visible = false;
    },
    landed(item, heft) {
      if (heft > 0) crumble(item, 8 + 34 * heft, 0.35 + 0.65 * heft);
      else if (isPlant(item.kind)) dig(item);
    },
    step({ seconds }) {
      stepPressing();
      if (prepared === "not yet") {
        prepared = "now";
        show(true, 1e-5);
        return NOW;
      }
      if (prepared === "now") {
        prepared = "done";
        show(false, 1);
      }
      const moves = [stepTweezers(seconds), stepSpoon(seconds), stepRake(seconds), stepBottle(seconds), grains.step(seconds), crumbs.step(seconds, dry), dug.step(seconds, arrange.handled?.planting ?? false, (x, z) => soilHeight(state.soil, x, z))];
      return moves.includes(true) ? NOW : RESTS;
    },
  };
}
