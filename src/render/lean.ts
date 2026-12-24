import * as THREE from "three";

/**
 * What a material can do and whether it is needed now, by the name its shader knows it by. Asked before every
 * picture, so it has to be quick.
 */
export type Abilities = Readonly<Record<string, () => boolean>>;

/** A shorter program is only made once the same has been needed for this long, so not while a jar is being planted. */
const SETTLED_MS = 2000;

/**
 * Even a finished program costs a Mac about 0.1 s the first time something is drawn with it. That goes unseen while
 * only leaves sway, so new ones wait for such a moment and come one at a time, this far apart.
 */
const APART_MS = 500;
let resting = true;
let latest = -Infinity;
/** What was drawn with before, which costs nothing any more. */
const drawnWith = new Set<string>();

/** Says whether nothing is going on that would show a picture coming late. */
export const letRest = (rests: boolean): void => void (resting = rests);

/** Programs that were made beside the ones in use, and whether they are done. Every material that asks for the same shares them. */
const ahead = new Map<string, { ready: boolean }>();
/** Kept, because a program goes with the last material that has it. */
const keepers: THREE.Material[] = [];

/** Where a picture goes changes the program as well: the screen has other colours than the mirror in the water. */
const placeOf = (renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget | null => renderer.getRenderTarget() as THREE.WebGLRenderTarget | null;
const nameOf = (place: THREE.WebGLRenderTarget | null) => (place ? "picture" : "screen");

/**
 * Leaves out of a material's program what does not show anywhere at the moment. A graphics card pays for what a
 * program might do and not only for what it does.
 *
 * It always begins with the whole program, the same for every jar, so that one can be prepared before anything is
 * there. A shorter one is made in the background and takes over when it is done. As soon as something is needed that
 * it lacks, the whole one is back, which is still there. So nobody waits for any of this.
 *
 * Each ability is 1 or 0 in the shader. The picture never depends on it: whoever asks for an ability still asks the
 * uniforms too.
 */
export function leanly<M extends THREE.Material>(material: M, abilities: Abilities): M {
  const names = Object.keys(abilities);
  const each = Object.values(abilities);
  const WHOLE = "1".repeat(each.length);
  const before = material.onBeforeCompile;
  const plainKey = material.customProgramCacheKey;
  const { map, normalMap, vertexColors, side } = material as M & { map?: THREE.Texture | null; normalMap?: THREE.Texture | null };
  const kind = `${!!map} ${!!normalMap} ${vertexColors} ${side}`;
  /** `parts` has a 1 or a 0 for each ability. */
  const dress = (one: THREE.Material, parts: () => string) => {
    one.onBeforeCompile = (shader, renderer) => {
      before.call(one, shader, renderer);
      shader.fragmentShader = names.map((name, i) => `#define ${name} ${parts()[i]}\n`).join("") + shader.fragmentShader;
    };
    one.customProgramCacheKey = () => `${plainKey.call(material)} with ${parts()}`;
  };

  let used = WHOLE;
  dress(material, () => used);
  let wanted = WHOLE;
  let since = 0;
  /** Everywhere this is drawn. A program is only there once it is there for all of them. */
  const places = new Map<string, THREE.WebGLRenderTarget | null>();
  const known = (parts: string, place: string) => `${plainKey.call(material)} ${kind} ${parts} ${place}`;

  /** Makes a program beside the one in use, and says whether it is done. */
  const prepared = (parts: string, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, geometry: THREE.BufferGeometry): boolean => {
    let ready = true;
    for (const [name, place] of places) {
      const key = known(parts, name);
      const made = ahead.get(key);
      if (made?.ready) continue;
      ready = false;
      if (made) continue;
      const making = { ready: false };
      ahead.set(key, making);
      // Not now, because a picture is being drawn.
      setTimeout(() => {
        const copy = material.clone();
        dress(copy, () => parts);
        keepers.push(copy);
        const current = renderer.getRenderTarget();
        renderer.setRenderTarget(place);
        const done = renderer.compileAsync(new THREE.Mesh(geometry, copy), camera, scene);
        renderer.setRenderTarget(current);
        void done.then(() => void (making.ready = true));
      });
    }
    return ready;
  };

  material.onBeforeRender = (renderer, scene, camera, geometry) => {
    const place = placeOf(renderer);
    if (!places.has(nameOf(place))) {
      places.set(nameOf(place), place);
      if (used === WHOLE) ahead.set(known(WHOLE, nameOf(place)), { ready: true });
      // It has to be there as well, for when it is needed again.
      else prepared(WHOLE, renderer, scene, camera, geometry);
    }
    let [changed, lacks] = [false, false];
    for (let i = 0; i < each.length; i++) {
      const needs = each[i]!();
      if (needs !== (wanted[i] === "1")) changed = true;
      if (needs && used[i] === "0") lacks = true;
    }
    const now = performance.now();
    if (changed) {
      wanted = each.map((needs) => (needs() ? "1" : "0")).join("");
      since = now;
    }
    let next = used;
    if (lacks) next = WHOLE;
    else if (wanted !== used && now - since > SETTLED_MS && prepared(wanted, renderer, scene, camera, geometry)) {
      const keys = [...places.keys()].map((one) => known(wanted, one));
      if (!keys.every((key) => drawnWith.has(key))) {
        if (!resting || now - latest < APART_MS) return;
        latest = now;
        for (const key of keys) drawnWith.add(key);
      }
      next = wanted;
    }
    if (next === used) return;
    used = next;
    material.needsUpdate = true;
  };
  return material;
}
