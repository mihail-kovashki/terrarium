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
import { MOONLIGHT, UNDER_MOON } from "./moonlight";
import { SHADE, SHADE_AT } from "./shade";
import { createPouredUniforms, colorOfLayers, POURED_FUNCTIONS } from "./pouredShader";
import type { Layer } from "../sim/layers";
import type { Line, LinePoint } from "../sim/lines";
import { FLOOR, innerRadiusAt } from "../sim/vessel";
import type { Trail } from "../sim/path";
import type { Furrow } from "../sim/rake";
import { goAround, spread, wayAround } from "./around";
import { SOIL, soilSampler, type Soil } from "../sim/soil";

const SEGMENTS = 128;
const RINGS = 48;

/** How much wider than it is the soil is drawn. */
const SPREAD = 1.035;
/** So many plants can have turned soil around them at once. */
const TURNED = 12;

export interface SoilView {
  mesh: THREE.Mesh;
  /** Frees what it keeps on the graphics card, for one that is not shown again. */
  dispose(): void;
  update(soil: Soil): void;
  /** Shows what was poured or painted on the ground. */
  lay(layers: readonly Layer[], lines: readonly Line[], furrows: readonly Furrow[]): void;
  /** Shows where feet went, in a jar of this age. Returns whether anything changed. */
  tread(trails: readonly Trail[], age: number): boolean;
  /** How worn the ground is at a place, from 0 to 1. */
  wornAt(x: number, z: number): number;
  /** The furrows that later ones have not covered. */
  seen(furrows: readonly Furrow[]): readonly Furrow[];
  /** The place at the glass that a ray met, or undefined where it met the ground elsewhere. */
  atGlass(hit: THREE.Intersection): LinePoint | undefined;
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
  /** Shows dark, loose soil at the foot of plants that were just put in, for an amount from 0 to 1 each. */
  turnAround(feet: readonly { x: number; z: number; radius: number; amount: number }[]): void;
}

export function createSoilView(soil: Soil): SoilView {
  const { vessel } = soil;
  const steps = goAround(vessel, SEGMENTS);
  // Clay hides what is behind it, and bends nothing.
  const wide = spread(vessel, vessel.clay ? 1 : SPREAD);
  const columns = steps.length;
  /** Where the glass bends, from the top down. The side has a row at each, so that it never cuts across a bend. */
  const bends = [...new Set(vessel.inner.map(([, y]) => Math.max(y, FLOOR + 0.002)))].sort((a, b) => b - a);
  const rows = RINGS + 1 + 1 + bends.length;
  const positions = new Float32Array(columns * rows * 3);
  const normals = new Float32Array(columns * rows * 3);
  /** How high the surface is straight above each point. */
  const surface = new Float32Array(columns * rows);
  const turns = new Float32Array(columns * rows).map((_, i) => steps[i % columns]!.turn);
  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column;
      const b = a + columns;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("surface", new THREE.BufferAttribute(surface, 1));
  geometry.setAttribute("turn", new THREE.BufferAttribute(turns, 1));
  geometry.setIndex(indices);

  const brush = { value: new THREE.Vector4(0, 0, SOIL.reach, 0) };
  const ring = { value: new THREE.Vector4(0, 0, 0, 0) };
  const guide = { value: 0 };
  const turned = { value: Array.from({ length: TURNED }, () => new THREE.Vector4()) };
  const turnedCount = { value: 0 };
  const ground = createGroundUniforms();
  ground.wayAround.value = wayAround(vessel);
  const poured = createPouredUniforms(vessel);
  const mesh = new THREE.Mesh(geometry, createMaterial({ ...ground, ...poured.uniforms, brush, ring, guide, turned, turnedCount, wider: { value: new THREE.Vector2(wide.x, wide.z) } }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;

  const step = 0.04;
  /** The places on the surface, from the middle outwards, and on the glass above its side. */
  const spots = Array.from({ length: RINGS + 1 }, (_, ring) =>
    steps.map(({ cx, cz, nx, nz }) => [(cx + nx * vessel.innerRadius) * (ring / RINGS), (cz + nz * vessel.innerRadius) * (ring / RINGS)] as const),
  ).flat();
  const heightAt = soilSampler(vessel, spots);
  const [leftOf, rightOf, behind, before] = [[-step, 0], [step, 0], [0, -step], [0, step]].map(([dx, dz]) =>
    soilSampler(vessel, spots.map(([x, z]) => [x + dx!, z + dz!] as const)),
  ) as [typeof heightAt, typeof heightAt, typeof heightAt, typeof heightAt];
  const edgeAt = soilSampler(vessel, steps.map(({ cx, cz, nx, nz }) => [cx + nx * vessel.innerRadius, cz + nz * vessel.innerRadius] as const));

  const update = (next: Soil) => {
    let i = 0;
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, top: number) => {
      const length = Math.hypot(nx, ny, nz) || 1;
      positions[i] = x * wide.x;
      positions[i + 1] = y;
      positions[i + 2] = z * wide.z;
      surface[i / 3] = top;
      normals[i] = nx / length;
      normals[i + 1] = ny / length;
      normals[i + 2] = nz / length;
      i += 3;
    };
    for (let at = 0; at < spots.length; at++) {
      const [x, z] = spots[at]!;
      const y = heightAt(next, at);
      put(x, y, z, leftOf(next, at) - rightOf(next, at), 2 * step, behind(next, at) - before(next, at), y);
    }
    for (const bend of [Infinity, ...bends]) {
      steps.forEach(({ cx, cz, nx, nz }, at) => {
        const top = edgeAt(next, at);
        const y = Math.min(top, bend);
        const radius = innerRadiusAt(vessel, y);
        put(cx + nx * radius, y, cz + nz * radius, nx, 0, nz, top);
      });
    }
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.normal!.needsUpdate = true;
    geometry.attributes.surface!.needsUpdate = true;
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
  };
  update(soil);


  return {
    mesh,
    dispose() {
      geometry.dispose();
      mesh.material.dispose();
      poured.dispose();
    },
    update,
    seen: poured.seen,
    tread: poured.tread,
    wornAt: poured.wornAt,
    lay(layers, lines, furrows) {
      poured.lay(layers);
      poured.draw(lines);
      poured.rake(furrows);
    },
    atGlass({ face, point }) {
      // The rows after the last ring are the side.
      const side = (RINGS + 1) * columns;
      if (!face || Math.min(face.a, face.b, face.c) < side) return undefined;
      const corners = [face.a, face.b, face.c].map((i) => new THREE.Vector3().fromArray(positions, i * 3)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const parts = THREE.Triangle.getBarycoord(point, ...corners, new THREE.Vector3());
      if (!parts) return undefined;
      const between = (values: Float32Array) => parts.x * values[face.a]! + parts.y * values[face.b]! + parts.z * values[face.c]!;
      return { along: between(turns) / (Math.PI * 2), y: point.y, top: between(surface) };
    },
    dress(look) {
      mesh.material.color.set(look.ground.color);
      setGround(ground, look, vessel);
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
    turnAround(feet) {
      const freshest = [...feet].sort((a, b) => b.amount - a.amount).slice(0, TURNED);
      freshest.forEach(({ x, z, radius, amount }, i) => turned.value[i]!.set(x * wide.x, z * wide.z, radius, amount));
      turnedCount.value = freshest.length;
    },
  };
}

/** The ground's material. How it looks is all in the uniforms, so that dressing it is quick. */
function createMaterial(uniforms: GroundUniforms & Record<string, THREE.IUniform>) {
  const material = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.6 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, SHADE, MOONLIGHT);
    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      `attribute float surface;
      attribute float turn;
      varying float soilTurn;
      varying vec3 soilPoint;
      varying float soilUp;
      varying float soilTop;
      varying vec2 soilOut;
      void main() {
        soilPoint = position;
        soilUp = normal.y;
        soilTop = surface;
        soilOut = normal.xz;
        soilTurn = turn;`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${GROUND_FUNCTIONS}\n${POURED_FUNCTIONS}\n${SHADE_AT}\n${UNDER_MOON}\nuniform vec4 brush;\nuniform vec4 ring;\nuniform float guide;\nuniform vec4 turned[${TURNED}];\nuniform int turnedCount;\nuniform vec2 wider;\nvoid main() {`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        ${colorOfLayers(GROUND_COLOR)}
        if (turnedCount > 0 && soilUp > 0.2) {
          // The bare ground from below, a little damp, and ragged at its edge.
          float loose = 0.0;
          for (int i = 0; i < turnedCount; i++) loose = max(loose, turned[i].w * (1.0 - distance(soilPoint.xz, turned[i].xy) / turned[i].z));
          if (loose > 0.0) {
            float clods = noise2(soilPoint.xz * 46.0) * 0.6 + noise2(soilPoint.xz * 110.0) * 0.4;
            vec3 below = (which < 0 ? diffuse : diffuseColor.rgb) * (0.38 + 0.5 * clods);
            diffuseColor.rgb = mix(diffuseColor.rgb, below, 0.9 * smoothstep(0.12, 0.34, loose + 0.32 * (clods - 0.5)));
          }
        }
        if (moonlit > 0.0) diffuseColor.rgb = underMoon(diffuseColor.rgb);
        diffuseColor.rgb *= 1.0 - 0.85 * smoothstep(0.0, 0.3, soilUp) * shadeAt(soilPoint);
        float away = distance(soilPoint.xz, brush.xy) / brush.z;
        diffuseColor.rgb *= 1.0 + brush.w * 0.55 * pow(max(1.0 - away * away, 0.0), 2.0);
        if (guide > 0.0 && soilUp > 0.2) {
          // Drawn a little wider like the soil, so that it agrees with where things are.
          vec2 cm = soilPoint.xz / wider * 10.0;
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
