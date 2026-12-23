import { OWN_GROUND } from "./sim/layers";

/** What the player can pour or paint on the ground. The name is what a jar saves. */
export interface Material {
  name: string;
  label: string;
  /** Its colours, from the gaps between the grains to their tops. */
  dark: string;
  light: string;
  /** Loose grains, rounded stones, a soft carpet, or whatever the landscape's own ground looks like. */
  kind: "grains" | "stones" | "carpet" | "own";
  /** How many grains or stones there are to a unit. */
  scale: number;
  /** How high and how wide the tufts of a carpet are, and how much they are of one colour. */
  tufts?: readonly [high: number, wide: number, even: number];
  /** A carpet grows on the ground, and can't be poured. */
  onlyPainted?: boolean;
  /** How far its grains stray into the next layer, where 1 is as much as soil. Fine sand keeps a crisp edge. */
  edge?: number;
  /** Offered only beside the glass, with the layers. */
  forLayers?: boolean;
}

export const MATERIALS: readonly Material[] = [
  { name: "soil", label: "Soil", dark: "#2b1f18", light: "#5a4434", kind: "grains", scale: 42 },
  { name: "sand", label: "Sand", dark: "#b79a6c", light: "#dcc498", kind: "grains", scale: 110, edge: 0.18 },
  { name: "white-sand", label: "White sand", dark: "#cdc7b9", light: "#f0ebdf", kind: "grains", scale: 110, edge: 0.18 },
  { name: "red-clay", label: "Red clay", dark: "#7c3f28", light: "#ab6240", kind: "grains", scale: 24 },
  { name: "gravel", label: "Gravel", dark: "#5c5e5b", light: "#a9a89e", kind: "stones", scale: 24 },
  { name: "pebbles", label: "Pebbles", dark: "#6b655a", light: "#cbc1ac", kind: "stones", scale: 11 },
  { name: "charcoal", label: "Charcoal", dark: "#161616", light: "#3a3a3b", kind: "stones", scale: 19 },
  { name: "moss", label: "Moss", dark: "#33481f", light: "#84a04a", kind: "carpet", scale: 60, tufts: [0.45, 0.75, 0.62], onlyPainted: true },
  { name: "short-grass", label: "Short grass", dark: "#3f5a22", light: "#9ab650", kind: "carpet", scale: 90, tufts: [1.1, 0.95, 0.35], onlyPainted: true },
  { name: "ochre-sand", label: "Ochre", dark: "#b27a35", light: "#dba65a", kind: "grains", scale: 130, edge: 0.18, forLayers: true },
  { name: "terracotta-sand", label: "Terracotta", dark: "#96492f", light: "#c8765a", kind: "grains", scale: 130, edge: 0.18, forLayers: true },
  { name: "rose-sand", label: "Rose", dark: "#b98078", light: "#e2b5ab", kind: "grains", scale: 130, edge: 0.18, forLayers: true },
  { name: "sage-sand", label: "Sage", dark: "#71876a", light: "#a9bb9c", kind: "grains", scale: 130, edge: 0.18, forLayers: true },
  { name: "lake-sand", label: "Lake blue", dark: "#4d7086", light: "#86a9ba", kind: "grains", scale: 130, edge: 0.18, forLayers: true },
  { name: "night-sand", label: "Night blue", dark: "#252f42", light: "#4b5870", kind: "grains", scale: 130, edge: 0.18, forLayers: true },
];

const OWN: Material = { name: OWN_GROUND, label: "Its own ground", dark: "#2b1f18", light: "#5a4434", kind: "own", scale: 42, edge: 0.4 };

/** A jar can come from a version with more materials than this one. They look like soil and keep their names. */
export const materialOf = (name: string): Material =>
  name === OWN_GROUND ? OWN : (MATERIALS.find((material) => material.name === name) ?? MATERIALS[0]!);
