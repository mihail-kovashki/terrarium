import * as THREE from "three";
import { groundHeight, type Ground } from "../sim/ground";
import { createRandom, deriveSeed, type Random } from "../sim/random";
import { soilHeight } from "../sim/soil";
import { pullIn, type Vessel } from "../sim/vessel";
import { scatterIn } from "./around";
import { leafShape } from "./scatter";
import type { Strewn } from "./seasons";
import { smooth } from "../sim/math";

/** One thing the season brings. `order` says when it comes, from 0 for the first to 1 for the last. */
interface Bit {
  x: number;
  z: number;
  order: number;
  turn: number;
  size: number;
  color: THREE.Color;
  /** Which of the colours of a place a flower has, and how light it is. */
  tone: { pick: number; light: number };
  /** Where a leaf comes from as it falls. */
  drift: { x: number; z: number; spin: number };
}

/** How much of the way between two seasons it takes one thing to come or go. */
const COMES = 0.22;
/** A leaf falls from this high. */
const FROM = 1.15;
/** Leaves that go on falling while the player is there, and how long each takes. */
const FALLING = 7;
const FALL_SECONDS = 11;
const EDGE = 0.07;

/**
 * What a season lays in the jar: fallen leaves, spring flowers and a few
 * mushrooms. It belongs to the light and not to the jar, so none of it is
 * saved, can be picked up or is in the way.
 */
export function createSeasonal(vessel: Vessel, seed: number) {
  const group = new THREE.Group();
  const kinds: Record<Laid, Kind> = {
    leaves: createKind(leafShape(), leaves(vessel, createRandom(deriveSeed(seed, 71)))),
    flowers: createKind(flowerShape(), flowers(vessel, createRandom(deriveSeed(seed, 72)))),
    carpet: createKind(flowerShape(0.055), carpet(vessel, createRandom(deriveSeed(seed, 75)))),
    mushrooms: createKind(mushroomShape(), mushrooms(vessel, createRandom(deriveSeed(seed, 73)))),
  };
  const falling = createKind(leafShape(), leaves(vessel, createRandom(deriveSeed(seed, 74)), FALLING));
  group.add(falling.mesh, ...Object.values(kinds).map(({ mesh }) => mesh));
  let shown: { strewn: Strewn; ground: Ground; water: number | undefined } | undefined;
  let amount = 0;

  return {
    group,
    /** Whether leaves are in the air. */
    get lively() {
      return amount > 0;
    },
    /** Lays things out for a moment of the year, and does nothing when they lie there already. */
    show(strewn: Strewn | undefined, ground: Ground, water?: number): void {
      const now = strewn ?? NOTHING;
      if (shown?.ground === ground && shown.water === water && same(shown.strewn, now)) return;
      if (now.petals !== shown?.strewn.petals && now.petals.length > 0) for (const name of ["flowers", "carpet"] as const) kinds[name].paint(now.petals);
      shown = { strewn: now, ground, water };
      for (const name of Object.keys(kinds) as Laid[]) {
        kinds[name].lay(ground, water, now[name], name === "leaves" ? (now.falls ? fallen : lying) : standing);
      }
    },
    /** Lets a few leaves fall. They stay where they are while the time stands still. */
    step(time: number, strewn: Strewn | undefined, ground: Ground, water?: number): void {
      // Only in autumn itself. What still lies there in winter fell long ago.
      const share = Math.min(Math.max(((strewn?.leaves ?? 0) - 0.5) / 0.5, 0), 1);
      amount = share;
      falling.lay(ground, water, share > 0 ? 1 : 0, (bit, i, _part, { height, up }) => {
        const own = time / FALL_SECONDS + i / FALLING;
        const part = own % 1;
        // It reaches the ground, lies for a while, and is gone.
        const down = Math.min(part / 0.72, 1);
        const left = 1 - down;
        const sway = Math.sin(part * 26 + i * 2) * 0.09 * Math.min(left * 4, 1);
        const flat = Math.min(left * 6, 1);
        return {
          x: bit.x + bit.drift.x * left + sway,
          y: height + FROM * left,
          z: bit.z + bit.drift.z * left + sway * 0.6,
          up: up.lerp(tumble.set(Math.sin(part * 26 + i) * 0.9, 1, Math.cos(part * 19 + i) * 0.7).normalize(), flat).normalize(),
          turn: bit.turn + part * bit.drift.spin * 3 * (down < 1 ? 1 : 0.72 / Math.max(part, 0.72)),
          size: bit.size * share * Math.min(part * 14, (1 - part) * 12, 1),
        };
      });
    },
  };
}

type Laid = Exclude<keyof Strewn, "falls" | "petals">;
const NOTHING: Strewn = { leaves: 0, falls: true, flowers: 0, mushrooms: 0, carpet: 0, petals: [] };

const tumble = new THREE.Vector3();
const same = (a: Strewn, b: Strewn) => a.leaves === b.leaves && a.falls === b.falls && a.flowers === b.flowers && a.mushrooms === b.mushrooms && a.carpet === b.carpet && a.petals === b.petals;

interface Lies {
  x: number;
  y: number;
  z: number;
  up: THREE.Vector3;
  turn: number;
  size: number;
}
type Pose = (bit: Bit, i: number, part: number, on: { height: number; up: THREE.Vector3 }) => Lies | undefined;

/** A leaf comes down from above and settles, on rocks and wood as well. */
const fallen: Pose = (bit, _, part, { height, up }) => {
  const left = (1 - part) ** 1.5;
  up.x += Math.sin(bit.turn * 3) * 0.22 + Math.sin(left * 14) * left;
  up.z += Math.cos(bit.turn * 5) * 0.22;
  return {
    x: bit.x + bit.drift.x * left,
    y: height + 0.002 + FROM * left,
    z: bit.z + bit.drift.z * left,
    up: up.normalize(),
    turn: bit.turn + bit.drift.spin * left,
    size: bit.size * Math.min(part * 5, 1),
  };
};

/** Later it goes where it lies. */
const lying: Pose = (bit, i, part, on) => {
  const there = fallen(bit, i, 1, on)!;
  return { ...there, size: there.size * part };
};

/** A flower grows out of the ground and stands almost straight. */
const standing: Pose = (bit, _, part, { height, up }) =>
  up.y < 0.75
    ? undefined
    : { x: bit.x, y: height - 0.004, z: bit.z, up: up.lerp(THREE.Object3D.DEFAULT_UP, 0.75).normalize(), turn: bit.turn, size: bit.size * part };

type Kind = ReturnType<typeof createKind>;
function createKind(geometry: THREE.BufferGeometry, bits: readonly Bit[]) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geometry, material, bits.length);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  bits.forEach(({ color }, i) => mesh.setColorAt(i, color));
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const lean = new THREE.Quaternion();
  const turned = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const up = new THREE.Vector3();
  const STEP = 0.02;
  return {
    mesh,
    /** Gives each flower one of these colours. */
    paint(petals: readonly string[]) {
      bits.forEach(({ tone: { pick, light } }, i) => mesh.setColorAt(i, new THREE.Color(petals[Math.floor(pick * petals.length)]).multiplyScalar(light)));
      mesh.instanceColor!.needsUpdate = true;
    },
    lay(ground: Ground, water: number | undefined, amount: number, pose: Pose) {
      mesh.visible = amount > 0;
      if (!mesh.visible) return;
      bits.forEach((bit, i) => {
        const part = Math.min(Math.max((amount * (1 + COMES) - bit.order) / COMES, 0), 1);
        const { x, z } = bit;
        let lies: Lies | undefined;
        if (part > 0) {
          up.set(groundHeight(ground, x - STEP, z) - groundHeight(ground, x + STEP, z), 2 * STEP, groundHeight(ground, x, z - STEP) - groundHeight(ground, x, z + STEP)).normalize();
          let height = groundHeight(ground, x, z);
          const flooded = water !== undefined && height < water;
          // Leaves float.
          if (flooded) {
            height = water;
            up.copy(THREE.Object3D.DEFAULT_UP);
          }
          // Nothing grows out of a stone or under water.
          if (pose !== standing || (!flooded && height - soilHeight(ground.soil, x, z) < 0.01)) lies = pose(bit, i, smooth(part), { height, up });
        }
        if (lies) {
          lean.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, lies.up);
          turned.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, lies.turn);
          matrix.compose(place.set(lies.x, lies.y, lies.z), lean.multiply(turned), size.setScalar(lies.size));
        } else matrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

const pick = <T>(random: Random, from: readonly T[]): T => from[Math.floor(random() * from.length)]!;
const shade = (random: Random, colors: readonly string[]) => new THREE.Color(pick(random, colors)).multiplyScalar(0.85 + random() * 0.3);

function bit(vessel: Vessel, random: Random, x: number, z: number, size: number, color: THREE.Color, tone = { pick: 0, light: 1 }): Bit {
  const [px, pz] = pullIn(vessel, x, z, vessel.innerRadius - EDGE);
  return {
    x: px,
    z: pz,
    order: random(),
    turn: random() * Math.PI * 2,
    size,
    color,
    tone,
    // Towards the middle, where there is room to fall.
    drift: { x: -px * 0.3 * random(), z: -pz * 0.3 * random(), spin: (random() - 0.5) * 9 },
  };
}

const LEAVES = ["#a8562a", "#c98a35", "#8a3f22", "#d6a545", "#b56a2c", "#93302a"];

function leaves(vessel: Vessel, random: Random, count = 150): Bit[] {
  return Array.from({ length: count }, () => {
    const [x, z] = scatterIn(vessel, random(), random(), vessel.innerRadius - EDGE);
    return bit(vessel, random, x, z, 0.055 + 0.045 * random(), shade(random, LEAVES));
  });
}

/** They grow in drifts, with a few on their own. */
function inDrifts(vessel: Vessel, random: Random, drifts: number, each: number, wide: number, make: (x: number, z: number) => Bit): Bit[] {
  return Array.from({ length: drifts }, (_, i) => {
    // Spread around the jar, so that some always stand in front.
    const angle = (i / drifts) * Math.PI * 2 + random();
    const [cx, cz] = pullIn(vessel, Math.cos(angle) * vessel.half.x * (0.35 + 0.4 * random()), Math.sin(angle) * vessel.half.z * (0.35 + 0.4 * random()), vessel.innerRadius - EDGE);
    return Array.from({ length: each }, () => {
      const [way, away] = [random() * Math.PI * 2, random() ** 0.7 * wide];
      return make(cx + Math.cos(way) * away, cz + Math.sin(way) * away);
    });
  }).flat();
}

/** What it looks like is up to the place. */
const bloom = (vessel: Vessel, random: Random, x: number, z: number, size: number) =>
  bit(vessel, random, x, z, size, new THREE.Color(), { pick: random(), light: 0.85 + random() * 0.3 });

const flowers = (vessel: Vessel, random: Random) =>
  inDrifts(vessel, random, 6, 11, 0.24, (x, z) => bloom(vessel, random, x, z, 0.75 + 0.45 * random()));
const carpet = (vessel: Vessel, random: Random) =>
  inDrifts(vessel, random, 11, 20, 0.34, (x, z) => bloom(vessel, random, x, z, 0.6 + 0.35 * random()));
const mushrooms = (vessel: Vessel, random: Random) =>
  inDrifts(vessel, random, 4, 4, 0.07, (x, z) => bit(vessel, random, x, z, 0.5 + 0.7 * random(), shade(random, ["#c98f58", "#b5743f", "#d3a878"])));

interface Mold {
  points: number[];
  colors: number[];
  index: number[];
}

function build({ points, colors, index }: Mold): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A wood anemone, one unit to ten centimetres and this high: a thin stalk, a ruff of three leaves and six petals. */
function flowerShape(high = 0.13): THREE.BufferGeometry {
  const mold: Mold = { points: [], colors: [], index: [] };
  const put = (color: THREE.Color, ...at: number[][]) => {
    const first = mold.points.length / 3;
    for (const [x, y, z] of at) {
      mold.points.push(x!, y!, z!);
      mold.colors.push(color.r, color.g, color.b);
    }
    for (let i = 1; i < at.length - 1; i++) mold.index.push(first, first + i, first + i + 1);
  };
  const [stalk, leaf, petal, heart] = ["#7c9a55", "#6f9a4c", "#ffffff", "#e8c23c"].map((color) => new THREE.Color(color)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  for (const turn of [0, Math.PI / 2]) {
    const [x, z] = [Math.cos(turn) * 0.0028, Math.sin(turn) * 0.0028];
    put(stalk, [-x, 0, -z], [x, 0, z], [x, high, z], [-x, high, -z]);
  }
  /** A kite from the middle outwards. */
  const kite = (color: THREE.Color, turn: number, y: number, from: number, long: number, wide: number, rise: number) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const at = (along: number, across: number, up: number) => [cos * along - sin * across, y + up, sin * along + cos * across];
    put(color, at(from, 0, 0), at(from + long * 0.6, wide, rise * 0.7), at(from + long, 0, rise), at(from + long * 0.6, -wide, rise * 0.7));
  };
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * Math.PI * 2;
    kite(petal, turn, high, 0.002, 0.04, 0.0125, 0.012);
    if (i % 2 === 0) for (const beside of [-0.42, 0, 0.42]) kite(leaf, turn + 0.3 + beside, high * 0.55, 0, beside ? 0.036 : 0.046, 0.009, 0.004);
  }
  put(heart, ...Array.from({ length: 6 }, (_, i) => [Math.cos(-(i / 6) * Math.PI * 2) * 0.0095, high + 0.0075, Math.sin(-(i / 6) * Math.PI * 2) * 0.0095]));
  return build(mold);
}

function mushroomShape(): THREE.BufferGeometry {
  const profile: [radius: number, height: number, shade: number][] = [
    [0.009, 0, 1.5], [0.007, 0.04, 1.6], [0.0085, 0.062, 1.4], [0.036, 0.055, 0.8], [0.038, 0.062, 0.9], [0.028, 0.08, 1], [0.012, 0.089, 1.1], [0, 0.09, 1.1],
  ];
  const mold: Mold = { points: [], colors: [], index: [] };
  const around = 12;
  profile.forEach(([radius, height, light], row) => {
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * Math.PI * 2;
      mold.points.push(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      mold.colors.push(light, light, light);
      if (row === 0 || i === around) continue;
      const [a, b] = [(row - 1) * (around + 1) + i, row * (around + 1) + i];
      mold.index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  });
  return build(mold);
}
