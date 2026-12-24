import * as THREE from "three";
import { clamp, lerp } from "../sim/math";

/**
 * What the year does to the leaves of a tree that sheds them. The year runs from 0 for spring to 4, as in
 * `src/render/seasons.ts`. The shape of the tree stays the same all year: each leaf knows its foot and when its turn
 * comes, and opens, reddens and falls where it is drawn. So a season costs nothing to work out.
 */

/**
 * This part of the leaves comes down while summer turns to autumn, beginning at `first`, and the others while autumn
 * turns to winter. In between, in autumn itself, none hangs in the air. `over` is how long it takes until the last
 * one of each lets go, and `takes` how long each falls.
 */
const FALLS = { share: 0.2, first: 1.66, then: 2.02, over: [0.16, 0.7], takes: 0.17 } as const;
const letsGo = (late: number): number =>
  late < FALLS.share ? FALLS.first + (late / FALLS.share) * FALLS.over[0] : FALLS.then + ((late - FALLS.share) / (1 - FALLS.share)) * FALLS.over[1];
/** From here on, the leaves are those of the next year. */
const OPENS = 3.4;

/** Whether a leaf hangs on the tree. `late` is when its turn comes, from 0 to 1. */
export const hangs = (late: number, year: number): boolean => year < letsGo(late) || year > OPENS + 0.1 + late * 0.35;

/** The part of all leaves that lies on the ground, from 0 to 1. Under the snow they go, and the last ones when it melts. */
export const fallen = (year: number): number => (clamp((year - FALLS.first - FALLS.takes) / FALLS.over[0]) * FALLS.share * 2 + clamp((year - FALLS.then - FALLS.takes) / FALLS.over[1]) * (1 - FALLS.share * 2)) * (1 - 0.62 * clamp((year - 2.7) / 0.3)) * (1 - clamp((year - 3.1) / 0.6));

const YEAR = /* glsl */ `
  attribute vec4 grain;
  uniform float year;
  /** Where a point of a leaf is at this time of the year. */
  vec3 leafInYear(vec3 at) {
    float late = -grain.w;
    float turn = fract(late * 57.3);
    float goes = late < ${FALLS.share.toFixed(2)} ? ${FALLS.first.toFixed(2)} + late * ${(FALLS.over[0] / FALLS.share).toFixed(3)} : ${FALLS.then.toFixed(2)} + (late - ${FALLS.share.toFixed(2)}) * ${(FALLS.over[1] / (1 - FALLS.share)).toFixed(3)};
    float falls = clamp((year - goes) / ${FALLS.takes.toFixed(2)}, 0.0, 1.0);
    // Small and new in spring, and at their full size by summer.
    float size = year > ${OPENS.toFixed(2)} ? 0.74 * smoothstep(3.5 + late * 0.35, 3.65 + late * 0.35, year) : year < 1.0 ? mix(0.74, 1.0, smoothstep(0.0, 0.8, year)) : 1.0 - step(1.0, falls);
    vec3 own = (at - grain.xyz) * size;
    if (falls > 0.0 && falls < 1.0) {
      float t = falls * (5.0 + turn * 4.0);
      own = mat3(cos(t), 0.0, -sin(t), 0.0, 1.0, 0.0, sin(t), 0.0, cos(t)) * own;
      own.y += own.x * sin(t * 1.7) * 0.8;
      own += vec3(sin(t * 1.3 + turn * 6.0) * 0.09, -max(grain.y - 0.02, 0.0) * falls * falls, cos(t + turn * 9.0) * 0.07) * vec3(falls, 1.0, falls);
    }
    return grain.xyz + own;
  }
`;

/**
 * A tree that flowers does so in spring, before its leaves have grown. From autumn on its buds can be seen, and while
 * spring turns to summer the petals come down one after the other.
 */
const PETALS_FALL = { first: 0.12, over: 0.5, takes: 0.22 } as const;
/** Whether there is anything of a flower, which has its turn from 1 to 2. */
const flowers = (late: number, year: number): boolean => year > 2.2 || year < PETALS_FALL.first + (late - 1) * PETALS_FALL.over;
/** Whether what comes and goes with the year is there. `late` is when its turn comes. */
export const isThere = (late: number, year: number, changes: Changes): boolean => (changes === "candles" ? candlesStand(year) : late > 1 ? flowers(late, year) : hangs(late, year));
/** The part of all petals that lies on the ground, from 0 to 1. A few have come down already in spring itself. */
export const petalsDown = (year: number): number => (year > 1 ? clamp((year - 3.7) / 0.3) * 0.4 : lerp(0.4, 1, clamp((year - PETALS_FALL.first) / PETALS_FALL.over)) * (1 - clamp((year - 0.75) / 0.25)));

const FLOWERS = /* glsl */ `
  vec3 flowerInYear(vec3 at) {
    float late = -grain.w - 1.0;
    float falls = year < 1.5 ? clamp((year - ${PETALS_FALL.first.toFixed(2)} - late * ${PETALS_FALL.over.toFixed(2)}) / ${PETALS_FALL.takes.toFixed(2)}, 0.0, 1.0) : 0.0;
    float size = year < 1.5 ? 1.0 - step(1.0, falls) : 0.26 * smoothstep(1.9, 2.6, year) + 0.74 * smoothstep(3.45 + late * 0.3, 3.7 + late * 0.3, year);
    vec3 own = (at - grain.xyz) * size;
    if (falls > 0.0 && falls < 1.0) {
      float t = falls * (4.0 + late * 5.0);
      own.y += own.x * sin(t) * 0.8;
      own += vec3(sin(t + late * 6.0) * 0.12, -max(grain.y - 0.02, 0.0) * falls * falls, cos(t * 0.8 + late * 9.0) * 0.1) * vec3(falls, 1.0, falls);
    }
    return grain.xyz + own;
  }
  /** Closed it is darker than open. */
  vec3 petalInYear(vec3 open) {
    return mix(open, vec3(0.34, 0.055, 0.1), year < 1.5 ? 0.0 : 1.0 - smoothstep(3.5, 3.9, year));
  }
`;

/** Where a point of a candle is. They rise in spring, and by summer they have opened into the needles around them. */
const CANDLES = /* glsl */ `
  attribute vec4 grain;
  uniform float year;
  vec3 leafInYear(vec3 at) {
    float late = -grain.w;
    float size = year > 3.0 ? smoothstep(3.45 + late * 0.2, 3.8 + late * 0.2, year) : 1.0 - smoothstep(0.35 + late * 0.25, 0.7 + late * 0.25, year);
    return grain.xyz + (at - grain.xyz) * size;
  }
`;
/** Whether they stand. */
const candlesStand = (year: number): boolean => year > 3.6 || year < 0.6;

const COLOURS = /* glsl */ `
  /** Its colour at this time of the year, as light or dark as it is in summer. */
  vec3 colourInYear(vec3 summer) {
    float late = -grain.w;
    float turn = fract(late * 57.3);
    float shade = clamp(dot(summer, vec3(0.21, 0.72, 0.07)) / 0.135, 0.0, 2.4);
    // Whole branches turn before others, those in the sun at the top and outside first.
    float early = 0.5 + 0.3 * sin(grain.x * 5.0 + grain.z * 4.0 + 1.0) + 0.35 * (grain.y - 0.7);
    float red = clamp(early * 0.75 + turn * 0.45, 0.0, 1.0);
    float turned = year > ${OPENS.toFixed(2)} ? 0.0 : clamp((year - 1.25 - 0.5 * (1.0 - red)) / 0.5, 0.0, 1.0);
    vec3 gold = vec3(0.60, 0.33, 0.045);
    vec3 end = mix(vec3(0.50, 0.12, 0.018), vec3(0.29, 0.018, 0.014), smoothstep(0.3, 0.75, red));
    vec3 own = turned < 0.5 ? mix(summer, gold * shade, turned * 2.0) : mix(gold, end, turned * 2.0 - 1.0) * shade;
    // New leaves are bright, and many have red edges.
    float fresh = year > ${OPENS.toFixed(2)} ? 1.0 : 1.0 - smoothstep(0.1, 0.8, year);
    vec3 young = mix(vec3(0.40, 0.50, 0.09), vec3(0.58, 0.20, 0.07), smoothstep(0.55, 0.95, turn) * 0.75) * shade;
    return mix(own, young, fresh);
  }
`;

/** What of a tree changes with the year: all its leaves, or its candles while the needles stay, or flowers before the leaves. */
export type Changes = "leaves" | "candles" | "flowers";

/** Lets the leaves on a material follow the year. `colours` is false for one that only casts a shadow. */
export function followYear(material: THREE.Material, year: { value: number }, changes: Changes, colours = true): void {
  const { onBeforeCompile: before, customProgramCacheKey: key } = material;
  material.customProgramCacheKey = () => `${changes} ${key.call(material)}`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.year = year;
    // The bark brings the same attribute.
    shader.vertexShader = shader.vertexShader
      .replace("attribute vec4 grain;\n", "")
      .replace("void main() {", `${changes === "candles" ? CANDLES : (changes === "flowers" ? YEAR.replaceAll("0.74", "0.34") + FLOWERS : YEAR) + (colours ? COLOURS : "")}void main() {`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nif (grain.w < 0.0) transformed = ${changes === "flowers" ? "grain.w < -1.0 ? flowerInYear(transformed) : " : ""}leafInYear(transformed);`);
    // Needles are duller and darker in the cold.
    if (colours && changes === "candles") shader.vertexShader = shader.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\nif (grain.w == 0.0 && grain.y == 1.0) vColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.84, 0.82), smoothstep(2.0, 3.0, year) * (1.0 - smoothstep(3.2, 3.9, year)));");
    else if (colours) shader.vertexShader = shader.vertexShader.replace("#include <color_vertex>", `#include <color_vertex>\nif (grain.w < 0.0) vColor.rgb = ${changes === "flowers" ? "grain.w < -1.0 ? petalInYear(vColor.rgb) : " : ""}colourInYear(vColor.rgb);`);
  };
}

/** For the shadow of the tree. */
export function yearShadow(year: { value: number }, changes: Changes): THREE.Material {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  followYear(depth, year, changes, false);
  return depth;
}
