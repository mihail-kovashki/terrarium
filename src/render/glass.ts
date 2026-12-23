import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { JAR } from "../sim/jar";
import type { Vessel } from "../sim/vessel";
import { goAround } from "./around";

const TINT = new THREE.Color("#5f7a70");
/** What the edges of the glass look like now. Darker at night, when there is little light to catch. */
const tint = { value: TINT.clone() };

/** Makes the edges of the glass darker, for a light other than that of the day. */
export function shadeGlass(light: THREE.ColorRepresentation): void {
  tint.value.set(light).multiply(TINT);
}

let model: THREE.BufferGeometry | undefined;

/** Loads the jar made in Blender. Without it, a plain one is made from the same shape. */
export async function loadGlass(): Promise<void> {
  try {
    const { scene } = await new GLTFLoader().loadAsync("models/jar.glb");
    model = (scene.getObjectByProperty("type", "Mesh") as THREE.Mesh).geometry;
  } catch (error) {
    console.warn("The jar could not be loaded", error);
  }
}

/**
 * Glass without refraction: reflections and highlights cover whatever is behind
 * them, and the glass turns denser and slightly green towards its edges, where a
 * real wall is seen side-on. Only the outside is drawn, because an inner wall
 * that bends nothing shows up as a stray line across the soil.
 */
export function createGlass(vessel: Vessel): THREE.Object3D {
  const geometry = (vessel === JAR && model) || swept(vessel);
  const glass = new THREE.Group();
  // The far wall first, then the near one, so that both blend over the contents.
  for (const [order, side] of [THREE.BackSide, THREE.FrontSide].entries()) {
    const mesh = new THREE.Mesh(geometry, createMaterial(side));
    mesh.renderOrder = 10 + order;
    glass.add(mesh);
  }
  return glass;
}

/** The outside of a vessel, all the way around. */
function swept(vessel: Vessel): THREE.BufferGeometry {
  const steps = goAround(vessel, 128);
  const rows = outline(vessel);
  const positions: number[] = [0, 0, 0];
  const indices: number[] = [];
  for (const { x: radius, y } of rows) {
    for (const { cx, cz, nx, nz } of steps) positions.push(cx + nx * radius, y, cz + nz * radius);
  }
  const columns = steps.length;
  for (let column = 0; column < columns - 1; column++) {
    indices.push(0, column + 2, column + 1);
    for (let row = 0; row < rows.length - 1; row++) {
      const a = 1 + row * columns + column;
      const b = a + columns;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The silhouette from the bottom up, with a softly rounded lip. */
function outline({ outer, inner, rim }: Vessel): THREE.Vector2[] {
  const [outerRadius] = outer.at(-1)!;
  const [innerRadius] = inner.at(-1)!;
  const middle = (outerRadius + innerRadius) / 2;
  const bead = (outerRadius - innerRadius) * 0.72;

  const points = outer.slice(0, -1).map(([r, y]) => new THREE.Vector2(r, y));
  for (let i = 0; i <= 12; i++) {
    const a = -0.8 + (i / 12) * (Math.PI + 1.6);
    points.push(
      new THREE.Vector2(
        middle + Math.cos(a) * bead,
        rim - bead + Math.sin(a) * bead,
      ),
    );
  }
  return points;
}

function createMaterial(side: THREE.Side): THREE.Material {
  const material = new THREE.MeshStandardMaterial({
    color: "#000000",
    roughness: 0.04,
    transparent: true,
    depthWrite: false,
    side,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tint = tint;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 tint;\nvoid main() {")
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
        float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float density = 0.05 + 0.6 * pow(1.0 - facing, 3.5);
        // Blending happens after colours are encoded for the screen, so a
        // reflection covers what is behind it instead of being added to it.
        float strength = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
        float shine = 1.0 - exp(-2.6 * strength);
        float cover = density + shine * (1.0 - density);
        vec3 glint = totalSpecular / max(strength, 1e-4);
        gl_FragColor = vec4(mix(tint, glint, shine / cover), cover);
        `,
      );
  };
  return material;
}
