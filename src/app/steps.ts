import type { History } from "../sim/history";

/**
 * Undo, redo, and a list of everything that was done on this visit. `go` takes
 * how many steps should be in effect. `settle` ends whatever is still being
 * done, which then is a step of its own and the first to be taken back.
 */
export function createSteps(history: History, settle: () => void, go: (position: number) => void) {
  const undo = document.querySelector<HTMLButtonElement>("#undo")!;
  const redo = document.querySelector<HTMLButtonElement>("#redo")!;
  const button = document.querySelector<HTMLButtonElement>("#steps")!;
  const list = document.querySelector<HTMLElement>("#step-list")!;

  const show = (open: boolean) => {
    list.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (!open) return;
    fill();
    list.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
  };
  const fill = () => {
    const entries = ["The start of this visit", ...history.labels].map((label, position) => {
      const entry = document.createElement("button");
      entry.type = "button";
      entry.textContent = label;
      if (position === history.position) entry.setAttribute("aria-current", "step");
      entry.classList.toggle("undone", position > history.position);
      entry.addEventListener("click", () => {
        settle();
        go(position);
        fill();
      });
      return entry;
    });
    list.replaceChildren(...entries);
  };
  const by = (count: number) => {
    settle();
    go(history.position + count);
  };

  undo.addEventListener("click", () => by(-1));
  redo.addEventListener("click", () => by(1));
  button.addEventListener("click", () => show(!!list.hidden));
  window.addEventListener(
    "pointerdown",
    ({ target }) => {
      if (!(target instanceof Node && (list.contains(target) || button.contains(target)))) show(false);
    },
    { capture: true },
  );

  return {
    by,
    close: () => show(false),
    refresh() {
      undo.disabled = !history.canUndo;
      // They come when there is something for them to do.
      redo.hidden = !history.canRedo;
      button.hidden = history.labels.length < 2;
    },
  };
}
