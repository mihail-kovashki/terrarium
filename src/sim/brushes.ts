import { easeSoil, settleSoil, shapeSoil, soilHeight, STEEPEST_CUT, type Soil } from "./soil";

/** Brushes that work for as long as they are held, and not by how far they are dragged. */
export type HeldBrush = "raise" | "lower" | "smooth" | "level" | "terrace";

export interface Dab {
  x: number;
  z: number;
  /** How far the brush reaches. */
  reach: number;
  /** From 0 to 1. */
  strength: number;
  /** How long it was held here, in seconds. */
  seconds: number;
  /** The height that levelling brings the ground to. */
  level: number;
}

/** Terraces are this far apart in height. */
export const TERRACE = 0.13;

const smoothstep = (t: number) => {
  const inside = Math.min(Math.max(t, 0), 1);
  return inside * inside * (3 - 2 * inside);
};

/** 1 in the middle of a brush and 0 at its edge, with a flat middle for brushes that make things flat. */
const softly = (away: number) => (away >= 1 ? 0 : (1 - away * away) ** 2);
const broadly = (away: number) => smoothstep((1 - away) / 0.55);

/** Works on the ground around a point. */
export function dabSoil(soil: Soil, brush: HeldBrush, dab: Dab): Soil {
  const { x, z, reach, level } = dab;
  const strength = Math.min(Math.max(dab.strength, 0), 1);
  const lift = (0.12 + 0.6 * strength) * dab.seconds;
  /** The share of the way to where the ground should be that is covered in this time. */
  const share = 1 - Math.exp(-(1.5 + 9 * strength) * dab.seconds);
  return settleSoil(
    shapeSoil((px, pz, index) => {
      const height = soil[index]!;
      const away = Math.hypot(px - x, pz - z) / reach;
      if (away >= 1) return height;
      switch (brush) {
        case "raise":
          return easeSoil(height, lift * softly(away));
        case "lower":
          return easeSoil(height, -lift * softly(away));
        case "smooth":
          return height + (around(soil, px, pz) - height) * share * softly(away);
        case "level":
          return height + (level - height) * share * broadly(away);
        case "terrace":
          return height + (nearestStep(height) - height) * share * broadly(away);
      }
    }),
    soil,
    brush === "terrace" ? STEEPEST_CUT : undefined,
  );
}

/** Lays an even slope between two points, joining the heights the ground has there. */
export function rampSoil(
  soil: Soil,
  from: { x: number; z: number },
  to: { x: number; z: number },
  reach: number,
): Soil {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const length = dx * dx + dz * dz;
  if (length < 1e-6) return soil;
  const start = soilHeight(soil, from.x, from.z);
  const end = soilHeight(soil, to.x, to.z);
  return settleSoil(
    shapeSoil((px, pz, index) => {
      const height = soil[index]!;
      const along = Math.min(Math.max(((px - from.x) * dx + (pz - from.z) * dz) / length, 0), 1);
      const away = Math.hypot(px - from.x - along * dx, pz - from.z - along * dz) / reach;
      return away >= 1 ? height : height + (start + (end - start) * along - height) * broadly(away);
    }),
    soil,
  );
}

/** The average height a little way around a point. */
function around(soil: Soil, x: number, z: number): number {
  const STEP = 0.08;
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    sum += soilHeight(soil, x + Math.cos(angle) * STEP, z + Math.sin(angle) * STEP);
  }
  return sum / 8;
}

/** Flat treads with a short rise between them. */
function nearestStep(height: number): number {
  const steps = height / TERRACE;
  const step = Math.floor(steps);
  return (step + smoothstep((steps - step - 0.36) / 0.28)) * TERRACE;
}
