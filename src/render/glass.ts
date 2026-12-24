import * as THREE from "three";
import type { Vessel } from "../sim/vessel";
import { goAround } from "./around";
import { DEW_FUNCTIONS, DEW_ON_GLASS, dewUniforms } from "./dew";
import { leanly, when } from "./lean";
import { SHADER_NOISE } from "./noise";
import { modelLoader, unpacked } from "./packed";

const TINT = new THREE.Color("#5f7a70");
/** What the edges of the glass look like now. Darker at night, when there is little light to catch. */
const tint = { value: TINT.clone() };

/** Makes the edges of the glass darker, for a light other than that of the day. */
export function shadeGlass(light: THREE.ColorRepresentation): void {
  tint.value.set(light).multiply(TINT);
  dewUniforms.dewLight.value.set(light);
}

interface Made {
  glass: THREE.BufferGeometry;
  /** What is not glass, such as a wooden base or a cork. */
  trim: THREE.Mesh | undefined;
}
const made = new Map<string, Made>();

/** Loads the glass made in Blender for a vessel. Without it, a plain one is made from the same shape. */
export async function loadGlass({ glass: file }: Vessel): Promise<void> {
  if (!file || made.has(file)) return;
  try {
    const { scene } = await modelLoader.loadAsync(`models/${file}.glb`);
    let glass: THREE.BufferGeometry | undefined;
    let trim: THREE.Mesh | undefined;
    scene.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      if (part.name === "trim") trim = part;
      else glass = unpacked(part);
    });
    if (glass) made.set(file, { glass, trim });
  } catch (error) {
    console.warn("The glass could not be loaded", error);
  }
}

/**
 * Glass without refraction: reflections and highlights cover whatever is behind
 * them, and the glass turns denser and slightly green towards its edges, where a
 * real wall is seen side-on. Only the outside is drawn, because an inner wall
 * that bends nothing shows up as a stray line across the soil.
 */
export function createGlass(vessel: Vessel): THREE.Object3D {
  const { glass: geometry, trim } = made.get(vessel.glass ?? "") ?? { glass: swept(vessel, 128), trim: undefined };
  const glass = new THREE.Group();
  // The far wall first, then the near one, so that both blend over the contents.
  for (const [order, side] of [THREE.BackSide, THREE.FrontSide].entries()) {
    const mesh = new THREE.Mesh(geometry, createMaterial(side));
    mesh.renderOrder = 10 + order;
    glass.add(mesh);
  }
  if (trim) {
    // One of its own, because the same vessel can stand in two places at once.
    const own = trim.clone();
    own.castShadow = own.receiveShadow = true;
    glass.add(own);
  }
  return glass;
}

/**
 * A plain shape in the place of the glass, to find where the pointer meets it.
 * Never seen. The glass from Blender has so many triangles that asking it in
 * every picture halves the frame rate of a slow computer.
 */
export const createGlassShape = (vessel: Vessel): THREE.Mesh =>
  new THREE.Mesh(swept(vessel, 48), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

/** The outside of a vessel, all the way around. `detail` is how many steps a round one gets. */
function swept(vessel: Vessel, detail: number): THREE.BufferGeometry {
  const steps = goAround(vessel, detail);
  const rows = outline(vessel);
  const positions: number[] = [0, 0, 0];
  const indices: number[] = [];
  for (const { x: radius, y } of rows) {
    for (const { cx, cz, nx, nz } of steps) positions.push(cx + nx * radius, y, cz + nz * radius);
  }
  const columns = steps.length;
  for (let column = 0; column < columns - 1; column++) {
    indices.push(0, column + 2, column + 1);
    for (let row = 0; row < rows.length - 1; row++) {
      const a = 1 + row * columns + column;
      const b = a + columns;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The silhouette from the bottom up, with a softly rounded lip. */
function outline({ outer, inner, rim }: Vessel): THREE.Vector2[] {
  const [outerRadius] = outer.at(-1)!;
  const [innerRadius] = inner.at(-1)!;
  const middle = (outerRadius + innerRadius) / 2;
  const bead = (outerRadius - innerRadius) * 0.72;

  const points = outer.slice(0, -1).map(([r, y]) => new THREE.Vector2(r, y));
  for (let i = 0; i <= 12; i++) {
    const a = -0.8 + (i / 12) * (Math.PI + 1.6);
    points.push(
      new THREE.Vector2(
        middle + Math.cos(a) * bead,
        rim - bead + Math.sin(a) * bead,
      ),
    );
  }
  return points;
}

/** How much it rains on the glass, and the time that moves the drops. */
const rain = { value: new THREE.Vector2() };

/** Lets it rain on the outside of the jar. */
export function setRain(amount: number): void {
  rain.value.x = amount;
}

export function stepRain(time: number): void {
  rain.value.y = time;
}

/**
 * Drops on the glass, as a slope of its surface and how much of a drop there is.
 * Most hang still, and in some columns one runs down and leaves a trail of small ones.
 */
const DROPS = /* glsl */ `
  varying vec3 onGlass;
  uniform vec2 rain;
  ${SHADER_NOISE}
  /** One round drop in each cell. */
  vec3 dropIn(vec2 p, float share, float least, float most) {
    vec2 cell = floor(p);
    float chance = hash2(cell);
    if (chance > share) return vec3(0.0);
    float size = mix(least, most, hash2(cell + 3.1));
    vec2 from = fract(p) - mix(vec2(size), vec2(1.0 - size), vec2(hash2(cell + 5.7), hash2(cell + 9.2)));
    // A little heavier at the bottom.
    from.y *= from.y > 0.0 ? 0.78 : 1.0;
    float away = length(from) / size;
    return vec3(from / size, 1.0) * step(away, 1.0) * smoothstep(1.0, 0.82, away);
  }
  vec3 dropsAt(vec3 place) {
    float turn = atan(place.x, place.z) / 6.2831853 + 0.5;
    float up = place.y;
    vec3 drops = dropIn(vec2(turn * 150.0, up * 20.0), 0.26 * rain.x, 0.16, 0.42);
    vec3 fine = dropIn(vec2(turn * 420.0 + 7.0, up * 56.0), 0.2 * rain.x, 0.15, 0.4);
    if (fine.z > drops.z) drops = fine;
    // Running drops, each in a column of its own.
    float column = floor(turn * 58.0);
    float own = hash2(vec2(column, 2.0));
    if (own < 0.55 * rain.x) {
      float pace = 0.12 + 0.2 * hash2(vec2(column, 4.0));
      float cycle = rain.y * pace / 3.4 + own * 9.0;
      // It hesitates now and then on its way.
      float fallen = fract(cycle) + 0.02 * sin(fract(cycle) * 40.0);
      float head = 2.75 - fallen * 3.2;
      float wander = 0.5 + 0.22 * sin(up * 7.0 + own * 20.0 + floor(cycle));
      vec2 from = vec2((fract(turn * 58.0) - wander) * 0.128, up - head);
      vec2 bead = from / vec2(0.02, from.y > 0.0 ? 0.034 : 0.022);
      float away = length(bead);
      if (away < 1.0) drops = vec3(bead, smoothstep(1.0, 0.8, away));
      else if (from.y > 0.0 && from.y < 0.7 && abs(from.x) < 0.011) {
        float dries = 1.0 - from.y / 0.7;
        vec3 left = dropIn(vec2(from.x * 45.0 + 0.5, up * 34.0), 0.75 * dries, 0.2, 0.42);
        if (left.z > drops.z) drops = left;
        drops.xy += vec2(from.x * 60.0, 0.0) * dries * 0.5;
        drops.z = max(drops.z, 0.22 * dries);
      }
    }
    return drops;
  }
`;

/** Only for the near wall, because drops on the far one hardly show. */
const RAIN = /* glsl */ `
#if RAINY > 0
  if (rain.x > 0.0) {
    vec3 drop = dropsAt(onGlass);
    // A drop shows the bright sky upside down: light at its foot and dark at its top.
    float light = smoothstep(-0.75, 0.75, -drop.y);
    vec3 seen = mix(vec3(0.24, 0.28, 0.3), vec3(0.86, 0.9, 0.92), light);
    float spark = smoothstep(0.3, 0.0, length(drop.xy - vec2(-0.32, 0.42)));
    seen = mix(seen, vec3(1.0), spark);
    gl_FragColor = mix(gl_FragColor, vec4(seen, 0.62), drop.z * 0.9);
  }
#endif
`;

/**
 * Glass is black, so all there is to see of it is what it mirrors: the room and the lamps. That is the part of
 * three.js's own material that is left here, by the same formulas. The whole of it is several times as long, and
 * the two walls cover most of the screen.
 */
const GLASS = /* glsl */ `
  varying vec3 vViewPosition;
  uniform float roughness;
  uniform sampler2D dfgLUT;
  #include <common>
  #include <envmap_common_pars_fragment>
  #include <envmap_physical_pars_fragment>
  #include <lights_pars_begin>
  #include <normal_pars_fragment>
  #ifdef NEAR
    ${DROPS}
    ${DEW_FUNCTIONS}
  #endif
  /** What a surface that mirrors 4 % of the light from straight ahead shows of one lamp. */
  vec3 shineOf(IncidentLight light, vec3 normal, vec3 eye, float dotNV, float rough) {
    vec3 middle = normalize(light.direction + eye);
    float dotNL = saturate(dot(normal, light.direction));
    float dotNH = saturate(dot(normal, middle));
    float a2 = pow4(rough);
    float gv = dotNL * sqrt(a2 + (1.0 - a2) * pow2(dotNV));
    float gl = dotNV * sqrt(a2 + (1.0 - a2) * pow2(dotNL));
    float spread = RECIPROCAL_PI * a2 / pow2(pow2(dotNH) * (a2 - 1.0) + 1.0);
    return dotNL * light.color * F_Schlick(vec3(0.04), 1.0, saturate(dot(eye, middle))) * (0.5 / max(gv + gl, EPSILON) * spread);
  }
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 eye = normalize(vViewPosition);
    vec3 bend = max(abs(dFdx(normal)), abs(dFdy(normal)));
    float rough = min(max(roughness, 0.045) + max(max(bend.x, bend.y), bend.z), 1.0);
    float dotNV = saturate(dot(normal, eye));
    vec2 dfg = textureLod(dfgLUT, vec2(rough, dotNV), 0.0).rg;
    float whole = dfg.x + dfg.y;

    vec3 totalSpecular = vec3(0.0);
    IncidentLight directLight;
    #if NUM_DIR_LIGHTS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
        getDirectionalLightInfo( directionalLights[ i ], directLight );
        totalSpecular += shineOf( directLight, normal, eye, dotNV, rough );
      }
      #pragma unroll_loop_end
    #endif
    #if NUM_POINT_LIGHTS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
        if ( pointLights[ i ].color != vec3( 0.0 ) ) {
          getPointLightInfo( pointLights[ i ], - vViewPosition, directLight );
          totalSpecular += shineOf( directLight, normal, eye, dotNV, rough );
        }
      }
      #pragma unroll_loop_end
    #endif
    totalSpecular *= 1.0 + 0.04 * (1.0 / whole - 1.0);
    #ifdef USE_ENVMAP
      float once = 0.04 * dfg.x + dfg.y;
      float again = 0.04 + 0.96 * 0.047619;
      // The light of the sky is mirrored as well, as far as a landscape gives it a colour.
      vec3 mirrored = getIBLRadiance(eye, normal, rough) + getIndirectLightRadiance(reflect(-eye, normal), normal, rough);
      totalSpecular += mirrored * once * (1.0 + again * (1.0 - whole) / (1.0 - (1.0 - whole) * again));
    #endif

    float density = 0.05 + 0.6 * pow(1.0 - abs(dot(normal, eye)), 3.5);
    // Blending happens after colours are encoded for the screen, so a
    // reflection covers what is behind it instead of being added to it.
    float strength = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
    float shine = 1.0 - exp(-2.6 * strength);
    float cover = density + shine * (1.0 - density);
    vec3 glint = totalSpecular / max(strength, 1e-4);
    gl_FragColor = vec4(mix(tint, glint, shine / cover), cover);
    #ifdef NEAR
      ${DEW_ON_GLASS}
      ${RAIN}
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createMaterial(side: THREE.Side): THREE.Material {
  const material = new THREE.MeshStandardMaterial({
    color: "#000000",
    roughness: 0.04,
    transparent: true,
    depthWrite: false,
    side,
  });
  material.customProgramCacheKey = () => `glass ${side}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tint = tint;
    shader.uniforms.rain = rain;
    Object.assign(shader.uniforms, dewUniforms);
    shader.vertexShader = shader.vertexShader.replace("void main() {", "varying vec3 onGlass;\nvoid main() {\n  onGlass = position;");
    shader.fragmentShader = `uniform vec3 tint;\n${side === THREE.FrontSide ? "#define NEAR\n" : ""}${GLASS}`;
  };
  // Neither shows on the far wall.
  return side === THREE.FrontSide ? leanly(material, { RAINY: when(() => rain.value.x > 0), DEWY: when(() => dewUniforms.dewShown.value > 0) }) : material;
}
