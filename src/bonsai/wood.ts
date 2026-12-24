import * as THREE from "three";
import { SHADER_NOISE } from "../render/noise";
import { MATERIALS } from "../render/shape";
import { followYear } from "./year";

/** The usual material, with fine bark that runs along the wood. Leaves have no `grain` and stay as they are, or have less than none and follow the `year`. */
export function createWood(year: { value: number }): THREE.Material {
  const usual = MATERIALS.plain;
  const wood = usual.clone();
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
          float shows = vGrain.w * (1.0 - smoothstep(0.3, 1.1, size));
          float finest = vGrain.w * (1.0 - smoothstep(0.1, 0.4, size));
          float bends = noise3(way * vec3(0.5, 0.5, 1.6) + 11.0);
          float plate = noise3(way + vec3(bends * 1.4) + 40.0);
          // Fissures run between the plates, and each plate has its own shade and a fine grain.
          float fissure = 1.0 - smoothstep(0.0, 0.11, abs(plate - 0.5));
          float grain = noise3(way * vec3(5.0, 5.0, 3.0));
          diffuseColor.rgb *= 1.0 + shows * ((bends - 0.5) * 0.4 + (plate - 0.5) * 0.35 - fissure * 0.36) + finest * (grain - 0.5) * 0.4;
          // Here and there a pale spot of lichen.
          float lichen = smoothstep(0.7, 0.76, noise3(vec3(vGrain.xy * 26.0, vGrain.z * 22.0) + 70.0)) * smoothstep(0.03, 0.07, length(vGrain.xy));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.45, 0.36), lichen * vGrain.w * (0.35 + 0.35 * grain));
        }`,
      )
      // Light shines through a leaf, so from below it is a little darker and not black.
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif (vGrain.w <= 0.0 && !gl_FrontFacing) {\n  normal = normalize(vNormal);\n  diffuseColor.rgb *= vec3(0.72, 0.78, 0.6);\n}")
      // Snow lies on branches. A twig is too thin to hold any, and would be lost against the sky.
      .replace("if (dust > 0.0) {", "if (dust > 0.0 && length(vGrain.xy) > 0.011) {");
  };
  followYear(wood, year);
  return wood;
}
