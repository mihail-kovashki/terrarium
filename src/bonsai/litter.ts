import * as THREE from "three";
import type { PotName } from "../sim/bonsai/pots";
import { TRAY_WALL, TRAYS } from "../sim/bonsai/tray";
import { LOBES } from "../sim/bonsai/shape";
import { groundHeight, type Ground } from "../sim/ground";
import { ease, lerp } from "../sim/math";
import { createRandom, deriveSeed } from "../sim/random";
import { fromCore } from "../sim/vessel";
import { standOf } from "./pot";

const MOST = 190;
/** They lie around the tree up to this far, most of them close to it. */
const WIDE = 1.05;
const COLORS = ["#c8641c", "#a8301c", "#d8942c", "#8e2018", "#bb4a1e", "#cf7a22"];
/** What lay under the snow is brown. */
const BROWN = new THREE.Color("#5a3a26");

/** What lies there: leaves with lobes or without, or petals. */
const KINDS = {
  lobed: { colors: COLORS, outline: LOBES, size: 1 },
  plain: { colors: COLORS, outline: [[0, -0.5, 0.05], [-0.2, -0.2, 0], [-0.2, 0.15, 0.03], [0, 0.55, 0.12], [0.2, 0.15, 0.03], [0.2, -0.2, 0], [0, -0.5, 0.05]] as typeof LOBES, size: 1 },
  petals: { colors: ["#f3d3db", "#f8e4e8", "#ecc0cc"], outline: [[0, -0.5, 0.05], [-0.3, 0, 0], [-0.26, 0.4, -0.06], [0, 0.32, 0], [0.26, 0.4, -0.06], [0.3, 0, 0], [0, -0.5, 0.05]] as typeof LOBES, size: 0.55 },
} as const;

function shape(outline: typeof LOBES): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  // Dry leaves curl up at their tips.
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, ...outline.flatMap(([aside, ahead, down]) => [aside, down * 1.4, ahead])], 3));
  geometry.setIndex(outline.slice(1).flatMap((_, i) => [0, i + 1, i + 2]));
  geometry.computeVertexNormals();
  return geometry;
}

/** How high it is at a place in or around the pot, or undefined where nothing would stay lying. */
function floorAt({ ground, pot }: Place, x: number, z: number): number | undefined {
  const vessel = TRAYS[pot];
  const { innerRadius, baseReach, base } = vessel;
  const off = fromCore(vessel, x, z);
  if (off < innerRadius - 0.03) return groundHeight(ground, x, z);
  if (off < innerRadius + TRAY_WALL + 0.06) return undefined;
  if (off < baseReach! - 0.02) return standOf(pot);
  return off < baseReach! + 0.04 ? undefined : -base!;
}

/** Where a tree stands, and what is around its foot. */
export interface Place {
  foot: THREE.Vector3;
  ground: Ground;
  pot: PotName;
}

/** The leaves that have fallen, on the moss, the stand and the table. As in the jars they belong to the season, so nothing of them is kept. They are placed from the foot of the tree. */
export function createLitter(seed: number, place: Place, kind: keyof typeof KINDS, down: (year: number) => number) {
  const { foot, pot } = place;
  const { colors, outline, size: whole } = KINDS[kind];
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(shape(outline), material, MOST);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const random = createRandom(deriveSeed(seed, 71));
  const up = new THREE.Vector3();
  const lies = Array.from({ length: MOST }, (_, i) => {
    const [way, away, turn, size, shade, lean] = [random() * Math.PI * 2, random() ** 0.62 * WIDE, random() * Math.PI * 2, lerp(0.045, 0.068, random()), lerp(0.75, 1.1, random()), random()];
    const [x, z] = [foot.x + Math.cos(way) * away, foot.z + Math.sin(way) * away * 0.85];
    const y = floorAt(place, x, z);
    if (y === undefined) return undefined;
    const slope = 0.02;
    const flat = floorAt(place, x + slope, z) === undefined || floorAt(place, x, z + slope) === undefined || y <= standOf(pot);
    if (flat) up.set(0, 1, 0);
    else up.set(y - floorAt(place, x + slope, z)!, slope, y - floorAt(place, x, z + slope)!).normalize();
    up.x += Math.sin(turn * 3) * 0.2 * lean;
    up.z += Math.cos(turn * 5) * 0.2 * lean;
    const turned = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, up.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turn));
    return { at: new THREE.Vector3(x, y + 0.004 + 0.006 * lean, z).sub(foot), turned, size, order: i / MOST, color: new THREE.Color(colors[Math.floor(random() * colors.length)]).multiplyScalar(shade) };
  }).filter((one) => one !== undefined);
  mesh.count = lies.length;
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  let [share, shown] = [1, 0];
  return {
    mesh,
    /** The part of them that there is on this tree. */
    set share(value: number) {
      if (value === share) return;
      share = value;
      this.show(shown);
    },
    /** Lays out as many as lie there at this time of the year. */
    show(year: number): void {
      shown = year;
      const amount = down(year) * share;
      mesh.visible = amount > 0;
      if (!mesh.visible) return;
      const old = kind === "petals" ? 0 : ease(2.3, 3, year);
      lies.forEach(({ at, turned, size, order, color: own }, i) => {
        mesh.setMatrixAt(i, matrix.compose(at, turned, scale.setScalar(size * whole * ease(order * 0.95, order * 0.95 + 0.05, amount))));
        mesh.setColorAt(i, color.copy(own).lerp(BROWN, old * 0.7));
      });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
