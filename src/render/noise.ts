/**
 * Random numbers and smooth noise for shaders, from 0 to 1. More than one part
 * of a shader may bring them in, because they are only defined once.
 */
export const SHADER_NOISE = /* glsl */ `
#ifndef NOISE_IS_HERE
#define NOISE_IS_HERE
  float hash2(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
  }
  float hash3(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  /** hash3 for four corners at once. Windows pastes in every use of the noise, so it has to be short. */
  vec4 hash3Corners(vec4 x, vec4 y, float z) {
    vec4 d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32);
    return fract((x + y + 2.0 * d) * (z + d));
  }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 x = fract(vec4(i.x, i.x + 1.0, i.x, i.x + 1.0) * 0.1031);
    vec4 y = fract(vec4(i.y, i.y, i.y + 1.0, i.y + 1.0) * 0.1031);
    vec2 z = fract(vec2(i.z, i.z + 1.0) * 0.1031);
    vec4 four = mix(hash3Corners(x, y, z.x), hash3Corners(x, y, z.y), f.z);
    vec2 two = mix(four.xy, four.zw, f.y);
    return mix(two.x, two.y, f.x);
  }
  /** The same as noise3 at a whole z, for half the work. */
  float noise3At(vec2 p, float z) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 x = fract(vec4(i.x, i.x + 1.0, i.x, i.x + 1.0) * 0.1031);
    vec4 y = fract(vec4(i.y, i.y, i.y + 1.0, i.y + 1.0) * 0.1031);
    vec4 four = hash3Corners(x, y, fract(z * 0.1031));
    vec2 two = mix(four.xy, four.zw, f.y);
    return mix(two.x, two.y, f.x);
  }
#endif
`;
