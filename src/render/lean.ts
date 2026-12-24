import * as THREE from "three";

/**
 * What a material can do and whether it is needed now, by the name its shader knows it by. A number says how
 * much of it is needed, and `most` how much there can be. Asked before every picture, so it has to be quick.
 */
export interface Abilities {
  readonly [name: string]: { most: number; now: () => number };
}

/** Something that is needed or not. */
export const when = (needed: () => boolean) => ({ most: 1, now: () => (needed() ? 1 : 0) });

/** A program with everything in it is made this long after the first picture, when there is time for it. */
const SPARE_MS = 3000;

/** Programs that were made ahead, or are being made. They are shared by every material that asks for the same. */
const ahead = new Map<string, { ready: boolean }>();
/** Kept, because a program goes with the last material that has it. */
const keepers: THREE.Material[] = [];

/** Where a picture goes changes the program as well: the screen has other colours than the mirror in the water. */
const placeOf = (renderer: THREE.WebGLRenderer) => (renderer.getRenderTarget() ? "picture" : "screen");

/** Whether a program with `has` in it can stand in for one with `needs`. */
const covers = (has: readonly number[], needs: readonly number[]) => needs.every((need, i) => has[i]! >= need);

/**
 * Leaves out of a material's program what does not show anywhere at the moment. A graphics card pays for what a
 * program might do and not only for what it does, close up about a fifth of the whole picture.
 *
 * Each ability is a number in the shader, 0 when it is left out. The picture never depends on it: whoever asks
 * for an ability still asks the uniforms too. When something new is needed, a program with everything in it takes
 * over at once and the lean one is made meanwhile, so that no picture has to wait.
 */
export function leanly<M extends THREE.Material>(material: M, abilities: Abilities): M {
  const names = Object.keys(abilities);
  const each = Object.values(abilities);
  const all = each.map(({ most }) => most);
  const needed = () => each.map(({ now }) => now());
  const before = material.onBeforeCompile;
  const plainKey = material.customProgramCacheKey;
  const { map, vertexColors, side } = material as M & { map?: THREE.Texture | null };
  const keyOf = (parts: readonly number[]) => `${plainKey.call(material)} with ${parts.join()}`;

  const dress = (one: THREE.Material, parts: () => readonly number[]) => {
    one.onBeforeCompile = (shader, renderer) => {
      before.call(one, shader, renderer);
      const defines = names.map((name, i) => `#define ${name} ${parts()[i]}\n`).join("");
      shader.fragmentShader = defines + shader.fragmentShader;
    };
    one.customProgramCacheKey = () => keyOf(parts());
  };
  let used: readonly number[] | undefined;
  dress(material, () => (used ??= needed()));

  const places = new Set<string>();
  const nameOf = (parts: readonly number[], place: string) => `${keyOf(parts)} ${!!map} ${vertexColors} ${side} ${place}`;
  const ready = (parts: readonly number[]) => [...places].every((place) => ahead.get(nameOf(parts, place))?.ready);
  /** Makes a program beside the one in use. */
  const prepare = (parts: readonly number[], place: string, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, geometry: THREE.BufferGeometry, wait: number) => {
    const name = nameOf(parts, place);
    if (ahead.has(name)) return;
    const made = { ready: false };
    ahead.set(name, made);
    // Not now, because a picture is being drawn.
    setTimeout(() => {
      const copy = material.clone();
      dress(copy, () => parts);
      keepers.push(copy);
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(place === "screen" ? null : small());
      const making = renderer.compileAsync(new THREE.Mesh(geometry, copy), camera, scene);
      renderer.setRenderTarget(target);
      void making.then(() => void (made.ready = true));
    }, wait);
  };

  material.onBeforeRender = (renderer, scene, camera, geometry) => {
    const place = placeOf(renderer);
    if (!places.has(place)) {
      places.add(place);
      prepare(all, place, renderer, scene, camera, geometry, SPARE_MS);
    }
    let same = true;
    for (let i = 0; i < each.length; i++) if (each[i]!.now() !== used?.[i]) same = false;
    if (same) return;
    const needs = needed();
    for (const one of places) prepare(needs, one, renderer, scene, camera, geometry, 0);
    if (ready(needs)) used = needs;
    else if (used && covers(used, needs)) return;
    // Without either, this picture waits, as it would for anything that is seen for the first time.
    else used = ready(all) ? all : needs;
    material.needsUpdate = true;
  };
  return material;
}

/** Only says that a program is for a picture and not for the screen. */
let one: THREE.WebGLRenderTarget | undefined;
const small = () => (one ??= new THREE.WebGLRenderTarget(1, 1));
