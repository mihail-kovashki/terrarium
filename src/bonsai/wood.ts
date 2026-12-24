import * as THREE from "three";
import { SHADER_NOISE } from "../render/noise";
import { MATERIALS } from "../render/shape";

/** The usual material, with fine bark that runs along the wood. What has no `grain`, such as leaves, stays as it is. */
export function createWood(): THREE.Material {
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
          vec3 way = vec3(vGrain.xy * 110.0, vGrain.z * 15.0);
          float shows = vGrain.w * (1.0 - smoothstep(0.25, 0.9, max(length(fwidth(way.xy)), fwidth(way.z))));
          float fine = noise3(way + 40.0);
          float broad = noise3(way * vec3(0.4, 0.4, 0.6) + 11.0);
          float crack = smoothstep(0.42, 0.2, fine * 0.6 + broad * 0.4);
          diffuseColor.rgb *= 1.0 + shows * ((broad - 0.5) * 0.34 + (fine - 0.5) * 0.4 - crack * 0.42);
        }`,
      );
  };
  return wood;
}
