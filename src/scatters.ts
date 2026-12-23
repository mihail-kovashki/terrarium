/** What the player can strew on the ground. The name is what a jar saves. */
export interface Scatter {
  name: string;
  label: string;
  /** Shades to choose from, one for each piece. */
  shades: readonly string[];
  /** The smallest and the largest, in units of ten centimetres. */
  size: readonly [least: number, most: number];
  /** How many fall in a second at full strength. */
  rate: number;
}

export const SCATTERS: readonly Scatter[] = [
  { name: "pebbles", label: "Small stones", shades: ["#8f8c84", "#a8a297", "#6f6e6a", "#b8ad99", "#7d7468"], size: [0.012, 0.034], rate: 120 },
  { name: "leaves", label: "Leaves", shades: ["#9a5b2c", "#b9803a", "#7c4526", "#c39a4a", "#8a6a3a"], size: [0.045, 0.085], rate: 68 },
  { name: "needles", label: "Needles", shades: ["#7d5a35", "#93703f", "#6b5a34", "#5f6b3a"], size: [0.05, 0.085], rate: 140 },
  { name: "twigs", label: "Twigs", shades: ["#5a4330", "#6e543b", "#483629"], size: [0.09, 0.2], rate: 28 },
  { name: "bark", label: "Bark", shades: ["#5b3f2c", "#734f36", "#46311f"], size: [0.035, 0.075], rate: 68 },
  { name: "acorns", label: "Acorns", shades: ["#8a5a2e", "#a06f38", "#77502c"], size: [0.028, 0.036], rate: 28 },
  { name: "petals", label: "Petals", shades: ["#f3d3d8", "#e9b4c0", "#f7e9e6", "#eec6b8"], size: [0.02, 0.034], rate: 120 },
  { name: "shells", label: "Shells", shades: ["#eadccb", "#d9bfa8", "#f2e9dd", "#cfae9f"], size: [0.028, 0.05], rate: 36 },
];

/** A jar can come from a version with more of these than this one. They look like small stones and keep their names. */
export const scatterOf = (name: string): Scatter => SCATTERS.find((scatter) => scatter.name === name) ?? SCATTERS[0]!;
