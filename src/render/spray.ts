import * as THREE from "three";

const MOST = 260;
/** Each droplet is gone after this many seconds. */
const LASTS = 0.75;

/** The cloud of fine droplets from a mister. */
export function createSpray() {
  const places = new Float32Array(MOST * 3);
  const ages = new Float32Array(MOST).fill(1);
  const speeds = new Float32Array(MOST * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  geometry.setAttribute("age", new THREE.BufferAttribute(ages, 1));
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { height: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float age;
        uniform float height;
        varying float shown;
        void main() {
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          shown = age >= 1.0 ? 0.0 : smoothstep(0.0, 0.12, age) * (1.0 - age);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = shown > 0.0 ? (0.012 + 0.05 * age) * height * projectionMatrix[1][1] / -seen.z : 0.0;
        }`,
      fragmentShader: /* glsl */ `
        varying float shown;
        void main() {
          float away = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(0.93, 0.96, 0.97), (1.0 - smoothstep(0.1, 1.0, away)) * shown * 0.32);
        }`,
    }),
  );
  points.renderOrder = 14;
  points.frustumCulled = false;
  points.visible = false;
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => void ((points.material as THREE.ShaderMaterial).uniforms.height!.value = renderer.getDrawingBufferSize(size).y / 2);
  let next = 0;
  let due = 0;

  return {
    points,
    /** Lets droplets fly from one place to another for this long. */
    puff(from: THREE.Vector3, to: THREE.Vector3, seconds: number) {
      due += seconds * 230;
      const far = Math.min(from.distanceTo(to), 0.9);
      for (; due >= 1; due--) {
        const i = next++ % MOST;
        ages[i] = Math.random() * 0.1;
        for (const [axis, name] of (["x", "y", "z"] as const).entries()) {
          places[i * 3 + axis] = from[name];
          speeds[i * 3 + axis] = ((to[name] - from[name]) / LASTS) * (1.1 + Math.random() * 0.9) + (Math.random() - 0.5) * far * 0.75;
        }
      }
      points.visible = true;
    },
    /** Moves them on, and returns whether any are left. */
    step(seconds: number): boolean {
      if (!points.visible) return false;
      let left = false;
      const slows = Math.exp(-2.2 * seconds);
      for (let i = 0; i < MOST; i++) {
        if (ages[i]! >= 1) continue;
        ages[i] = Math.min(ages[i]! + seconds / LASTS, 1);
        for (let axis = 0; axis < 3; axis++) {
          const at = i * 3 + axis;
          places[at] = places[at]! + speeds[at]! * seconds;
          speeds[at] = speeds[at]! * slows - (axis === 1 ? 0.25 * seconds : 0);
        }
        left = true;
      }
      geometry.attributes.position!.needsUpdate = true;
      geometry.attributes.age!.needsUpdate = true;
      points.visible = left;
      return left;
    },
  };
}
