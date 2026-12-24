import * as THREE from "three";
import { waterLook, type Ground, type Landscape } from "../landscape";
import { FLOOR, type Vessel } from "../sim/vessel";
import { SHADER_NOISE } from "./noise";

/*
 * Windows prepares this program slowly: its compiler pastes in every function wherever it is used, and unrolls every loop
 * that it can count. Once that took half a minute. So nothing large is called from two places, noise is asked for once with
 * a chosen place instead of once in each branch, and loops end at a uniform. tests/shaderSize.test.ts watches over it.
 */

const LAYERS = 5;
export const PATCHES = 4;
/** Raked lines flow around at most this many rocks. */
const RAKED_ROCKS = 8;

const colors = (count: number) => ({ value: Array.from({ length: count }, () => new THREE.Color()) });
const vectors = (count: number) => ({ value: Array.from({ length: count }, () => new THREE.Vector4()) });

/** One set of numbers describes every landscape's ground, so they all share one program and switch at once. */
export function createGroundUniforms() {
  return {
    crumbColor: { value: new THREE.Color() },
    /** What comes to light where nothing grows any more. */
    earth: { value: new THREE.Color() },
    /** How much crumbs show, how fine the ground is, and how it shines. */
    grain: { value: new THREE.Vector3(0, 1, 0) },
    /** 1 for sand and snow, which take the shape of a foot. */
    looseGround: { value: 0 },
    /** How many of the patches there are. */
    patchCount: { value: 0 },
    patchColor: colors(PATCHES),
    /** Amount, size, whether it keeps to level ground, and 1 when it is fuzzy or -1 when it is wet. */
    patchShape: vectors(PATCHES),
    /** Lowest and highest place, and how softly it ends there. */
    patchRange: vectors(PATCHES),
    /** Direction across the ripples, their size and their depth. */
    ripples: { value: new THREE.Vector4() },
    raked: { value: new THREE.Vector4() },
    stones: { value: Array.from({ length: RAKED_ROCKS }, () => new THREE.Vector3()) },
    litterColor: colors(3),
    /** How many loose layers of leaves lie over each other. */
    litterLayers: { value: 0 },
    /** Amount, size and how narrow each leaf is. */
    litter: { value: new THREE.Vector3() },
    crackColor: { value: new THREE.Color() },
    /** Size, width and glow. */
    cracks: { value: new THREE.Vector3() },
    pebbleDark: { value: new THREE.Color() },
    pebbleLight: { value: new THREE.Color() },
    /** Size and amount. */
    pebbles: { value: new THREE.Vector2() },
    layerCount: { value: 0 },
    layerColor: colors(LAYERS),
    layerStreaks: colors(LAYERS),
    layerDark: colors(LAYERS),
    layerLight: colors(LAYERS),
    /** Top, waviness, size of its stones, whether it has streaks. */
    layerShape: vectors(LAYERS),
    /** The height of the water, or 0. */
    /** The way around the glass. */
    wayAround: { value: 1 },
    waterLevel: { value: 0 },
    waterRipples: { value: 0 },
  };
}

/** Light bent by the surface of the water into a bright net, on whatever lies below. */
export const RIPPLES_OF_LIGHT = /* glsl */ `
  float ripplesOfLight(vec2 p) {
    // Two nets of bright lines laid over each other.
    vec2 q = p * 7.0;
    float net = 0.0;
    for (int i = 0; i < 2; i++) {
      q = mat2(0.8, 0.6, -0.6, 0.8) * q + 3.7;
      vec2 bent = q + 0.55 * vec2(sin(q.y * 1.3), sin(q.x * 1.1 + 1.0)) + 0.3 * vec2(sin(q.y * 2.9), cos(q.x * 2.3));
      net += pow(1.0 - abs(sin(bent.x) * sin(bent.y)), 6.0) * 0.5;
      q *= 1.35;
    }
    return net;
  }
`;

export type GroundUniforms = ReturnType<typeof createGroundUniforms>;

export function setGround(uniforms: GroundUniforms, landscape: Landscape, vessel: Vessel): void {
  const { ground, paper } = landscape;
  const { front } = vessel;
  uniforms.crumbColor.value.set(ground.crumbs);
  uniforms.earth.value.set(earthOf(ground));
  uniforms.grain.value.set(ground.crumbsShow, ground.fine ?? 1, ground.gloss ?? 0);
  for (let i = 0; i < PATCHES; i++) setPatch(uniforms, i, ground.patches?.[i], paper ? 0.002 : 0.03);
  uniforms.patchCount.value = Math.min(ground.patches?.length ?? 0, PATCHES);
  uniforms.looseGround.value = ground.sound === "sand" || ground.sound === "snow" || ground.ripples ? 1 : 0;
  const { ripples, raked, litter, cracks, pebbles } = ground;
  setLines(uniforms.ripples.value, ripples, front);
  setLines(uniforms.raked.value, raked, front);
  uniforms.litter.value.set(litter?.amount ?? 0, litter?.size ?? 1, litter?.narrow ?? 0.5);
  uniforms.litterLayers.value = litter?.amount ? 3 : 0;
  litter?.colors.forEach((color, i) => uniforms.litterColor.value[i]!.set(color));
  uniforms.crackColor.value.set(cracks?.color ?? "#000000");
  uniforms.cracks.value.set(cracks?.size ?? 1, cracks?.width ?? 0, cracks?.glow ?? 0);
  uniforms.pebbleDark.value.set(pebbles?.dark ?? "#000000");
  uniforms.pebbleLight.value.set(pebbles?.light ?? "#000000");
  uniforms.pebbles.value.set(pebbles?.size ?? 1, pebbles?.amount ?? 0);
  uniforms.layerCount.value = Math.min(ground.layers?.length ?? 0, LAYERS);
  for (let i = 0; i < LAYERS; i++) {
    const layer = ground.layers?.[i];
    uniforms.layerColor.value[i]!.set(layer?.color ?? "#000000");
    uniforms.layerStreaks.value[i]!.set(layer?.streaks ?? layer?.color ?? "#000000");
    uniforms.layerDark.value[i]!.set(layer?.stones?.dark ?? "#000000");
    uniforms.layerLight.value[i]!.set(layer?.stones?.light ?? "#000000");
    uniforms.layerShape.value[i]!.set(
      layer ? FLOOR + layer.to : 0,
      layer?.wavy ?? 0.012,
      layer?.stones?.size ?? 0,
      layer?.streaks ? 1 : 0,
    );
  }
  uniforms.waterRipples.value = waterLook(landscape, vessel).ripples ?? 0;
}

/** What grows over the ground by itself, such as moss or grass, or nothing. */
export const grassOf = ({ patches }: Ground): string | undefined => patches?.find(({ fuzzy, amount }) => fuzzy && amount > 0.35)?.color;

/** The ground's own colour, or what lies under it where that is green itself. */
export function earthOf({ color, layers }: Ground): string {
  const isGreen = (one: string) => {
    const { r, g, b } = new THREE.Color(one);
    return g > r * 1.02 && g > b;
  };
  if (!isGreen(color)) return color;
  const below = layers?.at(-1)?.color;
  return below && !isGreen(below) ? below : "#5f4a37";
}

function setLines(uniform: THREE.Vector4, lines: Ground["ripples"], front: number): void {
  const across = ((lines?.towards ?? 0) * Math.PI) / 180 + front;
  uniform.set(Math.cos(across), -Math.sin(across), lines?.size ?? 1, lines?.depth ?? 0);
}

function setPatch(uniforms: GroundUniforms, i: number, patch: NonNullable<Ground["patches"]>[number] | undefined, soft: number): void {
  uniforms.patchColor.value[i]!.set(patch?.color ?? "#000000");
  uniforms.patchShape.value[i]!.set(patch?.amount ?? 0, patch?.size ?? 1, patch?.level ? 1 : 0, patch?.fuzzy ? 1 : patch?.wet ? -1 : 0);
  const [low, high] = patch?.between ?? [-1, 9];
  uniforms.patchRange.value[i]!.set(FLOOR + low, FLOOR + high, soft, patch?.thins ? 1 : 0);
}

/** Everything the ground's fragments need before `main`. */
export const GROUND_FUNCTIONS = /* glsl */ `
  ${RIPPLES_OF_LIGHT}
  uniform float waterRipples;
  varying vec3 soilPoint;
  varying float soilUp;
  varying float soilTop;
  uniform vec3 crumbColor;
  uniform vec3 grain;
  uniform float looseGround;
  uniform int patchCount;
  uniform vec3 patchColor[${PATCHES}];
  uniform vec4 patchShape[${PATCHES}];
  uniform vec4 patchRange[${PATCHES}];
  uniform vec4 ripples;
  uniform vec4 raked;
  uniform vec3 stones[${RAKED_ROCKS}];
  uniform vec3 litterColor[3];
  uniform int litterLayers;
  uniform vec3 litter;
  uniform vec3 crackColor;
  uniform vec3 cracks;
  uniform vec3 pebbleDark;
  uniform vec3 pebbleLight;
  uniform vec2 pebbles;
  uniform int layerCount;
  uniform vec3 layerColor[${LAYERS}];
  uniform vec3 layerStreaks[${LAYERS}];
  uniform vec3 layerDark[${LAYERS}];
  uniform vec3 layerLight[${LAYERS}];
  uniform vec4 layerShape[${LAYERS}];
  uniform float waterLevel;
  uniform float wayAround;
  varying float soilTurn;

  /** What the ground adds to the normal, and the light it gives off. Filled in along with the colour. */
  vec3 groundTilt = vec3(0.0);
  vec3 groundGlow = vec3(0.0);
  float groundShine = 0.0;
  /** How much of the ground itself lies under moss or snow. */
  float groundCover = 0.0;
  /** How much the landscape's own ripples and raked lines show. The player's rake wipes them out. */
  float ownLines = 1.0;
  /** How much feet pressed the ground here, and how much of it they left bare. */
  float pressed = 0.0;
  float bare = 0.0;
  /** How often they went here, and whether what they went over is loose. */
  float feet = 0.0;
  float loose = 0.0;
  /** The same as feet, at any place. */
  float feetAt(vec2 at);
  uniform vec3 earth;

  ${SHADER_NOISE}
  /** Where the middle of a cell is, from 0 to 1 both ways: hash3 of (own, 4.7), and of the same with 17.3 added. */
  vec2 middleOf(vec2 own) {
    vec2 x = fract((own.x + vec2(0.0, 17.3)) * 0.1031);
    vec2 y = fract((own.y + vec2(0.0, 17.3)) * 0.1031);
    vec2 z = fract(vec2(4.7, 22.0) * 0.1031);
    vec2 d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32);
    return fract((x + y + 2.0 * d) * (z + d));
  }
  /** The cell a point is in, among scattered middles. Cells repeat after \`around\` steps across. */
  struct Cell { vec2 from; vec2 middle; vec2 own; float nearest; float second; };
  Cell cellAt(vec2 p, float around) {
    Cell found = Cell(vec2(0.0), vec2(0.0), vec2(0.0), 9.0, 9.0);
    vec2 base = floor(p);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 at = base + vec2(i, j);
      // Half a step in, because dividing can come out a hair too low where the cells meet.
      vec2 own = vec2(floor(mod(at.x + 0.5, around)), at.y);
      vec2 middle = at + 0.12 + 0.76 * middleOf(own);
      float away = distance(p, middle);
      if (away < found.nearest) {
        found.second = found.nearest;
        found.nearest = away;
        found.middle = middle;
        found.own = own;
      } else found.second = min(found.second, away);
    }
    found.from = p - found.middle;
    return found;
  }
  /** The nearest middle of cells like those of cellAt, for what stays close to its own. Looks only at the four that can be near. */
  Cell nearCell(vec2 p) {
    Cell found = Cell(vec2(0.0), vec2(0.0), vec2(0.0), 9.0, 9.0);
    vec2 base = floor(p - 0.5);
    for (int i = 0; i <= 1; i++) for (int j = 0; j <= 1; j++) {
      vec2 at = base + vec2(i, j);
      vec2 middle = at + 0.12 + 0.76 * middleOf(at);
      float away = distance(p, middle);
      if (away < found.nearest) {
        found.nearest = away;
        found.middle = middle;
        found.own = at;
      }
    }
    found.from = p - found.middle;
    return found;
  }
  /** How deep inside its stone a point is. Flattened where two stones touch, and round elsewhere. */
  float insideStone(Cell cell) {
    // Some are smaller than their space.
    float size = 0.47 + 0.2 * hash3(vec3(cell.own, 21.7));
    float touching = cell.second - cell.nearest;
    float round = 1.4 * (size - cell.nearest);
    float blend = clamp(0.5 + (round - touching) / 0.5, 0.0, 1.0);
    return max(mix(round, touching, blend) - 0.25 * blend * (1.0 - blend), 0.0);
  }
  /** Lays a stone over a colour, with a little shade around it. Returns how much of it is stone. */
  float layStone(inout vec3 color, Cell cell, float inside, vec3 dark, vec3 light) {
    float shown = smoothstep(0.0, 0.09, inside);
    vec3 stone = mix(dark, light, hash3(vec3(cell.own, 9.1))) * (0.82 + 0.3 * noise3(soilPoint * 60.0));
    color *= 1.0 - 0.45 * step(0.0001, inside);
    color = mix(color, stone * (0.45 + 0.55 * smoothstep(0.0, 0.3, inside)), shown);
    return shown;
  }

  /** How much the grain of the ground here lightens or darkens it, and how much of it is crumbs. */
  vec2 grainHere() {
    float crumbs = noise3(soilPoint * 34.0 * grain.y) * 0.6 + noise3(soilPoint * 80.0 * grain.y) * 0.4;
    float patches = noise3(soilPoint * 5.0);
    // Fine ground is more even.
    float rough = 1.0 / grain.y;
    return vec2(1.0 + (crumbs - 0.5) * 0.62 * (0.4 + 0.6 * rough) + 0.18 * (patches - 0.5) + 0.02, smoothstep(0.7, 0.82, crumbs));
  }
  vec3 grainOf(vec2 grains, vec3 color, vec3 other, float show) {
    return mix(color * grains.x, other, show * grains.y);
  }

  /** How much of the ground here is under a patch. */
  float patchCover(vec4 shape, vec4 range, float own, float edge) {
    if (shape.x <= 0.0) return 0.0;
    float up = soilPoint.y + edge * 7.0 * range.z;
    float cover = mix(1.0, smoothstep(0.72, 0.9, soilUp + edge * 0.6), shape.z);
    cover *= smoothstep(range.x - range.z, range.x + range.z, up) * (1.0 - smoothstep(range.y - range.z, range.y + range.z, up));
    if (cover > 0.0) {
      // Snow lies in the same places all winter, whatever else comes up beside it.
      own *= 1.0 - range.w;
      vec2 at = soilPoint.xz / shape.y;
      float n = noise3At(at, own * 7.0 + 2.0) * 0.7 + noise3At(at * 3.7, own * 5.0) * 0.3;
      if (range.w > 0.0) {
        // It gets thinner first, and then only lies between the crumbs.
        float depth = smoothstep(-0.16, 0.2, n - 1.06 + shape.x * 1.02);
        float grain = depth > 0.0 ? noise3(soilPoint * 75.0) * 0.45 + noise3(soilPoint * 170.0) * 0.55 : 0.0;
        cover *= smoothstep(0.0, 0.3, depth * 1.3 - grain);
      } else cover *= smoothstep(0.0, mix(0.07, 0.16, max(shape.w, 0.0)), n + edge - 1.06 + shape.x * 1.02);
    }
    return cover;
  }

  vec3 surfaceColor(vec3 base) {
    vec2 grains = grainHere();
    vec3 color = grainOf(grains, base, crumbColor, grain.x);
    vec2 flat2 = soilPoint.xz;
    // Trodden earth is closed and even, and paler where most feet go.
    if (bare > 0.0) {
      float uneven = noise3(soilPoint * 9.0 + 31.0);
      vec3 trodden = earth * mix(1.0, grains.x, 0.75) * (0.8 + 0.3 * uneven + 0.16 * smoothstep(0.45, 0.8, feet));
      // Small stones that feet have pressed in.
      Cell stone = nearCell(flat2 * 21.0 + 13.0);
      float there = step(hash3(vec3(stone.own, 3.3)), 0.13) * smoothstep(0.34, 0.24, stone.nearest * (1.0 + hash3(vec3(stone.own, 8.1))));
      trodden = mix(trodden, crumbColor * (0.75 + 0.45 * hash3(vec3(stone.own, 5.9))), 0.8 * there);
      groundTilt += vec3(stone.from.x, 0.0, stone.from.y) * 1.6 * there * bare;
      groundTilt += vec3(noise3(soilPoint * 26.0) - 0.5, 0.0, noise3(soilPoint * 26.0 + 7.0) - 0.5) * 0.5 * bare;
      color = mix(color, trodden, 0.92 * bare);
    }

    if (ripples.w > 0.0) {
      float bend = noise3At(flat2 * 2.2, 1.0) * 2.2 + noise3At(flat2 * 6.0, 3.0) * 0.5;
      float wave = dot(flat2, ripples.xy) / ripples.z * 6.2831853 + bend * 2.4;
      // Fades here and there, as wind does.
      float strength = ownLines * ripples.w * smoothstep(0.15, 0.6, noise3At(flat2 * 1.7, 8.0)) * smoothstep(0.7, 0.95, soilUp);
      groundTilt += vec3(ripples.x, 0.0, ripples.y) * cos(wave) * strength;
      color *= 1.0 + 0.16 * strength * sin(wave);
    }

    if (raked.w * ownLines > 0.0) {
      float line = dot(flat2, raked.xy);
      vec2 across = raked.xy;
      float nearest = raked.z * 4.0;
      for (int i = 0; i < ${RAKED_ROCKS}; i++) {
        if (stones[i].z <= 0.0) continue;
        vec2 out2 = flat2 - stones[i].xy;
        float away = length(out2) - stones[i].z;
        if (away < nearest) {
          nearest = away;
          line = away;
          across = normalize(out2);
        }
      }
      float wave = line / raked.z * 6.2831853;
      groundTilt += vec3(across.x, 0.0, across.y) * cos(wave) * raked.w * ownLines;
      color *= 1.0 + 0.22 * raked.w * ownLines * sin(wave);
    }

    if (cracks.y > 0.0) {
      vec2 wander = vec2(noise3At(flat2 * 7.0, 2.0), noise3At(flat2 * 7.0, 6.0)) - 0.5;
      Cell plate = cellAt(flat2 / cracks.x + wander * 0.5 + 40.0, 4096.0);
      float gap = plate.second - plate.nearest;
      float width = cracks.y / cracks.x * (0.6 + 0.8 * hash3(vec3(plate.own, 3.0)));
      float open = 1.0 - smoothstep(width * 0.5, width * 1.3, gap);
      color *= 0.9 + 0.2 * hash3(vec3(plate.own, 5.0));
      // Edges of the plates curl up a little.
      groundTilt += vec3(plate.from.x, 0.0, plate.from.y) * -0.7 * smoothstep(width * 5.0, width, gap) * (1.0 - open);
      color = mix(color, crackColor, open);
      groundGlow += crackColor * cracks.z * (open + 0.12 * smoothstep(width * 6.0, 0.0, gap));
    }

    if (pebbles.y > 0.0) {
      Cell cell = cellAt(flat2 / pebbles.x + 80.0, 4096.0);
      float there = step(hash3(vec3(cell.own, 12.9)), pebbles.y * smoothstep(0.1, 0.55, noise3At(cell.middle * pebbles.x * 2.4, 5.0) + pebbles.y * 0.5));
      float shown = layStone(color, cell, insideStone(cell) * there, pebbleDark, pebbleLight);
      groundTilt += vec3(cell.from.x, 0.0, cell.from.y) * 1.3 * shown;
    }

    // The noise is the dear part, so patches share what they can and work out the rest only where they show.
    float edge = patchShape[0].x > 0.0 ? noise3At(flat2 * 40.0, 4.0) * 0.12 : 0.0;
    float snowed = 0.0;
    if (patchCount > 0) {
      float tufts = noise3(soilPoint * 90.0) * 0.6 + noise3(soilPoint * 210.0) * 0.4;
      float across = noise3(soilPoint * 90.0 + 9.0);
      for (int i = 0; i < patchCount; i++) {
        vec4 range = patchRange[i];
        float cover = patchCover(patchShape[i], range, float(i), edge);
        float wet = step(patchShape[i].w, -0.5);
        float fuzzy = max(patchShape[i].w, 0.0);
        // Snow is only pressed, and water runs back into its place.
        cover *= 1.0 - bare * (1.0 - wet) * (1.0 - 0.7 * range.w);
        vec3 patchLook = patchColor[i] * mix(0.93 + 0.14 * tufts * (1.0 - wet), 0.45 + 1.0 * tufts, fuzzy);
        // What was walked over lies flat, and gets a little yellow.
        patchLook = mix(patchLook, patchColor[i] * vec3(1.8, 1.6, 1.12) * (0.72 + 0.4 * tufts), 0.85 * pressed * fuzzy * (1.0 - 0.45 * smoothstep(0.4, 0.75, feet)));
        color = mix(color, patchLook, cover);
        groundCover = mix(max(groundCover, cover), 0.0, wet * cover);
        snowed = max(snowed * (1.0 - cover), cover * range.w);
        groundTilt = mix(groundTilt, (vec3(tufts, 0.5, across) - 0.5) * fuzzy * (1.4 - 0.8 * pressed), cover);
        groundGlow *= 1.0 - cover;
      }
    }
    loose = max(snowed, looseGround * (1.0 - groundCover));
    if (litter.x > 0.0) {
      float where = noise3At(flat2 * 2.6, 11.0) + 0.25 * (1.0 - smoothstep(0.45, 0.75, soilPoint.y));
      // Three loose layers, each with its own cells, so that leaves lie over each other.
      for (int i = 0; i < litterLayers; i++) {
        float turned = float(i) * 1.1;
        vec2 p = mat2(cos(turned), sin(turned), -sin(turned), cos(turned)) * flat2 / litter.y + float(i) * 31.0 + 60.0;
        Cell cell = nearCell(p);
        float chance = hash3(vec3(cell.own, 3.0 + float(i)));
        if (chance > litter.x * (0.35 + 1.1 * where)) continue;
        // Feet push most leaves aside, each as a whole. Here is where its middle lies.
        if (feet > 0.0 && chance > litter.x * (0.35 + 1.1 * where) * (1.0 - 0.8 * smoothstep(0.3, 0.6, feetAt(flat2 - cell.from * mat2(cos(turned), sin(turned), -sin(turned), cos(turned)) * litter.y)))) continue;
        float angle = hash3(vec3(cell.own, 7.0)) * 6.2831853;
        vec2 leaf = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * cell.from / 0.5;
        float edge = litter.z * (1.0 - leaf.x * leaf.x) - abs(leaf.y);
        float shown = smoothstep(0.0, 0.1, edge);
        // Some lie half under the snow.
        if (snowed > 0.0) shown *= 1.0 - snowed * smoothstep(0.42, 0.56, noise3(vec3(p * 2.2, 3.0)) + 0.25 * (noise3(soilPoint * 170.0) - 0.5));
        float pick = hash3(vec3(cell.own, 13.0)) * 3.0;
        vec3 leafColor = pick < 1.0 ? litterColor[0] : pick < 2.0 ? litterColor[1] : litterColor[2];
        leafColor *= 0.78 + 0.35 * hash3(vec3(cell.own, 17.0));
        leafColor *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.07, abs(leaf.y)));
        color *= 1.0 - 0.35 * smoothstep(-0.18, 0.0, edge) * (1.0 - shown) * (1.0 - snowed);
        color = mix(color, leafColor, shown);
        groundTilt = mix(groundTilt, vec3(cos(angle), 0.0, sin(angle)) * (hash3(vec3(cell.own, 19.0)) - 0.5) * 0.9, shown);
      }
    }
    return color;
  }

  float layerWave(float turn, float i) {
    return sin(turn * 2.0 + i * 2.1) * 0.5 + sin(turn * 5.0 + i * 4.7) * 0.3 + sin(turn * 11.0 + i) * 0.2;
  }

  /** What shows through the glass. */
  vec3 sideColor(vec3 base) {
    // The noise is the dear part, so all the layers share it.
    vec2 grains = grainHere();
    float rough = (noise3(soilPoint * 45.0) - 0.5) * 0.014;
    vec3 color = grainOf(grains, base, crumbColor, grain.x);
    // How far around the glass, as an angle.
    float turn = soilTurn;
    vec2 outwards = vec2(sin(turn), cos(turn));
    float below = 0.0;
    for (int i = 0; i < layerCount; i++) {
      vec4 shape = layerShape[i];
      // Several waves around the jar, meeting where they began.
      float wave = layerWave(turn, float(i));
      // Every layer stays under the surface, and under the ones above it.
      float under = 0.05 + 0.035 * float(${LAYERS - 1} - i);
      float top = min(shape.x + wave * shape.y, soilTop - under);
      if (soilPoint.y > below && soilPoint.y + rough < top) {
        vec3 inside = layerColor[i];
        if (shape.w > 0.0) {
          float streak = noise3(vec3(outwards * 3.0, soilPoint.y * 70.0 + float(i) * 9.0));
          inside = mix(inside, layerStreaks[i], smoothstep(0.42, 0.68, streak));
        }
        color = grainOf(grains, inside, inside * 1.35, 0.4);
      }
      // No stone reaches further than this from where its layer is.
      if (shape.z > 0.0 && soilPoint.y > below - 0.7 * shape.z && soilPoint.y < min(shape.x + shape.y, soilTop - under) + 1.1 * shape.z) {
        float around = floor(wayAround / shape.z);
        vec2 p = vec2((turn / 6.2831853 + 0.5) * around, soilPoint.y / shape.z * 1.2);
        Cell cell = cellAt(p, around);
        float height = cell.middle.y * shape.z / 1.2;
        // Judged by the stone's own middle, so that it is there as a whole or not at all.
        float ownTop = min(shape.x + layerWave((cell.middle.x / around - 0.5) * 6.2831853, float(i)) * shape.y, soilTop - under);
        float there = step(below, height) * step(height, ownTop + shape.z * 0.7 * (hash3(vec3(cell.own, 2.0)) - 0.5));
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
  // The surface has some thickness, so that moss or snow shows from the side too.
  if (soilUp >= 0.2 || soilPoint.y > soilTop - 0.014 - 0.01 * noise3(soilPoint * 30.0)) diffuseColor.rgb = surfaceColor(diffuseColor.rgb);
  else diffuseColor.rgb = sideColor(diffuseColor.rgb);
  groundShine = grain.z * step(0.2, soilUp) * (1.0 - groundCover);
  if (waterLevel > 0.0) {
    // Wet ground is darker, a little way above the water too.
    float wet = 1.0 - smoothstep(waterLevel, waterLevel + 0.05, soilPoint.y + 0.02 * noise3(soilPoint * 20.0));
    diffuseColor.rgb *= 1.0 - 0.38 * wet;
    if (soilUp > 0.2 && soilPoint.y < waterLevel) diffuseColor.rgb *= 1.0 + waterRipples * (ripplesOfLight(soilPoint.xz) - 0.25);
    groundShine = max(groundShine, wet * step(0.2, soilUp) * step(waterLevel, soilPoint.y));
  }
`;

export const GROUND_NORMAL = /* glsl */ `
  normal = normalize(normal + mat3(viewMatrix) * groundTilt);
`;
