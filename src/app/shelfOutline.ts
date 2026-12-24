import { BELOW, SIDE } from "../render/portrait";
import { BASE_RADIUS } from "../render/table";
import type { Vessel } from "../sim/vessel";

/** How far a vessel reaches to the side, with whatever it stands on. */
const reachOf = ({ core, outer, base, baseReach = BASE_RADIUS }: Vessel): number => core.x + Math.max(...outer.map(([radius]) => radius), base === undefined ? 0 : baseReach);

/** How wide the picture of a jar will be, in units, so that its place is right before there is one. */
export const wideOf = (vessel: Vessel): number => 2 * (reachOf(vessel) + SIDE);

const NS = "http://www.w3.org/2000/svg";
/** A drawing that stands where its picture will stand. `wide` and `high` are in units, and `paths` have the table at 0 and grow downwards. */
function drawing(wide: number, high: number, below: number, unit: number, paths: readonly string[]): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "outline");
  svg.setAttribute("viewBox", `${-wide / 2} ${-high} ${wide} ${high + below}`);
  svg.setAttribute("width", String(wide * unit));
  svg.setAttribute("height", String((high + below) * unit));
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}
const line = (points: readonly (readonly [x: number, y: number])[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(3)} ${(-y).toFixed(3)}`).join("");

/** The silhouette of a vessel, for as long as its picture is not there. */
export function outlineOf(vessel: Vessel, unit: number): SVGSVGElement {
  const { core, outer, rim, base = 0, baseReach = BASE_RADIUS, closed } = vessel;
  const side = outer.map(([radius, height]) => [core.x + radius, height] as const);
  const glass = line([...[...side].reverse().map(([x, y]) => [-x, y] as const), ...side]) + (closed ? "Z" : "");
  const reach = core.x + baseReach;
  const foot = base > 0 ? [`M${-reach} 0.02H${reach}V${base - 0.03}H${-reach}Z`] : [];
  return drawing(wideOf(vessel), Math.max(rim, ...outer.map(([, height]) => height)) + 0.1, base + BELOW, unit, [glass, ...foot]);
}

/** A tray, a short trunk and a crown of a few cushions. */
export const treeOutline = (wide: number, unit: number): SVGSVGElement =>
  drawing(wide, 1.5, 0.1, unit, [
    "M-0.7 -0.32H0.7L0.62 -0.03H-0.62Z",
    "M-0.13 -0.32C-0.04 -0.5 -0.13 -0.62 -0.08 -0.78H0.07C0.03 -0.62 0.07 -0.5 0.13 -0.32Z",
    "M-0.55 -0.78C-0.8 -0.82 -0.76 -1.06 -0.52 -1.04C-0.5 -1.28 -0.2 -1.36 -0.06 -1.22C0.1 -1.42 0.44 -1.32 0.42 -1.08C0.72 -1.1 0.8 -0.82 0.54 -0.78Z",
  ]);
