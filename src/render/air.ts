import * as THREE from "three";
import { AQUARIUM, waterLook, type Landscape } from "../landscape";
import { createBrook } from "./brook";
import { FLOOR, innerRadiusAt, type Vessel } from "../sim/vessel";
import { soilHeight, type Soil } from "../sim/soil";
import { goAround, scatterIn, spread, type Step } from "./around";
import { createMirror } from "./mirror";
import { SHADER_NOISE } from "./noise";

const RINGS = 36;
const SEGMENTS = 96;
const SIDE = 20;
/** As the soil, water is drawn a little wider than the inside of the glass. */
const SPREAD = 1.03;
const MIST_SHEETS = 15;
/** A sheet of mist may be this dense at most before it shows as a line where it meets a stem. Denser mist takes every sheet there is. */
const UNSEEN = 0.07;
/** The densest a sheet can be for mist of this amount, if all of them are laid. */
const densest = (amount: number) => Math.min(amount * 0.36, 0.95);
/** How many sheets mist of this amount needs. */
export const sheetsFor = (amount: number): number =>
  Math.min(Math.max(Math.ceil((MIST_SHEETS * Math.log(1 - densest(amount))) / Math.log(1 - UNSEEN)), 5), MIST_SHEETS);

/** Water, mist and tiny things in the air. They are only drawn, and move nothing in the jar. */
export interface Air {
  group: THREE.Group;
  /** Quick enough to call on every frame, for light that changes. */
  dress(look: Landscape): void;
  /** How high the water stands, or undefined for none. A jar whose landscape has no water of its own gets that of a pool. */
  setLevel(level: number | undefined): void;
  /** Glass and the like, which is not worth mirroring in the water. */
  leaveOut(things: readonly THREE.Object3D[]): void;
  /** The water's depth and its edge follow the ground. */
  update(soil: Soil): void;
  /** Moves the specks on to this time, in seconds, and sets how bright they are. */
  step(time: number, brightness?: number): void;
  /** Whether something in the air is moving, such as snow or fireflies. */
  readonly lively: boolean;
}

/** With `patient`, the reflection in the water appears a little later instead of holding up the picture. */
export function createAir(soil: Soil, patient = false): Air {
  const group = new THREE.Group();
  const water = createWater(soil.vessel, patient);
  const mist = createMist(soil.vessel);
  const specks = createSpecks(soil.vessel);
  const brook = createBrook(soil);
  group.add(water.group, brook.mesh, mist.group, specks.points);
  let ground = soil;
  let level = 0;
  water.leaveOut([group]);

  return {
    group,
    dress(look) {
      water.dress(look);
      brook.dress(look);
      mist.dress(look.mist);
      specks.dress(look.specks);
    },
    setLevel(next) {
      if ((next ?? 0) === level) return;
      level = next ?? 0;
      water.update(ground, level);
    },
    leaveOut: (things) => water.leaveOut([group, ...things]),
    update(next) {
      ground = next;
      water.update(ground, level);
      brook.update(ground);
    },
    step(time, brightness) {
      specks.step(time, brightness);
      brook.step(time);
    },
    get lively() {
      return specks.points.visible || brook.mesh.visible;
    },
  };
}

function createWater(vessel: Vessel, patient: boolean) {
  const steps = goAround(vessel, SEGMENTS);
  const wide = spread(vessel, SPREAD);
  const group = new THREE.Group();
  // Dry until it is given a level, because its sheets have no shape before that.
  group.visible = false;
  const uniforms = {
    shallow: { value: new THREE.Color() },
    deep: { value: new THREE.Color() },
    clear: { value: 1 },
    mirrors: { value: 0 },
    ice: { value: 0 },
    /** Water is as bright as the day around it. */
    daylight: { value: new THREE.Color() },
  };
  const mirror = createMirror(patient);
  Object.assign(uniforms, mirror.uniforms);
  mirror.mesh.material = waterMaterial(uniforms, false);
  mirror.mesh.rotation.x = -Math.PI / 2;
  const surface = sheet(RINGS + 1, steps, mirror.mesh);
  const side = sheet(SIDE, steps, new THREE.Mesh(new THREE.BufferGeometry(), waterMaterial(uniforms, true)));
  side.mesh.renderOrder = 6;
  surface.mesh.renderOrder = 5;
  group.add(surface.mesh, side.mesh);

  let own: ReturnType<typeof waterLook> = AQUARIUM;
  /** How far the water covers all the land, from 0 to 1. */
  let flooded = 0;
  const other = new THREE.Color();
  /** A dark little pool would be a dark jar once it is full, so water that covers everything turns clear. */
  const tint = () => {
    const share = own.clear < 1 ? flooded : 0;
    uniforms.shallow.value.set(own.shallow).lerp(other.set(AQUARIUM.shallow), share);
    uniforms.deep.value.set(own.deep).lerp(other.set(AQUARIUM.deep), share);
    uniforms.clear.value = own.clear * (AQUARIUM.clear / own.clear) ** share;
  };

  return {
    group,
    leaveOut: mirror.leaveOut,
    dress(landscape: Landscape) {
      const { light, fill } = landscape;
      const look = waterLook(landscape, vessel);
      const { r, g, b } = uniforms.daylight.value.set(light.color).multiplyScalar(light.strength * 0.27);
      uniforms.daylight.value.setRGB(Math.min(r + fill * 0.6, 1.1), Math.min(g + fill * 0.6, 1.1), Math.min(b + fill * 0.6, 1.1));
      own = look;
      tint();
      uniforms.mirrors.value = look.mirror ?? 0;
      uniforms.ice.value = landscape.ice ?? 0;
    },
    update(soil: Soil, level: number) {
      group.visible = level > 0;
      if (level <= 0) return;
      const above = level - soil.heights.reduce((most, height) => Math.max(most, height), 0);
      flooded = Math.min(Math.max(above / 0.5, 0), 1);
      tint();
      const radius = innerRadiusAt(vessel, level);
      surface.fill((row, { cx, cz, nx, nz }, put) => {
        const [x, z] = [(cx + nx * radius) * (row / RINGS), (cz + nz * radius) * (row / RINGS)];
        put(x * wide.x, -z * wide.z, 0, level - soilHeight(soil, x, z));
      });
      surface.mesh.position.y = level;
      mirror.cover(shore(surface.depths, steps.length).map((i) => new THREE.Vector3(surface.positions[i * 3]!, level, -surface.positions[i * 3 + 1]!)));
      side.fill((row, { cx, cz, nx, nz }, put) => {
        const foot = soilHeight(soil, cx + nx * vessel.innerRadius, cz + nz * vessel.innerRadius);
        const y = level + (Math.min(foot, level) - level) * (row / (SIDE - 1));
        const inside = innerRadiusAt(vessel, y);
        put((cx + nx * inside) * wide.x, y, (cz + nz * inside) * wide.z, level - y);
      });
    },
  };
}

/** A sheet of points in rows around the jar, each with a depth below the water. */
function sheet(rows: number, steps: readonly Step[], mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>) {
  const columns = steps.length;
  const positions = new Float32Array(rows * columns * 3);
  const depths = new Float32Array(rows * columns);
  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column;
      const b = a + columns;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const { geometry } = mesh;
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("depth", new THREE.BufferAttribute(depths, 1));
  // Filled in later, but with them three.js makes the right shader before the first picture.
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(positions.length), 3));
  geometry.setIndex(indices);
  return {
    mesh,
    positions,
    depths,
    fill(place: (row: number, step: Step, put: (x: number, y: number, z: number, depth: number) => void) => void) {
      let i = 0;
      const put = (x: number, y: number, z: number, depth: number) => {
        positions.set([x, y, z], i * 3);
        depths[i++] = depth;
      };
      for (let row = 0; row < rows; row++) {
        for (const step of steps) place(row, step, put);
      }
      geometry.attributes.position!.needsUpdate = true;
      geometry.attributes.depth!.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
    },
  };
}

/** The points of a sheet around all the water on it: the last wet ones, and the dry ones beside them. */
export function shore(depths: Float32Array, columns: number): number[] {
  const points: number[] = [];
  const rows = depths.length / columns;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let [wet, dry] = [false, row === rows - 1];
      for (let r = Math.max(row - 1, 0); r <= Math.min(row + 1, rows - 1); r++) {
        for (let c = Math.max(column - 1, 0); c <= Math.min(column + 1, columns - 1); c++) {
          if (depths[r * columns + c]! > 0) wet = true;
          else dry = true;
        }
      }
      if (wet && dry) points.push(row * columns + column);
    }
  }
  return points;
}

/** Ice grows from the banks. It is thin and clear, with a few pale cracks, and snow lies on it only at the edge. */
const ICE = /* glsl */ `
  uniform float ice;
  ${SHADER_NOISE}
  /** How near the edge between two plates is, which run straight. */
  float iceEdge(vec2 p) {
    vec2 i = floor(p);
    float first = 9.0, second = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 cell = i + vec2(x, y);
      float away = distance(p, cell + 0.15 + 0.7 * vec2(hash2(cell), hash2(cell + 57.0)));
      if (away < first) { second = first; first = away; } else second = min(second, away);
    }
    return second - first;
  }
  /** How much there is of it, and how much of it is white. */
  vec2 iceAt(vec2 p, float depth) {
    float uneven = noise2(p * 4.0 + 7.0) * 0.6 + noise2(p * 11.0) * 0.4;
    float skin = smoothstep(0.0, 0.12, ice * 1.45 - (depth * 3.0 + 0.25) * (1.0 - ice) - uneven * 0.4);
    float crack = 1.0 - smoothstep(0.0, 0.022, iceEdge(p * 1.7 + 0.05 * uneven));
    crack *= smoothstep(0.42, 0.6, noise2(p * 2.3 + 40.0));
    float snow = 1.0 - smoothstep(0.02, 0.085, depth + (uneven - 0.5) * 0.11);
    snow *= smoothstep(0.5, 1.0, ice);
    return vec2(skin, max(snow, 0.4 * crack + 0.16 * smoothstep(0.5, 0.8, uneven)));
  }
`;

/** What stands around the water shows in it, more so the flatter one looks across. */
const MIRRORED = /* glsl */ `
        // It fades out in the last shallows, where the ground shows through.
        float bank = smoothstep(0.0, 0.05, vDepth);
        if (gl_FrontFacing) {
          vec2 from = vMirror.xy / vMirror.w + swell * 0.0016;
          vec3 seen = texture2D(mirror, from).rgb;
          // Now and then a point in the picture is no colour at all and would show as a dot, so look beside it.
          // Read as whole numbers, such points and those below zero are all above 20.0. Asking with isnan
          // instead cost the hot spring 1 to 3 ms a frame on a Mac.
          if (any(greaterThan(floatBitsToUint(seen), uvec3(floatBitsToUint(20.0))))) {
            seen = clamp(texture2D(mirror, from + 0.006).rgb, 0.0, 20.0);
          }
          float grazing = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
          // A pale backdrop would turn the pool to milk, so the brightest parts are held back.
          seen *= mix(1.0, 0.4, smoothstep(0.25, 0.75, dot(seen, vec3(0.21, 0.72, 0.07))));
          float mirrored = mix(0.06 + 0.7 * grazing * grazing, 0.94, mirrors) * mirrorShown * bank * (1.0 - 0.65 * frozen.x);
          water = mix(water, seen, mirrored / max(mirrored + cover * (1.0 - mirrored), 1e-4));
          cover = mirrored + cover * (1.0 - mirrored);
        }
        cover *= mix(1.0, edge, 0.7);
        if (frozen.x > 0.0) {
          float white = frozen.x * mix(0.26, 0.96, frozen.y);
          vec3 pale = mix(vec3(0.56, 0.7, 0.78), vec3(0.88, 0.92, 0.96), frozen.y) * min(daylight * daylight * daylight, 1.1);
          water = mix(water, pale, white / max(white + cover * (1.0 - white), 1e-4));
          cover = white + cover * (1.0 - white);
        }
        gl_FragColor = vec4(water, cover);`;

/** Against the glass, the surface is seen edge-on as a thin bright line. */
const SIDE_LINE = /* glsl */ `
        float line = max(exp(-pow((vDepth - 0.006) / 0.005, 2.0)) * 0.55, 0.8 * ice * (1.0 - smoothstep(0.012, 0.02, vDepth)));
        gl_FragColor = vec4(mix(water, daylight, line), max(cover, line));`;

function waterMaterial(uniforms: Record<string, THREE.IUniform>, side: boolean): THREE.Material {
  const material = new THREE.MeshStandardMaterial({
    color: "#000000",
    roughness: side ? 0.6 : 0.06,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.customProgramCacheKey = () => `water ${side}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      `attribute float depth;\nuniform mat4 mirrorMatrix;\nvarying vec4 vMirror;\nvarying float vDepth;\nvarying vec3 vWater;\nvoid main() {\n  vDepth = depth;\n  vWater = (modelMatrix * vec4(position, 1.0)).xyz;${side ? "" : "\n  vMirror = mirrorMatrix * vec4(position, 1.0);"}`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        "varying float vDepth;\nvarying vec3 vWater;\nvarying vec4 vMirror;\nuniform sampler2D mirror;\nuniform vec3 shallow;\nuniform vec3 deep;\nuniform float clear;\nuniform float mirrors;\nuniform float mirrorShown;\nuniform vec3 daylight;\n" + ICE + "\nvoid main() {",
      )
      .replace(
        "#include <normal_fragment_maps>",
        side
          ? ""
          : /* glsl */ `
        // Barely moving water, with a few slow waves across it.
        vec2 p = vWater.xz;
        vec2 frozen = ice > 0.0 ? iceAt(p, vDepth) : vec2(0.0);
        vec2 swell = (1.0 - 0.8 * frozen.x) * vec2(cos(p.x * 9.0 + p.y * 4.0) + 0.6 * cos(p.x * 17.0 - p.y * 12.0), cos(p.y * 8.0 - p.x * 5.0) + 0.6 * cos(p.y * 19.0 + p.x * 9.0));
        normal = normalize(normal + mat3(viewMatrix) * vec3(swell.x, 0.0, swell.y) * 0.018);`,
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
        if (vDepth <= 0.0) discard;
        // Looking across the water passes through more of it than looking straight down.
        float slant = ${side ? "0.45" : "max(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.25)"};
        float murk = 1.0 - exp(-vDepth / slant / clear);
        ${side ? "murk = 1.0 - exp(-(0.25 + vDepth) / clear);" : ""}
        vec3 tint = mix(shallow, deep, clamp(murk * 1.15, 0.0, 1.0));
        ${side ? "tint = mix(shallow, deep, smoothstep(-0.12, 0.3, vDepth));" : ""}
        float strength = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
        float shine = ${side ? "0.0" : "1.0 - exp(-2.2 * strength)"};
        float edge = smoothstep(0.0, 0.02, vDepth);
        float body = clamp(murk * 0.92 + 0.08, 0.0, 0.96) * ${side ? "0.8" : "edge"};
        float cover = body + shine * (1.0 - body);
        vec3 water = mix(tint * daylight, totalSpecular / max(strength, 1e-4), shine / max(cover, 1e-4));
        ${side ? SIDE_LINE : MIRRORED}
        `,
      );
  };
  return material;
}

/** Points of the mist's noise each way. It repeats after them, further apart than any jar is wide or high. */
const NOISE = 32;

/** The random numbers of the mist's noise, kept in a texture because working them out for every sheet is dear. */
function createNoise(): THREE.Data3DTexture {
  const part = (x: number) => x - Math.floor(x);
  const data = new Uint8Array(NOISE ** 3);
  // Around the middle of the jar, half of the places are below zero.
  const place = (i: number) => part((i < NOISE / 2 ? i : i - NOISE) * 0.1031);
  for (let z = 0; z < NOISE; z++) {
    for (let y = 0; y < NOISE; y++) {
      for (let x = 0; x < NOISE; x++) {
        const [a, b, c] = [place(x), part(y * 0.1031), place(z)];
        const more = a * (c + 31.32) + b * (b + 31.32) + c * (a + 31.32);
        data[x + NOISE * (y + NOISE * z)] = Math.round(255 * part((a + b + 2 * more) * (c + more)));
      }
    }
  }
  const texture = new THREE.Data3DTexture(data, NOISE, NOISE, NOISE);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

function createMist(vessel: Vessel) {
  const group = new THREE.Group();
  const uniforms = { mistColor: { value: new THREE.Color() }, amount: { value: 0 }, /** For how many of all the sheets each one stands. */ stands: { value: 1 }, random: { value: createNoise() } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float strength;
      attribute float edge;
      varying vec3 place;
      varying float rim;
      varying float thick;
      void main() {
        place = (modelMatrix * vec4(position, 1.0)).xyz;
        rim = edge;
        thick = strength;
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 mistColor;
      uniform float amount;
      uniform float stands;
      varying vec3 place;
      varying float rim;
      varying float thick;
      uniform highp sampler3D random;
      float noise(vec3 p) {
        // The texture blends between its points by itself, and this makes it do so smoothly.
        vec3 f = fract(p);
        return texture(random, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / float(${NOISE})).r;
      }
      void main() {
        float cloud = noise(place * vec3(2.3, 5.0, 2.3) + 3.0) * 0.65 + noise(place * vec3(5.5, 9.0, 5.5)) * 0.35;
        // Thick enough, it closes into a sea of cloud that reaches the glass.
        float closed = smoothstep(0.36, 0.58, amount);
        float alpha = amount * thick * mix(smoothstep(0.25, 0.75, cloud), 0.55 + 0.45 * cloud, closed) * (1.0 - smoothstep(0.8, 1.0, rim) * (1.0 - closed));
        gl_FragColor = vec4(mistColor, stands > 1.0 ? 1.0 - pow(1.0 - min(alpha, 1.0), stands) : alpha);
        #include <colorspace_fragment>
      }`,
  });
  const steps = goAround(vessel, 64);
  let laid = "";
  const sheets = Array.from({ length: MIST_SHEETS }, () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((steps.length + 1) * 3), 3));
    geometry.setAttribute("edge", new THREE.BufferAttribute(new Float32Array(steps.length + 1).fill(1, 1), 1));
    geometry.setIndex(steps.slice(1).flatMap((_, k) => [0, k + 1, k + 2]));
    geometry.setAttribute("strength", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position!.count), 1));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 7;
    group.add(mesh);
    return mesh;
  });
  return {
    group,
    dress(look: Landscape["mist"]) {
      group.visible = !!look;
      if (!look) return;
      uniforms.mistColor.value.set(look.color);
      uniforms.amount.value = look.amount * 0.36;
      const count = sheetsFor(look.amount);
      uniforms.stands.value = MIST_SHEETS / count;
      const lies = [look.from, look.to, count].join();
      if (lies === laid) return;
      laid = lies;
      sheets.forEach((sheet, i) => {
        sheet.visible = i < count;
        if (!sheet.visible) return;
        const { geometry } = sheet;
        const y = FLOOR + look.from + ((look.to - look.from) * (i + 0.5)) / count;
        // Thickest at the foot, and thinning out upwards. Each stands for the middle of its share.
        const strength = (1 - ((i + 0.5) / count - 0.5 / MIST_SHEETS)) ** 1.3;
        (geometry.attributes.strength!.array as Float32Array).fill(strength);
        geometry.attributes.strength!.needsUpdate = true;
        const radius = innerRadiusAt(vessel, y) * 1.01;
        const place = geometry.attributes.position!;
        place.setXYZ(0, 0, y, 0);
        steps.forEach(({ cx, cz, nx, nz }, k) => place.setXYZ(k + 1, cx + nx * radius, y, cz + nz * radius));
        place.needsUpdate = true;
        geometry.computeBoundingSphere();
      });
    },
  };
}

function createSpecks(vessel: Vessel) {
  const uniforms = {
    speckColor: { value: new THREE.Color() },
    size: { value: 1 },
    glow: { value: 0 },
    time: { value: 0 },
    brightness: { value: 1 },
    /** The lowest place, the height they move through, how fast, and how far they sway. */
    height: { value: 1 },
    travel: { value: new THREE.Vector4(0, 1, 0, 0) },
  };
  let scattered = "";
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float chance;
      uniform float size;
      uniform float height;
      uniform float glow;
      uniform float time;
      uniform float brightness;
      uniform vec4 travel;
      varying float bright;
      void main() {
        float own = chance * 40.0;
        // Each wanders around its own place, and the glowing ones come and go.
        vec3 place = position + 0.05 * vec3(sin(time * 0.31 + own), sin(time * 0.43 + own * 1.7), cos(time * 0.27 + own * 2.3));
        float ends = 1.0;
        if (travel.z != 0.0) {
          // Some are quicker than others. At one end they fade away, and start again at the other.
          float along = mod(position.y - travel.x + time * travel.z * (0.7 + 0.6 * fract(chance * 5.0)), travel.y);
          place.y = travel.x + along;
          place.xz += travel.w * vec2(sin(time * 0.9 + own * 1.3 + along * 5.0), cos(time * 0.7 + own + along * 4.0));
          ends = smoothstep(0.0, 0.08, along) * smoothstep(travel.y, travel.y - 0.12, along);
        }
        vec4 seen = viewMatrix * vec4(place, 1.0);
        float pulse = smoothstep(-0.5, 0.7, sin(time * (0.5 + 0.4 * chance) + own * 3.0));
        bright = (0.45 + 0.55 * chance) * mix(1.0, pulse, glow) * brightness * ends;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = size * height * 0.5 * (0.6 + 0.8 * fract(chance * 7.0)) * projectionMatrix[1][1] / -seen.z;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 speckColor;
      uniform float glow;
      varying float bright;
      void main() {
        float away = length(gl_PointCoord - 0.5) * 2.0;
        // A glowing one has a small bright heart in a wide halo.
        float soft = 1.0 - smoothstep(0.55, 1.0, away);
        float halo = exp(-away * away * 26.0) + 0.3 * pow(max(1.0 - away, 0.0), 2.0);
        gl_FragColor = vec4(mix(speckColor, vec3(1.0), glow * exp(-away * away * 60.0) * 0.7), mix(soft, halo, glow) * bright);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(new THREE.BufferGeometry(), material);
  points.renderOrder = 8;
  points.onBeforeRender = (renderer) => {
    // A saved picture is larger than the screen, and the mirror in the water smaller.
    uniforms.height.value = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
  };
  points.frustumCulled = false;
  return {
    points,
    dress(look: Landscape["specks"]) {
      points.visible = !!look;
      if (!look) return;
      uniforms.speckColor.value.set(look.color);
      uniforms.glow.value = look.glow ?? 0;
      uniforms.size.value = look.size;
      uniforms.travel.value.set(FLOOR + look.from, look.to - look.from, look.moves ?? 0, look.sways ?? 0);
      const scatter = [look.count, look.from, look.to, !!look.moves].join();
      if (scatter === scattered) return;
      scattered = scatter;
      const positions = new Float32Array(look.count * 3);
      const chances = new Float32Array(look.count);
      for (let i = 0; i < look.count; i++) {
        // The same scattering every time, so that pictures can be compared.
        const [a, b, c] = [0.7548777, 0.5698403, 0.3819660].map((step) => (0.5 + step * (i + 1)) % 1) as [number, number, number];
        const y = FLOOR + look.from + (look.to - look.from) * c;
        // Those that travel have to fit everywhere on their way.
        const wide = look.moves ? innerRadiusAt(vessel, Math.min(FLOOR + look.to, vessel.rim)) - (look.sways ?? 0) : innerRadiusAt(vessel, y);
        const [x, z] = scatterIn(vessel, a, b, wide - 0.06);
        positions.set([x, y, z], i * 3);
        chances[i] = (a * 13.7 + b * 5.1) % 1;
      }
      points.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      points.geometry.setAttribute("chance", new THREE.BufferAttribute(chances, 1));
    },
    step(time: number, brightness = 1) {
      uniforms.time.value = time;
      uniforms.brightness.value = brightness;
    },
  };
}
