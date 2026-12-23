import * as THREE from "three";
import type { Landscape } from "../landscape";
import { innerRadiusAt, JAR } from "../sim/jar";
import type { Layer } from "../sim/layers";
import { createLayerUniforms, LAYERS, ROUND_LAYERS, SHOW_LAYERS } from "./layers";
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
  /** Shows where a brush would reach, or hides it. */
  highlight(point: { x: number; z: number } | null, reach?: number): void;
  /** Draws a soft ring around the chosen item, or hides it. */
  ring(around: { x: number; z: number; radius: number } | null): void;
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
  const layers = createLayerUniforms();
  const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry);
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

  const materials = new Map<Landscape, THREE.Material>();

  return {
    mesh,
    update,
    lay: layers.lay,
    dress(look) {
      const material = materials.get(look) ?? createMaterial(look, { brush, ring, ...layers.uniforms });
      materials.set(look, material);
      mesh.material = material;
    },
    highlight(point, reach = SOIL.reach) {
      if (point) brush.value.set(point.x, point.z, reach, 1);
      else brush.value.w = 0;
    },
    ring(around) {
      if (around) ring.value.set(around.x, around.z, around.radius, 1);
      else ring.value.w = 0;
    },
  };
}

/**
 * A layer of rounded stones at the bottom, drawn on the side of the soil. Each
 * stone fills a cell around a scattered point, and is there as a whole or not at all.
 */
const STONES = /* glsl */ `
  uniform vec3 stoneDark;
  uniform vec3 stoneLight;
  const float STONES_AROUND = 90.0;
  const float STONES_UP = 16.5;
  const float STONES_TOP = 0.33;
  /** They always stay this far under the surface. */
  const float STONES_UNDER = 0.09;
  vec2 stoneHash(vec2 cell) {
    vec3 p = vec3(mod(cell.x, STONES_AROUND), cell.y, 4.7);
    return vec2(soilHash(p), soilHash(p + 17.3));
  }
  /** Where this point is on its stone, how deep inside it, and a number of its own. No depth means no stone. */
  vec4 stoneAt(vec3 point) {
    vec2 p = vec2((atan(point.x, point.z) / 6.2831853 + 0.5) * STONES_AROUND, point.y * STONES_UP);
    vec2 cell = floor(p);
    float nearest = 9.0;
    float second = 9.0;
    vec2 middle = vec2(0.0);
    vec2 own = vec2(0.0);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 at = cell + vec2(i, j);
      vec2 chance = stoneHash(at);
      vec2 centre = at + 0.12 + 0.76 * chance;
      float away = distance(p, centre);
      if (away < nearest) {
        second = nearest;
        nearest = away;
        middle = centre;
        own = at;
      } else second = min(second, away);
    }
    float there = step(middle.y / STONES_UP, min(STONES_TOP + 0.05 * (soilHash(vec3(mod(own.x, STONES_AROUND), own.y, 2.0)) - 0.5), soilTop - STONES_UNDER));
    // Flattened where two stones touch, and round elsewhere. Some are smaller than their space.
    float size = 0.47 + 0.2 * soilHash(vec3(mod(own.x, STONES_AROUND), own.y, 21.7));
    float touching = second - nearest;
    float round = 1.4 * (size - nearest);
    float blend = clamp(0.5 + (round - touching) / 0.5, 0.0, 1.0);
    float inside = max(mix(round, touching, blend) - 0.25 * blend * (1.0 - blend), 0.0);
    return vec4(p - middle, there * inside, soilHash(vec3(mod(own.x, STONES_AROUND), own.y, 9.1)));
  }
`;

const SHOW_STONES = /* glsl */ `
  vec4 stone = soilUp < 0.2 ? stoneAt(soilPoint) : vec4(0.0);
  float onStone = smoothstep(0.0, 0.09, stone.z);
  vec3 stoneColor = mix(stoneDark, stoneLight, stone.w) * (0.82 + 0.3 * soilNoise(soilPoint * 60.0));
  // Little light reaches down between the stones.
  diffuseColor.rgb *= 1.0 - 0.45 * step(0.0001, stone.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, stoneColor * (0.45 + 0.55 * smoothstep(0.0, 0.3, stone.z)), onStone);
`;

const ROUND_STONES = /* glsl */ `
  vec2 outwards = normalize(soilPoint.xz);
  vec3 along = mat3(viewMatrix) * vec3(outwards.y, 0.0, -outwards.x);
  vec3 upwards = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
  normal = normalize(normal + onStone * 1.1 * (stone.x * along + stone.y * upwards));
`;

/** Soil in one colour, broken up by crumbs of lighter and darker soil. */
function createMaterial({ ground }: Landscape, uniforms: Record<string, THREE.IUniform>): THREE.Material {
  const material = new THREE.MeshStandardMaterial({
    color: ground.color,
    roughness: 1,
    envMapIntensity: 0.6,
  });
  // Otherwise the first landscape's program would be used for all of them.
  material.customProgramCacheKey = () => (ground.stones ? "soil with stones" : "soil");
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      crumbColor: { value: new THREE.Color(ground.crumbs) },
      crumbsShow: { value: ground.crumbsShow },
      stoneDark: { value: new THREE.Color(ground.stones?.dark) },
      stoneLight: { value: new THREE.Color(ground.stones?.light) },
    });
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "attribute float surface;\nvarying vec3 soilPoint;\nvarying float soilUp;\nvarying float soilTop;\nvoid main() {\n  soilPoint = position;\n  soilUp = normal.y;\n  soilTop = surface;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        /* glsl */ `
        varying vec3 soilPoint;
        varying float soilUp;
        varying float soilTop;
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
        ${ground.stones ? STONES : ""}
        ${LAYERS}
        void main() {`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        float crumbs = soilNoise(soilPoint * 34.0) * 0.6 + soilNoise(soilPoint * 80.0) * 0.4;
        float patches = soilNoise(soilPoint * 5.0);
        diffuseColor.rgb *= 0.62 + 0.62 * crumbs + 0.18 * patches;
        diffuseColor.rgb = mix(diffuseColor.rgb, crumbColor, crumbsShow * smoothstep(0.7, 0.82, crumbs));
        ${ground.stones ? SHOW_STONES : ""}
        // Layers put on top of the ground go here.
        ${SHOW_LAYERS}
        float away = distance(soilPoint.xz, brush.xy) / brush.z;
        diffuseColor.rgb *= 1.0 + brush.w * 0.55 * pow(max(1.0 - away * away, 0.0), 2.0);
        float fromRing = (distance(soilPoint.xz, ring.xy) - ring.z) / 0.014;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.68, 0.5), ring.w * 0.6 * step(0.2, soilUp) * exp(-fromRing * fromRing));
        `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${ground.stones ? ROUND_STONES : ""}\n${ROUND_LAYERS}`,
      );
  };
  return material;
}
