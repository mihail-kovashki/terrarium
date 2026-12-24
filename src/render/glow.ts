import * as THREE from "three";

export interface GlowLook {
  /** Red, green and blue from 0 to 1, as they reach the screen. */
  halo: readonly [number, number, number];
  heart: readonly [number, number, number];
  /** How wide the halo is, in units. */
  size: number;
  /** For one that is as clear as a small moon: how much of its size the disc takes, from 0 to 1. */
  disc?: number;
  /** Lies on water, which would hide its lower half, so it counts as this much nearer. It is flat there, and ripples run through it. */
  nearer?: number;
  /** Hangs over the ground instead. It counts as nearer as well, and stays round. */
  overGround?: true;
}

/**
 * Small lights that light nothing around them: points with a bright heart in a
 * soft halo. Each has a `glow` from 0 to 1.
 */
export function createGlow(count: number, { halo, heart, size, disc = 0, nearer = 0, overGround }: GlowLook) {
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
      disc: { value: disc },
      nearer: { value: nearer },
      wet: { value: nearer > 0 && !overGround ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    // Light is added. It covers as much as it shines, or a picture without a background would get dark rims.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    vertexShader: /* glsl */ `
      attribute float glow;
      uniform float height;
      uniform float size;
      uniform float nearer;
      varying float bright;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        bright = glow;
        gl_Position = projectionMatrix * seen;
        if (nearer > 0.0) {
          vec4 front = projectionMatrix * (seen + vec4(0.0, 0.0, nearer, 0.0));
          gl_Position.z = front.z / front.w * gl_Position.w;
        }
        gl_PointSize = size * height * 0.5 * projectionMatrix[1][1] / -seen.z;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 halo;
      uniform vec3 heart;
      uniform float disc;
      uniform float wet;
      varying float bright;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        if (wet > 0.0) at = vec2(at.x + 0.022 * sin(at.y * 95.0 + 1.0), at.y * 1.75);
        float away = length(at) * 2.0;
        if (away > 1.0 || bright <= 0.0) discard;
        // A small heart in a wide, faint halo.
        float edge = 1.0 - away;
        float middle = disc > 0.0 ? 1.0 - smoothstep(disc * 0.8, disc, away) : exp(-away * away * 260.0);
        float around = 0.42 * exp(-away * away * 26.0) + 0.16 * edge * edge;
        vec3 light = (halo * around + heart * middle) * bright;
        gl_FragColor = vec4(light, max(max(light.r, light.g), light.b));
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
