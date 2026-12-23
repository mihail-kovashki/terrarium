/** How much of a moonlit night it is, from 0 by day. Whatever lies on the ground shares it. */
export const MOONLIGHT = { moonlit: { value: 0 } };

export function setMoonlight(night: number): void {
  MOONLIGHT.moonlit.value = night;
}

/**
 * Eyes hardly see colour by the light of the moon, and the bright green of moss
 * would stand out as if it had a light of its own. So the stronger a green is,
 * the more of it is lost. Everything else is blue enough from the light.
 */
export const UNDER_MOON = /* glsl */ `
  uniform float moonlit;
  vec3 underMoon(vec3 color) {
    float green = clamp((color.g - max(color.r, color.b)) / max(color.g, 0.001) * 2.5, 0.0, 1.0);
    return mix(color, dot(color, vec3(0.21, 0.72, 0.07)) * vec3(0.42, 0.7, 0.38), 0.7 * green * moonlit);
  }
`;
