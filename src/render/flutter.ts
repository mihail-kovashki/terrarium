import type * as THREE from "three";

/** How high the washing line hangs above its foot, which follows `line_height` in assets-src/village.py. */
const lineAt = (x: number): number => 0.318 + 0.05 * (x / 0.33) ** 2 + 0.012 * x;
/** The cloth is between the two poles, and well above the pail. */
const [BETWEEN, ABOVE, THICK] = [0.3, 0.14, 0.045];

/** For each vertex of a model how far it hangs below what it is pegged to, or undefined for a model without cloth. */
export function clothOf(model: string, positions: Float32Array): Float32Array | undefined {
  if (model !== "ornament-washing-line") return undefined;
  const hangs = new Float32Array(positions.length / 3);
  for (let i = 0; i < hangs.length; i++) {
    const [x, y, z] = [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
    if (Math.abs(x) < BETWEEN && y > ABOVE && Math.abs(z) < THICK) hangs[i] = Math.max(lineAt(x) - y, 0);
  }
  return hangs;
}

/** Lets cloth flutter in the wind of the jar, more towards its foot. */
export function addFlutter(material: THREE.Material, wind: { value: THREE.Vector3 }): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "attribute float hangs;\nuniform vec3 wind;\nvoid main() {")
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        if (hangs * wind.x > 0.0) {
          float t = wind.z * wind.y;
          // It leans with the wind, swings slowly, and a ripple runs down each piece.
          float swing = 0.45 + 0.4 * sin(t * 1.3 + position.x * 5.0) + 0.3 * sin(t * 2.9 + position.x * 21.0);
          float ripple = 0.35 * sin(t * 5.2 + position.x * 40.0 - hangs * 38.0);
          transformed.z += min(wind.x, 1.6) * hangs * (0.42 * swing + 0.3 * ripple);
        }`,
      );
  };
  // Otherwise it would share its program with models that stand still.
  material.customProgramCacheKey = () => "flutter";
}
