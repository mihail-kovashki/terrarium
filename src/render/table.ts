import * as THREE from "three";
import type { Landscape } from "../landscape";
import { WALL, type Vessel } from "../sim/vessel";

/** How far a wooden base reaches from the core. */
export const BASE_RADIUS = 1.4;
/** How far from the vessel the table is still touched by it. */
const REACH = 2.4;

export interface Table {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** The colour of the shadow, and how much of its light the glass gathers. */
  dress(look: Pick<Landscape, "light" | "paper" | "filter">, color: THREE.ColorRepresentation, gathers?: number): void;
}

/**
 * Where a vessel meets the table: a dark line right under its edge that fades
 * outwards, and on the side away from the light a faint bright band, where the
 * glass gathers the light. A wooden base or clay gathers none. It is one flat piece, and only paints.
 */
export function createTable(vessel: Vessel): Table {
  const uniforms = {
    core: { value: new THREE.Vector2(vessel.core.x, vessel.core.z) },
    foot: { value: vessel.base ? (vessel.baseReach ?? BASE_RADIUS) : vessel.innerRadius + WALL - 0.03 },
    /** Which way the light goes on, and how much of it the glass gathers. */
    away: { value: new THREE.Vector3() },
    deep: { value: 1 },
    lightColor: { value: new THREE.Color() },
    shadeColor: { value: new THREE.Color() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      varying vec2 at;
      void main() {
        at = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform vec2 core;
      uniform float foot;
      uniform vec3 away;
      uniform float deep;
      uniform vec3 lightColor;
      uniform vec3 shadeColor;
      void main() {
        vec2 out_ = at - clamp(at, -core, core);
        float gap = length(out_) - foot;
        float beyond = max(gap, 0.0);
        float dark = deep * (0.42 * exp(-beyond * 16.0) + 0.2 * exp(-beyond * 3.6));
        float along = dot(normalize(out_ + 1e-5), away.xy);
        float turn = atan(out_.y, out_.x);
        float side = smoothstep(0.35, 1.0, along);
        // Two soft bands that cross, as behind a drinking glass.
        float first = 0.13 + 0.2 * side + 0.012 * sin(turn * 9.0);
        float second = 0.34 - 0.12 * side + 0.015 * sin(turn * 7.0 + 2.0);
        float bands = exp(-pow((gap - first) / 0.075, 2.0)) + 0.6 * exp(-pow((gap - second) / 0.12, 2.0)) + 0.7 * exp(-pow((gap - 0.26) / 0.22, 2.0));
        float bright = bands * side * away.z * smoothstep(0.0, 0.06, gap);
        gl_FragColor = vec4(shadeColor * dark + lightColor * bright, dark);
        #include <colorspace_fragment>
      }`,
  });
  const width = 2 * (vessel.core.x + REACH);
  const depth = 2 * (vessel.core.z + REACH);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), material);
  mesh.position.y = -(vessel.base ?? 0) - 0.003;
  mesh.renderOrder = 1;
  return {
    mesh,
    dress({ light, paper, filter }, color, gathers = 1) {
      const [x, y, z] = light.from;
      const flat = Math.hypot(x, z);
      // Light from straight above falls through the glass without being gathered on one side.
      uniforms.away.value.set(-x / flat, -z / flat, (vessel.base || vessel.clay ? 0 : 0.014) * light.strength * Math.min(flat / y, 1) * gathers);
      // On paper, a brush would only hint at it.
      uniforms.deep.value = paper || filter ? 0.3 : 1;
      uniforms.lightColor.value.set(light.color);
      uniforms.shadeColor.value.set(color).multiplyScalar(0.35);
    },
  };
}
