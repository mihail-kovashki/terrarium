import * as THREE from "three";
import { looksAge } from "../sim/growth";
import { groundHeight, type Layout } from "../sim/ground";
import { isPlant, placementOf, reachOf, type Item } from "../sim/items";
import { beetle, butterfly, damselfly, glowWorm, ladybird, moth, snail } from "../sim/shapes/creatures";
import type { Shape, Vec3 } from "../sim/shapes/shape";
import type { JarState } from "../sim/state";
import { isCover, layingSurface, surfaceOf, type Surface } from "../sim/surface";
import { feetOf, LENGTH, perchOn, restAt, type Perch, type Visitor } from "../sim/visitors";
import { detour, insideAt, lay, standOn, stepAside, walkAt, type Foot, type Stand } from "../sim/walk";
import { pullIn } from "../sim/vessel";
import { createGlow } from "./glow";
import { shapeGeometry } from "./shape";
import { ease, smooth } from "../sim/math";

/**
 * How often each is drawn while it moves, in times a second. A snail is too slow
 * to need more. One divides the other, so that two on the move share their pictures.
 */
const RATE = { snail: 5, other: 15 };
/** How quickly a walker follows when the ground under it changes. Per second. */
const FOLLOW = 5;
/** A moth opens and closes its wings this often, in seconds, and takes this long for it. */
const BREATH = 45;
const OPENING = 4;
/** A glow-worm shines steadily, and every so often dims for a moment. In seconds. */
const SHINES = 34;
const DIMS = 5;
/** How dark it has to be for it to begin, and to shine as brightly as it can. */
const DUSK = { from: 0.35, to: 0.85 };
/** Time each frame for working out a new surface, in milliseconds. */
const SURVEY_BUDGET = 3;

const SMOOTH = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
const DULL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });

/** The wings of a damselfly. */
const CLEAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.4, depthWrite: false });

/** How each of those with wings holds and opens them, as angles up from level. */
const FLIERS = {
  moth: { make: moth, wings: DULL, closed: 0.12, open: 0.62 },
  butterfly: { make: butterfly, wings: DULL, closed: 1.35, open: 0.3 },
  damselfly: { make: damselfly, wings: CLEAR, closed: 1.2, open: 0.75 },
};

function part(shape: Shape, material: THREE.Material, at: Vec3 = [0, 0, 0]): THREE.Mesh {
  const mesh = new THREE.Mesh(shapeGeometry(shape), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(...at);
  return mesh;
}

/** The jar as the visitors find it. */
interface Place {
  surface: Surface;
  layout: Layout;
  items: readonly Item[];
  feet: Foot[];
  /** How high water stands, if there is any. */
  water: number | undefined;
  /** How dark it is, from 0 by day to 1 at night. */
  dark: number;
  /** What the player is holding over the jar. */
  hand?: Foot | undefined;
  /** The id of what is in hand. */
  away?: number | undefined;
  /** How far the ground has risen since the rest of this was worked out. */
  shift(x: number, z: number): number;
}

interface Creature {
  group: THREE.Group;
  rate: number;
  /** The jar has changed around it. */
  arrange(place: Place): void;
  /** Moves it to where it is at this second of the day. "gliding" has to be drawn every frame. */
  step(time: number, seconds: number, place: Place): "still" | "moving" | "gliding";
}

const basis = new THREE.Matrix4();
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();

function facing({ forward, up }: Pick<Stand, "forward" | "up">, target: THREE.Quaternion): THREE.Quaternion {
  X.set(...forward);
  Y.set(...up);
  Z.crossVectors(X, Y).normalize();
  Y.crossVectors(Z, X);
  return target.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
}

function walker(visitor: Extract<Visitor, { walk: unknown }>): Creature {
  const { kind, seed, walk } = visitor;
  const group = new THREE.Group();
  let way: readonly Vec3[] = [];
  let settled = false;
  let shy = 0;
  let animate: (time: number, walking: boolean) => void;

  if (kind === "snail") {
    const { body, feelers, head } = snail(seed);
    const horns = part(feelers, SMOOTH, head);
    group.add(part(body, SMOOTH), horns);
    animate = (time, walking) => {
      const out = Math.max(1 - shy, 0.15);
      horns.scale.set(out, out, out);
      horns.rotation.z = (walking ? -0.12 : 0.1) + 0.07 * Math.sin(time * 0.9);
      horns.rotation.y = 0.1 * Math.sin(time * 0.53);
    };
  } else {
    const { body, legs } = (kind === "beetle" ? beetle : ladybird)(seed);
    const pairs = legs.map((shape) => part(shape, SMOOTH));
    group.add(part(body, SMOOTH), ...pairs);
    animate = (time, walking) => {
      const swing = walking ? Math.sin(time * 11) * 0.22 : 0;
      pairs[0]!.rotation.y = swing;
      pairs[1]!.rotation.y = -swing;
    };
  }

  const goal = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  return {
    group,
    rate: kind === "snail" ? RATE.snail : RATE.other,
    arrange({ surface, feet }) {
      way = lay(surface, detour(surface.soil.vessel, walk.loop, feet));
    },
    step(time, seconds, { surface, hand, water, shift }) {
      const { at, walking } = walkAt(walk, time);
      const stand = standOn(surface, way, at, LENGTH[kind]);
      goal.set(...stand.at);
      let near = 0;
      if (hand) {
        const [x, z] = stepAside(surface.soil.vessel, [goal.x, goal.z], { ...hand, radius: hand.radius + LENGTH[kind] / 2 });
        if (x !== goal.x || z !== goal.z) {
          near = 1;
          goal.set(x, lay(surface, [[x, z]])[0]![1], z);
        }
      }
      goal.y += shift(goal.x, goal.z);
      facing(stand, turn);
      if (!settled) {
        group.position.copy(goal);
        group.quaternion.copy(turn);
        settled = true;
      }
      // Water poured in over it covers it, and it goes on once it is dry again.
      group.visible = water === undefined || goal.y > water - 0.02;
      const part = 1 - Math.exp(-FOLLOW * seconds);
      shy += (near - shy) * part;
      if (Math.abs(near - shy) < 0.01) shy = near;
      // Along its way it is only a hair behind. Anything more comes from the player's hand.
      const away = group.position.distanceTo(goal);
      if (away < 0.004) group.position.copy(goal);
      else group.position.lerp(goal, part);
      if (group.quaternion.angleTo(turn) < 0.05) group.quaternion.copy(turn);
      else group.quaternion.slerp(turn, part);
      animate(time, walking);
      if (away >= 0.004 || shy !== near) return "gliding";
      return walking || group.quaternion.angleTo(turn) > 0.001 ? "moving" : "still";
    },
  };
}

function resting({ kind, seed, rests }: Extract<Visitor, { rests: unknown }>): Creature {
  const group = new THREE.Group();
  const look = FLIERS[kind];
  const { body, wings } = look.make(seed);
  const [left, right] = [part(wings, look.wings), part(wings, look.wings)];
  right.scale.z = -1;
  for (const wing of [left, right]) {
    wing.position.y = kind === "damselfly" ? 0.016 : 0.004;
    if (look.wings === CLEAR) wing.castShadow = false;
  }
  group.add(part(body, DULL), left, right);

  const perches = new Map<number, { key: string; layout: Layout; water: number | undefined; perch: Perch | undefined }>();
  const here = new THREE.Vector3(Infinity, 0, 0);
  const goal = new THREE.Vector3();
  const from = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  let landed: Perch | undefined;
  let flight: { gone: number; takes: number } | undefined;

  /** The plant whose turn it is, or the next one that is still there. */
  const choose = (time: number, { items, layout, water, away }: Place): Perch | undefined => {
    const first = restAt(rests, time);
    for (let i = 0; i < rests.on.length; i++) {
      const id = rests.on[(first + i) % rests.on.length]!;
      const item = items.find((one) => one.id === id && id !== away);
      if (!item) continue;
      const key = [...Object.values(placementOf(item)), Math.round(looksAge(item) / 3_600_000)].join();
      let known = perches.get(id);
      if (known?.key !== key || known.layout !== layout || known.water !== water) {
        known = { key, layout, water, perch: perchOn(item, layout.ground, seed, water, rests.drinks) };
        perches.set(id, known);
      }
      if (known.perch) return known.perch;
    }
    return undefined;
  };

  const fold = (angle: number) => {
    left.rotation.x = -angle;
    right.rotation.x = angle;
  };

  return {
    group,
    rate: RATE.other,
    arrange() {},
    step(time, seconds, place) {
      const perch = choose(time, place);
      // With every plant gone it stays in the air no longer than it takes to look for the ground.
      if (!perch) {
        group.visible = false;
        here.set(Infinity, 0, 0);
        landed = undefined;
        return "still";
      }
      group.visible = true;
      goal.set(...perch.at).addScaledVector(Y.set(...perch.up), 0.002);
      goal.y += place.shift(goal.x, goal.z);
      const risen = landed === perch && !flight ? goal.y - here.y : 0;
      here.y += risen;
      if (perch !== landed) {
        const distance = here.distanceTo(goal);
        landed = perch;
        // A leaf that grew a little takes its guest along.
        if (distance > 0.03 && Number.isFinite(distance) && seconds > 0) {
          flight = { gone: 0, takes: 1.6 + distance * 1.8 };
          from.copy(here);
        } else {
          flight = undefined;
          here.copy(goal);
        }
      }
      if (flight) {
        flight.gone += seconds;
        const t = Math.min(flight.gone / flight.takes, 1);
        const eased = smooth(t);
        const before = here.clone();
        here.lerpVectors(from, goal, eased);
        const lively = Math.sin(t * Math.PI);
        here.y += lively * (0.28 + 0.05 * Math.sin(flight.gone * 7));
        here.x += lively * 0.06 * Math.sin(flight.gone * 4.1);
        here.z += lively * 0.06 * Math.cos(flight.gone * 3.3);
        const { vessel } = place.layout.ground.soil;
        const inside = insideAt(vessel, here.y) - 0.09;
        [here.x, here.z] = pullIn(vessel, here.x, here.z, inside);
        X.subVectors(here, before).setY(0);
        if (X.lengthSq() > 1e-10) {
          X.normalize();
          turn.setFromAxisAngle(Y.set(0, 1, 0), Math.atan2(-X.z, X.x));
          group.quaternion.slerp(turn, 1 - Math.exp(-8 * seconds));
        }
        group.position.copy(here);
        fold(0.35 + 0.85 * Math.sin(flight.gone * 38));
        if (t < 1) return "gliding";
        flight = undefined;
        return "gliding";
      }
      group.position.copy(here);
      const flat = Math.hypot(perch.up[0], perch.up[1] + 0.8, perch.up[2]);
      const up: Vec3 = [perch.up[0] / flat, (perch.up[1] + 0.8) / flat, perch.up[2] / flat];
      const [cos, sin] = [Math.cos(perch.outward), Math.sin(perch.outward)];
      const across = cos * up[0] + sin * up[2];
      const forward = X.set(cos - up[0] * across, -up[1] * across, sin - up[2] * across).normalize().toArray() as unknown as Vec3;
      facing({ forward, up }, turn);
      const turning = group.quaternion.angleTo(turn) > 0.02 && seconds > 0;
      if (turning) group.quaternion.slerp(turn, 1 - Math.exp(-6 * seconds));
      else group.quaternion.copy(turn);
      const beat = ((time + (seed % 97)) % BREATH) / OPENING;
      fold(look.closed + (beat < 1 ? (look.open - look.closed) * Math.sin(beat * Math.PI) ** 2 : 0));
      return turning ? "gliding" : beat < 1 ? "moving" : "still";
    },
  };
}

/** Sits in the moss. By day there is little of it to see. */
function glowing({ seed, spot: [x, z] }: Extract<Visitor, { spot: unknown }>): Creature {
  const group = new THREE.Group();
  const light = createGlow(1, { halo: [0.5, 1, 0.36], heart: [0.86, 1, 0.62], size: 0.42 });
  // The light is at its tail.
  light.positions.setXYZ(0, -0.05, 0.02, 0);
  group.add(part(glowWorm(seed), DULL), light.points);
  group.rotation.y = (seed % 628) / 100;
  let foot = 0;
  return {
    group,
    rate: RATE.snail,
    arrange({ surface }) {
      foot = lay(surface, [[x, z]])[0]![1];
    },
    step(time, _, { dark, hand, water, shift }) {
      const y = foot + shift(x, z);
      group.position.set(x, y, z);
      const covered = (water !== undefined && y < water) || (hand && Math.hypot(hand.x - x, hand.z - z) < hand.radius);
      const beat = ((time + (seed % 89)) % SHINES) / DIMS;
      const glow = covered ? 0 : ease(DUSK.from, DUSK.to, dark) * (beat < 1 ? 1 - 0.55 * Math.sin(beat * Math.PI) ** 2 : 1);
      group.visible = !covered;
      light.points.visible = glow > 0;
      const before = light.glows.getX(0);
      light.glows.setX(0, glow);
      light.glows.needsUpdate = true;
      return Math.abs(before - glow) > 0.002 ? "moving" : "still";
    },
  };
}

/** Changes when a plant does in a way that matters to a walker. */
const keyOf = (items: readonly Item[]): string =>
  items
    .filter(({ kind }) => isPlant(kind))
    .map((item) => [item.id, ...Object.values(placementOf(item)), isCover(item) ? Math.round(looksAge(item) / 7_200_000) : 0].join())
    .join(" ");

/** Draws today's visitors. They are kept apart from the items, so nothing the player does can touch them. */
export class VisitorsView {
  readonly group = new THREE.Group();
  /** How dark it is, from 0 by day to 1 at night. */
  dark = 0;
  private creatures: { creature: Creature; next: number; since: number }[] = [];
  private place: Place | undefined;
  private key = "";
  /** A surface worked out beforehand, for when it is first needed. */
  private ready: { key: string; layout: Layout; surface: Surface } | undefined;
  /** The next surface, while it is being worked out. */
  private work: { key: string; layout: Layout; steps: Generator<void, Surface> } | undefined;

  /** Works out what the visitors will walk on, a little at a time. */
  *prepare(state: JarState, layout: Layout): Generator<void> {
    const items = [...state.items];
    const key = keyOf(items);
    this.ready = { key, layout, surface: yield* layingSurface(layout, items) };
  }

  /** Where one of those shown is, or undefined when it is not to be seen. */
  placeOf(at: number): THREE.Vector3 | undefined {
    const group = this.creatures[at]?.creature.group;
    return group?.visible ? group.position : undefined;
  }

  /** Shows these visitors, already in their places. */
  show(visitors: readonly Visitor[]): void {
    for (const { creature } of this.creatures) {
      creature.group.traverse((one) => {
        if (one instanceof THREE.Mesh || one instanceof THREE.Points) (one.geometry as THREE.BufferGeometry).dispose();
        // Every light has a material of its own.
        if (one instanceof THREE.Points) (one.material as THREE.Material).dispose();
      });
      this.group.remove(creature.group);
    }
    this.creatures = visitors.map((visitor) => ({
      creature: "rests" in visitor ? resting(visitor) : "walk" in visitor ? walker(visitor) : glowing(visitor),
      next: 0,
      since: -1,
    }));
    for (const { creature } of this.creatures) this.group.add(creature.group);
    // They start on the surface that was prepared for them, or on the one that is there.
    if (this.place) for (const { creature } of this.creatures) creature.arrange(this.place);
  }

  /**
   * Moves everyone on, and returns whether the picture has to be drawn. `time`
   * is in seconds since the day began. `stirred` says that something in the jar
   * has changed.
   */
  step(state: JarState, layout: Layout, held: Item | undefined, time: number, stirred: boolean, water?: number): boolean {
    if (this.creatures.length === 0) return false;
    let changed = stirred || (this.place !== undefined && this.place.water !== water);
    if (stirred || this.work || !this.place) changed = this.survey(state, layout, held) || changed;
    const place = this.place!;
    place.water = water;
    place.dark = this.dark;
    let draw = false;
    for (const one of this.creatures) {
      if (time < one.next && !changed) continue;
      const seconds = one.since < 0 ? 0 : Math.min(Math.max(time - one.since, 0), 0.25);
      one.since = time;
      const state = one.creature.step(time, seconds, place);
      // Someone at rest is asked again only so often as it takes to set off without being late.
      const rate = state === "moving" ? one.creature.rate : 5;
      one.next = state === "gliding" ? 0 : (Math.floor(time * rate + 0.001) + 1) / rate;
      if (state !== "still") draw = true;
    }
    return draw;
  }

  /**
   * Notices what has changed in the jar. Working out the surface takes too long
   * for one frame, so while the player is busy the visitors keep to the old one,
   * raised or lowered with the ground. Returns whether the new one is there.
   */
  private survey(state: JarState, layout: Layout, held: Item | undefined): boolean {
    const items = state.items.filter(({ id }) => id !== held?.id).map((item) => ({ ...item }));
    const key = keyOf(items);
    const hand = held && { x: held.x, z: held.z, radius: reachOf(held) + 0.04 };
    const { place, ready } = this;
    const done = (surface: Surface) => {
      this.key = key;
      this.work = this.ready = undefined;
      this.place = { surface, layout, items, feet: feetOf(items), water: place?.water, dark: this.dark, hand, away: held?.id, shift: () => 0 };
      for (const { creature } of this.creatures) creature.arrange(this.place);
      return true;
    };
    if (ready?.key === key && ready.layout === layout) return done(ready.surface);
    if (!place) return done(surfaceOf(layout, items));
    place.hand = hand;
    place.away = held?.id;
    if (key === this.key && layout === place.layout) {
      this.work = undefined;
      place.items = items;
      place.shift = () => 0;
      return false;
    }
    const old = place.layout.tops;
    place.shift = (x, z) => groundHeight(layout.tops, x, z) - groundHeight(old, x, z);
    if (this.work?.key !== key || this.work.layout !== layout) {
      this.work = { key, layout, steps: layingSurface(layout, items) };
      // While plants grow before the player's eyes, the next frame would already want another one.
      return false;
    }
    const started = performance.now();
    do {
      const { done: finished, value } = this.work.steps.next();
      if (finished) return done(value);
    } while (performance.now() - started < SURVEY_BUDGET);
    return false;
  }
}
