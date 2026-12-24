import * as THREE from "three";
import type { NightGlowKind } from "../landscape";
import { createRandom, deriveSeed, type Random } from "../sim/random";
import { soilHeight, type Soil } from "../sim/soil";
import type { JarState } from "../sim/state";
import { fromCore, innerRadiusAt } from "../sim/vessel";
import { createGlow, type GlowLook } from "./glow";

/** Something that stands in the jar, as it is drawn. */
export interface Thing {
  kind: string;
  mesh: THREE.Mesh;
}

/** What the lights need to know to find their places. */
export interface Ground {
  soil: Soil;
  water: number | undefined;
  seed: number;
  things: readonly Thing[];
}

interface Spot {
  x: number;
  y: number;
  z: number;
  bright: number;
  /** A time of its own, as an angle. */
  phase: number;
  /** Those that belong together, such as two eyes. */
  group: number;
}

interface Kind {
  look: GlowLook;
  most: number;
  /** The light that all of them throw on what is behind the jar. */
  color: string;
  place(ground: Ground, random: Random, add: (spot: Spot) => void): void;
  /** How bright one is, from 0 to 1. At 0 seconds it is as it is best seen, for pictures and for whoever wants no movement. */
  shine(spot: Spot, time: number, groups: number): number;
  /** Where it has drifted to. */
  drift?(spot: Spot, time: number, target: THREE.Vector3): void;
}

const TURN = Math.PI * 2;
/** Slow and soft, and never quite out. */
const breathe = ({ phase }: Spot, time: number, pace: number) => 0.8 + 0.2 * Math.cos(time * pace + phase);
/** The side from which the jar is first seen: towards the viewer, and to the right. */
const sidesOf = ({ vessel }: Soil) => {
  const { azimuth } = vessel.view;
  return { front: { x: Math.sin(azimuth), z: Math.cos(azimuth) }, right: { x: Math.cos(azimuth), z: -Math.sin(azimuth) } };
};
const inside = ({ vessel }: Soil, x: number, y: number, z: number, clear: number) => fromCore(vessel, x, z) < innerRadiusAt(vessel, y) - clear;
/** How far the ground rises or falls within this distance. */
const uneven = (soil: Soil, x: number, z: number, reach: number) => {
  const here = soilHeight(soil, x, z);
  return Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => Math.abs(soilHeight(soil, x + a! * reach, z + b! * reach) - here)));
};
/** Any place in the jar. */
const anywhere = ({ vessel: { half } }: Soil, random: Random) => [(random() * 2 - 1) * half.x, (random() * 2 - 1) * half.z] as const;

/** Places on the surface of something, a little out of it. `keep` says which will do, by how far up it is from 0 to 1. */
function onSurface({ mesh }: Thing, random: Random, tries: number, keep: (up: number, at: THREE.Vector3) => boolean, add: (at: THREE.Vector3) => void, clear = 0.008): void {
  const { position, normal } = mesh.geometry.attributes;
  if (!position || !normal) return;
  mesh.updateWorldMatrix(true, false);
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox!;
  const at = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i < tries; i++) {
    const which = Math.floor(random() * position.count);
    at.fromBufferAttribute(position, which);
    const up = (at.y - min.y) / Math.max(max.y - min.y, 1e-6);
    out.fromBufferAttribute(normal, which).transformDirection(mesh.matrixWorld);
    at.applyMatrix4(mesh.matrixWorld).addScaledVector(out, clear);
    if (keep(up, at)) add(at);
  }
}

const KINDS: Record<NightGlowKind, Kind> = {
  /** The moon lies in every flooded field at once. */
  moons: {
    look: { halo: [0.42, 0.56, 0.86], heart: [0.62, 0.66, 0.66], size: 0.5, disc: 0.29, nearer: 0.14 },
    most: 6,
    color: "#a9c4f5",
    place({ soil, things }, random, add) {
      const { right } = sidesOf(soil);
      const steps: { height: number; y: number; places: number; best: number; x: number; z: number }[] = [];
      for (let i = 0; i < 2500; i++) {
        const [x, z] = anywhere(soil, random);
        const height = soilHeight(soil, x, z);
        if (!inside(soil, x, height, z, 0.12) || uneven(soil, x, z, 0.08) > 0.012) continue;
        const near = Math.min(...things.map(({ mesh: { position } }) => Math.hypot(position.x - x, position.z - z)), 0.3);
        // One above the other, as the moon stands for whoever looks, and in open water.
        const good = near - 0.25 * Math.abs(x * right.x + z * right.z - 0.2);
        let step = steps.find((one) => Math.abs(one.height - height) < 0.1);
        if (!step) steps.push((step = { height, y: height, places: 0, best: -Infinity, x, z }));
        step.places++;
        if (good > step.best) Object.assign(step, { best: good, x, y: height, z });
      }
      for (const { x, y, z } of steps.filter(({ places }) => places > 12)) add({ x, y: y + 0.012, z, bright: 0.85, phase: 0, group: 0 });
    },
    shine: (spot, time) => spot.bright * breathe(spot, time, 0.8),
  },
  /** Still water full of stars. */
  stars: {
    look: { halo: [0.8, 1, 1.5], heart: [1.4, 1.4, 1.4], size: 0.11 },
    most: 170,
    color: "#a9c4f5",
    place({ soil, water }, random, add) {
      if (water === undefined) return;
      for (let i = 0; i < 1500; i++) {
        const [x, z] = anywhere(soil, random);
        if (soilHeight(soil, x, z) > water - 0.002 || !inside(soil, x, water, z, 0.04)) continue;
        add({ x, y: water + 0.004, z, bright: 0.12 + 0.88 * random() ** 4, phase: random() * TURN, group: 0 });
      }
    },
    shine: (spot, time) => spot.bright * (0.78 + 0.22 * Math.cos(time * (0.7 + spot.phase * 0.2) + spot.phase)),
  },
  /** Pale lights wander over the marsh and are never where one looks for them. */
  wisps: {
    look: { halo: [0.45, 1.5, 1.4], heart: [1, 1.3, 1.2], size: 0.85 },
    most: 4,
    color: "#6fd8cc",
    place({ soil, water }, random, add) {
      const low = water ?? 0;
      const taken: Spot[] = [];
      for (let i = 0; i < 600 && taken.length < 4; i++) {
        const [x, z] = anywhere(soil, random);
        const y = Math.max(soilHeight(soil, x, z), low) + 0.2 + random() * 0.2;
        if (!inside(soil, x, y, z, 0.22) || taken.some((one) => Math.hypot(one.x - x, one.z - z) < 0.55)) continue;
        const spot = { x, y, z, bright: 0.85 + 0.15 * random(), phase: (taken.length / 4) * TURN, group: taken.length };
        taken.push(spot);
        add(spot);
      }
    },
    shine: ({ bright, phase }, time) => bright * (0.62 + 0.38 * Math.cos(time * 0.32 + (time === 0 ? 0 : phase))),
    drift({ x, y, z, phase }, time, target) {
      target.set(x + 0.13 * Math.sin(time * 0.21 + phase), y + 0.035 * Math.sin(time * 0.5 + phase * 2), z + 0.13 * Math.sin(time * 0.17 + phase * 3));
    },
  },
  /** Glow-worms sit on the wet banks of a gully. */
  worms: {
    look: { halo: [0.12, 1, 1.7], heart: [1, 1.4, 1.5], size: 0.14 },
    most: 130,
    color: "#4fb4e8",
    place({ soil, water = 0 }, random, add) {
      for (let i = 0; i < 6000; i++) {
        const [x, z] = anywhere(soil, random);
        const y = soilHeight(soil, x, z);
        if (y < water + 0.02 || uneven(soil, x, z, 0.06) < 0.05 || !inside(soil, x, y, z, 0.06) || random() > 0.3) continue;
        add({ x, y: y + 0.014, z, bright: 0.35 + 0.65 * random() ** 2, phase: random() * TURN, group: 0 });
      }
    },
    shine: (spot, time) => spot.bright * breathe(spot, time, 0.5),
  },
  /** Old wood that glows by itself, as it does where a honey fungus lives in it. */
  foxfire: {
    look: { halo: [0.2, 1.3, 0.65], heart: [0.5, 1.2, 0.7], size: 0.17 },
    most: 200,
    color: "#5fe0a0",
    place({ things }, random, add) {
      const woods = things.filter(({ kind }) => kind === "wood");
      for (const wood of woods) {
        let left = Math.floor(200 / woods.length);
        onSurface(
          wood,
          random,
          3000,
          // In patches, and more of it near the ground, where it is damp.
          (up, at) => Math.sin(at.x * 17 + 1) + Math.sin(at.y * 23) + Math.sin(at.z * 19 + 2) > 0.5 && up < 0.8 && random() > up && left-- > 0,
          ({ x, y, z }) => add({ x, y, z, bright: 0.25 + 0.6 * random() ** 2, phase: x * 3 + z * 2, group: 0 }),
        );
      }
    },
    shine: (spot, time) => spot.bright * breathe(spot, time, 0.35),
  },
  /** Somebody looks out from the dark under a root or a fern, blinks, and looks out elsewhere. */
  eyes: {
    look: { halo: [0.5, 0.34, 0.08], heart: [1, 0.82, 0.36], size: 0.1, disc: 0.36 },
    most: 6,
    color: "#ffcf6a",
    place({ soil, things }, random, add) {
      const { front, right } = sidesOf(soil);
      const { view } = soil.vessel;
      const eye = new THREE.Vector3().setFromSphericalCoords(6, 1.2, view.azimuth).add(new THREE.Vector3(0, view.at.y, 0));
      const ray = new THREE.Raycaster();
      const at = new THREE.Vector3();
      const meshes = things.filter(({ kind }) => kind !== "ornament").map(({ mesh }) => mesh);
      let group = 0;
      for (let i = 0; i < 60 && group < 3 && meshes.length > 0; i++) {
        const { position } = meshes[Math.floor(random() * meshes.length)]!;
        const [aside, ahead] = [(random() * 2 - 1) * 0.4, (random() * 2 - 1) * 0.3];
        const [x, z] = [position.x + right.x * aside + front.x * ahead, position.z + right.z * aside + front.z * ahead];
        at.set(x, soilHeight(soil, x, z) + 0.085, z);
        if (!inside(soil, x, at.y, z, 0.2)) continue;
        // To be seen from the front, with something dark right behind.
        const away = eye.distanceTo(at);
        ray.set(eye, at.clone().sub(eye).normalize());
        const first = ray.intersectObjects(meshes, false)[0]?.distance;
        if (first === undefined || first < away + 0.02 || first > away + 0.3) continue;
        for (const side of [-1, 1]) add({ x: x + right.x * 0.03 * side, y: at.y, z: z + right.z * 0.03 * side, bright: 0.95, phase: 0, group });
        group++;
      }
    },
    shine({ group, bright }, time, groups) {
      const [stays, away] = [9, 4];
      const turn = Math.floor(time / (stays + away));
      const since = time - turn * (stays + away);
      if (groups === 0 || turn % groups !== group || since > stays) return 0;
      // Two blinks, the second soon after the first.
      const blink = [3.4, 6.2, 6.6].some((at) => Math.abs(since - at) < 0.09);
      const comes = time < 1 ? 1 : Math.min(since / 0.8, (stays - since) / 0.5, 1);
      return blink ? 0 : bright * comes;
    },
  },
  /** All the fireflies in the mangroves flash as one, as they do along some rivers. */
  chorus: {
    look: { halo: [1.2, 1.5, 0.3], heart: [1.2, 1.3, 0.8], size: 0.24 },
    most: 110,
    color: "#dcec7a",
    place({ things }, random, add) {
      const trees = things.filter(({ kind }) => kind === "mangrove");
      for (const tree of trees) {
        let left = Math.floor(110 / trees.length);
        onSurface(tree, random, 1000, (up) => up > 0.5 && left-- > 0, ({ x, y, z }) => add({ x, y, z, bright: 0.35 + 0.65 * random(), phase: random() * 0.35, group: 0 }), 0.03);
      }
    },
    shine({ bright, phase }, time) {
      // Up in a moment and slowly out again, once in three seconds.
      const since = time === 0 ? 0 : (((time - phase) % 3) + 3) % 3;
      return bright * (0.2 + 0.8 * (since > 2.7 ? (since - 2.7) / 0.3 : Math.exp(-since * 1.7)));
    },
  },
};

export interface NightGlow {
  points: THREE.Points;
  color: string;
  /** Finds its places anew, after something in the jar has changed. */
  settle(ground: Ground): void;
  /** How brightly it glows, from 0 to 1, at this time in seconds. */
  glow(strength: number, time: number): void;
  /** One place in the middle of it, for the light that it throws. */
  middles(): THREE.Vector3[];
}

/** What only the nights of a landscape have. Like fireflies and plankton, it lights nothing around it, so it costs next to nothing. */
export function createNightGlow(kind: NightGlowKind): NightGlow {
  const { look, most, color, place, shine, drift } = KINDS[kind];
  const { points, positions, glows } = createGlow(most, look);
  let spots: Spot[] = [];
  let groups = 0;
  const at = new THREE.Vector3();
  points.visible = false;
  return {
    points,
    color,
    settle(ground) {
      spots = [];
      place(ground, createRandom(deriveSeed(ground.seed, 0x916)), (spot) => void (spots.length < most && spots.push(spot)));
      groups = Math.max(0, ...spots.map(({ group }) => group + 1));
      spots.forEach(({ x, y, z }, i) => positions.setXYZ(i, x, y, z));
      positions.needsUpdate = true;
      for (let i = spots.length; i < most; i++) glows.setX(i, 0);
    },
    glow(strength, time) {
      points.visible = strength > 0 && spots.length > 0;
      if (!points.visible) return;
      spots.forEach((spot, i) => {
        glows.setX(i, strength * shine(spot, time, groups));
        if (!drift) return;
        drift(spot, time, at);
        positions.setXYZ(i, at.x, at.y, at.z);
        positions.needsUpdate = true;
      });
      glows.needsUpdate = true;
    },
    middles() {
      // Eyes only look.
      if (spots.length === 0 || kind === "eyes") return [];
      const middle = spots.reduce((sum, { x, y, z }) => sum.add(at.set(x, y, z)), new THREE.Vector3());
      return [middle.divideScalar(spots.length)];
    },
  };
}

/** What stands in a jar, with how it is drawn. */
export function thingsIn({ items }: Pick<JarState, "items">, drawn: THREE.Group): Thing[] {
  const kinds = new Map(items.map(({ id, kind }) => [id, kind as string]));
  return drawn.children.flatMap((mesh) => {
    const kind = kinds.get(mesh.userData.id as number);
    return kind !== undefined && mesh instanceof THREE.Mesh ? [{ kind, mesh: mesh as THREE.Mesh }] : [];
  });
}
