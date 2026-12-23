import * as THREE from "three";
import { aroundWall, DEW, MOST_RUNS, type Dew } from "../sim/dew";
import type { Vessel } from "../sim/vessel";

/** What the glass needs to know about its dew. Shared, as there is one jar to look at. */
export const dewUniforms = {
  dewShown: { value: 0 },
  dewMap: { value: null as THREE.Texture | null },
  /** The vessel's core, the radius of its corners and its height. */
  dewWall: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** How far it is around the glass. */
  dewAround: { value: 1 },
  /** Where drops run down: along, height and size. */
  dewRuns: { value: Array.from({ length: MOST_RUNS }, () => new THREE.Vector3()) },
  /** Drops are as bright as the room around them. */
  dewLight: { value: new THREE.Color("#ffffff") },
};

/** Draws dew on the glass. */
export function createDewView(vessel: Vessel, dew: Dew) {
  const map = new THREE.DataTexture(dew.amounts, DEW.columns, DEW.rows, THREE.RGFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.unpackAlignment = 1;
  dewUniforms.dewMap.value = map;
  dewUniforms.dewWall.value.set(vessel.core.x, vessel.core.z, vessel.innerRadius, vessel.rim);
  dewUniforms.dewAround.value = aroundWall(vessel);
  return {
    /** Brings the picture up to date, once the amounts or the drops have changed. */
    show(changed: boolean) {
      dewUniforms.dewShown.value = dew.any ? 1 : 0;
      if (changed) map.needsUpdate = true;
      dewUniforms.dewRuns.value.forEach((place, i) => {
        const run = dew.runs[i];
        place.set(run?.along ?? 0, run?.y ?? 0, run?.size ?? 0);
      });
    },
  };
}

/** Needs `onGlass`, the place on the glass. */
export const DEW_FUNCTIONS = /* glsl */ `
  uniform float dewShown;
  uniform sampler2D dewMap;
  uniform vec4 dewWall;
  uniform float dewAround;
  uniform vec3 dewRuns[${MOST_RUNS}];
  uniform vec3 dewLight;
  float dewHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  /** From 0 to 1 around the glass, as in the simulation. */
  float dewAlong(vec2 p) {
    float quarter = dewWall.x + dewWall.y + 1.5707963 * dewWall.z;
    vec2 a = abs(p);
    float way = min(a.x, dewWall.x) + dewWall.z * atan(max(a.x - dewWall.x, 0.0), max(a.y - dewWall.y, 1e-5)) + dewWall.y - min(a.y, dewWall.y);
    float from = p.x >= 0.0 ? (p.y >= 0.0 ? way : 2.0 * quarter - way) : (p.y < 0.0 ? 2.0 * quarter + way : 4.0 * quarter - way);
    return from / (4.0 * quarter);
  }
  /** A drop in each cell where there is dew enough for it. It grows as there is more, and shrinks as it dries. */
  vec3 dewDrops(vec2 at, float finer, float share, float largest) {
    float columns = floor(dewAround * finer + 0.5);
    vec2 p = vec2(at.x * columns, at.y * finer);
    vec2 cell = floor(p);
    float own = dewHash(cell + finer);
    // Most cells have no drop, so this comes before the rest of the work.
    if (own >= share) return vec3(0.0);
    float size = largest * (0.45 + 0.55 * dewHash(cell + 3.1)) * smoothstep(0.0, 0.3, share - own);
    if (size < 0.03) return vec3(0.0);
    vec2 from = fract(p) - mix(vec2(size), vec2(1.0 - size), vec2(dewHash(cell + 5.7), dewHash(cell + 9.2)));
    from.y *= from.y > 0.0 ? 0.82 : 1.0;
    float away = length(from) / size;
    return vec3(from / size, 1.0) * smoothstep(1.0, 0.8, away) * step(away, 1.0);
  }
`;

export const DEW_ON_GLASS = /* glsl */ `
  if (dewShown > 0.0) {
    vec2 at = vec2(dewAlong(onGlass.xz), onGlass.y);
    vec2 wet = texture2D(dewMap, vec2(at.x, at.y / dewWall.w)).rg * step(at.y, dewWall.w);
    vec3 drop = vec3(0.0);
    if (wet.x + wet.y > 0.01) {
      // The finest is only a breath on the glass.
      float breath = wet.x * (0.12 + 0.26 * wet.x);
      gl_FragColor = mix(gl_FragColor, vec4(vec3(0.88, 0.92, 0.92) * dewLight, 1.0), breath);
      drop = dewDrops(at, 62.0, wet.x * 0.85, 0.42);
      vec3 larger = dewDrops(at, 27.0, wet.x * 0.3 + wet.y * 0.75, 0.42);
      if (larger.z > drop.z) drop = larger;
      larger = dewDrops(at, 14.0, wet.y * 0.42, 0.36);
      if (larger.z > drop.z) drop = larger;
    }
    for (int i = 0; i < ${MOST_RUNS}; i++) {
      vec3 run = dewRuns[i];
      if (run.z <= 0.0) continue;
      vec2 from = vec2((fract(at.x - run.x + 0.5) - 0.5) * dewAround, at.y - run.y);
      from /= run.z * vec2(0.85, from.y > 0.0 ? 1.7 : 1.0);
      float away = length(from);
      if (away < 1.0) drop = vec3(from, smoothstep(1.0, 0.8, away));
    }
    if (drop.z > 0.0) {
      // A drop shows the bright sky upside down: light at its foot and dark at its top.
      vec3 seen = mix(vec3(0.3, 0.36, 0.36), vec3(0.9, 0.94, 0.95), smoothstep(-0.8, 0.7, -drop.y)) * mix(vec3(0.75), vec3(1.0), dewLight) * mix(vec3(max(dewLight.g, 0.35)), dewLight, 0.5);
      seen = mix(seen, vec3(1.0), smoothstep(0.34, 0.0, length(drop.xy - vec2(-0.3, 0.4))) * max(dewLight.g, 0.4));
      gl_FragColor = mix(gl_FragColor, vec4(seen, 0.58), drop.z * 0.85);
    }
  }
`;
