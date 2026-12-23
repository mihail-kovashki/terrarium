import type { Landscape } from "../sim/landscapes";

/** How a landscape looks. The palettes are in docs/STYLE.md. */
export interface Look {
  backdrop: string;
  light: { color: string; strength: number; from: readonly [x: number, y: number, z: number] };
  /** The even light from all around. */
  fill: number;
  ground: {
    color: string;
    /** The lighter crumbs in the soil, and how much they stand out. */
    crumbs: string;
    crumbsShow: number;
    /** The stones at the bottom, seen through the glass, from dark to light. */
    stones?: { dark: string; light: string };
  };
}

export const LOOKS: Record<Landscape, Look> = {
  forest: {
    backdrop: "#cfd3c4",
    light: { color: "#f3f0d2", strength: 2.1, from: [2.2, 6, 2.6] },
    fill: 0.6,
    ground: {
      color: "#43322a",
      crumbs: "#7c654b",
      crumbsShow: 0.34,
      stones: { dark: "#4f5049", light: "#a09c8f" },
    },
  },
};
