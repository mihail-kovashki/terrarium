import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { addModel } from "../sim/shapes";
import type { Shape } from "../sim/shapes/shape";

export function shapeGeometry(shape: Shape): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  setShape(geometry, shape);
  return geometry;
}

/** Gives a geometry a new shape, reusing its memory on the graphics card when the size allows. */
export function setShape(geometry: THREE.BufferGeometry, shape: Shape): void {
  const { positions, normals, colors, indices, glow } = shape;
  const old = geometry.getAttribute("position");
  if (old?.array.length === positions.length && geometry.index?.count === indices.length) {
    for (const [name, values] of Object.entries({ position: positions, normal: normals, color: colors })) {
      const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
      attribute.array.set(values);
      attribute.needsUpdate = true;
    }
    const glows = geometry.getAttribute("glow") as THREE.BufferAttribute | undefined;
    if (glow && glows) {
      glows.array.set(glow);
      glows.needsUpdate = true;
    }
    if (!sameValues(geometry.index.array, indices)) {
      geometry.index.array.set(indices);
      geometry.index.needsUpdate = true;
    }
  } else {
    geometry.dispose();
    // Copies, because the attribute's array is written to above.
    geometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals.slice(), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors.slice(), 3));
    if (shape.uvs) geometry.setAttribute("uv", new THREE.BufferAttribute(shape.uvs, 2));
    if (glow) geometry.setAttribute("glow", new THREE.BufferAttribute(glow.slice(), 1));
    geometry.setIndex(new THREE.BufferAttribute(indices.slice(), 1));
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

const sameValues = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

function material(brightness: number): THREE.Material {
  const made = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: new THREE.Color().setScalar(brightness),
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  made.onBeforeCompile = (shader) => {
    // A shape without glow has no such attribute, which reads as 0.
    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      "attribute float glow;\nvarying float vGlow;\nvoid main() {\n  vGlow = glow;",
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "varying float vGlow;\nvoid main() {")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vGlow;");
  };
  return made;
}

export type Materials = Record<"plain" | "hovered" | "selected", THREE.Material>;

/** Everything made in code is coloured by its vertices, so these three cover it all. */
export const MATERIALS: Materials = {
  plain: material(1),
  hovered: material(1.14),
  selected: material(1.2),
};

/** Models made in Blender bring their own pictures. */
const modelled = new WeakMap<Shape, Materials>();

export const materialsFor = (shape: Shape): Materials => modelled.get(shape) ?? MATERIALS;

const loader = new GLTFLoader();
const loading = new Map<string, Promise<void>>();

/** Loads models by name, each only once. One that fails is left out, and its items are drawn as if made in code. */
export async function loadModels(names: readonly string[]): Promise<void> {
  const load = async (name: string) => {
    try {
      addModel(name, await loadModel(`models/${name}.glb`));
    } catch (error) {
      console.warn(`The model ${name} could not be loaded`, error);
    }
  };
  for (const name of names) if (!loading.has(name)) loading.set(name, load(name));
  await Promise.all(names.map((name) => loading.get(name)));
}

async function loadModel(url: string): Promise<Shape> {
  const { scene } = await loader.loadAsync(url);
  const mesh = scene.getObjectByProperty("type", "Mesh") as THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshStandardMaterial
  >;
  const values = (name: string) => new Float32Array(mesh.geometry.getAttribute(name).array);
  const positions = values("position");
  const shape: Shape = {
    positions,
    normals: values("normal"),
    colors: new Float32Array(positions.length).fill(1),
    uvs: values("uv"),
    indices: new Uint32Array(mesh.geometry.index!.array),
  };
  if (mesh.material.map) mesh.material.map.anisotropy = 8;
  const lit = (brightness: number) => {
    const copy = mesh.material.clone();
    copy.color.setScalar(brightness);
    return copy;
  };
  modelled.set(shape, { plain: lit(1), hovered: lit(1.14), selected: lit(1.2) });
  return shape;
}
