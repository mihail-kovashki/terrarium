import { DAY_MS } from "../growth";
import { smooth } from "../math";
import { createRandom } from "../random";
import { add, along, clamp, cross, dot, ease, GOLDEN, lerp, scale, sideOf, subtract, unit } from "../shapes/kit";
import { linear, mix, noise, type Shape, type Vec3 } from "../shapes/shape";
import { forwardAt, passed, pointAt, radiusAt, STEP, type Limb } from "./tree";

const [BARK, PALE] = [linear("#85756a"), linear("#a3958a")];
const MOSSY = linear("#66733a");
const TWIG = linear("#74643f");
const [FRESH, HEALED] = [linear("#ecd3a0"), linear("#6d5d50")];
const COPPER = linear("#b8683a");
const [YOUNG, YOUNG_TIP] = [linear("#8fae3f"), linear("#c3d267")];
const [DEEP, DEEP_TIP] = [linear("#45682f"), linear("#82a552")];

/** By order, the part of a limb that carries no leaves, and the corners around it. */
const BARE = [0.86, 0.5, 0.12, 0] as const;
const SIDES = [22, 9, 4, 3] as const;
/** The space between leaves, and how long one is. */
const APART = 0.0088;
const LEAF = 0.05;
/** Thick limbs carry leaves only while their wood is this young, in days. */
const BARES = 14;

export interface BonsaiShape extends Shape {
  /** For each vertex, its limb's place in the list and how far along that it is. */
  owner: Uint16Array;
  along: Float32Array;
  /** Where a vertex of wood is in its limb: across it two ways and along it, and then how much bark there is. All 0 on a leaf. */
  grain: Float32Array;
  /** For each limb, and then for the end, its first vertex and its first index. */
  starts: Uint32Array;
  crown: Crown;
}

/** The middle of the crown and its size, to shade it as one. */
interface Crown {
  at: Vec3;
  high: number;
  wide: number;
}

/** Collects the shape in one go. A tree is drawn anew many times a second while it bends or grows, so this makes no small lists. */
class Sheet {
  private room = 1 << 15;
  positions = new Float32Array(this.room * 3);
  normals = new Float32Array(this.room * 3);
  colors = new Float32Array(this.room * 3);
  grain = new Float32Array(this.room * 4);
  owner = new Uint16Array(this.room);
  along = new Float32Array(this.room);
  indices = new Uint32Array(this.room * 3);
  size = 0;
  corners = 0;
  /** What is added belongs here. */
  limb = 0;
  from = 0;

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number): number {
    if (this.size === this.room) this.grow();
    const v = this.size++;
    const at = v * 3;
    const long = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    this.positions[at] = x;
    this.positions[at + 1] = y;
    this.positions[at + 2] = z;
    this.normals[at] = nx / long;
    this.normals[at + 1] = ny / long;
    this.normals[at + 2] = nz / long;
    this.colors[at] = r;
    this.colors[at + 1] = g;
    this.colors[at + 2] = b;
    this.owner[v] = this.limb;
    this.along[v] = this.from;
    return v;
  }

  put(at: Vec3, normal: Vec3, color: Vec3): number {
    return this.vertex(at[0], at[1], at[2], normal[0], normal[1], normal[2], color[0], color[1], color[2]);
  }

  triangle(a: number, b: number, c: number): void {
    if (this.corners + 3 > this.indices.length) this.indices = longer(this.indices, new Uint32Array(this.indices.length * 2));
    this.indices[this.corners++] = a;
    this.indices[this.corners++] = b;
    this.indices[this.corners++] = c;
  }

  /** Joins two rings of as many corners. */
  join(below: readonly number[], ring: readonly number[]): void {
    for (let k = 0; k < below.length; k++) {
      const beside = (k + 1) % ring.length;
      this.triangle(below[k]!, ring[k]!, below[beside]!);
      this.triangle(below[beside]!, ring[k]!, ring[beside]!);
    }
  }

  private grow(): void {
    this.room *= 2;
    this.positions = longer(this.positions, new Float32Array(this.room * 3));
    this.normals = longer(this.normals, new Float32Array(this.room * 3));
    this.colors = longer(this.colors, new Float32Array(this.room * 3));
    this.grain = longer(this.grain, new Float32Array(this.room * 4));
    this.owner = longer(this.owner, new Uint16Array(this.room));
    this.along = longer(this.along, new Float32Array(this.room));
  }
}

function longer<T extends Float32Array | Uint16Array | Uint32Array>(from: T, to: T): T {
  to.set(from);
  return to;
}

/**
 * The tree as it looks at this age. To draw only what stands on one limb, name the first that is wanted, and give
 * the crown it was shaded by before.
 */
export function bonsaiShape(limbs: readonly Limb[], seed: number, now: number, first = 0, crown: Crown = crownOf(limbs)): BonsaiShape {
  const sheet = new Sheet();
  const starts = new Uint32Array((limbs.length - first + 1) * 2);
  for (let i = first; i <= limbs.length; i++) {
    starts.set([sheet.size, sheet.corners], (i - first) * 2);
    const limb = limbs[i];
    if (!limb) break;
    sheet.limb = i - first;
    drawWood(sheet, limb, limbs[limb.parent], seed, now);
    if (limb.wiredAt !== undefined) drawWire(sheet, limb, now);
    drawLeaves(sheet, limb, crown, now);
  }
  const { size, corners } = sheet;
  return {
    positions: sheet.positions.subarray(0, size * 3),
    normals: sheet.normals.subarray(0, size * 3),
    colors: sheet.colors.subarray(0, size * 3),
    grain: sheet.grain.subarray(0, size * 4),
    owner: sheet.owner.subarray(0, size),
    along: sheet.along.subarray(0, size),
    indices: sheet.indices.subarray(0, corners),
    starts,
    crown,
  };
}

function crownOf(limbs: readonly Limb[]): Crown {
  const tips = limbs.filter(({ order }) => order > 0).map(({ path }) => path.at(-1)!);
  if (tips.length === 0) return { at: limbs[0]!.path.at(-1)!, high: 0.1, wide: 0.1 };
  const sum = tips.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3);
  const at = scale(sum, 1 / tips.length);
  return {
    at,
    high: Math.max(0.1, ...tips.map((tip) => Math.abs(tip[1] - at[1]))),
    wide: Math.max(0.1, ...tips.map((tip) => Math.hypot(tip[0] - at[0], tip[2] - at[2]))),
  };
}

/** Where the rings of a limb are. The finest wood needs fewer of them than its path has points, and a thick foot more. */
function ringsOf({ path, order, length }: Limb, sunk: number, foot: number): number[] {
  if (order > 1) return order === 3 || path.length <= 2 ? [Math.min(STEP, length) / (path.length > 2 ? 1 : 2), length] : path.slice(1).map((_, i) => Math.min((i + 1) * STEP, length));
  const rings = foot > 0 ? [0, sunk, sunk + foot * 0.35, sunk + foot * 0.8, sunk + foot * 1.5].filter((s) => s < length) : [];
  const from = rings.at(-1) ?? -1;
  for (let i = 0; i < path.length; i++) if (Math.min(i * STEP, length) > from + (i === path.length - 1 ? 0 : STEP * 0.4)) rings.push(Math.min(i * STEP, length));
  return rings;
}

/** Moss climbs a little way up the foot of an old trunk. */
const mossAt = (s: number, [x, y, z]: Vec3, seed: number) => 0.8 * ease(0.62, 0.3, noise(seed + 9, x * 14, y * 9, z * 14) * 0.75 + s * 2.4);

/** How much wider the trunk is where its roots come out and go down into the moss, each at its own height. */
function rootsAt(s: number, angle: number, seed: number): number {
  if (s > 0.3) return 1;
  const swell = 0.45 * (1 - s / 0.3) ** 2;
  let root = 0;
  for (let i = 0; i < 6; i++) {
    const at = i * (Math.PI / 3) + noise(seed + i, 0.5, 1.5, 0.5) * 0.9;
    const strong = 0.5 + noise(seed + i, 3.5, 0.5, 0.5);
    root += strong * Math.exp((Math.cos(angle - at) - 1) * 13) * Math.max(1 - s / (0.1 + 0.09 * strong), 0) ** 1.6;
  }
  return 1 + swell + root * 0.95;
}

function drawWood(sheet: Sheet, limb: Limb, on: Limb | undefined, seed: number, now: number): void {
  const { order, length, cutAt, finer } = limb;
  const sides = SIDES[order]!;
  const trunk = order === 0 && finer === 0;
  // It starts in the middle of the limb it stands on, comes out here, and is thick there as old branches are.
  const sunk = on && order === 1 ? radiusAt(on, Math.min(limb.foot, on.length), now) * 0.8 : 0;
  const foot = order === 1 ? radiusAt(limb, 0, now) : 0;
  if (on && length <= sunk) return drawScar(sheet, limb, on, foot, now);
  let side: Vec3 | undefined;
  let below: number[] = [];
  let forward: Vec3 = [0, 1, 0];
  for (const s of ringsOf(limb, sunk, foot)) {
    const at = pointAt(limb, s);
    const next = pointAt(limb, Math.min(s + STEP, length));
    const last = pointAt(limb, Math.max(s - STEP, 0));
    forward = unit(subtract(next, last));
    const kept: Vec3 = side ? unit(along(side, forward, -dot(side, forward))) : sideOf(forward);
    side = kept;
    const up = cross(kept, forward);
    const old = clamp((now - passed(limb, s)) / (25 * DAY_MS)) * (order > 1 ? 0.6 : 1);
    const r = radiusAt(limb, s, now) * (foot > 0 ? 1 + 0.75 * Math.exp(-Math.max(s - sunk, 0) / (foot * 0.75)) : 1);
    sheet.from = s;
    const ring: number[] = [];
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const [c, n] = [Math.cos(angle), Math.sin(angle)];
      const out: Vec3 = [kept[0] * c + up[0] * n, kept[1] * c + up[1] * n, kept[2] * c + up[2] * n];
      const uneven = order > 1 ? 1 : lerp(0.9, 1.1, noise(limb.seed, c * 1.4 + 9, s * 9, n * 1.4 + 9));
      const girth = r * (trunk ? uneven * rootsAt(s, angle, seed) : uneven);
      // Broad and soft here. The fine grain comes from the light on it, where it is drawn.
      const patch = order > 1 ? 0.3 : noise(limb.seed + 1, c * 1.1 + 9, s * 5, n * 1.1 + 9);
      const point = along(at, out, girth);
      const v = sheet.put(point, out, trunk ? mix(mix(TWIG, mix(BARK, PALE, patch), old), MOSSY, mossAt(s, point, seed)) : mix(TWIG, mix(BARK, PALE, patch), old));
      sheet.grain.set([c * girth, n * girth, s, old], v * 4);
      ring.push(v);
    }
    if (below.length > 0) sheet.join(below, ring);
    below = ring;
  }
  if (cutAt === undefined || order === 3 || !side) return;
  // The cut is pale at first, and slowly heals over.
  const color = mix(FRESH, HEALED, ease(1, 21, (now - cutAt) / DAY_MS));
  const tip = pointAt(limb, length);
  const r = radiusAt(limb, length, now);
  const across = cross(side, forward);
  sheet.from = length;
  const hub = sheet.put(along(tip, forward, r * 0.12), forward, color);
  const rim = Array.from({ length: sides }, (_, k) => {
    const angle = (k / sides) * Math.PI * 2;
    const out = add(scale(side!, Math.cos(angle)), scale(across, Math.sin(angle)));
    return sheet.put(along(tip, out, r * 0.93), forward, color);
  });
  rim.forEach((a, k) => sheet.triangle(hub, a, rim[(k + 1) % sides]!));
}

/** Where a branch was taken off at the trunk: a low swelling of bark around the cut, which closes over it in some months. */
function drawScar(sheet: Sheet, limb: Limb, on: Limb, wide: number, now: number): void {
  const s = Math.min(limb.foot, on.length);
  const [axis, forward] = [forwardAt(on, s), forwardAt(limb, 0)];
  const out = unit(along(forward, axis, -dot(forward, axis)));
  const across = cross(axis, out);
  const middle = pointAt(on, s);
  const deep = radiusAt(on, s, now);
  const days = (now - (limb.cutAt ?? now)) / DAY_MS;
  const color = mix(FRESH, HEALED, ease(1, 21, days));
  const open = lerp(0.52, 0.18, ease(10, 120, days));
  sheet.from = 0;
  // It lies around the trunk as a patch would: how wide it is, how far out, how much it leans, and how much bark there is.
  const rings = [[1, 0.95, 0.2, BARK, 1], [0.8, 1.08, 0.5, BARK, 1], [open + 0.1, 1.15, 0.25, BARK, 1], [open, 1.13, 0, color, 0], [0, 1.13, 0, color, 0]] as const;
  let below: number[] = [];
  for (const [size, far, lean, shade, bark] of rings) {
    const ring = Array.from({ length: 14 }, (_, k) => {
      const angle = (k / 14) * Math.PI * 2;
      const [up, beside] = [Math.cos(angle) * wide * size * 1.15, Math.sin(angle) * wide * size];
      const around = clamp(beside / deep, -1.4, 1.4);
      const away = add(scale(out, Math.cos(around)), scale(across, Math.sin(around)));
      const leans = add(away, scale(add(scale(axis, Math.cos(angle)), scale(across, Math.sin(angle))), lean));
      const v = sheet.put(along(along(middle, axis, up), away, deep * far), leans, shade);
      sheet.grain.set([beside, deep, s + up, bark], v * 4);
      return v;
    });
    if (below.length > 0) sheet.join(below, ring);
    below = ring;
  }
}

/** Copper wire, wound around the part of the limb that was bent. */
function drawWire(sheet: Sheet, limb: Limb, now: number): void {
  const to = Math.min(limb.length * 0.8, Math.max(limb.full * 0.55, 0.12));
  const pitch = Math.max(radiusAt(limb, 0, now) * 2.6, 0.022);
  const steps = Math.ceil((to / pitch) * 9);
  const thin = clamp(radiusAt(limb, 0, now) * 0.2, 0.0028, 0.006);
  let below: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * to;
    const forward = forwardAt(limb, s);
    const side = sideOf(forward);
    const angle = (s / pitch) * Math.PI * 2;
    const out = add(scale(side, Math.cos(angle)), scale(cross(side, forward), Math.sin(angle)));
    const at = along(pointAt(limb, s), out, radiusAt(limb, s, now) * 1.08 + thin * 0.6);
    sheet.from = s;
    const ring = [out, forward, scale(out, -1), scale(forward, -1)].map((way) => sheet.put(along(at, way, thin), way, COPPER));
    if (below.length > 0) sheet.join(below, ring);
    below = ring;
  }
}

function drawLeaves(sheet: Sheet, limb: Limb, crown: Crown, now: number): void {
  const { order, full, length, finer, thin } = limb;
  const random = createRandom(limb.seed);
  // Where a tree is cut again and again, its leaves stay smaller.
  const long = LEAF * lerp(1, 0.62, clamp(finer / 4));
  const start = finer > 0 ? Math.min(BARE[order]!, 0.3) * full : BARE[order]! * full;
  // Once the wood here is old, all of it that comes before `start` has been bare for long.
  const bare = order <= 1 && (now - passed(limb, Math.min(start, length))) / DAY_MS > BARES + 1;
  for (let s = (order <= 1 ? 0 : start) + APART / 2, i = 0; s <= length; s += APART, i++) {
    const [tilt, wide, bright, late] = [random() * 0.7 - 0.35, 0.85 + random() * 0.3, 0.82 + random() * 0.3, random()];
    const [ax, ay, az] = [random() * 0.36 - 0.18, random() * 0.36 - 0.18, random() * 0.36 - 0.18];
    if (bare && s < start) continue;
    // One after the other they grow small in the shade and go.
    const left = 1 - clamp((thin * 1.1 - ((late * 7.13) % 1)) / 0.1);
    if (left <= 0) continue;
    const days = (now - passed(limb, s)) / DAY_MS - late * 0.5;
    if (days <= 0 || (s < start && days > BARES)) continue;
    sheet.from = s;
    const [px, py, pz] = pointAt(limb, s);
    const forward = forwardAt(limb, s);
    // On both sides of a branch, and all around a trunk.
    const angle = order === 0 ? i * GOLDEN : i % 2 === 0 ? 0 : Math.PI;
    const side = sideOf(forward);
    const over = cross(side, forward);
    const [c, n] = [Math.cos(angle) * 0.8, Math.sin(angle) * 0.8];
    let [wx, wy, wz] = [forward[0] * 0.6 + side[0] * c + over[0] * n, forward[1] * 0.6 + side[1] * c + over[1] * n + 0.1 + tilt, forward[2] * 0.6 + side[2] * c + over[2] * n];
    let whole = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
    [wx, wy, wz] = [wx * whole + ax, wy * whole + ay, wz * whole + az];
    whole = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
    [wx, wy, wz] = [wx * whole, wy * whole, wz * whole];
    // The way it faces: as far up as it can.
    let [fx, fy, fz] = [-wy * wx, 1 - wy * wy, -wy * wz];
    whole = 1 / (Math.sqrt(fx * fx + fy * fy + fz * fz) || 1);
    [fx, fy, fz] = [fx * whole, fy * whole, fz * whole];
    // Out of the crown, which shades it as one soft body.
    const [cx, cy, cz] = [(px - crown.at[0]) / crown.wide, (py - crown.at[1]) / crown.high, (pz - crown.at[2]) / crown.wide];
    const inside = Math.sqrt(cx * cx + cy * cy + cz * cz);
    whole = 1 / (Math.sqrt(cx * cx + (cy + 0.25) ** 2 + cz * cz) || 1);
    const [ox, oy, oz] = [cx * whole + fx * 0.55, (cy + 0.25) * whole + fy * 0.55 + 0.35, cz * whole + fz * 0.55];
    const light = lerp(0.55, 1.08, clamp(inside * 0.75 + cy * 0.3)) * bright;
    const old = ease(2, 12, days);
    const size = long * smooth(clamp((days + 0.4) / 3.9)) * wide * left * (s < start ? 1 - ease(BARES - 5, BARES, days) : 1);
    const r = radiusAt(limb, s, now);
    leaf(sheet, px + wx * r, py + wy * r, pz + wz * r, wx, wy, wz, fx, fy, fz, ox, oy, oz, size, old, light);
  }
}

/** A small leaf, folded along its middle: from its foot along `w`, facing `f`, and shaded by `o`. */
function leaf(sheet: Sheet, x: number, y: number, z: number, wx: number, wy: number, wz: number, fx: number, fy: number, fz: number, ox: number, oy: number, oz: number, size: number, old: number, light: number): void {
  const [sx, sy, sz] = [fy * wz - fz * wy, fz * wx - fx * wz, fx * wy - fy * wx];
  const [mid, far, wide, lift, drop] = [size * 0.45, size, size * 0.35, size * 0.11, size * -0.16];
  const [tx, ty, tz] = [x + wx * far + fx * drop, y + wy * far + fy * drop, z + wz * far + fz * drop];
  const [r, g, b] = [lerp(YOUNG[0], DEEP[0], old) * light, lerp(YOUNG[1], DEEP[1], old) * light, lerp(YOUNG[2], DEEP[2], old) * light];
  const [tr, tg, tb] = [lerp(YOUNG_TIP[0], DEEP_TIP[0], old) * light, lerp(YOUNG_TIP[1], DEEP_TIP[1], old) * light, lerp(YOUNG_TIP[2], DEEP_TIP[2], old) * light];
  for (let hand = -1; hand <= 1; hand += 2) {
    const [ex, ey, ez] = [x + wx * mid + sx * hand * wide + fx * lift, y + wy * mid + sy * hand * wide + fy * lift, z + wz * mid + sz * hand * wide + fz * lift];
    const [nx, ny, nz] = [ox - sx * hand * 0.3, oy - sy * hand * 0.3, oz - sz * hand * 0.3];
    const a = sheet.vertex(x, y, z, nx, ny, nz, r, g, b);
    const c = sheet.vertex(ex, ey, ez, nx, ny, nz, (r + tr) / 2, (g + tg) / 2, (b + tb) / 2);
    const d = sheet.vertex(tx, ty, tz, nx, ny, nz, tr, tg, tb);
    // It is thin, so facing any other way than it is shaded would light the wrong side.
    const [ux, uy, uz, vx, vy, vz] = [ex - x, ey - y, ez - z, tx - x, ty - y, tz - z];
    if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) sheet.triangle(a, c, d);
    else sheet.triangle(a, d, c);
  }
}
