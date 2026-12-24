import * as THREE from "three";
import type { Landscape } from "../landscape";
import type { JarState } from "../sim/state";

type Place = readonly [x: number, y: number, z: number];
/** Something that shines: a flame, or a square or round window that looks towards `turn`. */
interface Shine {
  shape: "flame" | "square" | "round";
  at: Place;
  size?: readonly [wide: number, high: number];
  turn?: number;
}
/** What shines in each model that has a light, and from where it lights up its surroundings. All from the foot of the model. */
const LIT: ReadonlyMap<string, { shines: readonly Shine[]; from: Place; strength: number }> = new Map([
  ["ornament-lantern-tall", { shines: [{ shape: "flame", at: [0, 0.342, 0] }], from: [0, 0.342, 0], strength: 0.6 }],
  ["ornament-lantern-snow", { shines: [{ shape: "flame", at: [0, 0.19, 0] }], from: [0, 0.19, 0], strength: 0.6 }],
  [
    "ornament-cottage-thatched",
    {
      shines: [
        { shape: "square", at: [0.088, 0.128, 0.1285], size: [0.066, 0.056] },
        { shape: "square", at: [0.1885, 0.14, 0.052], size: [0.048, 0.05], turn: Math.PI / 2 },
      ],
      // A little way out of the window, so that the wall around it doesn't get it all.
      from: [0.12, 0.13, 0.26],
      strength: 0.32,
    },
  ],
  [
    "ornament-lighthouse-standing",
    {
      // The panes of its lamp room, between eight bars.
      shines: Array.from({ length: 8 }, (_, i): Shine => {
        const turn = (i / 8) * 2 * Math.PI;
        return { shape: "square", at: [0.013 + Math.sin(turn) * 0.0432, 0.725, Math.cos(turn) * 0.0432], size: [0.0245, 0.072], turn };
      }),
      from: [0.013, 0.725, 0],
      strength: 1,
    },
  ],
  [
    "ornament-cottage-stump",
    { shines: [{ shape: "round", at: [0.118, 0.198, 0.1063], size: [0.052, 0.052], turn: 0.838 }], from: [0.22, 0.17, 0.2], strength: 0.32 },
  ],
  [
    "ornament-windmill-stone",
    { shines: [{ shape: "square", at: [0, 0.215, 0.1135], size: [0.036, 0.04] }], from: [0.03, 0.2, 0.25], strength: 0.32 },
  ],
]);
/** Plants that light up what stands around them, with the colour of their light and how high it sits. */
const GLOWING: ReadonlyMap<string, { color: THREE.Color; height: number; strength: number }> = new Map([
  ["glowcap", { color: new THREE.Color("#6fe6dc"), height: 0.3, strength: 0.42 }],
]);
/** More would cost time for every point on the screen. Any further ones still show their flame. */
const LIGHTS = 3;
const FLAME = new THREE.Color("#ffb65c");
const UP = new THREE.Vector3(0, 1, 0);

export interface Lamps {
  group: THREE.Group;
  /** They come on as it gets dark. */
  dress(look: Pick<Landscape, "fill">): void;
  /** Keeps the light in the lamps as they are moved about. */
  follow(items: THREE.Group, state: JarState): void;
}

/** The light of lanterns, windows and glowing plants. The lights are always there, because adding one later makes every material start again. */
export function createLamps(): Lamps {
  const group = new THREE.Group();
  const lights = Array.from({ length: LIGHTS }, () => {
    const light = new THREE.PointLight(FLAME, 0, 1.9, 1.7);
    group.add(light);
    return light;
  });
  const shines: THREE.Mesh[] = [];
  const sideways = new THREE.Quaternion();
  const across = new THREE.Vector3();
  const shapes = {
    flame: new THREE.SphereGeometry(0.026, 12, 8).scale(1, 1.25, 1),
    square: new THREE.PlaneGeometry(),
    round: new THREE.CircleGeometry(0.5, 20),
  };
  const material = new THREE.MeshBasicMaterial({ color: FLAME, toneMapped: false });
  let dark = 0;

  return {
    group,
    dress({ fill }) {
      dark = 1 - THREE.MathUtils.smoothstep(fill, 0.25, 0.6);
      material.color.copy(FLAME).multiplyScalar(0.35 + 0.65 * dark);
    },
    follow(items, state) {
      const lit = new Map<number, string>();
      for (const { id, model } of state.items) if (model !== null && LIT.has(model)) lit.set(id, model);
      let used = 0;
      let shining = 0;
      for (const mesh of lit.size > 0 ? items.children : []) {
        const lamp = LIT.get(lit.get(mesh.userData.id as number) ?? "");
        if (!lamp) continue;
        for (const { shape, at, size = [1, 1], turn = 0 } of lamp.shines) {
          const shine = (shines[shining++] ??= new THREE.Mesh(shapes[shape], material));
          group.add(shine);
          shine.geometry = shapes[shape];
          // By day a window is only glass.
          shine.visible = shape === "flame" || dark > 0;
          shine.position.set(...at).applyMatrix4(mesh.matrixWorld);
          shine.quaternion.copy(mesh.quaternion).multiply(sideways.setFromAxisAngle(UP, turn));
          shine.scale.copy(mesh.scale).multiply(across.set(size[0], size[1], 1));
        }
        const light = lights[used++];
        if (!light) continue;
        light.color.copy(FLAME);
        light.position.set(...lamp.from).applyMatrix4(mesh.matrixWorld);
        light.intensity = lamp.strength * dark * mesh.scale.y;
      }
      for (let i = shining; i < shines.length; i++) shines[i]!.visible = false;
      // Lanterns and windows come first. The biggest of the glowing plants get what is left.
      const glowing = state.items.filter(({ kind }) => GLOWING.has(kind)).sort((a, b) => b.scale - a.scale);
      for (const { id, kind, scale } of used < LIGHTS ? glowing.slice(0, LIGHTS - used) : []) {
        const mesh = items.children.find((child) => child.userData.id === id);
        if (!mesh) continue;
        const { color, height, strength } = GLOWING.get(kind)!;
        const light = lights[used++]!;
        light.color.copy(color);
        light.position.copy(mesh.position).y += height * scale;
        light.intensity = strength * dark * scale;
      }
      for (let i = used; i < lights.length; i++) lights[i]!.intensity = 0;
    },
  };
}
