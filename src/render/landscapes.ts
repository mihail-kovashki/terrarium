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
  };
}

export const LOOKS: Record<Landscape, Look> = {
  forest: {
    backdrop: "#d9d6cb",
    light: { color: "#fff1dc", strength: 2.6, from: [3.2, 6, 3.4] },
    fill: 0.55,
    ground: { color: "#5a4133", crumbs: "#957c65", crumbsShow: 0.4 },
  },
};
