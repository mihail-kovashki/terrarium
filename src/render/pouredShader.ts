import * as THREE from "three";
import { materialOf } from "../materials";
import { MOST_LAYERS, type Layer } from "../sim/layers";
import type { Vessel } from "../sim/vessel";

const SHEETS = Math.ceil(MOST_LAYERS / 4);
const KINDS = { grains: 0, stones: 1, carpet: 2 } as const;

/** What the ground's shader has to know about the layers on it. Four layers share one picture. */
export function createPouredUniforms({ grid, half }: Vessel) {
  const sheets = Array.from({ length: SHEETS }, () => {
    const data = new Uint16Array(grid.columns * grid.rows * 4);
    const sheet = new THREE.DataTexture(data, grid.columns, grid.rows, THREE.RGBAFormat, THREE.HalfFloatType);
    sheet.magFilter = sheet.minFilter = THREE.LinearFilter;
    sheet.needsUpdate = true;
    return { data, sheet };
  });
  const each = <T>(make: () => T) => Array.from({ length: MOST_LAYERS }, make);
  const uniforms = {
    pouredSheets: { value: sheets.map(({ sheet }) => sheet) },
    pouredSize: { value: new THREE.Vector2(grid.columns, grid.rows) },
    pouredHalf: { value: new THREE.Vector2(half.x, half.z) },
    pouredCount: { value: 0 },
    pouredDark: { value: each(() => new THREE.Color()) },
    pouredLight: { value: each(() => new THREE.Color()) },
    /** Its kind, and how many grains there are to a unit. */
    pouredGrain: { value: each(() => new THREE.Vector2()) },
  };
  let shown: readonly Layer[] = [];

  return {
    uniforms,
    lay(layers: readonly Layer[]) {
      if (layers === shown) return;
      layers.forEach(({ material, thickness }, i) => {
        const { dark, light, kind, scale } = materialOf(material);
        uniforms.pouredDark.value[i]!.set(dark);
        uniforms.pouredLight.value[i]!.set(light);
        uniforms.pouredGrain.value[i]!.set(KINDS[kind], scale);
        if (shown[i]?.thickness === thickness) return;
        const { data, sheet } = sheets[Math.floor(i / 4)]!;
        for (let at = 0; at < thickness.length; at++) {
          data[at * 4 + (i % 4)] = THREE.DataUtils.toHalfFloat(thickness[at]!);
        }
        sheet.needsUpdate = true;
      });
      uniforms.pouredCount.value = layers.length;
      shown = layers;
    },
    dispose: () => sheets.forEach(({ sheet }) => sheet.dispose()),
  };
}

/**
 * Finds the layer that a point of the ground belongs to by going down from the
 * surface. It builds on `GROUND_FUNCTIONS`.
 */
export const POURED_FUNCTIONS = /* glsl */ `
  uniform sampler2D pouredSheets[${SHEETS}];
  uniform vec2 pouredSize;
  uniform vec2 pouredHalf;
  uniform int pouredCount;
  uniform vec3 pouredDark[${MOST_LAYERS}];
  uniform vec3 pouredLight[${MOST_LAYERS}];
  uniform vec2 pouredGrain[${MOST_LAYERS}];

  /** Which layer is here, or -1 where the jar's own ground shows. */
  int pouredHere() {
    vec2 at = (clamp(soilPoint.xz / pouredHalf * 0.5 + 0.5, 0.0, 1.0) * (pouredSize - 1.0) + 0.5) / pouredSize;
    vec4 sheets[${SHEETS}];
    ${Array.from({ length: SHEETS }, (_, i) => `sheets[${i}] = texture2D(pouredSheets[${i}], at);`).join("\n    ")}
    float depth = max(soilTop - soilPoint.y, 0.0);
    // Grains of one layer lie among those of the next, so that the border is not a drawn line.
    float mixed = (soilNoise(soilPoint * 46.0) - 0.5) * 0.7 + (soilNoise(soilPoint * 120.0) - 0.5) * 0.5;
    for (int i = pouredCount - 1; i >= 0; i--) {
      vec4 sheet = sheets[i / 4];
      int part = i - (i / 4) * 4;
      float thick = part == 0 ? sheet.x : part == 1 ? sheet.y : part == 2 ? sheet.z : sheet.w;
      if (thick > 0.0015 && depth < thick - 0.008 + mixed * 0.026) return i;
      depth -= thick;
    }
    return -1;
  }

  vec3 pouredColor(int which) {
    vec3 dark = pouredDark[which];
    vec3 light = pouredLight[which];
    float kind = pouredGrain[which].x;
    float scale = pouredGrain[which].y;
    float broad = soilNoise(soilPoint * 6.0);
    groundTilt = vec3(0.0);
    groundGlow = vec3(0.0);
    if (kind < 0.5) {
      float fine = soilNoise(soilPoint * scale) * 0.65 + soilNoise(soilPoint * scale * 2.3) * 0.35;
      return mix(dark, light, smoothstep(0.15, 0.85, fine * 0.75 + broad * 0.25));
    }
    if (kind < 1.5) {
      bool side = soilUp < 0.2;
      float around = side ? floor(wayAround * scale) : 4096.0;
      vec2 p = side
        ? vec2((soilTurn / 6.2831853 + 0.5) * around, soilPoint.y * scale)
        : soilPoint.xz * scale + 100.0;
      Cell cell = cellAt(p, around);
      vec3 color = dark * 0.4;
      float shown = layStone(color, cell, insideStone(cell), dark, light);
      vec2 outwards = vec2(sin(soilTurn), cos(soilTurn));
      groundTilt = 1.2 * shown * (side
        ? cell.from.x * vec3(outwards.y, 0.0, -outwards.x) + cell.from.y * vec3(0.0, 1.0, 0.0)
        : vec3(cell.from.x, 0.0, cell.from.y));
      return color;
    }
    float tuft = soilNoise(soilPoint * scale);
    float fine = soilNoise(soilPoint * scale * 3.1);
    groundTilt = (vec3(tuft, 0.5, soilNoise(soilPoint * scale + 9.7)) - 0.5) * 1.5;
    return mix(dark, light, clamp(tuft * 0.55 + fine * 0.35 + (broad - 0.5) * 0.5, 0.0, 1.0));
  }
`;

/** Covers the jar's own ground, whose colour is in `diffuseColor` by now. */
export const POURED_COLOR = /* glsl */ `
  if (pouredCount > 0) {
    int which = pouredHere();
    if (which >= 0) diffuseColor.rgb = pouredColor(which) * (1.0 - 0.38 * groundShine);
  }
`;
