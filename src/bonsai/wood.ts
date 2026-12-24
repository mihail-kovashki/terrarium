import * as THREE from "three";
import { SHADER_NOISE } from "../render/noise";
import { MATERIALS } from "../render/shape";
import { followYear, type Changes } from "./year";

/** An old pine's bark breaks into thick plates, longer than wide, with dark cracks all around each. */
const PLATES = /* glsl */ `
          vec3 broad = vec3(vGrain.xy * 27.0, vGrain.z * 12.0) + (vec3(bends, plate, grain * 0.35) - 0.5) * 0.9;
          vec3 home = floor(broad);
          // The nearest two middles of plates. Between them is a crack.
          vec2 two = vec2(9.0);
          float own = 0.0;
          for (int i = 0; i < 27; i++) {
            vec3 cell = home + vec3(i % 3 - 1, (i / 3) % 3 - 1, i / 9 - 1);
            vec3 to = cell + 0.15 + 0.7 * vec3(hash3(cell), hash3(cell + 17.0), hash3(cell + 31.0)) - broad;
            float far = dot(to, to);
            if (far < two.x) {
              two = vec2(far, two.x);
              own = hash3(cell + 5.0);
            } else two.y = min(two.y, far);
          }
          float deep = sqrt(two.y) - sqrt(two.x);
          float close = 1.0 - smoothstep(0.5, 1.6, size * 0.5);
          float crack = (1.0 - smoothstep(0.03, 0.2, deep)) * bark * close;
          diffuseColor.rgb *= 1.0 + bark * close * ((own - 0.5) * 0.45 + smoothstep(0.15, 0.6, deep) * 0.3);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.027, 0.02), crack * 0.82);
          fissure = 0.0;`;

/** The bark of a cherry is smooth, and pale bands of pores run around it. */
const BANDS = /* glsl */ `
          float band = noise3(vec3(vGrain.xy * 13.0, vGrain.z * 95.0 + bends * 2.0));
          diffuseColor.rgb *= 1.0 + smoothstep(0.62, 0.76, band) * 1.1 * (1.0 - smoothstep(0.5, 1.8, size)) * smoothstep(0.012, 0.03, length(vGrain.xy));
          fissure *= 0.3;`;

/** Old wood without its bark: fine cracks that wind along it, and a dark line where the bark ends. */
const DEADWOOD = /* glsl */ `
          float bare = vGrain.w - 1.0;
          if (bare > 0.0) {
            float turn = vGrain.z * 6.0;
            vec2 own = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vGrain.xy;
            float near = 1.0 - smoothstep(0.4, 1.6, size);
            float sway = noise3(vGrain.xyz * 9.0) * 0.7;
            // Long hollows, the cracks in them, and a fine grain over all of it.
            float hollow = smoothstep(0.42, 0.7, noise3(vec3(own * 38.0, vGrain.z * 1.6) + sway));
            float split = 1.0 - smoothstep(0.0, 0.07, abs(noise3(vec3(own * 62.0, vGrain.z * 2.2) + sway + 9.0) - 0.5));
            float fibre = noise3(vec3(own * 190.0, vGrain.z * 14.0));
            float shown = smoothstep(0.3, 0.7, bare);
            diffuseColor.rgb *= 1.0 - shown * (hollow * 0.3 + split * 0.5 * near + (fibre - 0.35) * 0.35 * near);
            // The living bark is dark and thick where it ends.
            diffuseColor.rgb *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.32, abs(bare - 0.45)));
          }`;

/** The usual material, with fine bark that runs along the wood. Leaves have no `grain` and stay as they are, or have less than none and follow the `year`. */
export function createWood(year: { value: number }, changes: Changes): THREE.Material {
  const usual = MATERIALS.plain;
  const wood = usual.clone();
  const pine = changes === "candles";
  wood.customProgramCacheKey = () => `bark ${usual.customProgramCacheKey()}`;
  wood.onBeforeCompile = (shader, renderer) => {
    usual.onBeforeCompile.call(wood, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "attribute vec4 grain;\nvarying vec4 vGrain;\nvoid main() {")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGrain = grain;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `varying vec4 vGrain;\n${SHADER_NOISE}\nvoid main() {`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        if (vGrain.w > 0.01) {
          // Narrow across the wood and long along it, and gone where it would be finer than the picture.
          vec3 way = vec3(vGrain.xy * 58.0, vGrain.z * 9.0);
          float size = max(length(fwidth(way.xy)), fwidth(way.z));
          float bark = vGrain.w > 1.0 ? 2.0 - vGrain.w : vGrain.w;
          float shows = bark * (1.0 - smoothstep(0.3, 1.1, size));
          float finest = bark * (1.0 - smoothstep(0.1, 0.4, size));
          float bends = noise3(way * vec3(0.5, 0.5, 1.6) + 11.0);
          float plate = noise3(way + vec3(bends * 1.4) + 40.0);
          // Fissures run between the plates, and each plate has its own shade and a fine grain.
          float fissure = 1.0 - smoothstep(0.0, 0.11, abs(plate - 0.5));
          float grain = noise3(way * vec3(5.0, 5.0, 3.0));${pine ? PLATES : changes === "flowers" ? BANDS : ""}
          diffuseColor.rgb *= 1.0 + shows * ((bends - 0.5) * 0.4 + (plate - 0.5) * 0.35 - fissure * 0.36) + finest * (grain - 0.5) * 0.4;
          // Here and there a pale spot of lichen.
          float lichen = smoothstep(0.7, 0.76, noise3(vec3(vGrain.xy * 26.0, vGrain.z * 22.0) + 70.0)) * smoothstep(0.03, 0.07, length(vGrain.xy));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.45, 0.36), lichen * bark * (0.35 + 0.35 * grain));${pine ? DEADWOOD : ""}
        }`,
      )
      // Light shines through a leaf, so from below it is a little darker and not black.
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif (vGrain.w <= 0.0 && !gl_FrontFacing) {\n  normal = normalize(vNormal);\n  diffuseColor.rgb *= vGrain.w < -1.0 ? vec3(0.95, 0.86, 0.89) : vec3(0.72, 0.78, 0.6);\n}")
      // Snow lies on branches. A twig is too thin to hold any, and would be lost against the sky.
      .replace("if (dust > 0.0) {", "if (dust > 0.0 && length(vGrain.xy) > 0.011) {");
  };
  followYear(wood, year, changes);
  return wood;
}
