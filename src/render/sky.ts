import * as THREE from "three";
import type { Landscape } from "../landscape";
import { SHADER_NOISE } from "./noise";

const SHAPES = { none: 0, hills: 1, peaks: 2, trees: 3, dunes: 4, sea: 5 } as const;

const WHOLE = new THREE.Vector4(0, 0, 1, 1);

/** How far down the camera looks at first, for which every horizon was drawn. */
const USUAL_TILT = 0.35;

export interface Sky {
  mesh: THREE.Mesh;
  /** Only changes numbers, so it is quick enough for every frame. */
  dress(look: Landscape): void;
}

/**
 * Everything behind the jar: a fade from top to bottom, and in some landscapes a
 * far horizon, a moon, stars or northern lights. It is soft and pale, like
 * something seen through a misted window, so that the jar stays the only sharp
 * thing. Turning the camera moves along the horizon.
 */
export function createSky(): Sky {
  const uniforms = {
    top: { value: new THREE.Color() },
    bottom: { value: new THREE.Color() },
    /** Width over height of the screen, the camera's turn, and how far down it looks. */
    view: { value: new THREE.Vector3(1, 0, 0) },
    /** The part of the screen that is drawn: its left and lower edge, its width and its height. */
    part: { value: new THREE.Vector4(0, 0, 1, 1) },
    horizonColor: { value: new THREE.Color() },
    /** Shape, height, how much it shows, and where it starts from the bottom. */
    horizon: { value: new THREE.Vector4() },
    moonColor: { value: new THREE.Color() },
    /** Around the jar, up the screen, size, and how far its light reaches. */
    moon: { value: new THREE.Vector4() },
    stars: { value: 0 },
    lightsLow: { value: new THREE.Color() },
    lightsHigh: { value: new THREE.Color() },
    lights: { value: 0 },
    windows: { value: 0 },
    /** How much of the pool of light shows. Paper stays as white as it is, and pale places nearly so. */
    pools: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    // It lies as far away as can be and comes last of all that is solid, so only what shows of it is worked out.
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 place;
      uniform vec4 part;
      void main() {
        place = part.xy + (position.xy * 0.5 + 0.5) * part.zw;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 place;
      uniform vec3 top;
      uniform vec3 bottom;
      uniform vec3 view;
      uniform vec3 horizonColor;
      uniform vec4 horizon;
      uniform vec3 moonColor;
      uniform vec4 moon;
      uniform float stars;
      uniform vec3 lightsLow;
      uniform vec3 lightsHigh;
      uniform float lights;
      uniform float windows;
      uniform float pools;

      ${SHADER_NOISE}
      float noise1(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash2(vec2(i, 1.0)), hash2(vec2(i + 1.0, 1.0)), f); }

      /** Counting around the jar. Half a step in, because dividing can come out a hair too low where the ends meet. */
      float wrap(float cell, float often) { return floor(mod(cell + 0.5, often)); }

      /** The skyline of one row of far things, from 0 to 1. Everything repeats after a whole turn around the jar. */
      float skyline(float turn, float row) {
        float x = turn * 6.2831853;
        float seed = row * 2.7;
        if (horizon.x < 1.5) return 0.55 + 0.25 * sin(x * 2.0 + seed) + 0.14 * sin(x * 5.0 + seed * 3.0) + 0.05 * sin(x * 11.0 + seed);
        if (horizon.x < 2.5) {
          float high = 0.0;
          for (int i = 0; i < 2; i++) {
            float often = i == 0 ? 9.0 : 23.0;
            float at = turn * often + seed;
            float cell = floor(at);
            float peak = 0.35 + 0.65 * hash2(vec2(wrap(cell, often), row));
            // Every slope comes down to the same height, so that one meets the next without a step.
            high = max(high, 0.32 + (peak * (i == 0 ? 1.0 : 0.72) - 0.32) * (1.0 - 2.0 * abs(fract(at) - 0.5)));
          }
          return high + 0.025 * noise1(fract(turn) * 300.0);
        }
        if (horizon.x < 3.5) {
          float often = 74.0 + row * 23.0;
          float at = turn * often + seed;
          float own = hash2(vec2(wrap(floor(at), often), row));
          float across = abs(fract(at) - 0.5) * 2.0;
          // Layered branches make the edges uneven, and some trees stand far above the rest.
          float tree = pow(1.0 - across, 0.75) - 0.1 * abs(fract((1.0 - across) * 5.0) - 0.5);
          return 0.34 + (0.16 + 0.4 * own * own) * tree + 0.07 * sin(x * 3.0 + seed) + 0.03 * noise1(fract(turn) * 400.0);
        }
        if (horizon.x < 4.5) {
          float at = fract(turn * 4.0 + row * 0.37);
          return 0.35 + 0.5 * (at < 0.7 ? smoothstep(0.0, 1.0, at / 0.7) : 1.0 - smoothstep(0.0, 1.0, (at - 0.7) / 0.3)) + 0.05 * sin(x * 3.0);
        }
        return 0.5;
      }

      void main() {
        float up = place.y;
        vec3 color = mix(bottom, top, smoothstep(0.08, 0.92, up));
        // What is on the screen, as a part of a whole turn around the jar.
        float turn = view.y + (place.x - 0.5) * view.x * 0.16;
        // Looking down on the jar lifts what is far away out of view.
        float rise = up - view.z;

        if (lights > 0.0) {
          float x = turn * 6.2831853;
          float fold = 0.6 + 0.09 * sin(x * 3.0 + 1.0) + 0.05 * sin(x * 8.0) + 0.02 * sin(x * 21.0);
          float above = rise - fold;
          float curtain = smoothstep(-0.02, 0.02, above) * exp(-max(above, 0.0) * 5.0);
          float rays = 0.6 + 0.4 * noise1(turn * 160.0 + 3.0 * sin(x * 4.0));
          float comes = smoothstep(-0.2, 0.7, sin(x * 2.0 + 2.3)) ;
          color += mix(lightsLow, lightsHigh, clamp(above * 4.0, 0.0, 1.0)) * curtain * rays * comes * lights;
        }
        if (stars > 0.0) {
          vec2 p = vec2(turn * 260.0, rise * 42.0);
          vec2 cell = floor(p);
          float chance = hash2(cell + 7.0);
          vec2 at = 0.2 + 0.6 * vec2(hash2(cell + 1.0), hash2(cell + 2.0));
          vec2 away = (p - cell - at) / vec2(0.16 * 260.0 / 42.0, 1.0);
          float star = smoothstep(0.075, 0.0, length(away)) * step(1.0 - stars * 0.5, chance);
          color += vec3(0.9, 0.94, 1.0) * star * smoothstep(0.25, 0.7, rise) * (0.35 + 0.65 * hash2(cell + 3.0));
        }
        if (moon.z > 0.0) {
          float across = fract(turn - moon.x + 0.5) - 0.5;
          float away = length(vec2(across / 0.16, rise - moon.y));
          float disc = 1.0 - smoothstep(moon.z * 0.97, moon.z * 1.03, away);
          float halo = exp(-max(away - moon.z, 0.0) / moon.w);
          color = mix(color, moonColor, max(disc * 0.94, halo * 0.32));
        }
        if (horizon.x > 0.5) {
          for (int row = 0; row < 3; row++) {
            float far = 1.0 - float(row) / 3.0;
            float line = horizon.w + horizon.y * skyline(turn, float(row)) * (0.55 + 0.45 * far) - (1.0 - far) * horizon.y * 0.35;
            // Far rows are softer and paler than near ones.
            float solid = smoothstep(0.004 + 0.007 * far, -0.004, rise - line);
            float haze = smoothstep(horizon.w - 0.2, horizon.w + horizon.y, rise);
            color = mix(color, horizonColor, solid * horizon.z * (1.0 - 0.62 * far) * (0.25 + 0.75 * haze));
          }
          if (windows > 0.0) {
            // A few houses, some close together, at different heights of the nearer hills.
            float p = turn * 90.0;
            float cell = wrap(floor(p), 90.0);
            float home = hash2(vec2(cell, 31.0));
            float line = horizon.w + horizon.y * (skyline(turn, 1.0) * 0.85 - 0.13);
            vec2 at = vec2((fract(p) - 0.25 - 0.5 * hash2(vec2(cell, 32.0))) / (0.16 * 90.0), rise - line + horizon.y * (0.12 + 0.4 * hash2(vec2(cell, 33.0))));
            // Square, and some with a smaller one beside it and lower down. Two alike would be eyes.
            vec2 one = abs(at);
            vec2 other = abs(at - vec2(0.0075, -0.0045));
            float lit = smoothstep(0.0034, 0.002, max(one.x * 1.25, one.y)) + 0.7 * step(0.66, home) * smoothstep(0.0025, 0.0013, max(other.x, other.y));
            color += vec3(1.0, 0.6, 0.22) * windows * step(0.45, home) * (lit + 0.2 * pow(max(1.0 - length(at) / 0.017, 0.0), 2.0));
          }
        }
        // A pool of light behind the jar, and a little less towards the corners.
        vec2 middle = vec2((place.x - 0.5) * min(view.x, 1.6), place.y - 0.52);
        float pool = exp(-dot(middle, middle) * 7.0);
        color *= mix(1.0, 0.86 + 0.24 * pool, pools);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        // A wide, slow fade would otherwise show its steps.
        gl_FragColor.rgb += (hash2(gl_FragCoord.xy) - 0.5) / 255.0;
      }`,
  });
  // One triangle that covers the whole screen.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  const size = new THREE.Vector2();
  const back = new THREE.Vector3();
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    renderer.getDrawingBufferSize(size);
    // Back along the way it looks, so that moving the view aside or up takes the horizon along with the jar.
    back.setFromMatrixColumn(camera.matrixWorld, 2);
    const down = Math.asin(THREE.MathUtils.clamp(back.y, -1, 1)) - USUAL_TILT;
    // From low down it would sink below the jar, as if it were in front of the table.
    // A camera that draws a small picture in a corner of the canvas says itself how wide that is for its height.
    const wide = (camera.userData.wide as number | undefined) ?? size.x / size.y;
    uniforms.view.value.set(wide, Math.atan2(back.x, back.z) / -(Math.PI * 2), down * (down > 0 ? 0.9 : 0.12));
    // A picture shows only what is inside its frame, and that has to be what was there on the screen.
    uniforms.part.value.copy((camera.userData.part as THREE.Vector4 | undefined) ?? WHOLE);
  };

  return {
    mesh,
    dress({ backdrop, sky, paper, filter }) {
            const { top, bottom } = typeof backdrop === "string" ? { top: backdrop, bottom: backdrop } : backdrop;
      uniforms.top.value.set(top);
      uniforms.bottom.value.set(bottom);
      const { r, g, b } = uniforms.top.value;
      uniforms.pools.value = paper || filter ? 0 : 1 - 0.5 * THREE.MathUtils.smoothstep(Math.min(r, g, b), 0.55, 0.75);
      const { horizon, moon, stars, lights, windows } = sky ?? {};
      uniforms.horizonColor.value.set(horizon?.color ?? top);
      uniforms.horizon.value.set(SHAPES[horizon?.shape ?? "none"], horizon?.height ?? 0, horizon?.shows ?? 0.7, horizon?.from ?? 0.42);
      uniforms.moonColor.value.set(moon?.color ?? top);
      // Its place is given from the middle of the first view.
      uniforms.moon.value.set((moon?.x ?? 0) * 0.16 - 0.45 / (Math.PI * 2), moon?.y ?? 0, moon?.size ?? 0, moon?.halo ?? 0.12);
      uniforms.stars.value = stars ?? 0;
      uniforms.lightsLow.value.set(lights?.low ?? "#000000");
      uniforms.lightsHigh.value.set(lights?.high ?? "#000000");
      uniforms.lights.value = lights?.strength ?? 0;
      uniforms.windows.value = windows ?? 0;
    },
  };
}
