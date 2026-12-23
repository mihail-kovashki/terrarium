import * as THREE from "three";
import { materialOf } from "../materials";
import { JAR } from "../sim/jar";
import { MOST_LAYERS, type Layer } from "../sim/layers";
import { SOIL } from "../sim/soil";

const SHEETS = Math.ceil(MOST_LAYERS / 4);
const KINDS = { grains: 0, stones: 1, carpet: 2 } as const;

/** What the ground's shader has to know about the layers on it. Four layers share one picture. */
export function createLayerUniforms() {
  const sheets = Array.from({ length: SHEETS }, () => {
    const data = new Uint16Array(SOIL.size ** 2 * 4);
    const sheet = new THREE.DataTexture(data, SOIL.size, SOIL.size, THREE.RGBAFormat, THREE.HalfFloatType);
    sheet.magFilter = sheet.minFilter = THREE.LinearFilter;
    sheet.needsUpdate = true;
    return { data, sheet };
  });
  const each = <T>(make: () => T) => Array.from({ length: MOST_LAYERS }, make);
  const uniforms = {
    layerSheets: { value: sheets.map(({ sheet }) => sheet) },
    layerCount: { value: 0 },
    layerDark: { value: each(() => new THREE.Color()) },
    layerLight: { value: each(() => new THREE.Color()) },
    /** Its kind, and how many grains there are to a unit. */
    layerGrain: { value: each(() => new THREE.Vector2()) },
  };
  let shown: readonly Layer[] = [];

  return {
    uniforms,
    lay(layers: readonly Layer[]) {
      if (layers === shown) return;
      layers.forEach(({ material, thickness }, i) => {
        const { dark, light, kind, scale } = materialOf(material);
        uniforms.layerDark.value[i]!.set(dark);
        uniforms.layerLight.value[i]!.set(light);
        uniforms.layerGrain.value[i]!.set(KINDS[kind], scale);
        if (shown[i]?.thickness === thickness) return;
        const { data, sheet } = sheets[Math.floor(i / 4)]!;
        for (let at = 0; at < thickness.length; at++) {
          data[at * 4 + (i % 4)] = THREE.DataUtils.toHalfFloat(thickness[at]!);
        }
        sheet.needsUpdate = true;
      });
      uniforms.layerCount.value = layers.length;
      shown = layers;
    },
  };
}

/**
 * Finds the layer that a point of the ground belongs to by going down from the
 * surface. It needs `soilPoint`, `soilUp`, `soilTop` and `soilNoise`.
 */
export const LAYERS = /* glsl */ `
  uniform sampler2D layerSheets[${SHEETS}];
  uniform int layerCount;
  uniform vec3 layerDark[${MOST_LAYERS}];
  uniform vec3 layerLight[${MOST_LAYERS}];
  uniform vec2 layerGrain[${MOST_LAYERS}];
  /** How the light should see the surface of a layer: tipped along its two directions. */
  vec2 layerTip = vec2(0.0);

  float layerHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  /** Rounded stones side by side: how far from the middle of one, how high it is there, and a number of its own. */
  vec4 layerStone(vec2 p, float around) {
    vec2 cell = floor(p);
    float nearest = 9.0;
    float second = 9.0;
    vec2 off = vec2(0.0);
    float own = 0.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 at = cell + vec2(i, j);
      vec2 name = vec2(mod(at.x, around), at.y);
      vec2 middle = at + 0.15 + 0.7 * vec2(layerHash(name), layerHash(name + 71.7));
      float away = distance(p, middle);
      if (away < nearest) {
        second = nearest;
        nearest = away;
        off = p - middle;
        own = layerHash(name + 13.1);
      } else second = min(second, away);
    }
    return vec4(off, clamp(second - nearest, 0.0, 1.0), own);
  }
  /** The colour of the layer here, and whether there is one. */
  vec4 layerColor() {
    if (layerCount == 0) return vec4(0.0);
    const float SIZE = ${SOIL.size}.0;
    vec2 at = (clamp(soilPoint.xz / ${(2 * JAR.innerRadius).toFixed(4)} + 0.5, 0.0, 1.0) * (SIZE - 1.0) + 0.5) / SIZE;
    vec4 sheets[${SHEETS}];
    ${Array.from({ length: SHEETS }, (_, i) => `sheets[${i}] = texture2D(layerSheets[${i}], at);`).join("\n    ")}
    float depth = max(soilTop - soilPoint.y, 0.0);
    // Grains of one layer lie among those of the next, so that the border is not a drawn line.
    float mixed = (soilNoise(soilPoint * 46.0) - 0.5) * 0.7 + (soilNoise(soilPoint * 120.0) - 0.5) * 0.5;
    int found = -1;
    for (int i = layerCount - 1; i >= 0; i--) {
      vec4 sheet = sheets[i / 4];
      int part = i - (i / 4) * 4;
      float thick = part == 0 ? sheet.x : part == 1 ? sheet.y : part == 2 ? sheet.z : sheet.w;
      if (thick > 0.0015 && depth < thick - 0.008 + mixed * 0.026) {
        found = i;
        break;
      }
      depth -= thick;
    }
    if (found < 0) return vec4(0.0);
    vec3 dark = layerDark[found];
    vec3 light = layerLight[found];
    float kind = layerGrain[found].x;
    float scale = layerGrain[found].y;
    float broad = soilNoise(soilPoint * 6.0);
    bool side = soilUp < 0.2;
    if (kind < 0.5) {
      float grain = soilNoise(soilPoint * scale) * 0.65 + soilNoise(soilPoint * scale * 2.3) * 0.35;
      return vec4(mix(dark, light, smoothstep(0.15, 0.85, grain * 0.75 + broad * 0.25)), 1.0);
    }
    if (kind < 1.5) {
      float around = floor(6.2831853 * ${JAR.innerRadius.toFixed(4)} * scale);
      vec2 p = side ? vec2((atan(soilPoint.x, soilPoint.z) / 6.2831853 + 0.5) * around, soilPoint.y * scale) : soilPoint.xz * scale;
      vec4 stone = layerStone(p, side ? around : 4096.0);
      float raised = smoothstep(0.02, 0.3, stone.z);
      layerTip = stone.xy * 1.5 * raised;
      vec3 color = mix(dark, light, stone.w * 0.8 + 0.2 * soilNoise(soilPoint * scale * 5.0));
      return vec4(color * mix(0.3, 1.0, raised), 1.0);
    }
    float tuft = soilNoise(soilPoint * scale);
    float fine = soilNoise(soilPoint * scale * 3.1);
    layerTip = vec2(soilNoise(soilPoint * scale + 9.7), soilNoise(soilPoint * scale + 31.0)) * 1.6 - 0.8;
    return vec4(mix(dark, light, clamp(tuft * 0.55 + fine * 0.35 + (broad - 0.5) * 0.5, 0.0, 1.0)), 1.0);
  }
`;

/** Covers the jar's own ground, whose colour is in `diffuseColor` by now. */
export const SHOW_LAYERS = /* glsl */ `
  vec4 layer = layerColor();
  diffuseColor.rgb = mix(diffuseColor.rgb, layer.rgb, layer.a);
`;

/** Comes after the ground's own normal. Set \`layer.a\` aside before it, because the ground's stones show only where no layer is. */
export const ROUND_LAYERS = /* glsl */ `
  if (layer.a > 0.5) {
    normal = normalize(vNormal);
    bool onSide = soilUp < 0.2;
    vec2 outward = normalize(soilPoint.xz + 1e-5);
    vec3 first = mat3(viewMatrix) * (onSide ? vec3(outward.y, 0.0, -outward.x) : vec3(1.0, 0.0, 0.0));
    vec3 other = mat3(viewMatrix) * (onSide ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));
    normal = normalize(normal + layerTip.x * first + layerTip.y * other);
  }
`;
