import * as THREE from "three";
import type { Landscape } from "../landscape";
import {
  createGroundUniforms,
  GROUND_COLOR,
  GROUND_FUNCTIONS,
  GROUND_NORMAL,
  setGround,
  type GroundUniforms,
} from "./groundShader";
import { SHADE, SHADE_AT } from "./shade";
import { createPouredUniforms, POURED_COLOR, POURED_FUNCTIONS } from "./pouredShader";
import { innerRadiusAt, JAR } from "../sim/jar";
import type { Layer } from "../sim/layers";
import { SOIL, soilHeight, type Soil } from "../sim/soil";

const SEGMENTS = 128;
const RINGS = 48;
/** Rows of points down the side, following the rounded corner of the jar. */
const SIDE = 10;

/**
 * Real glass bends the soil outwards until it seems to touch the outside of the
 * jar. The glass here bends nothing, so the soil is drawn a little wider.
 */
const SPREAD = 1.035;

export interface SoilView {
  mesh: THREE.Mesh;
  update(soil: Soil): void;
  /** Shows what was poured or painted on the ground. */
  lay(layers: readonly Layer[]): void;
  /** Gives the ground the look of a landscape, without changing its shape. */
  dress(look: Landscape): void;
  /** How high the water stands, which leaves the ground wet, or undefined for none. */
  setWater(level: number | undefined): void;
  /** Shows where a brush would reach, or hides it. */
  highlight(point: { x: number; z: number } | null, reach?: number): void;
  /** Draws a soft ring around the chosen item, or hides it. */
  ring(around: { x: number; z: number; radius: number } | null): void;
  /** Shows a grid of centimetres on the ground, with every fifth line stronger, or hides it. */
  guides(shown: boolean): void;
  /** Raked lines flow around these. Only some landscapes have them. */
  rakeAround(stones: readonly { x: number; z: number; radius: number }[]): void;
}

export function createSoilView(soil: Soil): SoilView {
  const columns = SEGMENTS + 1;
  const rows = RINGS + 1 + SIDE;
  const positions = new Float32Array(columns * rows * 3);
  const normals = new Float32Array(columns * rows * 3);
  /** How high the surface is straight above each point. */
  const surface = new Float32Array(columns * rows);
  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < SEGMENTS; column++) {
      const a = row * columns + column;
      const b = a + columns;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("surface", new THREE.BufferAttribute(surface, 1));
  geometry.setIndex(indices);

  const brush = { value: new THREE.Vector4(0, 0, SOIL.reach, 0) };
  const ring = { value: new THREE.Vector4(0, 0, 0, 0) };
  const guide = { value: 0 };
  const ground = createGroundUniforms();
  const poured = createPouredUniforms();
  const mesh = new THREE.Mesh(geometry, createMaterial({ ...ground, ...poured.uniforms, brush, ring, guide }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;

  const update = (next: Soil) => {
    let i = 0;
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, top = y) => {
      const length = Math.hypot(nx, ny, nz) || 1;
      positions.set([x * SPREAD, y, z * SPREAD], i);
      surface[i / 3] = top;
      normals.set([nx / length, ny / length, nz / length], i);
      i += 3;
    };
    const step = 0.04;
    for (let ring = 0; ring <= RINGS; ring++) {
      const radius = (ring / RINGS) * JAR.innerRadius;
      for (let segment = 0; segment <= SEGMENTS; segment++) {
        const angle = (segment / SEGMENTS) * Math.PI * 2;
        const x = Math.sin(angle) * radius;
        const z = Math.cos(angle) * radius;
        put(
          x,
          soilHeight(next, x, z),
          z,
          soilHeight(next, x - step, z) - soilHeight(next, x + step, z),
          2 * step,
          soilHeight(next, x, z - step) - soilHeight(next, x, z + step),
        );
      }
    }
    for (let row = 0; row < SIDE; row++) {
      const down = row / (SIDE - 1);
      for (let segment = 0; segment <= SEGMENTS; segment++) {
        const angle = (segment / SEGMENTS) * Math.PI * 2;
        const x = Math.sin(angle);
        const z = Math.cos(angle);
        const top = soilHeight(next, x * JAR.innerRadius, z * JAR.innerRadius);
        const y = top + (JAR.floor + 0.002 - top) * Math.sqrt(down);
        const radius = innerRadiusAt(y);
        put(x * radius, y, z * radius, x, 0, z, top);
      }
    }
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.normal!.needsUpdate = true;
    geometry.attributes.surface!.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
  update(soil);


  return {
    mesh,
    update,
    lay: poured.lay,
    dress(look) {
      mesh.material.color.set(look.ground.color);
      setGround(ground, look);
    },
    guides: (shown) => void (guide.value = shown ? 1 : 0),
    setWater(level) {
      ground.waterLevel.value = level ?? 0;
    },
    highlight(point, reach = SOIL.reach) {
      if (point) brush.value.set(point.x, point.z, reach, 1);
      else brush.value.w = 0;
    },
    ring(around) {
      if (around) ring.value.set(around.x, around.z, around.radius, 1);
      else ring.value.w = 0;
    },
    rakeAround(stones) {
      ground.stones.value.forEach((stone, i) => {
        const at = stones[i];
        stone.set(at?.x ?? 0, at?.z ?? 0, at?.radius ?? 0);
      });
    },
  };
}

/** The ground's material. How it looks is all in the uniforms, so that dressing it is quick. */
function createMaterial(uniforms: GroundUniforms & Record<string, THREE.IUniform>) {
  const material = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.6 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, SHADE);
    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      `attribute float surface;
      varying vec3 soilPoint;
      varying float soilUp;
      varying float soilTop;
      void main() {
        soilPoint = position;
        soilUp = normal.y;
        soilTop = surface;`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${GROUND_FUNCTIONS}\n${POURED_FUNCTIONS}\n${SHADE_AT}\nuniform vec4 brush;\nuniform vec4 ring;\nuniform float guide;\nvoid main() {`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        ${GROUND_COLOR}
        // Layers put on top of the ground go here.
        ${POURED_COLOR}
        diffuseColor.rgb *= 1.0 - 0.85 * smoothstep(0.0, 0.3, soilUp) * shadeAt(soilPoint);
        float away = distance(soilPoint.xz, brush.xy) / brush.z;
        diffuseColor.rgb *= 1.0 + brush.w * 0.55 * pow(max(1.0 - away * away, 0.0), 2.0);
        if (guide > 0.0 && soilUp > 0.2) {
          // Drawn a little wider like the soil, so that it agrees with where things are.
          vec2 cm = soilPoint.xz / ${SPREAD} * 10.0;
          vec2 thin = abs(fract(cm + 0.5) - 0.5) / fwidth(cm);
          vec2 strong = abs(fract(cm / 5.0 + 0.5) - 0.5) / fwidth(cm / 5.0);
          float lines = max(0.16 * (1.0 - min(min(thin.x, thin.y), 1.0)), 0.42 * (1.0 - min(min(strong.x, strong.y) / 1.4, 1.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.8, 0.66), lines);
        }
        float fromRing = (distance(soilPoint.xz, ring.xy) - ring.z) / 0.014;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.68, 0.5), ring.w * 0.6 * step(0.2, soilUp) * exp(-fromRing * fromRing));
        `,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, groundShine);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${GROUND_NORMAL}`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += groundGlow;");
  };
  return material;
}
