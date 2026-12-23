import * as THREE from "three";
import type { Look } from "./landscapes";
import { innerRadiusAt, JAR } from "../sim/jar";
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
  /** Gives the ground the look of a landscape, without changing its shape. */
  dress(look: Look): void;
  /** Shows where a pull would reach, or hides it. */
  highlight(point: THREE.Vector3 | null): void;
  /** Draws a soft ring around the chosen item, or hides it. */
  ring(around: { x: number; z: number; radius: number } | null): void;
}

export function createSoilView(soil: Soil): SoilView {
  const columns = SEGMENTS + 1;
  const rows = RINGS + 1 + SIDE;
  const positions = new Float32Array(columns * rows * 3);
  const normals = new Float32Array(columns * rows * 3);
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
  geometry.setIndex(indices);

  const brush = { value: new THREE.Vector4(0, 0, SOIL.reach, 0) };
  const ring = { value: new THREE.Vector4(0, 0, 0, 0) };
  const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry);
  mesh.receiveShadow = true;
  mesh.castShadow = true;

  const update = (next: Soil) => {
    let i = 0;
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
      const length = Math.hypot(nx, ny, nz) || 1;
      positions.set([x * SPREAD, y, z * SPREAD], i);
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
        put(x * radius, y, z * radius, x, 0, z);
      }
    }
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.normal!.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
  update(soil);

  const materials = new Map<Look, THREE.Material>();

  return {
    mesh,
    update,
    dress(look) {
      const material = materials.get(look) ?? createMaterial(look, { brush, ring });
      materials.set(look, material);
      mesh.material = material;
    },
    highlight(point) {
      if (point) brush.value.set(point.x, point.z, SOIL.reach, 1);
      else brush.value.w = 0;
    },
    ring(around) {
      if (around) ring.value.set(around.x, around.z, around.radius, 1);
      else ring.value.w = 0;
    },
  };
}

/** Soil in one colour, broken up by crumbs of lighter and darker soil. */
function createMaterial({ ground }: Look, uniforms: Record<"brush" | "ring", { value: THREE.Vector4 }>): THREE.Material {
  const material = new THREE.MeshStandardMaterial({
    color: ground.color,
    roughness: 1,
    envMapIntensity: 0.6,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      crumbColor: { value: new THREE.Color(ground.crumbs) },
      crumbsShow: { value: ground.crumbsShow },
    });
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 soilPoint;\nvarying float soilUp;\nvoid main() {\n  soilPoint = position;\n  soilUp = normal.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        /* glsl */ `
        varying vec3 soilPoint;
        varying float soilUp;
        uniform vec4 brush;
        uniform vec4 ring;
        uniform vec3 crumbColor;
        uniform float crumbsShow;
        float soilHash(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.zyx + 31.32);
          return fract((p.x + p.y) * p.z);
        }
        float soilNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(soilHash(i), soilHash(i + vec3(1, 0, 0)), f.x),
                mix(soilHash(i + vec3(0, 1, 0)), soilHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(soilHash(i + vec3(0, 0, 1)), soilHash(i + vec3(1, 0, 1)), f.x),
                mix(soilHash(i + vec3(0, 1, 1)), soilHash(i + vec3(1, 1, 1)), f.x), f.y),
            f.z);
        }
        void main() {`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        float crumbs = soilNoise(soilPoint * 34.0) * 0.6 + soilNoise(soilPoint * 80.0) * 0.4;
        float patches = soilNoise(soilPoint * 5.0);
        diffuseColor.rgb *= 0.62 + 0.62 * crumbs + 0.18 * patches;
        diffuseColor.rgb = mix(diffuseColor.rgb, crumbColor, crumbsShow * smoothstep(0.7, 0.82, crumbs));
        float away = distance(soilPoint.xz, brush.xy) / brush.z;
        diffuseColor.rgb *= 1.0 + brush.w * 0.55 * pow(max(1.0 - away * away, 0.0), 2.0);
        float fromRing = (distance(soilPoint.xz, ring.xy) - ring.z) / 0.014;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.68, 0.5), ring.w * 0.6 * step(0.2, soilUp) * exp(-fromRing * fromRing));
        `,
      );
  };
  return material;
}
