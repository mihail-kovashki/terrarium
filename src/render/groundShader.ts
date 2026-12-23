import * as THREE from "three";
import type { Ground, Landscape } from "../landscape";
import { JAR } from "../sim/jar";
import { FRONT } from "../sim/terrain";

const LAYERS = 5;
const PATCHES = 3;

const colors = (count: number) => ({ value: Array.from({ length: count }, () => new THREE.Color()) });
const vectors = (count: number) => ({ value: Array.from({ length: count }, () => new THREE.Vector4()) });

/** One set of numbers describes every landscape's ground, so they all share one program and switch at once. */
export function createGroundUniforms() {
  return {
    crumbColor: { value: new THREE.Color() },
    /** How much crumbs show, and how fine the ground is. */
    grain: { value: new THREE.Vector2(0, 1) },
    patchColor: colors(PATCHES),
    /** Amount, size, whether it keeps to level ground, whether it is fuzzy. */
    patchShape: vectors(PATCHES),
    /** Lowest and highest place. */
    patchRange: vectors(PATCHES),
    /** Direction across the ripples, their size and their depth. */
    ripples: { value: new THREE.Vector4() },
    crackColor: { value: new THREE.Color() },
    /** Size, width and glow. */
    cracks: { value: new THREE.Vector3() },
    pebbleDark: { value: new THREE.Color() },
    pebbleLight: { value: new THREE.Color() },
    /** Size and amount. */
    pebbles: { value: new THREE.Vector2() },
    layerColor: colors(LAYERS),
    layerStreaks: colors(LAYERS),
    layerDark: colors(LAYERS),
    layerLight: colors(LAYERS),
    /** Top, waviness, size of its stones, whether it has streaks. */
    layerShape: vectors(LAYERS),
    /** The height of the water, or 0. */
    waterLevel: { value: 0 },
  };
}

export type GroundUniforms = ReturnType<typeof createGroundUniforms>;

export function setGround(uniforms: GroundUniforms, { ground, water }: Landscape): void {
  uniforms.crumbColor.value.set(ground.crumbs);
  uniforms.grain.value.set(ground.crumbsShow, ground.fine ?? 1);
  for (let i = 0; i < PATCHES; i++) setPatch(uniforms, i, ground.patches?.[i]);
  const { ripples, cracks, pebbles } = ground;
  const across = ((ripples?.towards ?? 0) * Math.PI) / 180 + FRONT;
  uniforms.ripples.value.set(Math.cos(across), -Math.sin(across), ripples?.size ?? 1, ripples?.depth ?? 0);
  uniforms.crackColor.value.set(cracks?.color ?? "#000000");
  uniforms.cracks.value.set(cracks?.size ?? 1, cracks?.width ?? 0, cracks?.glow ?? 0);
  uniforms.pebbleDark.value.set(pebbles?.dark ?? "#000000");
  uniforms.pebbleLight.value.set(pebbles?.light ?? "#000000");
  uniforms.pebbles.value.set(pebbles?.size ?? 1, pebbles?.amount ?? 0);
  for (let i = 0; i < LAYERS; i++) {
    const layer = ground.layers?.[i];
    uniforms.layerColor.value[i]!.set(layer?.color ?? "#000000");
    uniforms.layerStreaks.value[i]!.set(layer?.streaks ?? layer?.color ?? "#000000");
    uniforms.layerDark.value[i]!.set(layer?.stones?.dark ?? "#000000");
    uniforms.layerLight.value[i]!.set(layer?.stones?.light ?? "#000000");
    uniforms.layerShape.value[i]!.set(
      layer ? JAR.floor + layer.to : 0,
      layer?.wavy ?? 0.012,
      layer?.stones?.size ?? 0,
      layer?.streaks ? 1 : 0,
    );
  }
  uniforms.waterLevel.value = water ? JAR.floor + water.level : 0;
}

function setPatch(uniforms: GroundUniforms, i: number, patch: NonNullable<Ground["patches"]>[number] | undefined): void {
  uniforms.patchColor.value[i]!.set(patch?.color ?? "#000000");
  uniforms.patchShape.value[i]!.set(patch?.amount ?? 0, patch?.size ?? 1, patch?.level ? 1 : 0, patch?.fuzzy ? 1 : 0);
  const [low, high] = patch?.between ?? [-1, 9];
  uniforms.patchRange.value[i]!.set(JAR.floor + low, JAR.floor + high, 0, 0);
}

/** Everything the ground's fragments need before `main`. */
export const GROUND_FUNCTIONS = /* glsl */ `
  varying vec3 soilPoint;
  varying float soilUp;
  varying float soilTop;
  uniform vec3 crumbColor;
  uniform vec2 grain;
  uniform vec3 patchColor[${PATCHES}];
  uniform vec4 patchShape[${PATCHES}];
  uniform vec4 patchRange[${PATCHES}];
  uniform vec4 ripples;
  uniform vec3 crackColor;
  uniform vec3 cracks;
  uniform vec3 pebbleDark;
  uniform vec3 pebbleLight;
  uniform vec2 pebbles;
  uniform vec3 layerColor[${LAYERS}];
  uniform vec3 layerStreaks[${LAYERS}];
  uniform vec3 layerDark[${LAYERS}];
  uniform vec3 layerLight[${LAYERS}];
  uniform vec4 layerShape[${LAYERS}];
  uniform float waterLevel;

  /** What the ground adds to the normal, and the light it gives off. Filled in along with the colour. */
  vec3 groundTilt = vec3(0.0);
  vec3 groundGlow = vec3(0.0);
  float groundShine = 0.0;

  float soilHash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float soilNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(soilHash(i), soilHash(i + vec3(1, 0, 0)), f.x),
          mix(soilHash(i + vec3(0, 1, 0)), soilHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(soilHash(i + vec3(0, 0, 1)), soilHash(i + vec3(1, 0, 1)), f.x),
          mix(soilHash(i + vec3(0, 1, 1)), soilHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }

  /** The cell a point is in, among scattered middles. Cells repeat after \`around\` steps across. */
  struct Cell { vec2 from; vec2 middle; vec2 own; float nearest; float second; };
  Cell cellAt(vec2 p, float around) {
    Cell found = Cell(vec2(0.0), vec2(0.0), vec2(0.0), 9.0, 9.0);
    vec2 base = floor(p);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 at = base + vec2(i, j);
      vec3 key = vec3(mod(at.x, around), at.y, 4.7);
      vec2 middle = at + 0.12 + 0.76 * vec2(soilHash(key), soilHash(key + 17.3));
      float away = distance(p, middle);
      if (away < found.nearest) {
        found.second = found.nearest;
        found.nearest = away;
        found.middle = middle;
        found.own = vec2(mod(at.x, around), at.y);
      } else found.second = min(found.second, away);
    }
    found.from = p - found.middle;
    return found;
  }
  /** How deep inside its stone a point is. Flattened where two stones touch, and round elsewhere. */
  float insideStone(Cell cell) {
    // Some are smaller than their space.
    float size = 0.47 + 0.2 * soilHash(vec3(cell.own, 21.7));
    float touching = cell.second - cell.nearest;
    float round = 1.4 * (size - cell.nearest);
    float blend = clamp(0.5 + (round - touching) / 0.5, 0.0, 1.0);
    return max(mix(round, touching, blend) - 0.25 * blend * (1.0 - blend), 0.0);
  }
  /** Lays a stone over a colour, with a little shade around it. Returns how much of it is stone. */
  float layStone(inout vec3 color, Cell cell, float inside, vec3 dark, vec3 light) {
    float shown = smoothstep(0.0, 0.09, inside);
    vec3 stone = mix(dark, light, soilHash(vec3(cell.own, 9.1))) * (0.82 + 0.3 * soilNoise(soilPoint * 60.0));
    color *= 1.0 - 0.45 * step(0.0001, inside);
    color = mix(color, stone * (0.45 + 0.55 * smoothstep(0.0, 0.3, inside)), shown);
    return shown;
  }

  vec3 grainOf(vec3 color, vec3 other, float show) {
    float crumbs = soilNoise(soilPoint * 34.0 * grain.y) * 0.6 + soilNoise(soilPoint * 80.0 * grain.y) * 0.4;
    float patches = soilNoise(soilPoint * 5.0);
    // Fine ground is more even.
    float rough = 1.0 / grain.y;
    color *= 1.0 + (crumbs - 0.5) * 0.62 * (0.4 + 0.6 * rough) + 0.18 * (patches - 0.5) + 0.02;
    return mix(color, other, show * smoothstep(0.7, 0.82, crumbs));
  }

  vec3 surfaceColor(vec3 base) {
    vec3 color = grainOf(base, crumbColor, grain.x);
    vec2 flat2 = soilPoint.xz;

    if (ripples.w > 0.0) {
      float bend = soilNoise(vec3(flat2 * 2.2, 1.0)) * 2.2 + soilNoise(vec3(flat2 * 6.0, 3.0)) * 0.5;
      float wave = dot(flat2, ripples.xy) / ripples.z * 6.2831853 + bend * 2.4;
      // Fades here and there, as wind does.
      float strength = ripples.w * smoothstep(0.15, 0.6, soilNoise(vec3(flat2 * 1.7, 8.0))) * smoothstep(0.7, 0.95, soilUp);
      groundTilt += vec3(ripples.x, 0.0, ripples.y) * cos(wave) * strength;
      color *= 1.0 + 0.16 * strength * sin(wave);
    }

    if (cracks.y > 0.0) {
      vec2 wander = vec2(soilNoise(vec3(flat2 * 7.0, 2.0)), soilNoise(vec3(flat2 * 7.0, 6.0))) - 0.5;
      Cell plate = cellAt(flat2 / cracks.x + wander * 0.5 + 40.0, 4096.0);
      float gap = plate.second - plate.nearest;
      float width = cracks.y / cracks.x * (0.6 + 0.8 * soilHash(vec3(plate.own, 3.0)));
      float open = 1.0 - smoothstep(width * 0.5, width * 1.3, gap);
      color *= 0.9 + 0.2 * soilHash(vec3(plate.own, 5.0));
      // Edges of the plates curl up a little.
      groundTilt += vec3(plate.from.x, 0.0, plate.from.y) * -0.7 * smoothstep(width * 5.0, width, gap) * (1.0 - open);
      color = mix(color, crackColor, open);
      groundGlow += crackColor * cracks.z * (open + 0.12 * smoothstep(width * 6.0, 0.0, gap));
    }

    if (pebbles.y > 0.0) {
      Cell cell = cellAt(flat2 / pebbles.x + 80.0, 4096.0);
      float there = step(soilHash(vec3(cell.own, 12.9)), pebbles.y * smoothstep(0.1, 0.55, soilNoise(vec3(cell.middle * pebbles.x * 2.4, 5.0)) + pebbles.y * 0.5));
      float shown = layStone(color, cell, insideStone(cell) * there, pebbleDark, pebbleLight);
      groundTilt += vec3(cell.from.x, 0.0, cell.from.y) * 1.3 * shown;
    }

    for (int i = 0; i < ${PATCHES}; i++) {
      vec4 shape = patchShape[i];
      if (shape.x <= 0.0) continue;
      float n = soilNoise(vec3(flat2 / shape.y, float(i) * 7.0 + 2.0)) * 0.7 + soilNoise(vec3(flat2 / shape.y * 3.7, float(i) * 5.0)) * 0.3;
      float edge = soilNoise(vec3(flat2 * 40.0, 4.0)) * 0.12;
      float cover = smoothstep(0.0, mix(0.07, 0.16, shape.w), n + edge - 1.06 + shape.x * 1.02);
      cover *= mix(1.0, smoothstep(0.72, 0.9, soilUp + edge * 0.6), shape.z);
      cover *= smoothstep(patchRange[i].x - 0.03, patchRange[i].x + 0.03, soilPoint.y + edge * 0.2);
      cover *= 1.0 - smoothstep(patchRange[i].y - 0.03, patchRange[i].y + 0.03, soilPoint.y + edge * 0.2);
      float tufts = soilNoise(soilPoint * 90.0) * 0.6 + soilNoise(soilPoint * 210.0) * 0.4;
      vec3 patchLook = patchColor[i] * mix(0.93 + 0.14 * tufts, 0.45 + 1.0 * tufts, shape.w);
      color = mix(color, patchLook, cover);
      groundTilt = mix(groundTilt, (vec3(tufts, 0.5, soilNoise(soilPoint * 90.0 + 9.0)) - 0.5) * shape.w * 1.4, cover);
      groundGlow *= 1.0 - cover;
    }
    return color;
  }

  /** What shows through the glass. */
  vec3 sideColor(vec3 base) {
    // The surface has some thickness, so that moss or snow shows from the side too.
    if (soilPoint.y > soilTop - 0.014 - 0.01 * soilNoise(soilPoint * 30.0)) {
      groundTilt = vec3(0.0);
      return surfaceColor(base);
    }
    vec3 color = grainOf(base, crumbColor, grain.x);
    float turn = atan(soilPoint.x, soilPoint.z);
    vec2 outwards = normalize(soilPoint.xz);
    float below = 0.0;
    for (int i = 0; i < ${LAYERS}; i++) {
      vec4 shape = layerShape[i];
      if (shape.x <= 0.0) break;
      // Several waves around the jar, meeting where they began.
      float wave = sin(turn * 2.0 + float(i) * 2.1) * 0.5 + sin(turn * 5.0 + float(i) * 4.7) * 0.3 + sin(turn * 11.0 + float(i)) * 0.2;
      // Every layer stays under the surface, and under the ones above it.
      float under = 0.05 + 0.035 * float(${LAYERS - 1} - i);
      float top = min(shape.x + wave * shape.y, soilTop - under);
      float rough = (soilNoise(soilPoint * 45.0) - 0.5) * 0.014;
      if (soilPoint.y > below && soilPoint.y + rough < top) {
        vec3 inside = layerColor[i];
        if (shape.w > 0.0) {
          float streak = soilNoise(vec3(outwards * 3.0, soilPoint.y * 70.0 + float(i) * 9.0));
          inside = mix(inside, layerStreaks[i], smoothstep(0.42, 0.68, streak));
        }
        color = grainOf(inside, inside * 1.35, 0.4);
      }
      if (shape.z > 0.0) {
        float around = floor(6.2831853 * 1.18 / shape.z);
        vec2 p = vec2((turn / 6.2831853 + 0.5) * around, soilPoint.y / shape.z * 1.2);
        Cell cell = cellAt(p, around);
        float height = cell.middle.y * shape.z / 1.2;
        float there = step(below, height) * step(height, top + shape.z * 0.7 * (soilHash(vec3(cell.own, 2.0)) - 0.5));
        float shown = layStone(color, cell, insideStone(cell) * there, layerDark[i], layerLight[i]);
        groundTilt = mix(groundTilt, (cell.from.x * vec3(outwards.y, 0.0, -outwards.x) + cell.from.y * vec3(0.0, 1.0, 0.0)) * 1.1, shown);
      }
      below = max(top, below);
    }
    return color;
  }
`;

/** Sets the colour of the finished ground, along with its tilt and glow. */
export const GROUND_COLOR = /* glsl */ `
  diffuseColor.rgb = soilUp < 0.2 ? sideColor(diffuseColor.rgb) : surfaceColor(diffuseColor.rgb);
  if (waterLevel > 0.0) {
    // Wet ground is darker, a little way above the water too.
    float wet = 1.0 - smoothstep(waterLevel, waterLevel + 0.05, soilPoint.y + 0.02 * soilNoise(soilPoint * 20.0));
    diffuseColor.rgb *= 1.0 - 0.38 * wet;
    groundShine = wet * step(0.2, soilUp) * step(waterLevel, soilPoint.y);
  }
`;

export const GROUND_NORMAL = /* glsl */ `
  normal = normalize(normal + mat3(viewMatrix) * groundTilt);
`;
