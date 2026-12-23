import * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import type { ItemsView } from "../render/items";
import { groundHeight } from "../sim/ground";
import type { Item } from "../sim/items";
import type { JarState, View } from "../sim/state";
import type { ArrangeTool } from "./arrangeTool";
import type { Offer } from "./offers";

interface Options {
  canvas: HTMLCanvasElement;
  orbit: OrbitCamera;
  state: JarState;
  items: ItemsView;
  /** The tool is made after this, because it asks this whether to snap. */
  arrange(): ArrangeTool;
  /** What the pointer is on, if it is on anything in the jar. */
  under(event: MouseEvent): THREE.Vector3 | undefined;
  /** Shows a grid of centimetres on the ground. */
  guides(shown: boolean): void;
  offer(name: string): Offer | undefined;
  /** Makes sure that things can be drawn before they are planted. */
  fetch(models: readonly string[]): Promise<void>;
}

interface Mark {
  offer: string;
  x: number;
  z: number;
}

const OPEN_KEY = "terrarium.tools.precise";
const PLANS_KEY = "terrarium.plans";
/** One unit in the jar is ten centimetres. */
const CM = 10;
const SNAP = { move: 0.05, turn: Math.PI / 12 } as const;
const SVG = "http://www.w3.org/2000/svg";

const FLAT: Record<string, Partial<View>> = {
  above: { azimuth: 0, polar: 0.02 },
  front: { azimuth: 0, polar: Math.PI / 2 },
  side: { azimuth: Math.PI / 2, polar: Math.PI / 2 },
};

/** Tools for whoever wants to be exact. All of them are out of sight until this is switched on. */
export function createPrecise(options: Options) {
  const { canvas, orbit, state, items } = options;
  const panel = document.querySelector<HTMLElement>("#exact")!;
  const drawing = document.querySelector<SVGSVGElement>("#drawing")!;
  const button = (id: string) => document.querySelector<HTMLButtonElement>(`#${id}`)!;
  const [snapButton, measureButton, planButton] = [button("snap"), button("measure"), button("plan")];
  let [open, snapping, measuring, planning] = [false, false, false, false];
  let line: { from: THREE.Vector3; to: THREE.Vector3; pointer: number | undefined } | undefined;

  const read = (key: string): unknown => {
    try {
      return JSON.parse(window.localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  };
  const write = (key: string, value: unknown) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // It lasts as long as the page then.
    }
  };

  const plans = () => (read(PLANS_KEY) ?? {}) as Record<string, unknown>;
  const isMark = (value: unknown): value is Mark => {
    const mark = value as Mark | null;
    return typeof mark?.offer === "string" && Number.isFinite(mark.x) && Number.isFinite(mark.z);
  };
  const kept = plans()[state.seed];
  let marks: readonly Mark[] = Array.isArray(kept) ? kept.filter(isMark) : [];
  const setMarks = (next: readonly Mark[]) => {
    marks = next;
    write(PLANS_KEY, { ...plans(), [state.seed]: marks });
    refresh();
  };

  const refresh = () => {
    panel.hidden = !open;
    options.guides(open);
    button("precise").setAttribute("aria-pressed", String(open));
    snapButton.setAttribute("aria-pressed", String(snapping));
    measureButton.setAttribute("aria-pressed", String(measuring));
    planButton.setAttribute("aria-pressed", String(planning));
    document.querySelector<HTMLElement>("#plan-tools")!.hidden = marks.length === 0;
    canvas.classList.toggle("measuring", measuring);
  };
  const set = (next: boolean) => {
    open = next;
    if (!open) {
      [measuring, planning, line] = [false, false, undefined];
      orbit.flatten(false);
    }
    write(OPEN_KEY, open);
    refresh();
  };

  for (const flat of panel.querySelectorAll<HTMLButtonElement>("[data-flat]")) {
    flat.addEventListener("click", () => {
      const view = FLAT[flat.dataset.flat!];
      orbit.flatten(!!view);
      orbit.travel({ ...state.soil.vessel.view, ...view });
    });
  }
  snapButton.addEventListener("click", () => {
    snapping = !snapping;
    refresh();
  });
  measureButton.addEventListener("click", () => {
    [measuring, line] = [!measuring, undefined];
    if (measuring) planning = false;
    refresh();
  });
  planButton.addEventListener("click", () => {
    planning = !planning;
    if (planning) [measuring, line] = [false, undefined];
    refresh();
  });
  button("plan-clear").addEventListener("click", () => setMarks([]));
  button("plan-plant").addEventListener("click", async () => {
    const wanted = marks.flatMap(({ offer, x, z }) => {
      const found = options.offer(offer);
      return found ? [{ offer: found, x, z }] : [];
    });
    await options.fetch(wanted.flatMap(({ offer }) => offer.models));
    planning = false;
    options.arrange().letGo();
    options.arrange().plant(wanted);
    setMarks([]);
  });
  button("precise").addEventListener("click", () => {
    set(!open);
    // The panel opens where the menu is.
    button("precise").closest("details")!.open = false;
  });

  // Drawing

  const point = new THREE.Vector3();
  const onScreen = (place: THREE.Vector3): [x: number, y: number] => {
    point.copy(place).project(orbit.camera);
    return [((point.x + 1) / 2) * canvas.clientWidth, ((1 - point.y) / 2) * canvas.clientHeight];
  };
  const shape = (kind: string, attributes: Record<string, string | number>, text?: string) => {
    const element = document.createElementNS(SVG, kind);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const cm = (distance: number) => `${(distance * CM).toFixed(1)} cm`;

  const drawLine = (from: THREE.Vector3, to: THREE.Vector3) => {
    const [[x1, y1], [x2, y2]] = [onScreen(from), onScreen(to)];
    const rise = to.y - from.y;
    const text = cm(from.distanceTo(to)) + (Math.abs(rise) > 0.02 ? `, ${cm(Math.abs(rise))} ${rise > 0 ? "up" : "down"}` : "");
    return [
      shape("line", { x1, y1, x2, y2 }),
      shape("circle", { cx: x1, cy: y1, r: 4 }),
      shape("circle", { cx: x2, cy: y2, r: 4 }),
      shape("text", { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 12 }, text),
    ];
  };
  const drawMark = ({ offer, x, z }: Mark) => {
    const ground = items.lying.tops;
    const ring = Array.from({ length: 25 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2;
      const [px, pz] = [x + Math.cos(angle) * 0.13, z + Math.sin(angle) * 0.13];
      return onScreen(new THREE.Vector3(px, groundHeight(ground, px, pz) + 0.01, pz)).join();
    });
    const [tx, ty] = onScreen(new THREE.Vector3(x, groundHeight(ground, x, z) + 0.01, z));
    return [
      shape("polygon", { points: ring.join(" ") }),
      shape("text", { x: tx, y: ty + 4 }, options.offer(offer)?.label ?? offer),
    ];
  };

  set(read(OPEN_KEY) === true);

  return {
    get measuring() {
      return measuring;
    },
    snap: () => (open && snapping ? SNAP.move : 0),
    snapTurn: () => (open && snapping ? SNAP.turn : 0),
    toggle: () => set(!open),
    /** Takes what is put down if only a plan is being made. */
    plan(offer: Offer, { x, z }: Item): boolean {
      if (!open || !planning) return false;
      setMarks([...marks, { offer: offer.name, x, z }]);
      return true;
    },
    /** Returns whether the press began a measurement. */
    press(event: PointerEvent): boolean {
      const from = measuring ? options.under(event) : undefined;
      if (!from) return false;
      line = { from: from.clone(), to: from.clone(), pointer: event.pointerId };
      return true;
    },
    move(event: PointerEvent): void {
      if (line?.pointer !== event.pointerId) return;
      const to = options.under(event);
      if (to) line.to.copy(to);
    },
    release(event: PointerEvent): void {
      if (line?.pointer === event.pointerId) line.pointer = undefined;
    },
    /** Keeps lines and marks in their places as the camera moves. */
    follow(): void {
      if (!open) {
        if (drawing.childElementCount > 0) drawing.replaceChildren();
        return;
      }
      const two = options.arrange().chosen;
      const between = two.length === 2 ? two.map((item) => new THREE.Vector3(item.x, items.footOf(item), item.z)) : [];
      drawing.replaceChildren(
        ...marks.flatMap(drawMark),
        ...(line ? drawLine(line.from, line.to) : []),
        // With two things chosen, how far apart they stand is what one wants to know.
        ...(between.length === 2 && !line ? drawLine(between[0]!, between[1]!) : []),
      );
    },
    /** How much room something takes as it stands. */
    sizeOf(item: Item): string {
      const size = items.extentOf(item.id);
      return size ? `${(size.x * CM).toFixed(1)} × ${(size.z * CM).toFixed(1)} cm, ${(size.y * CM).toFixed(1)} high` : "";
    },
  };
}
