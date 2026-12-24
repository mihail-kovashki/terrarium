import * as THREE from "three";

export interface GlowLook {
  /** Red, green and blue from 0 to 1, as they reach the screen. */
  halo: readonly [number, number, number];
  heart: readonly [number, number, number];
  /** How wide the halo is, in units. */
  size: number;
}

/**
 * Small lights that light nothing around them: points with a bright heart in a
 * soft halo. Each has a `glow` from 0 to 1.
 */
export function createGlow(count: number, { halo, heart, size }: GlowLook) {
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const glows = new THREE.BufferAttribute(new Float32Array(count), 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("glow", glows);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      height: { value: 1 },
      size: { value: size },
      halo: { value: new THREE.Vector3(...halo) },
      heart: { value: new THREE.Vector3(...heart) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float glow;
      uniform float height;
      uniform float size;
      varying float bright;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        bright = glow;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = size * height * 0.5 * projectionMatrix[1][1] / -seen.z;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 halo;
      uniform vec3 heart;
      varying float bright;
      void main() {
        float away = length(gl_PointCoord - 0.5) * 2.0;
        if (away > 1.0 || bright <= 0.0) discard;
        // A small heart in a wide, faint halo.
        float edge = 1.0 - away;
        float middle = exp(-away * away * 260.0);
        float around = 0.42 * exp(-away * away * 26.0) + 0.16 * edge * edge;
        gl_FragColor = vec4((halo * around + heart * middle) * bright, 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  // Behind the glass, and in front of water and mist.
  points.renderOrder = 9;
  points.onBeforeRender = (renderer) => {
    // The mirror in the water is a smaller picture.
    material.uniforms.height!.value = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
  };
  return { points, positions, glows };
}
