import * as THREE from "three";
import { materialOf } from "../materials";
import { MOST_LAYERS, type Layer } from "../sim/layers";
import { createDragged, type Line } from "../sim/lines";
import { createTrodden, type Trail } from "../sim/path";
import { createRaked, type Furrow } from "../sim/rake";
import { FLOOR, type Vessel } from "../sim/vessel";
import { wayAround } from "./around";
import { createTroddenGrain, HOLDS, TILE } from "./troddenGrain";

const SHEETS = Math.ceil(MOST_LAYERS / 4);
const KINDS = { grains: 0, stones: 1, carpet: 2, own: 3 } as const;

/** What the ground's shader has to know about the layers on it. Four layers share one picture. */
export function createPouredUniforms(vessel: Vessel) {
  const { grid, half } = vessel;
  const sheets = Array.from({ length: SHEETS }, () => {
    const data = new Uint16Array(grid.columns * grid.rows * 4);
    const sheet = new THREE.DataTexture(data, grid.columns, grid.rows, THREE.RGBAFormat, THREE.HalfFloatType);
    sheet.magFilter = sheet.minFilter = THREE.LinearFilter;
    sheet.needsUpdate = true;
    return { data, sheet };
  });
  /** Where what is at the glass was before the stick dragged it. Made with the first line. */
  let dragged: ReturnType<typeof createDraggedSheet> | undefined;
  const each = <T>(make: () => T) => Array.from({ length: MOST_LAYERS }, make);
  const uniforms = {
    pouredSheets: { value: sheets.map(({ sheet }) => sheet) },
    pouredSize: { value: new THREE.Vector2(grid.columns, grid.rows) },
    pouredHalf: { value: new THREE.Vector2(half.x, half.z) },
    pouredCount: { value: 0 },
    pouredDark: { value: each(() => new THREE.Color()) },
    pouredLight: { value: each(() => new THREE.Color()) },
    /** Its kind, how many grains there are to a unit, and how far they stray over its edge. */
    pouredGrain: { value: each(() => new THREE.Vector3()) },
    lineSheet: { value: null as THREE.Texture | null },
    /** The lowest place on it and its height, or no height where no line was drawn. */
    lineRange: { value: new THREE.Vector2() },
    rakedSheet: { value: null as THREE.Texture | null },
    /** 1 when anything was raked by hand. */
    rakedHere: { value: 0 },
    troddenSheet: { value: null as THREE.Texture | null },
    /** What it looks like close up. */
    troddenLook: { value: null as THREE.Texture | null },
    troddenLean: { value: null as THREE.Texture | null },
    /** 1 when there is a path. */
    troddenHere: { value: 0 },
  };
  let shown: readonly Layer[] = [];
  let drawn: readonly Line[] = [];
  /** What the rake left. Made with the first furrow. */
  let raked: ReturnType<typeof createRakedSheet> | undefined;
  /** What feet left. Made with the first path. */
  let trodden: ReturnType<typeof createTroddenSheet> | undefined;

  return {
    uniforms,
    lay(layers: readonly Layer[]) {
      if (layers === shown) return;
      layers.forEach(({ material, thickness }, i) => {
        const { dark, light, kind, scale, edge } = materialOf(material);
        uniforms.pouredDark.value[i]!.set(dark);
        uniforms.pouredLight.value[i]!.set(light);
        uniforms.pouredGrain.value[i]!.set(KINDS[kind], scale, edge ?? 1);
        if (shown[i]?.thickness === thickness) return;
        const { data, sheet } = sheets[Math.floor(i / 4)]!;
        for (let at = 0; at < thickness.length; at++) {
          data[at * 4 + (i % 4)] = THREE.DataUtils.toHalfFloat(thickness[at]!);
        }
        sheet.needsUpdate = true;
      });
      uniforms.pouredCount.value = layers.length;
      shown = layers;
    },
    /** Shows the lines drawn through the layers. */
    draw(lines: readonly Line[]) {
      if (lines === drawn) return;
      drawn = lines;
      if (lines.length === 0 && !dragged) return;
      dragged ??= createDraggedSheet(vessel);
      dragged.follow(lines);
      uniforms.lineSheet.value = dragged.sheet;
      uniforms.lineRange.value.set(FLOOR, lines.length > 0 ? dragged.height : 0);
    },
    /** Shows where the ground was raked. */
    rake(furrows: readonly Furrow[]) {
      if (furrows.length === 0 && !raked) return;
      raked ??= createRakedSheet(vessel);
      raked.follow(furrows);
      uniforms.rakedSheet.value = raked.sheet;
      uniforms.rakedHere.value = furrows.length > 0 ? 1 : 0;
    },
    /** The furrows that later ones have not covered. */
    seen(furrows: readonly Furrow[]): readonly Furrow[] {
      if (furrows.length === 0) return furrows;
      raked ??= createRakedSheet(vessel);
      raked.follow(furrows);
      return raked.seen();
    },
    /** Shows where feet went, in a jar of this age. Returns whether anything changed. */
    tread(trails: readonly Trail[], age: number): boolean {
      if (trails.length === 0 && !trodden) return false;
      trodden ??= createTroddenSheet(vessel);
      uniforms.troddenSheet.value = trodden.sheet;
      uniforms.troddenLook.value = trodden.grain.look;
      uniforms.troddenLean.value = trodden.grain.lean;
      uniforms.troddenHere.value = trails.length > 0 ? 1 : 0;
      return trodden.follow(trails, age);
    },
    /** How worn the ground is at a place, from 0 to 1. */
    wornAt: (x: number, z: number): number => (uniforms.troddenHere.value > 0 ? trodden!.at(x, z) : 0),
    dispose() {
      trodden?.sheet.dispose();
      trodden?.grain.look.dispose();
      trodden?.grain.lean.dispose();
      raked?.sheet.dispose();
      for (const { sheet } of sheets) sheet.dispose();
      dragged?.sheet.dispose();
    },
  };
}

function createDraggedSheet(vessel: Vessel) {
  const field = createDragged(vessel, wayAround(vessel));
  const data = new Uint16Array(field.offsets.length);
  const sheet = new THREE.DataTexture(data, field.columns, field.rows, THREE.RGFormat, THREE.HalfFloatType);
  sheet.wrapS = THREE.RepeatWrapping;
  sheet.magFilter = sheet.minFilter = THREE.LinearFilter;
  return {
    sheet,
    height: field.height,
    follow(lines: readonly Line[]) {
      if (!field.follow(lines)) return;
      field.offsets.forEach((offset, i) => void (data[i] = THREE.DataUtils.toHalfFloat(offset)));
      sheet.needsUpdate = true;
    },
  };
}

function createRakedSheet(vessel: Vessel) {
  const field = createRaked(vessel);
  const data = new Uint16Array(field.cells.length);
  const sheet = new THREE.DataTexture(data, field.columns, field.rows, THREE.RGBAFormat, THREE.HalfFloatType);
  sheet.magFilter = sheet.minFilter = THREE.LinearFilter;
  return {
    sheet,
    seen: field.seen,
    follow(furrows: readonly Furrow[]) {
      if (!field.follow(furrows)) return;
      field.cells.forEach((value, i) => void (data[i] = THREE.DataUtils.toHalfFloat(value)));
      sheet.needsUpdate = true;
    },
  };
}

function createTroddenSheet(vessel: Vessel) {
  const field = createTrodden(vessel);
  const cells = field.columns * field.rows;
  const data = new Uint16Array(cells * 4);
  const sheet = new THREE.DataTexture(data, field.columns, field.rows, THREE.RGBAFormat, THREE.HalfFloatType);
  sheet.magFilter = sheet.minFilter = THREE.LinearFilter;
  return {
    sheet,
    grain: createTroddenGrain(),
    at: field.at,
    follow(trails: readonly Trail[], age: number): boolean {
      if (!field.follow(trails, age)) return false;
      for (let i = 0; i < cells; i++) for (let k = 0; k < 3; k++) data[i * 4 + k] = THREE.DataUtils.toHalfFloat(field.cells[i * 3 + k]!);
      sheet.needsUpdate = true;
      return true;
    },
  };
}

/**
 * Finds the layer that a point of the ground belongs to by going down from the
 * surface. It builds on `GROUND_FUNCTIONS`.
 */
export const POURED_FUNCTIONS = /* glsl */ `
  uniform sampler2D pouredSheets[${SHEETS}];
  uniform vec2 pouredSize;
  uniform vec2 pouredHalf;
  uniform int pouredCount;
  uniform vec3 pouredDark[${MOST_LAYERS}];
  uniform vec3 pouredLight[${MOST_LAYERS}];
  uniform vec3 pouredGrain[${MOST_LAYERS}];

  uniform sampler2D lineSheet;
  uniform vec2 lineRange;
  varying vec2 soilOut;

  uniform sampler2D rakedSheet;
  uniform float rakedHere;
  uniform sampler2D troddenSheet;
  uniform sampler2D troddenLook;
  uniform sampler2D troddenLean;
  uniform float troddenHere;

  /**
   * How the ground was worn by feet here: pressed is how much, and bare is
   * where nothing grows any more. Tufts hold out for different times, so that a
   * path has no line for an edge. Returns how the hollow slopes.
   */
  vec2 treadHere() {
    vec3 worn = texture2D(troddenSheet, clamp(soilPoint.xz / pouredHalf * 0.5 + 0.5, 0.0, 1.0)).rgb;
    if (worn.x < 0.004) return vec2(0.0);
    // One walk already lays everything flat.
    pressed = smoothstep(0.06, 0.34, worn.x);
    feet = worn.x;
    trace = texture2D(troddenLook, soilPoint.xz / ${TILE.toFixed(2)});
    traceLean = (texture2D(troddenLean, soilPoint.xz / ${TILE.toFixed(2)}) - 0.5) * 2.0;
    bare = smoothstep(-0.05, 0.075, worn.x * 0.9 - 0.42 - (trace.x - 0.5) * ${HOLDS});
    // It only gets hollow where much was worn away.
    return worn.yz * smoothstep(0.12, 0.5, worn.x);
  }

  float feetAt(vec2 at) {
    return texture2D(troddenSheet, clamp(at / pouredHalf * 0.5 + 0.5, 0.0, 1.0)).r;
  }

  /** What the rake left here: how the sand leans, how high it is, and how much of it was raked. */
  vec4 rakedAt() {
    if (rakedHere < 0.5 || soilUp < 0.2) return vec4(0.0);
    return texture2D(rakedSheet, clamp(soilPoint.xz / pouredHalf * 0.5 + 0.5, 0.0, 1.0));
  }

  float thickIn(vec4 sheet, int i) {
    int part = i - (i / 4) * 4;
    return part == 0 ? sheet.x : part == 1 ? sheet.y : part == 2 ? sheet.z : sheet.w;
  }

  /** Which layer is here, or -1 where the jar's own ground shows. */
  int pouredHere() {
    vec3 from = soilPoint;
    if (lineRange.y > 0.0 && soilUp < 0.2) {
      vec2 dragged = texture2D(lineSheet, vec2(soilTurn / 6.2831853, (soilPoint.y - lineRange.x) / lineRange.y)).rg;
      from += vec3(soilOut.y * dragged.x, dragged.y, -soilOut.x * dragged.x);
    }
    vec2 at = (clamp(from.xz / pouredHalf * 0.5 + 0.5, 0.0, 1.0) * (pouredSize - 1.0) + 0.5) / pouredSize;
    vec4 sheets[${SHEETS}];
    ${Array.from({ length: SHEETS }, (_, i) => `sheets[${i}] = texture2D(pouredSheets[${i}], at);`).join("\n    ")}
    float depth = max(soilTop - from.y, 0.0);
    // Grains of one layer lie among those of the next, so that the border is not a drawn line.
    // Only near a border does it matter how they lie, so the first round looks whether there is one.
    float mixed = 0.0;
    bool near = false;
    float down = depth;
    for (int i = pouredCount - 1; i >= 0; i--) {
      float thick = thickIn(sheets[i / 4], i);
      float inside = thick - 0.008 - down;
      float stray = 0.026 * pouredGrain[i].z;
      if (thick > 0.0015 && inside >= 0.6 * stray) break;
      if (thick > 0.0015 && inside > -0.6 * stray) near = true;
      down -= thick;
    }
    if (near) mixed = (noise3(soilPoint * 46.0) - 0.5) * 0.7 + (noise3(soilPoint * 120.0) - 0.5) * 0.5;
    for (int i = pouredCount - 1; i >= 0; i--) {
      float thick = thickIn(sheets[i / 4], i);
      float inside = thick - 0.008 - depth;
      float stray = 0.026 * pouredGrain[i].z;
      if (thick > 0.0015 && inside > -0.6 * stray && (inside >= 0.6 * stray || inside + mixed * stray > 0.0)) return pouredGrain[i].x > 2.5 ? -1 : i;
      depth -= thick;
    }
    return -1;
  }

  vec3 pouredColor(int which) {
    vec3 dark = pouredDark[which];
    vec3 light = pouredLight[which];
    float kind = pouredGrain[which].x;
    float scale = pouredGrain[which].y;
    groundTilt = vec3(0.0);
    groundGlow = vec3(0.0);
    if (kind > 0.5 && kind < 1.5) {
      bool side = soilUp < 0.2;
      float around = side ? floor(wayAround * scale) : 4096.0;
      vec2 p = side
        ? vec2((soilTurn / 6.2831853 + 0.5) * around, soilPoint.y * scale)
        : soilPoint.xz * scale + 100.0;
      Cell cell = cellAt(p, around);
      vec3 color = dark * 0.4;
      float shown = layStone(color, cell, insideStone(cell), dark, light);
      vec2 outwards = vec2(sin(soilTurn), cos(soilTurn));
      groundTilt = 1.2 * shown * (side
        ? cell.from.x * vec3(outwards.y, 0.0, -outwards.x) + cell.from.y * vec3(0.0, 1.0, 0.0)
        : vec3(cell.from.x, 0.0, cell.from.y));
      return color;
    }
    // Which places the noise is asked for differs, and not how often, so that it is there only once.
    // Sand is even from afar. Close up it is single grains, a few of them light or dark.
    // Turned, or the grains would stand in rows like a weave.
    bool sand = kind < 0.5 && pouredGrain[which].z < 0.5;
    vec3 turned = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * soilPoint;
    vec3 at = soilPoint * scale;
    float broad = noise3(soilPoint * 6.0);
    float one = noise3(sand ? turned * scale * 3.4 : at);
    float two = noise3(sand ? turned.yzx * scale * 1.9 + 5.0 : at * (kind < 0.5 ? 2.3 : 3.1));
    float three = sand || kind > 1.5 ? noise3(sand ? at * 0.5 : at + 9.7) : 0.0;
    if (sand) return mix(dark, light, clamp(0.55 + (one * 0.7 + two * 0.3 - 0.5) * 1.9 + (three - 0.5) * 0.3 + (broad - 0.5) * 0.25, 0.0, 1.15));
    if (kind < 0.5) return mix(dark, light, smoothstep(0.15, 0.85, (one * 0.65 + two * 0.35) * 0.75 + broad * 0.25));
    groundTilt = (vec3(one, 0.5, three) - 0.5) * 1.5;
    return mix(dark, light, clamp(one * 0.55 + two * 0.35 + (broad - 0.5) * 0.5, 0.0, 1.0));
  }
`;

/** Colours a point as the poured layer it belongs to, or else as the jar's own ground, by `own`. */
export const colorOfLayers = (own: string) => /* glsl */ `
  int which = pouredCount > 0 ? pouredHere() : -1;
  // Through the glass, what grows on top shows as a thin rim, which wears down with the ground behind it.
  vec2 hollow = troddenHere > 0.5 && (soilUp >= 0.2 || soilPoint.y > soilTop - 0.03) ? treadHere() : vec2(0.0);
  if (soilUp < 0.2) hollow = vec2(0.0);
  // Painted moss wears through like what grew by itself.
  if (which >= 0 && bare > 0.5 && pouredGrain[which].x > 1.5) which = -1;
  vec4 rakedNow = rakedAt();
  ownLines = (1.0 - rakedNow.w) * (1.0 - 0.9 * pressed);
  rakedNow.w *= 1.0 - 0.9 * pressed;
  // From above, a poured layer still has to know how wet the ground is. At the glass, nothing of what it covers shows.
  if (which < 0 || soilUp >= 0.2) {
    ${own}
  }
  if (which >= 0) diffuseColor.rgb = pouredColor(which) * (1.0 - 0.38 * groundShine);
  // Stones and moss don't take it.
  rakedNow *= which >= 0 ? step(pouredGrain[which].x, 0.5) : 1.0 - groundCover;
  if (rakedNow.w > 0.0) {
    groundTilt = mix(groundTilt, vec3(rakedNow.x, 0.0, rakedNow.y) * 0.75, rakedNow.w * 0.9);
    diffuseColor.rgb *= 1.0 + rakedNow.w * (0.2 * rakedNow.z - 0.02);
  }
  if (pressed > 0.0) {
    // Sand and snow slide back from an edge, and take the shape of every foot.
    if (which >= 0 && pouredGrain[which].x < 0.5) loose = 1.0;
    groundTilt += vec3(hollow.x, 0.0, hollow.y) * mix(1.7, 0.7, loose);
    // A little shade under the edge that still stands.
    diffuseColor.rgb *= 1.0 - 0.9 * min(length(hollow), 0.3) * (1.0 - 0.35 * bare) * (1.0 - 0.5 * loose);
    if (loose > 0.0) {
      // On something as bright as snow, only its bluish shade shows a hollow.
      float bright = smoothstep(0.45, 0.8, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
      // Where many went, their prints have worn each other away, in sand more than in snow.
      float prints = smoothstep(0.35, 0.9, pressed) * loose * (1.0 - mix(0.8, 0.35, bright) * smoothstep(0.32, 0.68, feet));
      float dent = trace.w * prints;
      groundTilt += vec3(traceLean.z, 0.0, traceLean.w) * mix(0.65, 1.3, bright) * prints;
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.88), vec3(0.9, 0.925, 0.96), bright), pressed * loose) * mix(vec3(1.0), mix(vec3(0.8), vec3(0.76, 0.82, 0.9), bright), dent);
    }
  }
`;
