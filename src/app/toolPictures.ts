/**
 * Small drawings of the things on the bench, by the name of the brush or drawer.
 * They are the real objects somebody building a terrarium would have lying there.
 */
const WOOD = "#b98a5a";
const DARK_WOOD = "#8f6640";
const METAL = "#c3c8c1";
const DARK_METAL = "#8b928b";
const SOIL = "#5f4735";
const LEAF = "#7d9a55";
const DARK_LEAF = "#5c7440";
const STONE = "#a9a598";
const SAND = "#dcc498";
const WATER = "#8fb9c4";
const GRIP = "#b9654a";
const COPPER = "#d98a52";

/** A mound of soil along the bottom, for the tools that change its shape. */
const mound = (path: string): string => `<path d="${path}" fill="${SOIL}"/>`;
const line = (path: string, color: string, width: number): string =>
  `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dots = (color: string, ...at: readonly (readonly [x: number, y: number, r: number])[]): string =>
  at.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join("");

const TROWEL =
  line("M34 8L27 17", WOOD, 7) + line("M27 17L23.500 21.500", DARK_METAL, 3) +
  `<path d="M28 23c1 6-4 15-15 18-2-11 3-19 9-21z" fill="${METAL}"/><path d="M25 21.500L13 41c-2-11 3-19 9-21z" fill="${DARK_METAL}" opacity=".45"/>`;

const DRAWINGS: Readonly<Record<string, string>> = {
  // The drawers
  plant:
    `<path d="M22 30c-9 0-13-5-13-11 8 0 13 4 13 11z" fill="${LEAF}"/><path d="M23 26c0-8 5-13 13-13 0 8-5 13-13 13z" fill="${DARK_LEAF}"/>` +
    line("M22.500 24v12", DARK_LEAF, 2.5) + `<path d="M12 35h21l-2.500 8h-16z" fill="#c27a55"/><path d="M11 33.500h23v4H11z" fill="#d08d67"/>`,
  ground: TROWEL,
  water:
    `<path d="M15 22h16l2 5v13a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V27z" fill="${WATER}"/><path d="M13 32h20v8a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3z" fill="#5f93a3"/>` +
    `<path d="M19 15h8v7h-8z" fill="${DARK_METAL}"/><path d="M13 9h17v7H13z" fill="${WOOD}"/>` + line("M29 14c4 1 5 4 5 7", DARK_WOOD, 3) +
    dots(WATER, [8, 9, 1.6], [7, 14, 1.6], [3.5, 11.5, 1.6]),
  time:
    `<circle cx="24" cy="24" r="9.500" fill="#e6b45c"/>` +
    line("M24 6v4M24 38v4M6 24h4M38 24h4M11.300 11.300l2.800 2.800M33.900 33.900l2.800 2.800M36.700 11.300l-2.800 2.800M14.100 33.900l-2.800 2.800", "#d79d45", 3),

  // The brushes
  pull: mound("M4 42c9 0 10-14 20-14s11 14 20 14z") + line("M24 23V7M18.500 12L24 6.500 29.500 12", DARK_LEAF, 3),
  lower: TROWEL + dots(SOIL, [30, 40, 3], [36, 37, 2.2], [37, 42, 2]),
  pour:
    `<path d="M22 9l19 7-8 13c-9 1-17-4-18-12z" fill="${METAL}"/><path d="M22 9l19 7-3 5-20-7z" fill="${SAND}"/>` +
    line("M41 16l4-7", WOOD, 4) + dots(SAND, [15, 24, 2], [13, 29, 2], [16, 32, 1.8], [12, 35, 2]) + `<path d="M3 43c5 0 6-5 11-5s7 5 12 5z" fill="${SAND}"/>`,
  paint: line("M40 7L26 23", WOOD, 5) + line("M27 22l-4 4.500", DARK_METAL, 7) + `<path d="M26 27c1 9-8 14-19 13 5-3 4-8 7-12 3-4 9-5 12-1z" fill="${LEAF}"/>`,
  scatter:
    `<path d="M10 17l7-7 8 5-2 9-9 1z" fill="${STONE}"/><path d="M29 12c6-3 11 0 12 4-5 3-10 1-12-4z" fill="#c98a4b"/><ellipse cx="33" cy="29" rx="6" ry="4.500" fill="#8d897c"/>` +
    `<path d="M12 33c6-2 10 1 11 6-6 1-10-1-11-6z" fill="${LEAF}"/>` + dots(STONE, [37, 40, 2.5], [6, 28, 2]),
  raise: mound("M3 42c8 0 11-20 21-20s13 20 21 20z") + dots(SOIL, [18, 14, 2], [25, 10, 2.4], [30, 16, 2]),
  smooth: line("M30 6l-5 18", WOOD, 5) + `<path d="M10 25l28 5-1.500 6-28-5z" fill="${METAL}"/>` + mound("M4 42c12-4 28-4 40 0z"),
  flatten: line("M24 6v20", WOOD, 5) + `<rect x="10" y="25" width="28" height="9" rx="2.500" fill="${DARK_WOOD}"/>` + mound("M4 37h40v5H4z"),
  sweep: line("M37 6L25 21", WOOD, 5) + `<path d="M19 19l12 9-7 14L6 30z" fill="${SAND}"/>` + line("M20 26l-7 8M25 29l-6 9", "#b99a62", 1.8),

  // Tools for the hand
  spoon: line("M41 7L25 23", METAL, 4) + `<ellipse cx="17" cy="31" rx="7" ry="11" transform="rotate(45 17 31)" fill="${METAL}"/><ellipse cx="17" cy="30.500" rx="4.500" ry="8" transform="rotate(45 17 30.500)" fill="${SOIL}"/>`,
  stick: line("M40 7L15 34", WOOD, 4) + line("M15 34l-3 3.500", DARK_WOOD, 3) + line("M5 42c5-5 8 3 13-1s8 3 13 0 7 2 12 0", "#c9a467", 2.5),
  rake: line("M40 6L20 26", WOOD, 4) + line("M12 20l15 15", DARK_WOOD, 5) + line("M12 21l-5 5M17 26l-5 5M22 31l-5 5M27 36l-5 5", DARK_WOOD, 2.5),
  path:
    `<path d="M3 44c0-14 7-30 21-30s21 16 21 30z" fill="${LEAF}"/><path d="M15 44c0-7 11-8 10-15-1-5-6-6-4-14l5-.500c-1 7 5 8 6 14 1 8-6 8-5 15.500z" fill="#c9a77c"/>` +
    dots(DARK_LEAF, [10, 36, 2], [13, 26, 1.8], [38, 34, 2.2], [35, 24, 1.6]),

  // For a bonsai: shears with wide loops, long thin ones for twigs, and copper wire around a branch
  cut:
    `<path d="M22 27L31 5l4 3-8 21z" fill="${METAL}"/><path d="M26 27L17 5l-4 3 8 21z" fill="${DARK_METAL}"/>` +
    line("M22.500 27c-3 3-11 2-12 9 0 7 9 7 11-1l3-8", GRIP, 3) + line("M25.500 27c3 3 11 2 12 9 0 7-9 7-11-1l-3-8", GRIP, 3) + dots(GRIP, [24, 27, 2.4]),
  clip:
    `<path d="M13 15c-4-5-2-9 1-11 4 3 4 7-1 11z" fill="${LEAF}"/><path d="M35 15c-1-6 2-9 6-9 1 5-1 8-6 9z" fill="${DARK_LEAF}"/>` + line("M13 14l3 7M35 14l-3 7", DARK_WOOD, 2) +
    `<path d="M22.500 30L26 7l2 1-2 22z" fill="${METAL}"/><path d="M25.500 30L22 7l-2 1 2 22z" fill="${DARK_METAL}"/>` + line("M23 30c-6 1-7 12-2 13 4 0 3-8 3-13M25 30c6 1 7 12 2 13-4 0-3-8-3-13", GRIP, 2.6),
  wire:
    `<path d="M39 13c-1-6 2-9 6-9 1 5-1 9-6 9z" fill="${LEAF}"/><path d="M35 13c-5 0-8-3-8-7 5-1 8 2 8 7z" fill="${DARK_LEAF}"/>` +
    line("M5 41c11 0 13-6 18-14s9-12 15-15", DARK_WOOD, 6.5) + line("M7 44l3.500-7M14 42.500l0-8M20 36.500l-3-6.500M24 31l-4.500-5M29 25l-5-5M34 19.500l-5-5", COPPER, 2.4),
};

const SAME: Readonly<Record<string, string>> = { mister: "water", level: "flatten", strew: "scatter" };

/** The drawing with this name, or nothing. It is decoration, so whatever it stands on needs words as well. */
export function toolPicture(name: string): string {
  const known = Object.hasOwn(SAME, name) ? SAME[name]! : name;
  const drawing = Object.hasOwn(DRAWINGS, known) ? DRAWINGS[known] : "";
  return drawing ? `<svg class="tool" viewBox="0 0 48 48" aria-hidden="true">${drawing}</svg>` : "";
}
