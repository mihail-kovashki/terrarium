import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { JAR } from "../sim/jar";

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
export function createGlass(): THREE.Object3D {
  const geometry = model ?? new THREE.LatheGeometry(outline(), 128);
  const glass = new THREE.Group();
  // The far wall first, then the near one, so that both blend over the contents.
  for (const [order, side] of [THREE.BackSide, THREE.FrontSide].entries()) {
    const mesh = new THREE.Mesh(geometry, createMaterial(side));
    mesh.renderOrder = 10 + order;
    glass.add(mesh);
  }
  return glass;
}

/** The outside of the jar, with a softly rounded lip. */
function outline(): THREE.Vector2[] {
  const [outerRadius] = JAR.outer.at(-1)!;
  const [innerRadius] = JAR.inner.at(-1)!;
  const middle = (outerRadius + innerRadius) / 2;
  const bead = (outerRadius - innerRadius) * 0.72;

  const points = JAR.outer.slice(0, -1).map(([r, y]) => new THREE.Vector2(r, y));
  for (let i = 0; i <= 12; i++) {
    const a = -0.8 + (i / 12) * (Math.PI + 1.6);
    points.push(
      new THREE.Vector2(
        middle + Math.cos(a) * bead,
        JAR.rim - bead + Math.sin(a) * bead,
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
