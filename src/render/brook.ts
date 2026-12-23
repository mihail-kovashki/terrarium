import * as THREE from "three";
import type { Landscape } from "../landscape";
import { spread } from "./around";
import { soilHeight, type Soil } from "../sim/soil";
import { placeIn } from "../sim/terrain";
import { pullIn } from "../sim/vessel";

const ALONG = 72;
const ACROSS = 8;
/** How far to either side it looks for lower ground. */
const STRAY = 0.24;

export interface Brook {
  mesh: THREE.Mesh;
  dress(look: Landscape): void;
  /** It finds its way again when the ground is shaped. */
  update(soil: Soil): void;
  step(time: number): void;
}

/**
 * Water that runs down over the ground. A landscape says roughly where, and it
 * keeps to the lowest ground nearby, as a brook would. It turns white where it
 * is steep. Like all water here it is only drawn.
 */
export function createBrook(soil: Soil): Brook {
  const { vessel } = soil;
  const wide = spread(vessel, 1.03);
  const columns = ACROSS + 1;
  const positions = new Float32Array((ALONG + 1) * columns * 3);
  /** Across from -1 to 1, along in jar units, and how steep it is. */
  const flow = new Float32Array((ALONG + 1) * columns * 3);
  const indices: number[] = [];
  for (let row = 0; row < ALONG; row++) {
    for (let column = 0; column < ACROSS; column++) {
      const a = row * columns + column;
      const b = a + columns;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("flow", new THREE.BufferAttribute(flow, 3));
  geometry.setIndex(indices);
  const uniforms = {
    shallow: { value: new THREE.Color() },
    deep: { value: new THREE.Color() },
    daylight: { value: 1 },
    time: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      attribute vec3 flow;
      varying vec3 vFlow;
      void main() {
        vFlow = flow;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vFlow;
      uniform vec3 shallow;
      uniform vec3 deep;
      uniform float daylight;
      uniform float time;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float steep = clamp(vFlow.z, 0.0, 1.0);
        float pace = 0.22 + 0.5 * steep;
        vec2 p = vec2(vFlow.x * 3.2, (vFlow.y - time * pace) * 9.0);
        float streaks = noise(p * vec2(2.4, 1.0)) * 0.6 + noise(p * vec2(6.0, 2.2) + 4.0) * 0.4;
        float edge = abs(vFlow.x) + 0.24 * (noise(vec2(vFlow.y * 13.0, sign(vFlow.x) * 3.0)) - 0.5);
        float shown = 1.0 - smoothstep(0.7, 0.96, edge);
        float foam = smoothstep(0.62 - 0.4 * steep, 0.88 - 0.3 * steep, streaks) * (0.4 + 0.6 * steep);
        foam = max(foam, smoothstep(0.55, 0.85, edge) * smoothstep(0.42, 0.7, streaks) * 0.6);
        vec3 color = mix(mix(shallow, deep, (1.0 - edge) * 0.8 * (1.0 - steep)), vec3(1.0), foam);
        gl_FragColor = vec4(color * daylight, shown * mix(0.55, 0.95, foam));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 4;
  mesh.visible = false;
  let ground = soil;
  let look: Landscape["brook"];

  const lay = () => {
    if (!look) return;
    const way = findWay(ground, look.path);
    const heights = way.map(({ x, z }) => soilHeight(ground, x, z));
    // Water never runs uphill, so it stays level through a dip.
    for (let i = heights.length - 2; i >= 0; i--) heights[i] = Math.max(heights[i]!, heights[i + 1]!);
    let along = 0;
    way.forEach(({ x, z }, row) => {
      const before = way[Math.max(row - 1, 0)]!;
      const after = way[Math.min(row + 1, ALONG)]!;
      const [dx, dz] = [after.x - before.x, after.z - before.z];
      const length = Math.hypot(dx, dz) || 1;
      if (row > 0) along += Math.hypot(x - before.x, z - before.z, heights[row]! - heights[row - 1]!);
      const fall = (heights[Math.max(row - 1, 0)]! - heights[Math.min(row + 1, ALONG)]!) / length;
      const widening = 0.75 + (0.5 * row) / ALONG;
      for (let column = 0; column <= ACROSS; column++) {
        const side = (column / ACROSS) * 2 - 1;
        const [px, pz] = [
          x + (dz / length) * side * look!.width * widening,
          z - (dx / length) * side * look!.width * widening,
        ];
        const at = (row * columns + column) * 3;
        // It lies on the ground at its edges, however uneven that is.
        const y = Math.max(heights[row]!, soilHeight(ground, px, pz)) + 0.006;
        const [ix, iz] = pullIn(vessel, px, pz, vessel.innerRadius);
        positions.set([ix * wide.x, y, iz * wide.z], at);
        flow.set([side, along, fall], at);
      }
    });
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.flow!.needsUpdate = true;
    geometry.computeBoundingSphere();
  };

  return {
    mesh,
    dress({ brook, water, light, fill }) {
      mesh.visible = !!brook;
      uniforms.shallow.value.set(water?.shallow ?? "#a7c9c4");
      uniforms.deep.value.set(water?.deep ?? "#38646a");
      uniforms.daylight.value = Math.min(light.strength * 0.2 + fill * 0.55, 1);
      if (brook === look) return;
      look = brook;
      lay();
    },
    update(next) {
      ground = next;
      lay();
    },
    step(time) {
      uniforms.time.value = time;
    },
  };
}

/** Follows the given points, straying to lower ground on either side. */
function findWay(soil: Soil, path: readonly (readonly [x: number, z: number])[]): { x: number; z: number }[] {
  const curve = new THREE.CatmullRomCurve3(
    path.map(([px, pz]) => {
      const { x, z } = placeIn(soil.vessel, px, pz);
      return new THREE.Vector3(x, 0, z);
    }),
    false,
    "centripetal",
  );
  const points = curve.getSpacedPoints(ALONG);
  const strays = points.map((point, i) => {
    const direction = points[Math.min(i + 1, ALONG)]!.clone().sub(points[Math.max(i - 1, 0)]!).normalize();
    let best = 0;
    let lowest = Infinity;
    for (let stray = -STRAY; stray <= STRAY + 1e-6; stray += STRAY / 8) {
      const height = soilHeight(soil, point.x + direction.z * stray, point.z - direction.x * stray) + Math.abs(stray) * 0.03;
      if (height < lowest) [lowest, best] = [height, stray];
    }
    return { direction, best };
  });
  return points.map((point, i) => {
    // Evened out along the way, so that it bends and never jumps.
    let [sum, count] = [0, 0];
    for (let k = -6; k <= 6; k++) {
      const near = strays[i + k];
      if (near) [sum, count] = [sum + near.best, count + 1];
    }
    const { direction } = strays[i]!;
    return { x: point.x + (direction.z * sum) / count, z: point.z - (direction.x * sum) / count };
  });
}
