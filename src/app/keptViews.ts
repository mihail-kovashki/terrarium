import type { OrbitCamera } from "../render/camera";
import type { JarState, View } from "../sim/state";

const KEY = "terrarium.views";
const MOST = 5;

const isView = (value: unknown): value is View => {
  const view = value as View | null;
  return [view?.azimuth, view?.polar, view?.distance, view?.at?.x, view?.at?.y, view?.at?.z].every(Number.isFinite);
};

/**
 * Views of a jar that the player wants to come back to. They belong to this
 * browser and not to the save, because losing them loses nothing of the jar.
 */
export function createKeptViews(orbit: OrbitCamera, { seed }: JarState): void {
  const list = document.querySelector<HTMLElement>("#kept-views")!;
  const keep = document.querySelector<HTMLButtonElement>("#view-keep")!;

  const all = (): Record<string, unknown> => {
    try {
      const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
      return typeof kept === "object" && kept !== null ? (kept as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };
  const known = all()[seed];
  let views: View[] = Array.isArray(known) ? known.filter(isView) : [];

  const set = (next: View[]) => {
    views = next;
    show();
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ ...all(), [seed]: views }));
    } catch {
      // They last as long as the page then.
    }
  };
  const show = () => {
    keep.hidden = views.length >= MOST;
    list.replaceChildren(
      ...views.map((view, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = String(i + 1);
        button.title = `View ${i + 1}. A right click forgets it`;
        button.setAttribute("aria-label", `View ${i + 1}`);
        button.addEventListener("click", () => orbit.travel(view));
        button.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          set(views.filter((other) => other !== view));
        });
        let resting: number | undefined;
        button.addEventListener("pointerdown", ({ pointerType }) => {
          if (pointerType === "touch") resting = window.setTimeout(() => set(views.filter((other) => other !== view)), 700);
        });
        for (const end of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(end, () => window.clearTimeout(resting));
        button.addEventListener("keydown", ({ key }) => {
          if (key === "Delete" || key === "Backspace") set(views.filter((other) => other !== view));
        });
        return button;
      }),
    );
  };
  keep.addEventListener("click", () => set([...views, orbit.view()]));
  show();
}
